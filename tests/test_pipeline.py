"""Comprehensive end-to-end tests for Python ETL, CSVs, SQL parity, Power BI artifacts, and Dashboard data."""

import json
import re
import sqlite3
import sys
from pathlib import Path

import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BASE_DIR / "python"))

from generate_raw_data import build_raw_datasets  # noqa: E402
from clean_and_merge import run_pipeline  # noqa: E402


def test_raw_generation_and_pipeline_counts():
    build_raw_datasets()
    summary = run_pipeline()

    assert summary["students"] == 20
    assert summary["marks_rows"] == 100
    assert summary["attendance_rows"] == 20
    assert summary["issues_logged"] == 12

    merged = pd.read_csv(BASE_DIR / "data" / "processed" / "student_performance_merged.csv")
    marks = pd.read_csv(BASE_DIR / "data" / "processed" / "cleaned_marks.csv")
    att = pd.read_csv(BASE_DIR / "data" / "processed" / "cleaned_attendance.csv")
    subj = pd.read_csv(BASE_DIR / "data" / "processed" / "subject_summary.csv")

    assert len(merged) == 20
    assert set(merged["student_id"]) == {f"STU{i:03d}" for i in range(1, 21)}
    assert len(subj) == 5
    assert set(subj["subject_code"]) == {"SUB101", "SUB102", "SUB103", "SUB104", "SUB105"}
    assert len(marks) == 100
    assert len(att) == 20
    assert not marks.duplicated(subset=["student_id", "subject_code"]).any()
    assert not att.duplicated(subset=["student_id"]).any()


def test_absent_missing_and_invalid_marks_handling():
    marks = pd.read_csv(BASE_DIR / "data" / "processed" / "cleaned_marks.csv")
    merged = pd.read_csv(BASE_DIR / "data" / "processed" / "student_performance_merged.csv")
    m_idx = marks.set_index(["student_id", "subject_code"])

    # Absent edge case: STU005 in Physics (SUB103)
    ab_row = m_idx.loc[("STU005", "SUB103")]
    assert ab_row["is_absent_flag"] == "Y"
    assert pd.isna(ab_row["marks_obtained"])
    assert ab_row["effective_marks"] == 0.0
    assert ab_row["subject_grade"] == "AB"
    assert ab_row["subject_status"] == "ABSENT"

    stu5 = merged.set_index("student_id").loc["STU005"]
    assert stu5["result_status"] == "FAIL"
    assert stu5["overall_grade"] == "F"
    assert stu5["absent_subjects"] == 1

    # Missing blank mark imputed: STU014 Chemistry (SUB104) -> 76
    assert m_idx.loc[("STU014", "SUB104"), "marks_obtained"] == 76.0

    # Invalid out-of-range marks imputed: STU018 Math (108 -> 78), STU019 Physics (-6 -> 77)
    assert m_idx.loc[("STU018", "SUB101"), "marks_obtained"] == 78.0
    assert m_idx.loc[("STU019", "SUB103"), "marks_obtained"] == 77.0

    # Whitespace ID & score cleaned: STU003 CS (SUB102) -> 82
    assert m_idx.loc[("STU003", "SUB102"), "marks_obtained"] == 82.0

    # All non-absent marks strictly in [0, 100]
    present = marks[marks["is_absent_flag"] == "N"]
    assert present["marks_obtained"].notna().all()
    assert ((present["marks_obtained"] >= 0) & (present["marks_obtained"] <= 100)).all()


def test_attendance_cleaning_and_low_threshold():
    att = pd.read_csv(BASE_DIR / "data" / "processed" / "cleaned_attendance.csv")
    assert ((att["attendance_pct"] >= 0) & (att["attendance_pct"] <= 100)).all()
    assert (att["classes_attended"] <= att["classes_held"]).all()

    by_id = att.set_index("student_id")
    assert by_id.loc["STU003", "attendance_pct"] == 72.0
    assert by_id.loc["STU009", "attendance_pct"] == 83.0
    assert by_id.loc["STU012", "attendance_pct"] == 71.0
    assert by_id.loc["STU015", "attendance_pct"] == 86.0
    assert by_id.loc["STU018", "classes_attended"] == 160

    low_att = att[att["attendance_pct"] < 75.0]
    assert len(low_att) == 6
    assert set(low_att["student_id"]) == {"STU003", "STU008", "STU010", "STU012", "STU016", "STU020"}
    assert (low_att["attendance_status"] == "LOW_ATTENDANCE").all()


