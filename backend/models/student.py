"""Student model - the "many" side of the one-to-many relationship."""

from datetime import datetime, date
from database import db


class Student(db.Model):
    __tablename__ = "students"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    student_id = db.Column(db.String(20), unique=True, nullable=False, index=True)
    university_id = db.Column(
        db.Integer, db.ForeignKey("universities.id"), nullable=False
    )

    full_name = db.Column(db.String(120), nullable=False)
    roll_number = db.Column(db.String(30), unique=True, nullable=False, index=True)
    department = db.Column(db.String(100), nullable=False)
    year = db.Column(db.Integer, nullable=False)
    semester = db.Column(db.Integer, nullable=False)
    gender = db.Column(db.String(10), nullable=False)
    dob = db.Column(db.Date, nullable=False)

    phone = db.Column(db.String(15), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False, index=True)

    parent_name = db.Column(db.String(120), nullable=False)
    parent_phone = db.Column(db.String(15), nullable=False)
    address = db.Column(db.String(300), nullable=False)

    attendance = db.Column(db.Float, nullable=False, default=0)
    cgpa = db.Column(db.Float, nullable=False, default=0)
    gpa = db.Column(db.Float, nullable=False, default=0)

    # Marks fields
    internal_1 = db.Column(db.Float, nullable=False, default=0)
    internal_2 = db.Column(db.Float, nullable=False, default=0)
    assignments = db.Column(db.Float, nullable=False, default=0)
    mid = db.Column(db.Float, nullable=False, default=0)
    lab = db.Column(db.Float, nullable=False, default=0)
    final_exam = db.Column(db.Float, nullable=False, default=0)

    status = db.Column(db.String(20), nullable=False, default="Active")
    photo = db.Column(db.String(255), nullable=True)  # filename inside uploads/

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    def to_dict(self, include_university=True):
        data = {
            "id": self.id,
            "student_id": self.student_id,
            "university_id": self.university_id,
            "full_name": self.full_name,
            "roll_number": self.roll_number,
            "department": self.department,
            "year": self.year,
            "semester": self.semester,
            "gender": self.gender,
            "dob": self.dob.isoformat() if isinstance(self.dob, date) else self.dob,
            "phone": self.phone,
            "email": self.email,
            "parent_name": self.parent_name,
            "parent_phone": self.parent_phone,
            "address": self.address,
            "attendance": self.attendance,
            "cgpa": self.cgpa,
            "gpa": self.gpa,
            "internal_1": self.internal_1,
            "internal_2": self.internal_2,
            "assignments": self.assignments,
            "mid": self.mid,
            "lab": self.lab,
            "final_exam": self.final_exam,
            "status": self.status,
            "photo": self.photo,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
        if include_university and self.university:
            data["university_name"] = self.university.name
        return data

    def __repr__(self):
        return f"<Student {self.student_id} - {self.full_name}>"
