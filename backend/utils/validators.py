"""
Server-side validation for student payloads.

The frontend also validates (see frontend/js/validation.js), but the
backend never trusts the client - every field is re-validated here before
touching the database.
"""

import re
from datetime import datetime

from config import DEPARTMENTS, STATUS_OPTIONS, GENDER_OPTIONS

EMAIL_REGEX = re.compile(r"^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$")
PHONE_REGEX = re.compile(r"^[6-9]\d{9}$")  # 10-digit Indian mobile format


class ValidationError(Exception):
    """Raised when a payload fails validation. Carries a dict of field errors."""

    def __init__(self, errors):
        self.errors = errors
        super().__init__(str(errors))


def _require(errors, payload, field, label=None):
    label = label or field
    value = payload.get(field)
    if value is None or (isinstance(value, str) and not value.strip()):
        errors[field] = f"{label} is required."
    return value


def validate_student_payload(payload, db, Student, is_update=False, current_id=None):
    """
    Validates a student create/update payload.
    Returns a cleaned dict of values on success, raises ValidationError otherwise.
    """
    errors = {}
    cleaned = {}

    # ---- Required text fields ----
    for field, label in [
        ("full_name", "Full name"),
        ("student_id", "Student ID"),
        ("roll_number", "Roll number"),
        ("department", "Department"),
        ("gender", "Gender"),
        ("dob", "Date of birth"),
        ("phone", "Phone"),
        ("email", "Email"),
        ("parent_name", "Parent name"),
        ("parent_phone", "Parent phone"),
        ("address", "Address"),
        ("status", "Status"),
    ]:
        value = _require(errors, payload, field, label)
        if value is not None:
            cleaned[field] = value.strip() if isinstance(value, str) else value

    # ---- University / year / semester (numeric requireds) ----
    university_id = payload.get("university_id")
    if university_id in (None, "", "null"):
        errors["university_id"] = "University is required."
    else:
        try:
            cleaned["university_id"] = int(university_id)
        except (ValueError, TypeError):
            errors["university_id"] = "University is invalid."

    year = payload.get("year")
    if year in (None, "", "null"):
        errors["year"] = "Year is required."
    else:
        try:
            year_int = int(year)
            if year_int not in (1, 2, 3, 4):
                errors["year"] = "Year must be between 1 and 4."
            else:
                cleaned["year"] = year_int
        except (ValueError, TypeError):
            errors["year"] = "Year is invalid."

    semester = payload.get("semester")
    if semester in (None, "", "null"):
        errors["semester"] = "Semester is required."
    else:
        try:
            sem_int = int(semester)
            if sem_int not in range(1, 9):
                errors["semester"] = "Semester must be between 1 and 8."
            else:
                cleaned["semester"] = sem_int
        except (ValueError, TypeError):
            errors["semester"] = "Semester is invalid."

    # ---- Department / status / gender must be in the allowed set ----
    if "department" in cleaned and cleaned["department"] not in DEPARTMENTS:
        errors["department"] = "Unknown department."
    if "status" in cleaned and cleaned["status"] not in STATUS_OPTIONS:
        errors["status"] = "Unknown status."
    if "gender" in cleaned and cleaned["gender"] not in GENDER_OPTIONS:
        errors["gender"] = "Unknown gender."

    # ---- Date of birth ----
    if "dob" in cleaned:
        try:
            cleaned["dob"] = datetime.strptime(cleaned["dob"], "%Y-%m-%d").date()
        except ValueError:
            errors["dob"] = "Date of birth must be in YYYY-MM-DD format."

    # ---- Email format ----
    if "email" in cleaned and not EMAIL_REGEX.match(cleaned["email"]):
        errors["email"] = "Email format is invalid."

    # ---- Phone formats ----
    if "phone" in cleaned and not PHONE_REGEX.match(cleaned["phone"]):
        errors["phone"] = "Phone must be a valid 10-digit Indian mobile number."
    if "parent_phone" in cleaned and not PHONE_REGEX.match(cleaned["parent_phone"]):
        errors["parent_phone"] = "Parent phone must be a valid 10-digit Indian mobile number."

    # ---- Attendance (0-100) ----
    attendance = payload.get("attendance")
    if attendance in (None, ""):
        errors["attendance"] = "Attendance is required."
    else:
        try:
            att = float(attendance)
            if att < 0 or att > 100:
                errors["attendance"] = "Attendance must be between 0 and 100."
            else:
                cleaned["attendance"] = att
        except (ValueError, TypeError):
            errors["attendance"] = "Attendance must be a number."

    # ---- Marks Module (Internal 1, Internal 2, Assignments, Mid, Lab, Final Exam) ----
    # Auto-calculate GPA / CGPA if marks are provided
    marks_provided = any(payload.get(f) is not None for f in ["internal_1", "internal_2", "assignments", "mid", "lab", "final_exam"])

    marks_data = {}
    for field, limit in [
        ("internal_1", 30.0),
        ("internal_2", 30.0),
        ("assignments", 10.0),
        ("mid", 30.0),
        ("lab", 50.0),
        ("final_exam", 100.0),
    ]:
        val_raw = payload.get(field)
        if val_raw in (None, ""):
            marks_data[field] = 0.0
        else:
            try:
                val = float(val_raw)
                if val < 0 or val > limit:
                    errors[field] = f"{field.replace('_', ' ').title()} must be between 0 and {limit}."
                else:
                    marks_data[field] = val
            except (ValueError, TypeError):
                errors[field] = f"{field.replace('_', ' ').title()} must be a valid number."

    if not errors:
        for f, v in marks_data.items():
            cleaned[f] = v

    # Calculate GPA
    if marks_provided and not errors:
        total_obtained = sum(marks_data.values())
        calculated_gpa = round(total_obtained / 25.0, 2)  # Capped at 10.0 because max total is 250
        cleaned["gpa"] = calculated_gpa
        cleaned["cgpa"] = calculated_gpa
    else:
        # Backward compatibility for payloads with cgpa only
        cgpa = payload.get("cgpa")
        if cgpa in (None, ""):
            errors["cgpa"] = "CGPA is required."
        else:
            try:
                cg = float(cgpa)
                if cg < 0 or cg > 10:
                    errors["cgpa"] = "CGPA must be between 0 and 10."
                else:
                    cleaned["cgpa"] = cg
                    cleaned["gpa"] = cg
            except (ValueError, TypeError):
                errors["cgpa"] = "CGPA must be a number."

    # ---- Uniqueness checks (student_id, roll_number, email) ----
    if "student_id" in cleaned:
        query = Student.query.filter(Student.student_id == cleaned["student_id"])
        if is_update:
            query = query.filter(Student.id != current_id)
        if query.first():
            errors["student_id"] = "This Student ID is already in use."

    if "roll_number" in cleaned:
        query = Student.query.filter(Student.roll_number == cleaned["roll_number"])
        if is_update:
            query = query.filter(Student.id != current_id)
        if query.first():
            errors["roll_number"] = "This Roll Number is already in use."

    if "email" in cleaned:
        query = Student.query.filter(Student.email == cleaned["email"])
        if is_update:
            query = query.filter(Student.id != current_id)
        if query.first():
            errors["email"] = "This Email is already registered."

    if errors:
        raise ValidationError(errors)

    return cleaned


def allowed_photo_file(filename, allowed_extensions):
    return (
        "." in filename
        and filename.rsplit(".", 1)[1].lower() in allowed_extensions
    )