def test_tied_ranks_handling():
    merged = pd.read_csv(BASE_DIR / "data" / "processed" / "student_performance_merged.csv").set_index("student_id")

    # Rank #1 TIED: STU001 & STU007 (465 total)
    assert merged.loc["STU001", "total_marks"] == 465.0
    assert merged.loc["STU007", "total_marks"] == 465.0
    assert merged.loc["STU001", "class_rank"] == 1
    assert merged.loc["STU007", "class_rank"] == 1
    assert merged.loc["STU001", "dense_class_rank"] == 1
    assert merged.loc["STU007", "dense_class_rank"] == 1

    # Rank #3 comp / #2 dense TIED: STU004 & STU013 (450 total)
    assert merged.loc["STU004", "class_rank"] == 3
    assert merged.loc["STU013", "class_rank"] == 3
    assert merged.loc["STU004", "dense_class_rank"] == 2
    assert merged.loc["STU013", "dense_class_rank"] == 2

    # Rank #5 comp / #3 dense TIED: STU002 & STU011 (440 total)
    assert merged.loc["STU002", "class_rank"] == 5
    assert merged.loc["STU011", "class_rank"] == 5
    assert merged.loc["STU002", "dense_class_rank"] == 3
    assert merged.loc["STU011", "dense_class_rank"] == 3


def test_sqlite_seed_and_analytical_sql_parity():
    """Execute 02_seed_data.sql in SQLite and verify analytical SQL parity with Python CSVs."""
    conn = sqlite3.connect(":memory:")
    conn.executescript("""
        PRAGMA foreign_keys = ON;
        CREATE TABLE students (
            student_id TEXT PRIMARY KEY,
            full_name TEXT NOT NULL,
            section TEXT NOT NULL,
            gender TEXT CHECK (gender IN ('Male', 'Female', 'Other')),
            email TEXT UNIQUE
        );
        CREATE TABLE subjects (
            subject_code TEXT PRIMARY KEY,
            subject_name TEXT NOT NULL UNIQUE,
            max_marks INTEGER NOT NULL CHECK (max_marks > 0),
            pass_marks INTEGER NOT NULL CHECK (pass_marks >= 0),
            credits INTEGER NOT NULL
        );
        CREATE TABLE student_marks (
            mark_id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
            subject_code TEXT NOT NULL REFERENCES subjects(subject_code) ON DELETE CASCADE,
            marks_obtained REAL CHECK (marks_obtained IS NULL OR (marks_obtained >= 0 AND marks_obtained <= 100)),
            is_absent TEXT NOT NULL DEFAULT 'N' CHECK (is_absent IN ('Y', 'N')),
            UNIQUE (student_id, subject_code),
            CHECK ((is_absent = 'Y' AND marks_obtained IS NULL) OR (is_absent = 'N' AND marks_obtained IS NOT NULL))
        );
        CREATE TABLE attendance (
            attendance_id INTEGER PRIMARY KEY AUTOINCREMENT,
            student_id TEXT NOT NULL UNIQUE REFERENCES students(student_id) ON DELETE CASCADE,
            classes_held INTEGER NOT NULL CHECK (classes_held > 0),
            classes_attended INTEGER NOT NULL CHECK (classes_attended >= 0 AND classes_attended <= classes_held),
            attendance_pct REAL NOT NULL CHECK (attendance_pct >= 0 AND attendance_pct <= 100)
        );
    """)

    seed_sql = (BASE_DIR / "sql" / "02_seed_data.sql").read_text(encoding="utf-8")
    # SQLite executescript auto-commits unless a transaction is explicitly begun
    conn.executescript("BEGIN;\n" + seed_sql)

    # Verify foreign-key and CHECK constraints reject invalid records
    for bad_sql in [
        "INSERT INTO student_marks (student_id, subject_code, marks_obtained, is_absent) VALUES ('STU999', 'SUB101', 80, 'N');",
        "INSERT INTO student_marks (student_id, subject_code, marks_obtained, is_absent) VALUES ('STU001', 'SUB101', 105, 'N');",
        "INSERT INTO student_marks (student_id, subject_code, marks_obtained, is_absent) VALUES ('STU002', 'SUB102', 50, 'Y');",
        "INSERT INTO attendance (student_id, classes_held, classes_attended, attendance_pct) VALUES ('STU999', 200, 150, 75.0);",
    ]:
        try:
            conn.execute(bad_sql)
            raise AssertionError(f"Expected constraint failure for: {bad_sql}")
        except sqlite3.IntegrityError:
            pass

    # Verify KPI parity
    kpi = conn.execute("""
        WITH stud_agg AS (
            SELECT
                s.student_id,
                SUM(COALESCE(m.marks_obtained, 0)) AS total_marks,
                AVG(COALESCE(m.marks_obtained, 0)) AS avg_marks,
                SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END) AS abs_cnt,
                SUM(CASE WHEN m.is_absent = 'N' AND m.marks_obtained < 40 THEN 1 ELSE 0 END) AS fail_cnt,
                a.attendance_pct
            FROM students s
            JOIN student_marks m ON s.student_id = m.student_id
            JOIN attendance a ON s.student_id = a.student_id
            GROUP BY s.student_id, a.attendance_pct
        )
        SELECT
            COUNT(*),
            ROUND(AVG(avg_marks), 2),
            SUM(CASE WHEN abs_cnt = 0 AND fail_cnt = 0 THEN 1 ELSE 0 END),
            AVG(attendance_pct),
            SUM(CASE WHEN attendance_pct < 75 THEN 1 ELSE 0 END)
        FROM stud_agg;
    """).fetchone()

    assert kpi[0] == 20
    assert kpi[1] == 74.65
    assert kpi[2] == 17  # 85.0% pass rate
    assert abs(kpi[3] - 82.125) < 1e-9
    assert kpi[4] == 6   # 6 below 75%

    # Verify Topper tied ranks in SQL
    toppers = conn.execute("""
        WITH stud_agg AS (
            SELECT
                s.student_id,
                SUM(COALESCE(m.marks_obtained, 0)) AS total_marks,
                SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END) AS abs_cnt,
                SUM(CASE WHEN m.is_absent = 'N' AND m.marks_obtained < 40 THEN 1 ELSE 0 END) AS fail_cnt
            FROM students s
            JOIN student_marks m ON s.student_id = m.student_id
            GROUP BY s.student_id
        ),
        ranked AS (
            SELECT
                student_id,
                total_marks,
                RANK() OVER (ORDER BY total_marks DESC) AS comp_rnk,
                DENSE_RANK() OVER (ORDER BY total_marks DESC) AS dense_rnk
            FROM stud_agg
            WHERE abs_cnt = 0 AND fail_cnt = 0
        )
        SELECT student_id, total_marks, comp_rnk, dense_rnk
        FROM ranked
        WHERE dense_rnk <= 2
        ORDER BY dense_rnk, student_id;
    """).fetchall()

    assert toppers == [
        ("STU001", 465.0, 1, 1),
        ("STU007", 465.0, 1, 1),
        ("STU004", 450.0, 3, 2),
        ("STU013", 450.0, 3, 2),
    ]

    # Verify Subject-wise performance parity
    subj_rows = conn.execute("""
        SELECT
            sub.subject_code,
            ROUND(AVG(m.marks_obtained), 2) AS avg_present,
            ROUND(AVG(COALESCE(m.marks_obtained, 0)), 2) AS avg_incl_abs,
            SUM(CASE WHEN m.is_absent = 'Y' THEN 1 ELSE 0 END) AS abs_cnt
        FROM subjects sub
        JOIN student_marks m ON sub.subject_code = m.subject_code
        GROUP BY sub.subject_code
        ORDER BY sub.subject_code;
    """).fetchall()
    subj_csv = pd.read_csv(BASE_DIR / "data" / "processed" / "subject_summary.csv").sort_values("subject_code")
    for (code, avg_p, avg_a, abs_c), (_, row) in zip(subj_rows, subj_csv.iterrows()):
        assert code == row["subject_code"]
        assert avg_p == row["avg_marks_present_only"]
        assert avg_a == row["avg_marks_incl_absent"]
        assert abs_c == row["absent_count"]

    conn.close()


