-- ============================================================================
-- Student Performance & Attendance Dashboard
-- File: sql/01_schema.sql
-- Target RDBMS: Oracle Database 19c / 21c+
-- Description: Normalized relational schema for students, subjects, marks,
--              attendance, computed student summaries, and grade audit logs.
-- ============================================================================

-- Clean up existing objects (safe re-run)
BEGIN
    EXECUTE IMMEDIATE 'DROP TABLE grade_audit_log CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -942 THEN RAISE; END IF;
END;
/
BEGIN
    EXECUTE IMMEDIATE 'DROP TABLE student_summary CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -942 THEN RAISE; END IF;
END;
/
BEGIN
    EXECUTE IMMEDIATE 'DROP TABLE student_marks CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -942 THEN RAISE; END IF;
END;
/
BEGIN
    EXECUTE IMMEDIATE 'DROP TABLE attendance CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -942 THEN RAISE; END IF;
END;
/
BEGIN
    EXECUTE IMMEDIATE 'DROP TABLE subjects CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -942 THEN RAISE; END IF;
END;
/
BEGIN
    EXECUTE IMMEDIATE 'DROP TABLE students CASCADE CONSTRAINTS';
EXCEPTION WHEN OTHERS THEN IF SQLCODE != -942 THEN RAISE; END IF;
END;
/

-- ----------------------------------------------------------------------------
-- 1. STUDENTS (Master Dimension Table)
-- ----------------------------------------------------------------------------
CREATE TABLE students (
    student_id      VARCHAR2(10)   CONSTRAINT pk_students PRIMARY KEY,
    full_name       VARCHAR2(100)  NOT NULL,
    section         VARCHAR2(10)   NOT NULL,
    gender          VARCHAR2(10)   CHECK (gender IN ('Male', 'Female', 'Other')),
    email           VARCHAR2(120)  UNIQUE,
    enrollment_year NUMBER(4)      DEFAULT 2026 NOT NULL,
    created_at      TIMESTAMP      DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- ----------------------------------------------------------------------------
-- 2. SUBJECTS (Master Dimension Table)
-- ----------------------------------------------------------------------------
CREATE TABLE subjects (
    subject_code    VARCHAR2(10)   CONSTRAINT pk_subjects PRIMARY KEY,
    subject_name    VARCHAR2(80)   NOT NULL UNIQUE,
    max_marks       NUMBER(3)      DEFAULT 100 NOT NULL CHECK (max_marks > 0),
    pass_marks      NUMBER(3)      DEFAULT 40  NOT NULL CHECK (pass_marks >= 0),
    credits         NUMBER(2)      DEFAULT 4   NOT NULL
);

-- ----------------------------------------------------------------------------
-- 3. STUDENT_MARKS (Fact Table: Student x Subject Marks)
--    marks_obtained is NULL when the student was ABSENT (is_absent = 'Y').
-- ----------------------------------------------------------------------------
CREATE TABLE student_marks (
    mark_id         NUMBER GENERATED ALWAYS AS IDENTITY CONSTRAINT pk_student_marks PRIMARY KEY,
    student_id      VARCHAR2(10)   NOT NULL,
    subject_code    VARCHAR2(10)   NOT NULL,
    marks_obtained  NUMBER(5,2)    CHECK (marks_obtained IS NULL OR (marks_obtained >= 0 AND marks_obtained <= 100)),
    is_absent       CHAR(1)        DEFAULT 'N' NOT NULL CHECK (is_absent IN ('Y', 'N')),
    subject_grade   VARCHAR2(2),
    subject_status  VARCHAR2(10)   CHECK (subject_status IN ('PASS', 'FAIL', 'ABSENT')),
    updated_at      TIMESTAMP      DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_marks_student FOREIGN KEY (student_id)   REFERENCES students(student_id) ON DELETE CASCADE,
    CONSTRAINT fk_marks_subject FOREIGN KEY (subject_code) REFERENCES subjects(subject_code) ON DELETE CASCADE,
    CONSTRAINT uq_student_subject UNIQUE (student_id, subject_code),
    CONSTRAINT chk_absent_marks CHECK (
        (is_absent = 'Y' AND marks_obtained IS NULL) OR
        (is_absent = 'N' AND marks_obtained IS NOT NULL)
    )
);

-- ----------------------------------------------------------------------------
-- 4. ATTENDANCE (Fact Table: Student Attendance Summary)
-- ----------------------------------------------------------------------------
CREATE TABLE attendance (
    attendance_id    NUMBER GENERATED ALWAYS AS IDENTITY CONSTRAINT pk_attendance PRIMARY KEY,
    student_id       VARCHAR2(10)  NOT NULL UNIQUE,
    classes_held     NUMBER(4)     NOT NULL CHECK (classes_held > 0),
    classes_attended NUMBER(4)     NOT NULL CHECK (classes_attended >= 0),
    attendance_pct   NUMBER(5,2)   NOT NULL CHECK (attendance_pct >= 0 AND attendance_pct <= 100),
    eligibility_flag VARCHAR2(15)  DEFAULT 'ELIGIBLE' CHECK (eligibility_flag IN ('ELIGIBLE', 'LOW_ATTENDANCE')),
    recorded_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_att_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE,
    CONSTRAINT chk_attended_le_held CHECK (classes_attended <= classes_held)
);

-- ----------------------------------------------------------------------------
-- 5. STUDENT_SUMMARY (Computed Aggregate Table populated by PL/SQL)
-- ----------------------------------------------------------------------------
CREATE TABLE student_summary (
    student_id         VARCHAR2(10)  CONSTRAINT pk_student_summary PRIMARY KEY,
    total_marks        NUMBER(6,2)   NOT NULL,
    max_total_marks    NUMBER(6,2)   DEFAULT 500 NOT NULL,
    average_marks      NUMBER(5,2)   NOT NULL,
    overall_grade      VARCHAR2(3)   NOT NULL,
    result_status      VARCHAR2(10)  NOT NULL CHECK (result_status IN ('PASS', 'FAIL')),
    absent_subjects    NUMBER(2)     DEFAULT 0 NOT NULL,
    failed_subjects    NUMBER(2)     DEFAULT 0 NOT NULL,
    class_rank         NUMBER(4),
    dense_class_rank   NUMBER(4),
    attendance_pct     NUMBER(5,2),
    attendance_status  VARCHAR2(15),
    last_computed_at   TIMESTAMP     DEFAULT CURRENT_TIMESTAMP NOT NULL,
    CONSTRAINT fk_sum_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE
);

-- ----------------------------------------------------------------------------
-- 6. GRADE_AUDIT_LOG (Audit Trail for Automated PL/SQL Grade Assignment)
-- ----------------------------------------------------------------------------
CREATE TABLE grade_audit_log (
    audit_id        NUMBER GENERATED ALWAYS AS IDENTITY CONSTRAINT pk_grade_audit PRIMARY KEY,
    student_id      VARCHAR2(10)  NOT NULL,
    old_grade       VARCHAR2(3),
    new_grade       VARCHAR2(3)   NOT NULL,
    average_marks   NUMBER(5,2)   NOT NULL,
    result_status   VARCHAR2(10)  NOT NULL,
    remarks         VARCHAR2(200),
    changed_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP NOT NULL
);

-- Helpful indexes for analytical queries and Power BI DirectQuery / Import
CREATE INDEX idx_marks_student ON student_marks(student_id);
CREATE INDEX idx_marks_subject ON student_marks(subject_code);
CREATE INDEX idx_att_pct       ON attendance(attendance_pct);
CREATE INDEX idx_sum_rank      ON student_summary(class_rank, average_marks DESC);

COMMIT;
