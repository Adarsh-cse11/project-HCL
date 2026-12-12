# Entity-Relationship (ER) Diagram

Relational schema implemented in `sql/01_schema.sql` for Oracle Database 19c / 21c+.

```mermaid
erDiagram
    STUDENTS ||--o{ STUDENT_MARKS : "earns"
    SUBJECTS ||--o{ STUDENT_MARKS : "evaluated_in"
    STUDENTS ||--|| ATTENDANCE : "tracks"
    STUDENTS ||--|| STUDENT_SUMMARY : "aggregates_into"
    STUDENTS ||--o{ GRADE_AUDIT_LOG : "logs_changes"

    STUDENTS {
        VARCHAR2(10) student_id PK
        VARCHAR2(100) full_name
        VARCHAR2(10) section
        VARCHAR2(10) gender
        VARCHAR2(120) email UK
        NUMBER(4) enrollment_year
        TIMESTAMP created_at
    }

    SUBJECTS {
        VARCHAR2(10) subject_code PK
        VARCHAR2(80) subject_name UK
        NUMBER(3) max_marks
        NUMBER(3) pass_marks
        NUMBER(2) credits
    }

    STUDENT_MARKS {
        NUMBER mark_id PK
        VARCHAR2(10) student_id FK
        VARCHAR2(10) subject_code FK
        NUMBER(5_2) marks_obtained "NULL when is_absent='Y'"
        CHAR(1) is_absent "Y or N"
        VARCHAR2(2) subject_grade
        VARCHAR2(10) subject_status "PASS, FAIL, ABSENT"
        TIMESTAMP updated_at
    }

    ATTENDANCE {
        NUMBER attendance_id PK
        VARCHAR2(10) student_id FK,UK
        NUMBER(4) classes_held
        NUMBER(4) classes_attended
        NUMBER(5_2) attendance_pct
        VARCHAR2(15) eligibility_flag "ELIGIBLE or LOW_ATTENDANCE"
        TIMESTAMP recorded_at
    }

    STUDENT_SUMMARY {
        VARCHAR2(10) student_id PK,FK
        NUMBER(6_2) total_marks
        NUMBER(6_2) max_total_marks
        NUMBER(5_2) average_marks
        VARCHAR2(3) overall_grade
        VARCHAR2(10) result_status "PASS or FAIL"
        NUMBER(2) absent_subjects
        NUMBER(2) failed_subjects
        NUMBER(4) class_rank "RANK() with ties"
        NUMBER(4) dense_class_rank "DENSE_RANK() with ties"
        NUMBER(5_2) attendance_pct
        VARCHAR2(15) attendance_status
        TIMESTAMP last_computed_at
    }

    GRADE_AUDIT_LOG {
        NUMBER audit_id PK
        VARCHAR2(10) student_id
        VARCHAR2(3) old_grade
        VARCHAR2(3) new_grade
        NUMBER(5_2) average_marks
        VARCHAR2(10) result_status
        VARCHAR2(200) remarks
        TIMESTAMP changed_at
    }
```

## Cardinality & Integrity Rules

1. **`STUDENTS` (1) -> `STUDENT_MARKS` (N):** Enforces unique `(student_id, subject_code)` composite constraint (`uq_student_subject`) and `chk_absent_marks` ensuring `marks_obtained IS NULL` whenever `is_absent = 'Y'`.
2. **`STUDENTS` (1) -> `ATTENDANCE` (1):** Enforces `0 <= attendance_pct <= 100` and `classes_attended <= classes_held`.
3. **`STUDENTS` (1) -> `STUDENT_SUMMARY` (1):** Populated exclusively by the PL/SQL stored procedure `sp_assign_grades_and_ranks`, computing totals, pass/fail flags, `RANK()`, and `DENSE_RANK()`.
4. **`GRADE_AUDIT_LOG`:** Records every automated grade computation or modification with timestamp and edge-case remarks (e.g., absent subject or `< 75%` attendance).
