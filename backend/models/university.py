"""University model - the "one" side of the one-to-many relationship."""

from database import db


class University(db.Model):
    __tablename__ = "universities"

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    name = db.Column(db.String(150), nullable=False, unique=True)
    location = db.Column(db.String(200), nullable=False)

    def __init__(self, **kwargs):
        super().__init__(**kwargs)

    # One university has many students. cascade="all, delete-orphan" means
    # removing a university also removes its students (kept for data
    # integrity even though the UI never exposes university deletion).
    students = db.relationship(
        "Student",
        backref="university",
        cascade="all, delete-orphan",
        lazy="dynamic",
    )

    def to_dict(self, include_stats=False):
        data = {
            "id": self.id,
            "name": self.name,
            "location": self.location,
        }
        if include_stats:
            students = self.students.all()
            total = len(students)
            data["total_students"] = total
            data["average_attendance"] = (
                round(sum(s.attendance for s in students) / total, 2) if total else 0
            )
            data["average_cgpa"] = (
                round(sum(s.cgpa for s in students) / total, 2) if total else 0
            )
        return data

    def __repr__(self):
        return f"<University {self.name}>"
