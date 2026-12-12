# Final End-to-End Test Report

**Project:** Student Performance & Attendance Dashboard (`student-performance-dashboard`)  
**Test Execution Date:** 2026-12-08  
**Environment:** Windows (Python 3.13.2, Pandas 3.1.2, Pytest 9.2.0, SQLite 3.45.3, Chromium Headless Browser)  
**Unavailable External Engines:** Oracle Database (`sqlplus` / Oracle service not installed), Microsoft Power BI Desktop (`PBIDesktop` not installed)

---

## 1. Executive Summary

| Component | Test Method Executed | Result | Notes |
|---|---|---|---|
| **Python ETL & Data Cleaning** | Direct execution (`generate_raw_data.py`, `clean_and_merge.py`) + `pytest` | **PASS (100%)** | 20 students, 5 subjects, 12 raw anomalies cleaned & audited |
| **Pytest Automated Suite** | `pytest -v tests/test_pipeline.py` | **PASS (6/6)** | Executed after final edit; verifies ETL, edge cases, SQLite parity, M & SQL checks |
| **Oracle SQL / PL/SQL** | Seed + analytical SQL parity tested via SQLite 3.45.3; static audit of PL/SQL | **PARTIAL / NOT RUN ON ORACLE** | SQLite parity passed; Oracle DDL, `sp_assign_grades_and_ranks`, `fn_get_letter_grade`, and `MERGE` **not executed** (no Oracle DB installed) |
| **Web Dashboard (Desktop & Mobile)** | Live browser QA (`http://127.0.0.1:8766`) at `1280x800` & `390x844` | **PASS (100%)** | 0 console/network errors; 4 UI/mobile bugs found & fixed during QA and re-verified |
| **Power BI Artifacts** | Static syntax/column audit of `dax_measures.dax` & `power_query_m.pq` | **PARTIAL (No `.pbix`)** | Column-count bug in `power_query_m.pq` fixed; no `.pbix` binary exists & Power BI Desktop is not installed |

---

## 2. Detailed Test Cases

### A. Python Data Generation, Cleaning & Edge Cases

| ID | Test Case | Expected Result | Actual Observed Result | Status |
|---|---|---|---|---|
| **PY-01** | Generate raw datasets (`python/generate_raw_data.py`) | 20 students, 5 subjects, 101 raw marks rows (incl. duplicate & anomalies), 21 raw attendance rows | Generated `students_raw.csv` (20), `subjects.csv` (5), `marks_raw.csv` (101), `attendance_raw.csv` (21) | **PASS** |
| **PY-02** | Clean & merge datasets (`python/clean_and_merge.py`) | 100 deduplicated mark rows, 20 attendance rows, 20 merged rows, 12 logged anomalies | `students: 20`, `marks_rows: 100`, `attendance_rows: 20`, `issues_logged: 12` | **PASS** |
| **PY-03** | Absent mark edge case (`STU005` / `SUB103` = `AB`) | `is_absent_flag='Y'`, `marks_obtained=NaN`, `effective_marks=0.0`, `subject_grade='AB'`, overall `FAIL (F)` | Verified exact match in `cleaned_marks.csv` and `student_performance_merged.csv` | **PASS** |
| **PY-04** | Missing & out-of-range marks (`STU014`, `STU018`, `STU019`) | Blank (`STU014`/`SUB104`) and invalid (`108`, `-6`) imputed via subject median; all present scores in `[0, 100]` | Imputed `STU014/SUB104 -> 76`, `STU018/SUB101 -> 78`, `STU019/SUB103 -> 77`; all valid `[0, 100]` | **PASS** |
| **PY-05** | Invalid attendance & `< 75%` threshold | `%` stripped (`72.0%`), `112.5`/`-7.5`/`N/A` recomputed from attended/held, `215/200` reconciled to `160/200`, 6 flagged `< 75%` | `STU003=72.0%`, `STU009=83.0%`, `STU012=71.0%`, `STU015=86.0%`, `STU018=160/200`; 6 students flagged `LOW_ATTENDANCE` | **PASS** |
| **PY-06** | Tied student ranks (`STU001`/`STU007`, `STU004`/`STU013`, `STU002`/`STU011`) | Competition rank `1, 1, 3, 3, 5, 5` and dense rank `1, 1, 2, 2, 3, 3` | Verified exact match in `student_performance_merged.csv` | **PASS** |
| **PY-07** | Full Pytest suite (`pytest -v tests/test_pipeline.py`) | All unit & integration assertions pass | **6 passed in < 2s** (verified after final edit) | **PASS** |

