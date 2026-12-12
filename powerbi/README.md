# Power BI Desktop Integration Guide

In addition to the interactive Power BI-style web dashboard (`dashboard/index.html`), this folder provides ready-to-use Power BI Desktop artifacts:

- [`dax_measures.dax`](dax_measures.dax): Ready-to-paste DAX measures (`Total Students`, `Average Marks (%)`, `Pass Rate (%)`, `Low Attendance Students (<75%)`, `Topper Dense Rank`, conditional formatting color measures).
- [`power_query_m.pq`](power_query_m.pq): Power Query M script to import and type-cast `data/processed/student_performance_merged.csv`.

## Connecting Power BI Desktop

1. **Option A — Processed CSVs (Fastest):**
   - Open Power BI Desktop -> **Get Data** -> **Text/CSV** and load `data/processed/student_performance_merged.csv`, `data/processed/cleaned_marks.csv`, and `data/processed/subject_summary.csv`.
   - Or open **Blank Query** -> **Advanced Editor** and paste `powerbi/power_query_m.pq` (updating `ProjectFolder` to your local path).
2. **Option B — Oracle Database:**
   - Execute `sql/01_schema.sql`, `sql/02_seed_data.sql`, and `sql/03_plsql_grade_assignment.sql` in Oracle SQL Developer / SQL*Plus.
   - Open Power BI Desktop -> **Get Data** -> **Oracle database** and import `STUDENTS`, `SUBJECTS`, `STUDENT_MARKS`, `ATTENDANCE`, and `STUDENT_SUMMARY`.
3. **Add Measures:**
   - Create a `_Measures` table and copy the formulas from `powerbi/dax_measures.dax`.
