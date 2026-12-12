"""
generate_raw_data.py
Generates realistic raw CSV datasets for 20 students across 5 subjects
with intentional data-quality anomalies (absent marks, missing values,
out-of-range marks/attendance, percentage strings, whitespace, duplicates,
low attendance < 75%, and tied student ranks) to test the cleaning pipeline.
"""

from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent.parent
RAW_DIR = BASE_DIR / "data" / "raw"


def build_raw_datasets() -> None:
    """Create students_raw.csv, subjects.csv, marks_raw.csv, and attendance_raw.csv."""
    RAW_DIR.mkdir(parents=True, exist_ok=True)

    subjects = [
        {"subject_code": "SUB101", "subject_name": "Mathematics", "max_marks": 100, "pass_marks": 40, "credits": 4},
        {"subject_code": "SUB102", "subject_name": "Computer Science", "max_marks": 100, "pass_marks": 40, "credits": 4},
        {"subject_code": "SUB103", "subject_name": "Physics", "max_marks": 100, "pass_marks": 40, "credits": 4},
        {"subject_code": "SUB104", "subject_name": "Chemistry", "max_marks": 100, "pass_marks": 40, "credits": 4},
        {"subject_code": "SUB105", "subject_name": "English", "max_marks": 100, "pass_marks": 40, "credits": 4},
    ]

    students = [
        {"student_id": "STU001", "full_name": "Aarav Sharma", "section": "XII-A", "gender": "Male", "email": "aarav.sharma@pratibhaniketan.edu.in"},
        {"student_id": "STU002", "full_name": "Ananya Iyer", "section": "XII-A", "gender": "Female", "email": "ananya.iyer@pratibhaniketan.edu.in"},
        {"student_id": "STU003", "full_name": "Rohan Verma", "section": "XII-A", "gender": "Male", "email": "rohan.verma@pratibhaniketan.edu.in"},
        {"student_id": "STU004", "full_name": "Priya Nair", "section": "XII-A", "gender": "Female", "email": "priya.nair@pratibhaniketan.edu.in"},
        {"student_id": "STU005", "full_name": "Kabir Mehta", "section": "XII-A", "gender": "Male", "email": "kabir.mehta@pratibhaniketan.edu.in"},
        {"student_id": "STU006", "full_name": "Sneha Kulkarni", "section": "XII-A", "gender": "Female", "email": "sneha.kulkarni@pratibhaniketan.edu.in"},
        {"student_id": "STU007", "full_name": "Diya Patel", "section": "XII-A", "gender": "Female", "email": "diya.patel@pratibhaniketan.edu.in"},
        {"student_id": "STU008", "full_name": "Vikramaditya Rao", "section": "XII-A", "gender": "Male", "email": "vikram.rao@pratibhaniketan.edu.in"},
        {"student_id": "STU009", "full_name": "Meera Joshi", "section": "XII-A", "gender": "Female", "email": "meera.joshi@pratibhaniketan.edu.in"},
        {"student_id": "STU010", "full_name": "Arjun Malhotra", "section": "XII-A", "gender": "Male", "email": "arjun.malhotra@pratibhaniketan.edu.in"},
        {"student_id": "STU011", "full_name": "Ishita Banerjee", "section": "XII-B", "gender": "Female", "email": "ishita.banerjee@pratibhaniketan.edu.in"},
        {"student_id": "STU012", "full_name": "Siddharth Gupta", "section": "XII-B", "gender": "Male", "email": "siddharth.gupta@pratibhaniketan.edu.in"},
        {"student_id": "STU013", "full_name": "Tanvi Deshmukh", "section": "XII-B", "gender": "Female", "email": "tanvi.deshmukh@pratibhaniketan.edu.in"},
        {"student_id": "STU014", "full_name": "Aditya Tiwari", "section": "XII-B", "gender": "Male", "email": "aditya.tiwari@pratibhaniketan.edu.in"},
        {"student_id": "STU015", "full_name": "Neha Chawla", "section": "XII-B", "gender": "Female", "email": "neha.chawla@pratibhaniketan.edu.in"},
        {"student_id": "STU016", "full_name": "Karanjit Singh", "section": "XII-B", "gender": "Male", "email": "karanjit.singh@pratibhaniketan.edu.in"},
        {"student_id": "STU017", "full_name": "Riya Sen", "section": "XII-B", "gender": "Female", "email": "riya.sen@pratibhaniketan.edu.in"},
        {"student_id": "STU018", "full_name": "Devansh Mishra", "section": "XII-B", "gender": "Male", "email": "devansh.mishra@pratibhaniketan.edu.in"},
        {"student_id": "STU019", "full_name": "Pooja Reddy", "section": "XII-B", "gender": "Female", "email": "pooja.reddy@pratibhaniketan.edu.in"},
        {"student_id": "STU020", "full_name": "Harshvardhan Joshi", "section": "XII-B", "gender": "Male", "email": "harsh.joshi@pratibhaniketan.edu.in"},
    ]

    # Subject marks per student [Math, CS, Physics, Chemistry, English]
    # Intentional raw anomalies:
    # - STU003: whitespace around ID and mark (" stu003 ", " 82 ")
    # - STU005: "AB" (Absent in Physics)
    # - STU014: "" (Missing/blank mark in Chemistry -> imputed in cleaning)
    # - STU018: "108" (Out-of-range >100 in Math -> cleaned/imputed)
    # - STU019: "-6" (Negative invalid mark in Physics -> cleaned/imputed)
    # - STU001: duplicate row for SUB101
    raw_marks_matrix = {
        "STU001": ["95", "96", "92", "90", "92"],
        "STU002": ["88", "91", "84", "86", "91"],
        " stu003 ": ["78", " 82 ", "75", "72", "83"],
        "STU004": ["91", "94", "89", "88", "88"],
        "STU005": ["62", "68", "AB", "58", "70"],
        "STU006": ["84", "86", "80", "82", "88"],
        "STU007": ["94", "95", "93", "91", "92"],
        "STU008": ["48", "52", "42", "36", "55"],
        "STU009": ["74", "79", "71", "69", "82"],
        "STU010": ["86", "89", "82", "81", "82"],
        "STU011": ["89", "92", "87", "85", "87"],
        "STU012": ["55", "61", "49", "53", "62"],
        "STU013": ["92", "90", "88", "86", "94"],
        "STU014": ["66", "72", "64", "", "71"],
        "STU015": ["77", "81", "74", "76", "77"],
        "STU016": ["42", "46", "38", "41", "48"],
        "STU017": ["81", "85", "79", "77", "83"],
        "STU018": ["108", "76", "70", "68", "74"],
        "STU019": ["71", "75", "-6", "70", "76"],
        "STU020": ["58", "63", "54", "52", "63"],
    }

    subject_codes = [s["subject_code"] for s in subjects]
    marks_rows = []
    for raw_sid, scores in raw_marks_matrix.items():
        for code, score in zip(subject_codes, scores):
            marks_rows.append({
                "student_id": raw_sid,
                "subject_code": code,
                "marks_obtained": score,
            })
    # Add 1 intentional duplicate mark record
    marks_rows.append({"student_id": "STU001", "subject_code": "SUB101", "marks_obtained": "95"})

    # Attendance raw records with intentional anomalies:
    # - STU003: "72.0%" string with % sign (< 75% threshold)
    # - STU009: "112.5" (>100 invalid percentage; classes_attended=166/200 -> 83.0%)
    # - STU012: "-7.5" (negative invalid percentage; classes_attended=142/200 -> 71.0%)
    # - STU015: "N/A" (missing percentage; classes_attended=172/200 -> 86.0%)
    # - STU018: "80.0" while classes_attended="215" (> classes_held=200 invalid count -> clamped/reconciled)
    # - STU004: duplicate row
    attendance_rows = [
        {"student_id": "STU001", "classes_held": 200, "classes_attended": 192, "attendance_pct": "96.0"},
        {"student_id": "STU002", "classes_held": 200, "classes_attended": 185, "attendance_pct": "92.5"},
        {"student_id": " stu003 ", "classes_held": 200, "classes_attended": 144, "attendance_pct": "72.0%"},
        {"student_id": "STU004", "classes_held": 200, "classes_attended": 188, "attendance_pct": "94.0"},
        {"student_id": "STU004", "classes_held": 200, "classes_attended": 188, "attendance_pct": "94.0"},
        {"student_id": "STU005", "classes_held": 200, "classes_attended": 157, "attendance_pct": "78.5"},
        {"student_id": "STU006", "classes_held": 200, "classes_attended": 178, "attendance_pct": "89.0"},
        {"student_id": "STU007", "classes_held": 200, "classes_attended": 191, "attendance_pct": "95.5"},
        {"student_id": "STU008", "classes_held": 200, "classes_attended": 128, "attendance_pct": "64.0"},
        {"student_id": "STU009", "classes_held": 200, "classes_attended": 166, "attendance_pct": "112.5"},
        {"student_id": "STU010", "classes_held": 200, "classes_attended": 139, "attendance_pct": "69.5"},
        {"student_id": "STU011", "classes_held": 200, "classes_attended": 182, "attendance_pct": "91.0"},
        {"student_id": "STU012", "classes_held": 200, "classes_attended": 142, "attendance_pct": "-7.5"},
        {"student_id": "STU013", "classes_held": 200, "classes_attended": 187, "attendance_pct": "93.5"},
        {"student_id": "STU014", "classes_held": 200, "classes_attended": 163, "attendance_pct": "81.5"},
        {"student_id": "STU015", "classes_held": 200, "classes_attended": 172, "attendance_pct": "N/A"},
        {"student_id": "STU016", "classes_held": 200, "classes_attended": 119, "attendance_pct": "59.5"},
        {"student_id": "STU017", "classes_held": 200, "classes_attended": 176, "attendance_pct": "88.0"},
        {"student_id": "STU018", "classes_held": 200, "classes_attended": 215, "attendance_pct": "80.0"},
        {"student_id": "STU019", "classes_held": 200, "classes_attended": 169, "attendance_pct": "84.5"},
        {"student_id": "STU020", "classes_held": 200, "classes_attended": 147, "attendance_pct": "73.5"},
    ]

    pd.DataFrame(students).to_csv(RAW_DIR / "students_raw.csv", index=False)
    pd.DataFrame(subjects).to_csv(RAW_DIR / "subjects.csv", index=False)
    pd.DataFrame(marks_rows).to_csv(RAW_DIR / "marks_raw.csv", index=False)
    pd.DataFrame(attendance_rows).to_csv(RAW_DIR / "attendance_raw.csv", index=False)

    print(f"Generated raw datasets in: {RAW_DIR}")
    print(f" - students_raw.csv   : {len(students)} rows")
    print(f" - subjects.csv       : {len(subjects)} rows")
    print(f" - marks_raw.csv      : {len(marks_rows)} rows (includes anomalies & duplicate)")
    print(f" - attendance_raw.csv : {len(attendance_rows)} rows (includes anomalies & duplicate)")


if __name__ == "__main__":
    build_raw_datasets()