### B. SQL & Oracle PL/SQL Testing

| ID | Test Case | Expected Result | Actual Observed Result | Status |
|---|---|---|---|---|
| **SQL-01** | Execute `sql/02_seed_data.sql` + constraint checks in SQLite 3.45.3 | 20 students, 5 subjects, 100 marks, 20 attendance inserted; FK & CHECK constraints reject bad rows | Seeded cleanly inside transaction; all 4 invalid test inserts raised `sqlite3.IntegrityError` | **PASS (SQLite)** |
| **SQL-02** | Analytical SQL parity (KPIs, tied `RANK`/`DENSE_RANK`, subject averages) | Matches Python CSVs (`74.65%` avg marks, `17` pass, `82.125%` avg att, `6` `<75%`, exact subject averages) | Exact numeric parity verified across all queries in `test_sqlite_seed_and_analytical_sql_parity` | **PASS (SQLite)** |
| **SQL-03** | Execute `01_schema.sql`, `03_plsql_grade_assignment.sql`, `04_analytics_queries.sql` on Oracle DB | Tables, PL/SQL `sp_assign_grades_and_ranks`, `fn_get_letter_grade`, `MERGE`, `grade_audit_log`, and queries run on Oracle 19c/21c+ | **Not executed** — Oracle Database / `sqlplus` is not installed in this environment | **NOT EXECUTED (Oracle Unavailable)** |

### C. Web Dashboard UI, Interactive Filters & Mobile Testing

| ID | Test Case | Expected Result | Actual Observed Result | Status |
|---|---|---|---|---|
| **UI-01** | Baseline load (`1280x800`), console & network check | 0 console/page errors, HTTP 200 on all assets, KPIs `20`, `74.65%`, `85.0%`, `82.13%` | 0 console/page errors; 4/4 requests HTTP 200; KPIs exact (`1642.5/20 = 82.125` -> `82.13%` in JS) | **PASS** |
| **UI-02** | Empty search (`nonexistent_xyz`) & `Reset Filters` | `Showing 0 of 20`, KPIs `0` / `0.00%` / `0.0%` / `Adjust filters`, empty table states, Reset restores 20 | Verified all empty-state messages and full restoration on `Reset Filters` | **PASS** |
| **UI-03** | Slicer combinations (`STU010`, `XII-B + <75%`, `FAIL Only`) | `STU010` shows `84.00%` marks & `69.50%` att; `XII-B + <75%` shows 3 students; `FAIL` shows 3 (`STU005`, `STU008`, `STU016`) | Exact filtered counts and KPIs observed for all 3 filter combinations | **PASS** |
| **UI-04** | SVG Chart Cross-Filtering (`SUB102` bar, `A+` grade bar) | Center-clicking `SUB102` filters to Computer Science (`78.65%`, `100.0%`); clicking `A+` filters to 4 students; 2nd click clears | Both cross-filters toggled on and off cleanly on direct center clicks | **PASS** |
| **UI-05** | Student Report Card Modal (`STU001` & `STU005`) | Displays total, average, grade, attendance, rank, and 5-subject breakdown (incl. `AB` for `STU005` Physics) | Modal opened, displayed accurate subject breakdown, and closed cleanly | **PASS** |
| **UI-06** | Matrix Sorting, Audit Tab & Export Filtered CSV | Sorting by `Att %` toggles asc/desc; Audit tab shows 12 fixes + 4 PL/SQL cards; CSV downloads cleanly | All verified; `filtered_student_performance.csv` downloaded with 0 errors | **PASS** |
| **UI-07** | Mobile Responsive Layout (`390x844`) | Single-column KPI stack, zero horizontal page overflow, internal `.table-scroll` scrolling | Confirmed `html/body/main` width `375.20px` inside `390px` viewport, 0 cards exceeding `390px`, internal table scroll working | **PASS** |

### D. Power BI Verification

| ID | Test Case | Expected Result | Actual Observed Result | Status |
|---|---|---|---|---|
| **PBI-01** | Audit `powerbi/power_query_m.pq` against CSV schema | Column list & types match all 24 columns of `student_performance_merged.csv` | **Fixed** `Columns=20` truncation bug and added missing column types; verified by `pytest` | **PASS (Static)** |
| **PBI-02** | Audit `powerbi/dax_measures.dax` | Valid DAX expressions referencing actual CSV/table column names | Verified all 12 measures match `student_performance_merged` and `cleaned_marks` column names | **PASS (Static)** |
| **PBI-03** | Check/test `.pbix` file in Power BI Desktop | Open or create `.pbix` in Power BI Desktop and verify visuals | **No `.pbix` file exists** and Power BI Desktop is not installed on this machine | **NOT EXECUTED (Tool Unavailable)** |

