-- ============================================================================
-- Student Performance & Attendance Dashboard
-- File: sql/04_analytics_queries.sql
-- Target RDBMS: Oracle Database 19c / 21c+
-- Description: Core analytical queries for KPIs, Pass Percentage, Topper List
--              (handling tied ranks), Attendance < 75%, Subject-wise Performance,
--              and Absentee / Edge-Case diagnostics.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Q1. Executive KPI Summary (Total Students, Avg Marks, Pass %, Avg Attendance)
-- ----------------------------------------------------------------------------
SELECT
    COUNT(*)                                                                AS total_students,
    ROUND(AVG(average_marks), 2)                                            AS overall_avg_marks,
    SUM(CASE WHEN result_status = 'PASS' THEN 1 ELSE 0 END)                 AS passed_students,
    SUM(CASE WHEN result_status = 'FAIL' THEN 1 ELSE 0 END)                 AS failed_students,
    ROUND(100 * SUM(CASE WHEN result_status = 'PASS' THEN 1 ELSE 0 END)
          / NULLIF(COUNT(*), 0), 2)                                         AS pass_percentage,
    ROUND(AVG(attendance_pct), 2)                                           AS avg_attendance_pct,
    SUM(CASE WHEN attendance_status = 'LOW_ATTENDANCE' THEN 1 ELSE 0 END)   AS low_attendance_count
FROM student_summary;

-- ----------------------------------------------------------------------------
-- Q2. Pass Percentage Breakdown by Section & Overall Grade Distribution
-- ----------------------------------------------------------------------------
SELECT
    s.section,
    COUNT(*)                                                                AS student_count,
    SUM(CASE WHEN ss.result_status = 'PASS' THEN 1 ELSE 0 END)              AS pass_count,
    ROUND(100 * SUM(CASE WHEN ss.result_status = 'PASS' THEN 1 ELSE 0 END)
          / NULLIF(COUNT(*), 0), 2)                                         AS section_pass_pct,
    ROUND(AVG(ss.average_marks), 2)                                         AS section_avg_marks,
    ROUND(AVG(ss.attendance_pct), 2)                                        AS section_avg_attendance
FROM students s
JOIN student_summary ss ON s.student_id = ss.student_id
GROUP BY s.section
ORDER BY s.section;

SELECT
    overall_grade,
    COUNT(*)                                                                AS student_count,
    ROUND(100 * COUNT(*) / SUM(COUNT(*)) OVER (), 2)                        AS share_pct
FROM student_summary
GROUP BY overall_grade
ORDER BY
    CASE overall_grade
        WHEN 'A+' THEN 1 WHEN 'A' THEN 2 WHEN 'B+' THEN 3
        WHEN 'B'  THEN 4 WHEN 'C' THEN 5 WHEN 'D'  THEN 6
        ELSE 7
    END;

-- ----------------------------------------------------------------------------
-- Q3. Topper List (Handles Tied Ranks via DENSE_RANK / RANK)
--     Filters to PASS students and shows Top 5 dense ranks (includes ties!).
-- ----------------------------------------------------------------------------
WITH ranked_pass AS (
    SELECT
        s.student_id,
        s.full_name,
        s.section,
        ss.total_marks,
        ss.max_total_marks,
        ss.average_marks,
        ss.overall_grade,
        ss.attendance_pct,
        ss.attendance_status,
        DENSE_RANK() OVER (ORDER BY ss.total_marks DESC) AS topper_dense_rank,
        RANK()       OVER (ORDER BY ss.total_marks DESC) AS topper_comp_rank,
        COUNT(*)     OVER (PARTITION BY ss.total_marks)  AS tied_student_count
    FROM students s
    JOIN student_summary ss ON s.student_id = ss.student_id
    WHERE ss.result_status = 'PASS'
)
SELECT
    topper_dense_rank                                                       AS rank_no,
    CASE WHEN tied_student_count > 1 THEN 'TIED' ELSE 'SOLE' END            AS rank_tie_flag,
    student_id,
    full_name,
    section,
    total_marks,
    average_marks,
    overall_grade,
    attendance_pct,
    attendance_status