def test_power_bi_and_dashboard_artifacts_consistency():
    # Verify Power Query M columns match all 24 columns in student_performance_merged.csv
    merged = pd.read_csv(BASE_DIR / "data" / "processed" / "student_performance_merged.csv")
    pq_text = (BASE_DIR / "powerbi" / "power_query_m.pq").read_text(encoding="utf-8")
    pq_cols = re.findall(r'\{"([^"]+)",\s*(?:type\s+\w+|Int64\.Type)\}', pq_text)
    assert set(pq_cols) == set(merged.columns)
    assert "Columns=20" not in pq_text

    # Verify Oracle PL/SQL rank fix (no attendance tie-break inside RANK())
    plsql_text = (BASE_DIR / "sql" / "03_plsql_grade_assignment.sql").read_text(encoding="utf-8")
    assert "ORDER BY total_marks DESC, attendance_pct DESC" not in plsql_text

    # Verify dashboard/data.js parity
    data_js = (BASE_DIR / "dashboard" / "data.js").read_text(encoding="utf-8")
    prefix = "window.DASHBOARD_DATA = "
    payload = json.loads(data_js[data_js.index(prefix) + len(prefix) :].rstrip(";\n "))
    assert payload["metadata"]["total_students"] == 20
    assert len(payload["students"]) == 20
    assert len(payload["marks"]) == 100
    assert len(payload["subject_summary"]) == 5