---

## 3. Consistency Check Across Layers

| Metric | Python (`clean_and_merge.py`) | CSV (`student_performance_merged.csv`) | SQL (SQLite Parity Check) | Web Dashboard (`app.js`) |
|---|---|---|---|---|
| Total Students | `20` | `20` | `20` | `20` |
| Cohort Average Marks | `74.65%` | `74.65%` | `74.65%` | `74.65%` |
| Overall Pass Rate | `85.0%` (`17/20`) | `85.0%` (`17/20`) | `85.0%` (`17/20`) | `85.0%` (`17/20`) |
| Cohort Avg Attendance | `82.125%` (`82.12%` round-even) | `82.125%` exact mean | `82.125%` (`82.13%` round-half-up) | `82.13%` (`.toFixed(2)`) |
| Low Attendance (`<75%`) | `6` (`30.0%`) | `6` | `6` | `6` |
| Rank #1 (Tied) | `STU001`, `STU007` (`465`) | `STU001`, `STU007` (`465`) | `STU001`, `STU007` (`465`) | `STU001`, `STU007` (`465/500`) |

---

## 4. Bugs Found & Fixed During Testing

1. **`powerbi/power_query_m.pq` Column Truncation Bug (Critical):** `Csv.Document` had `Columns=20`, which would have dropped the last 4 columns (`Physics Marks`, `class_rank`, `dense_class_rank`, `pass_dense_rank`) of the 24-column CSV and caused a Power Query `TransformColumnTypes` error. **Fixed** by removing `Columns=20`, setting `QuoteStyle=QuoteStyle.Csv`, and explicitly typing all 24 columns.
2. **`sql/03_plsql_grade_assignment.sql` Tied-Rank Mismatch (Major):** `RANK() OVER (ORDER BY total_marks DESC, attendance_pct DESC)` broke score ties by attendance, contradicting `DENSE_RANK()` and Python's `rank(method='min')`. **Fixed** to `RANK() OVER (ORDER BY total_marks DESC)`.
3. **`dashboard/styles.css` Mobile Horizontal Overflow (Major):** Grid `.card` items defaulted to `min-width: auto`, allowing wide tables at `390x844` to expand cards to `608px`. **Fixed** by adding `min-width: 0;` to `.card` so `.table-scroll` scrolls internally.
4. **`dashboard/app.js` SVG Chart Hit-Target Gap & Empty KPI Subtitle (Minor):** Clicking the 4px gap between paired bars in Subject-Wise Performance missed the `<g>` target, and searching for a non-existent student left `"30% cohort requires attendance action"` on the Attendance KPI card. **Fixed** by adding full-slot `<rect fill="transparent">` hit targets and updating `kpiAvgAttSub` to `"Adjust filters"` when `n === 0`.
5. **`dashboard/styles.css` + `app.js` Narrow `Sec` Cell Wrap (Minor):** `XII-A` / `XII-B` wrapped onto two lines in the Low Attendance table. **Fixed** with `.nowrap { white-space: nowrap; }`.
6. **Note on Overlapping Scatter Plot Dots:** `STU001` (`96.0%`, `93.0%`) and `STU007` (`95.5%`, `93.0%`) sit `4.2px` apart on the scatter plot with `r=5.5`, so `STU007` partially overlaps `STU001`'s center. Both students remain directly clickable via the Topper List and Student Marks Matrix.

---

## 5. Remaining Limitations & Manual Steps

1. **Oracle Database Execution:** Run the 4 SQL scripts in order inside Oracle SQL*Plus or SQL Developer connected to Oracle 19c/21c+:
   ```sql
   @sql/01_schema.sql
   @sql/02_seed_data.sql
   @sql/03_plsql_grade_assignment.sql
   @sql/04_analytics_queries.sql
   ```
2. **Power BI Desktop `.pbix` Creation:** Install Power BI Desktop on Windows, load `data/processed/student_performance_merged.csv` (using `powerbi/power_query_m.pq`), `cleaned_marks.csv`, and `subject_summary.csv`, create measures from `powerbi/dax_measures.dax`, build the 4 KPI cards, bar chart, scatter chart, and tables, and save as `powerbi/student_performance_dashboard.pbix`.
