-- ============================================================================
-- Student Performance & Attendance Dashboard
-- File: sql/03_plsql_grade_assignment.sql
-- Target RDBMS: Oracle Database 19c / 21c+
-- Description: PL/SQL function, automated grade-assignment procedure,
--              attendance eligibility updater, rank calculator (handling ties),
--              and audit logger.
-- ============================================================================

SET SERVEROUTPUT ON;

-- ----------------------------------------------------------------------------
-- Helper Function: fn_get_letter_grade
-- Maps numeric score (0-100) to standard academic letter grade.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_get_letter_grade (
    p_marks     IN NUMBER,
    p_is_absent IN CHAR DEFAULT 'N'
) RETURN VARCHAR2 DETERMINISTIC IS
BEGIN
    IF p_is_absent = 'Y' OR p_marks IS NULL THEN
        RETURN 'AB';
    ELSIF p_marks >= 90 THEN
        RETURN 'A+';
    ELSIF p_marks >= 80 THEN
        RETURN 'A';
    ELSIF p_marks >= 70 THEN
        RETURN 'B+';
    ELSIF p_marks >= 60 THEN
        RETURN 'B';
    ELSIF p_marks >= 50 THEN
        RETURN 'C';
    ELSIF p_marks >= 40 THEN
        RETURN 'D';
    ELSE
        RETURN 'F';
    END IF;
END fn_get_letter_grade;
/

-- ----------------------------------------------------------------------------
-- Main Stored Procedure: sp_assign_grades_and_ranks
-- 1. Updates subject-level grades & PASS/FAIL/ABSENT statuses in STUDENT_MARKS.
-- 2. Updates attendance eligibility (< 75% => LOW_ATTENDANCE) in ATTENDANCE.
-- 3. Computes aggregate totals, averages, overall grades, pass/fail status,
--    and tied ranks (RANK & DENSE_RANK) into STUDENT_SUMMARY.
-- 4. Records grade changes in GRADE_AUDIT_LOG.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE PROCEDURE sp_assign_grades_and_ranks (
    p_min_pass_mark      IN NUMBER DEFAULT 40,
    p_min_attendance_pct IN NUMBER DEFAULT 75
) IS
    v_updated_marks   NUMBER := 0;
    v_updated_att     NUMBER := 0;
    v_processed_studs NUMBER := 0;
    v_old_grade       VARCHAR2(3);
    v_overall_grade   VARCHAR2(3);
    v_result_status   VARCHAR2(10);
    v_remarks         VARCHAR2(200);

    CURSOR c_student_agg IS
        SELECT
            s.student_id,
            s.full_name,
            NVL(SUM(NVL(m.marks_obtained, 0)), 0)                           AS total_marks,
            COUNT(m.subject_code) * 100                                     AS max_total_marks,
            ROUND(NVL(AVG(NVL(m.marks_obtained, 0)), 0), 2)                 AS average_marks,
            SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END)              AS absent_cnt,
            SUM(CASE WHEN m.is_absent = 'N'
                      AND m.marks_obtained < p_min_pass_mark THEN 1 ELSE 0 END) AS fail_cnt,
            a.attendance_pct,
            a.eligibility_flag
        FROM students s
        LEFT JOIN student_marks m ON s.student_id = m.student_id
        LEFT JOIN attendance    a ON s.student_id = a.student_id
        GROUP BY s.student_id, s.full_name, a.attendance_pct, a.eligibility_flag
        ORDER BY s.student_id;