FROM ranked_pass
WHERE topper_dense_rank <= 5
ORDER BY topper_dense_rank, student_id;

-- ----------------------------------------------------------------------------
-- Q4. Low Attendance Alert List (Attendance < 75%)
-- ----------------------------------------------------------------------------
SELECT
    s.student_id,
    s.full_name,
    s.section,
    a.classes_attended,
    a.classes_held,
    a.attendance_pct,
    ROUND(75.0 - a.attendance_pct, 2)                                       AS pct_shortfall,
    ss.average_marks,
    ss.overall_grade,
    ss.result_status
FROM students s
JOIN attendance      a  ON s.student_id = a.student_id
JOIN student_summary ss ON s.student_id = ss.student_id
WHERE a.attendance_pct < 75
ORDER BY a.attendance_pct ASC, s.student_id;

-- ----------------------------------------------------------------------------
-- Q5. Subject-Wise Performance Summary (Avg, Min, Max, Pass %, Absent Count)
-- ----------------------------------------------------------------------------
SELECT
    sub.subject_code,
    sub.subject_name,
    COUNT(m.student_id)                                                     AS total_enrolled,
    SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END)                      AS absent_count,
    SUM(CASE WHEN m.subject_status = 'PASS' THEN 1 ELSE 0 END)              AS pass_count,
    SUM(CASE WHEN m.subject_status = 'FAIL' THEN 1 ELSE 0 END)              AS fail_count,
    ROUND(100 * SUM(CASE WHEN m.subject_status = 'PASS' THEN 1 ELSE 0 END)
          / NULLIF(COUNT(m.student_id), 0), 2)                              AS subject_pass_pct,
    ROUND(AVG(m.marks_obtained), 2)                                         AS avg_marks_present_only,
    ROUND(AVG(NVL(m.marks_obtained, 0)), 2)                                 AS avg_marks_incl_absent,
    MIN(m.marks_obtained)                                                   AS min_marks,
    MAX(m.marks_obtained)                                                   AS max_marks
FROM subjects sub
JOIN student_marks m ON sub.subject_code = m.subject_code
GROUP BY sub.subject_code, sub.subject_name
ORDER BY avg_marks_present_only DESC;

-- ----------------------------------------------------------------------------
-- Q6. Attendance vs Marks Correlation Cohort Analysis
-- ----------------------------------------------------------------------------
SELECT
    CASE
        WHEN ss.attendance_pct >= 90 THEN '90% - 100% (Excellent)'
        WHEN ss.attendance_pct >= 75 THEN '75% - 89.9% (Eligible)'
        ELSE '< 75% (Low / At-Risk)'
    END                                                                     AS attendance_band,
    COUNT(*)                                                                AS students_in_band,
    ROUND(AVG(ss.average_marks), 2)                                         AS avg_marks,
    ROUND(100 * SUM(CASE WHEN ss.result_status = 'PASS' THEN 1 ELSE 0 END)
          / NULLIF(COUNT(*), 0), 2)                                         AS pass_rate_pct
FROM student_summary ss
GROUP BY
    CASE
        WHEN ss.attendance_pct >= 90 THEN '90% - 100% (Excellent)'
        WHEN ss.attendance_pct >= 75 THEN '75% - 89.9% (Eligible)'
        ELSE '< 75% (Low / At-Risk)'
    END
ORDER BY avg_marks DESC;

-- ----------------------------------------------------------------------------
-- Q7. Edge-Case Audit: Absent Marks & Grade Audit Trail
-- ----------------------------------------------------------------------------
SELECT
    m.student_id,
    s.full_name,
    sub.subject_name,
    m.is_absent,
    m.marks_obtained,
    m.subject_grade,
    m.subject_status
FROM student_marks m
JOIN students s   ON m.student_id   = s.student_id
JOIN subjects sub ON m.subject_code = sub.subject_code
WHERE m.is_absent = 'Y' OR m.subject_status = 'FAIL'
ORDER BY m.student_id, sub.subject_code;
