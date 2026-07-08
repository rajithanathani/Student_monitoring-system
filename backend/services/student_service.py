"""
Business logic for student-related operations: listing (with search /
filter / sort / pagination), CRUD, and CSV export / import.
"""

import csv
import io
from datetime import datetime

from database import db
from models.student import Student
from models.university import University
from utils.validators import validate_student_payload, ValidationError


SORTABLE_COLUMNS = {
    "full_name": Student.full_name,
    "student_id": Student.student_id,
    "roll_number": Student.roll_number,
    "department": Student.department,
    "year": Student.year,
    "semester": Student.semester,
    "attendance": Student.attendance,
    "cgpa": Student.cgpa,
    "status": Student.status,
    "created_at": Student.created_at,
}


def query_students(args):
    """
    Builds and executes a filtered / searched / sorted / paginated student
    query based on Flask request.args. Returns (items, pagination_meta).
    """
    query = Student.query

    search = args.get("search", "").strip()
    if search:
        like = f"%{search}%"
        query = query.filter(
            db.or_(
                Student.full_name.ilike(like),
                Student.roll_number.ilike(like),
                Student.department.ilike(like),
                Student.email.ilike(like),
                Student.student_id.ilike(like),
            )
        )

    university_id = args.get("university_id")
    if university_id:
        query = query.filter(Student.university_id == int(university_id))

    department = args.get("department")
    if department:
        query = query.filter(Student.department == department)

    year = args.get("year")
    if year:
        query = query.filter(Student.year == int(year))

    semester = args.get("semester")
    if semester:
        query = query.filter(Student.semester == int(semester))

    status = args.get("status")
    if status:
        query = query.filter(Student.status == status)

    sort_by = args.get("sort_by", "created_at")
    sort_dir = args.get("sort_dir", "desc")
    column = SORTABLE_COLUMNS.get(sort_by, Student.created_at)
    query = query.order_by(column.desc() if sort_dir == "desc" else column.asc())

    page = max(int(args.get("page", 1)), 1)
    per_page = min(max(int(args.get("per_page", 10)), 1), 100)

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    meta = {
        "page": pagination.page,
        "per_page": pagination.per_page,
        "total_items": pagination.total,
        "total_pages": pagination.pages,
        "has_next": pagination.has_next,
        "has_prev": pagination.has_prev,
    }
    return pagination.items, meta


def get_student(student_id):
    return Student.query.get(student_id)


def create_student(payload):
    cleaned = validate_student_payload(payload, db, Student, is_update=False)
    student = Student(**cleaned)
    db.session.add(student)
    db.session.commit()
    return student


def update_student(student_id, payload):
    student = Student.query.get(student_id)
    if not student:
        return None
    cleaned = validate_student_payload(
        payload, db, Student, is_update=True, current_id=student_id
    )
    for key, value in cleaned.items():
        setattr(student, key, value)
    student.updated_at = datetime.utcnow()
    db.session.commit()
    return student


def delete_student(student_id):
    student = Student.query.get(student_id)
    if not student:
        return False
    db.session.delete(student)
    db.session.commit()
    return True


def export_students_csv():
    """Returns a CSV string of every student in the database."""
    output = io.StringIO()
    fieldnames = [
        "student_id", "university", "full_name", "roll_number", "department",
        "year", "semester", "gender", "dob", "phone", "email", "parent_name",
        "parent_phone", "address", "attendance", "cgpa", "gpa", 
        "internal_1", "internal_2", "assignments", "mid", "lab", "final_exam", "status",
    ]
    writer = csv.DictWriter(output, fieldnames=fieldnames)
    writer.writeheader()
    for s in Student.query.order_by(Student.id.asc()).all():
        writer.writerow({
            "student_id": s.student_id,
            "university": s.university.name if s.university else "",
            "full_name": s.full_name,
            "roll_number": s.roll_number,
            "department": s.department,
            "year": s.year,
            "semester": s.semester,
            "gender": s.gender,
            "dob": s.dob.isoformat(),
            "phone": s.phone,
            "email": s.email,
            "parent_name": s.parent_name,
            "parent_phone": s.parent_phone,
            "address": s.address,
            "attendance": s.attendance,
            "cgpa": s.cgpa,
            "gpa": s.gpa,
            "internal_1": s.internal_1,
            "internal_2": s.internal_2,
            "assignments": s.assignments,
            "mid": s.mid,
            "lab": s.lab,
            "final_exam": s.final_exam,
            "status": s.status,
        })
    return output.getvalue()


def import_students_csv(file_stream):
    """
    Imports students from an uploaded CSV file stream.
    Returns (created_count, errors_list).
    """
    text_stream = io.StringIO(file_stream.read().decode("utf-8"))
    reader = csv.DictReader(text_stream)

    universities_by_name = {u.name: u.id for u in University.query.all()}

    created = 0
    errors = []
    for row_index, row in enumerate(reader, start=2):  # row 1 is the header
        university_id = universities_by_name.get((row.get("university") or "").strip())
        payload = {
            "student_id": row.get("student_id"),
            "university_id": university_id,
            "full_name": row.get("full_name"),
            "roll_number": row.get("roll_number"),
            "department": row.get("department"),
            "year": row.get("year"),
            "semester": row.get("semester"),
            "gender": row.get("gender"),
            "dob": row.get("dob"),
            "phone": row.get("phone"),
            "email": row.get("email"),
            "parent_name": row.get("parent_name"),
            "parent_phone": row.get("parent_phone"),
            "address": row.get("address"),
            "attendance": row.get("attendance"),
            "cgpa": row.get("cgpa"),
            "gpa": row.get("gpa"),
            "internal_1": row.get("internal_1"),
            "internal_2": row.get("internal_2"),
            "assignments": row.get("assignments"),
            "mid": row.get("mid"),
            "lab": row.get("lab"),
            "final_exam": row.get("final_exam"),
            "status": row.get("status"),
        }
        try:
            cleaned = validate_student_payload(payload, db, Student, is_update=False)
            db.session.add(Student(**cleaned))
            db.session.commit()
            created += 1
        except ValidationError as exc:
            db.session.rollback()
            errors.append({"row": row_index, "errors": exc.errors})

    return created, errors