BEGIN
    -- Step 1: Assign subject-level grades & statuses in STUDENT_MARKS
    UPDATE student_marks m
       SET subject_grade = fn_get_letter_grade(m.marks_obtained, m.is_absent),
           subject_status = CASE
               WHEN m.is_absent = 'Y' OR m.marks_obtained IS NULL THEN 'ABSENT'
               WHEN m.marks_obtained >= (
                   SELECT sub.pass_marks
                   FROM subjects sub
                   WHERE sub.subject_code = m.subject_code
               ) THEN 'PASS'
               ELSE 'FAIL'
           END,
           updated_at = CURRENT_TIMESTAMP;
    v_updated_marks := SQL%ROWCOUNT;

    -- Step 2: Flag attendance eligibility (< 75% threshold)
    UPDATE attendance
       SET eligibility_flag = CASE
               WHEN attendance_pct < p_min_attendance_pct THEN 'LOW_ATTENDANCE'
               ELSE 'ELIGIBLE'
           END,
           recorded_at = CURRENT_TIMESTAMP;
    v_updated_att := SQL%ROWCOUNT;

    -- Step 3: Compute overall grade & status per student and UPSERT into STUDENT_SUMMARY
    FOR rec IN c_student_agg LOOP
        IF rec.absent_cnt > 0 OR rec.fail_cnt > 0 THEN
            v_result_status := 'FAIL';
            v_overall_grade := 'F';
        ELSE
            v_result_status := 'PASS';
            v_overall_grade := fn_get_letter_grade(rec.average_marks, 'N');
        END IF;

        -- Build descriptive audit remark for edge cases
        v_remarks := 'Auto-graded via sp_assign_grades_and_ranks';
        IF rec.absent_cnt > 0 THEN
            v_remarks := v_remarks || ' | Absent in ' || rec.absent_cnt || ' subject(s)';
        END IF;
        IF rec.eligibility_flag = 'LOW_ATTENDANCE' THEN
            v_remarks := v_remarks || ' | Low Attendance (' || rec.attendance_pct || '%)';
        END IF;

        -- Fetch previous grade if student already exists in summary
        BEGIN
            SELECT overall_grade INTO v_old_grade
            FROM student_summary
            WHERE student_id = rec.student_id;
        EXCEPTION
            WHEN NO_DATA_FOUND THEN
                v_old_grade := NULL;
        END;

        MERGE INTO student_summary tgt
        USING (SELECT rec.student_id AS student_id FROM dual) src
        ON (tgt.student_id = src.student_id)
        WHEN MATCHED THEN
            UPDATE SET
                tgt.total_marks      = rec.total_marks,
                tgt.max_total_marks  = GREATEST(rec.max_total_marks, 100),
                tgt.average_marks    = rec.average_marks,
                tgt.overall_grade    = v_overall_grade,
                tgt.result_status    = v_result_status,
                tgt.absent_subjects  = rec.absent_cnt,
                tgt.failed_subjects  = rec.fail_cnt,
                tgt.attendance_pct   = rec.attendance_pct,
                tgt.attendance_status= rec.eligibility_flag,
                tgt.last_computed_at = CURRENT_TIMESTAMP
        WHEN NOT MATCHED THEN
            INSERT (
                student_id, total_marks, max_total_marks, average_marks,
                overall_grade, result_status, absent_subjects, failed_subjects,
                attendance_pct, attendance_status, last_computed_at
            )
            VALUES (
                rec.student_id, rec.total_marks, GREATEST(rec.max_total_marks, 100), rec.average_marks,
                v_overall_grade, v_result_status, rec.absent_cnt, rec.fail_cnt,
                rec.attendance_pct, rec.eligibility_flag, CURRENT_TIMESTAMP
            );

        -- Log grade assignment / change
        IF v_old_grade IS NULL OR v_old_grade != v_overall_grade THEN
            INSERT INTO grade_audit_log (
                student_id, old_grade, new_grade, average_marks, result_status, remarks
            )
            VALUES (
                rec.student_id, v_old_grade, v_overall_grade, rec.average_marks, v_result_status, v_remarks
            );
        END IF;

        v_processed_studs := v_processed_studs + 1;
    END LOOP;

    -- Step 4: Assign RANK() and DENSE_RANK() handling tied totals properly
    MERGE INTO student_summary tgt
    USING (
        SELECT
            student_id,
            RANK()       OVER (ORDER BY total_marks DESC) AS rnk,
            DENSE_RANK() OVER (ORDER BY total_marks DESC) AS dense_rnk
        FROM student_summary
    ) src
    ON (tgt.student_id = src.student_id)
    WHEN MATCHED THEN
        UPDATE SET
            tgt.class_rank       = src.rnk,
            tgt.dense_class_rank = src.dense_rnk;

    COMMIT;

    DBMS_OUTPUT.PUT_LINE('Grade Assignment Complete:');
    DBMS_OUTPUT.PUT_LINE(' - Subject mark rows updated : ' || v_updated_marks);
    DBMS_OUTPUT.PUT_LINE(' - Attendance rows updated   : ' || v_updated_att);
    DBMS_OUTPUT.PUT_LINE(' - Student summaries updated : ' || v_processed_studs);

EXCEPTION
    WHEN OTHERS THEN
        ROLLBACK;
        DBMS_OUTPUT.PUT_LINE('Error in sp_assign_grades_and_ranks: ' || SQLERRM);
        RAISE;
END sp_assign_grades_and_ranks;
/

-- Execute procedure immediately after seed data load
BEGIN
    sp_assign_grades_and_ranks(p_min_pass_mark => 40, p_min_attendance_pct => 75);
END;
/
