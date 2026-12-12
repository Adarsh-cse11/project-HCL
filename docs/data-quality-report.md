# Data Quality Report

Generated automatically by `python/clean_and_merge.py` using Pandas.

## 1. Record Volume & Deduplication Summary

| Dataset | Raw Rows | Cleaned Rows | Rows Removed / Merged |
|---|---:|---:|---:|
| `students_raw.csv` | 20 | 20 | 0 |
| `marks_raw.csv` | 101 | 100 | 1 |
| `attendance_raw.csv` | 21 | 20 | 1 |

## 2. Anomaly Breakdown by Category

| Issue Category | Count | Remediation Rule |
|---|---:|---|
| Out-of-Range Attendance (<0 or >100) | 2 | Recomputed from `classes_attended / classes_held * 100` |
| Out-of-Range Mark | 2 | Nulled invalid `<0` or `>100` score and imputed with subject median |
| Attended > Held Classes | 1 | Reconciled `classes_attended` from valid percentage and `classes_held` |
| Duplicate Attendance Row | 1 | Dropped duplicate `student_id` row |
| Duplicate Record | 1 | Dropped duplicate `(student_id, subject_code)` row |
| Exam Absent (AB) | 1 | Marked `is_absent = 'Y'`, `subject_grade = 'AB'`, `subject_status = 'ABSENT'`, `0` in aggregate total |
| Missing / Non-Numeric Attendance | 1 | Recomputed from `classes_attended / classes_held * 100` |
| Missing Mark | 1 | Imputed blank non-absent mark with subject median |
| Percentage Symbol in Numeric Field | 1 | Stripped `%` suffix and parsed float |
| Whitespace Formatting | 1 | Trimmed whitespace and uppercased IDs (`STUxxx`) |

## 3. Itemized Cleaning Audit Log

| Dataset | Record Key | Issue Type | Raw Value | Cleaned Value | Action Taken |
|---|---|---|---|---|---|
| `marks_raw.csv` | `STU003 / SUB102` | Whitespace Formatting | `' 82 '` | `82` | Trimmed leading/trailing whitespace and normalized ID casing |
| `marks_raw.csv` | `STU001 / SUB101` | Duplicate Record | `95` | `Removed` | Removed duplicate (student_id, subject_code) entry |
| `marks_raw.csv` | `STU005 / SUB103` | Exam Absent (AB) | `AB` | `NULL (0 in aggregate)` | Flagged is_absent='Y', subject_grade='AB', subject_status='ABSENT' |
| `marks_raw.csv` | `STU018 / SUB101` | Out-of-Range Mark | `108` | `78` | Invalid mark (<0 or >100) nulled prior to subject-median imputation -> imputed 78 |
| `marks_raw.csv` | `STU019 / SUB103` | Out-of-Range Mark | `-6` | `77` | Invalid mark (<0 or >100) nulled prior to subject-median imputation -> imputed 77 |
| `marks_raw.csv` | `STU014 / SUB104` | Missing Mark | `<blank>` | `76` | Missing non-absent mark queued for subject-median imputation -> imputed 76 |
| `attendance_raw.csv` | `STU004` | Duplicate Attendance Row | `94.0` | `Removed` | Removed duplicate student attendance entry |
| `attendance_raw.csv` | `STU003` | Percentage Symbol in Numeric Field | `72.0%` | `72.0` | Stripped '%' character and converted to float |
| `attendance_raw.csv` | `STU018` | Attended > Held Classes | `215/200` | `160/200` | Reconciled classes_attended using valid attendance_pct and classes_held |
| `attendance_raw.csv` | `STU009` | Out-of-Range Attendance (<0 or >100) | `112.5` | `83.00%` | Recomputed from classes_attended/classes_held (166/200) |
| `attendance_raw.csv` | `STU012` | Out-of-Range Attendance (<0 or >100) | `-7.5` | `71.00%` | Recomputed from classes_attended/classes_held (142/200) |
| `attendance_raw.csv` | `STU015` | Missing / Non-Numeric Attendance | `N/A` | `86.00%` | Recomputed from classes_attended/classes_held (172/200) |
