# Student Performance & Attendance Insights Summary

Computed directly from `data/processed/student_performance_merged.csv`.

## 1. Executive KPI Snapshot

- **Total Students Evaluated:** 20
- **Cohort Average Marks:** 74.65%
- **Overall Pass Rate:** 85.0% (17 Passed / 3 Failed)
- **Cohort Average Attendance:** 82.12%
- **Students Below 75% Attendance Threshold:** 6 (30.0%)
- **Attendance vs. Average Marks Correlation ($r$):** 0.841

## 2. Toppers & Tied Rank Analysis

Using `DENSE_RANK()` / `RANK()` on total marks across passed students:

| Rank | Tie Status | Student ID | Name | Section | Total Marks | Average | Grade | Attendance |
|---:|---|---|---|---|---:|---:|:---:|---:|
| #1 | TIED | STU001 | Aarav Sharma | XII-A | 465/500 | 93.00% | A+ | 96.0% |
| #1 | TIED | STU007 | Diya Patel | XII-A | 465/500 | 93.00% | A+ | 95.5% |
| #2 | TIED | STU004 | Priya Nair | XII-A | 450/500 | 90.00% | A+ | 94.0% |
| #2 | TIED | STU013 | Tanvi Deshmukh | XII-B | 450/500 | 90.00% | A+ | 93.5% |
| #3 | TIED | STU002 | Ananya Iyer | XII-A | 440/500 | 88.00% | A | 92.5% |
| #3 | TIED | STU011 | Ishita Banerjee | XII-B | 440/500 | 88.00% | A | 91.0% |

## 3. Subject-Wise Performance

- **Highest-Scoring Subject:** Computer Science (Present Avg: 78.65%, Pass Rate: 100.0%)
- **Most Challenging Subject:** Chemistry (Present Avg: 71.85%, Pass Rate: 95.0%)

| Code | Subject | Avg (Present) | Avg (Incl. Absent) | Min | Max | Pass % | Absent | Fail |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| SUB101 | Mathematics | 75.45 | 75.45 | 42 | 95 | 100.0% | 0 | 0 |
| SUB102 | Computer Science | 78.65 | 78.65 | 46 | 96 | 100.0% | 0 | 0 |
| SUB103 | Physics | 73.05 | 69.40 | 38 | 93 | 90.0% | 1 | 1 |
| SUB104 | Chemistry | 71.85 | 71.85 | 36 | 91 | 95.0% | 0 | 1 |
| SUB105 | English | 77.90 | 77.90 | 48 | 94 | 100.0% | 0 | 0 |

## 4. Attendance Below 75% & Edge-Case Highlights

| Student ID | Name | Section | Attendance | Shortfall | Avg Marks | Result |
|---|---|---|---:|---:|---:|---|
| STU016 | Karanjit Singh | XII-B | 59.5% | -15.5% | 43.00% | FAIL (F) |
| STU008 | Vikramaditya Rao | XII-A | 64.0% | -11.0% | 46.60% | FAIL (F) |
| STU010 | Arjun Malhotra | XII-A | 69.5% | -5.5% | 84.00% | PASS (A) |
| STU012 | Siddharth Gupta | XII-B | 71.0% | -4.0% | 56.00% | PASS (C) |
| STU003 | Rohan Verma | XII-A | 72.0% | -3.0% | 78.00% | PASS (B+) |
| STU020 | Harshvardhan Joshi | XII-B | 73.5% | -1.5% | 58.00% | PASS (C) |

### Key Actionable Findings

1. **High-Marks / Low-Attendance Risk:** Arjun Malhotra (84.0% marks, 69.5% att.), Rohan Verma (78.0% marks, 72.0% att.) achieved strong academic marks yet fell below the mandatory 75% attendance eligibility bar, requiring immediate mentor counseling.
2. **Strong Positive Attendance-Score Relationship:** Students with >= 85% attendance consistently cluster in the A/A+ grade band, while all subject failures (<40 marks) occurred among students below 65% attendance.
3. **Absentee Impact:** `STU005` (Kabir Mehta) was absent (`AB`) in Physics, resulting in an automatic overall `FAIL` (`F`) despite scoring 58-70 in the remaining four subjects.
