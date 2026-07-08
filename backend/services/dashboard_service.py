"""Aggregation logic that powers the dashboard's statistics widgets."""

from database import db
from models.student import Student
from models.university import University


def get_dashboard_stats():
    students = Student.query.all()
    universities = University.query.all()
    total_students = len(students)

    avg_attendance = (
        round(sum(s.attendance for s in students) / total_students, 2)
        if total_students else 0
    )
    avg_cgpa = (
        round(sum(s.cgpa for s in students) / total_students, 2)
        if total_students else 0
    )

    students_per_university = []
    for uni in universities:
        count = sum(1 for s in students if s.university_id == uni.id)
        students_per_university.append({"university": uni.name, "count": count})

    # Attendance distribution buckets
    buckets = {"90-100": 0, "75-89": 0, "60-74": 0, "Below 60": 0}
    for s in students:
        if s.attendance >= 90:
            buckets["90-100"] += 1
        elif s.attendance >= 75:
            buckets["75-89"] += 1
        elif s.attendance >= 60:
            buckets["60-74"] += 1
        else:
            buckets["Below 60"] += 1

    # Department distribution
    dept_counts = {}
    for s in students:
        dept_counts[s.department] = dept_counts.get(s.department, 0) + 1
    department_distribution = [
        {"department": dept, "count": count} for dept, count in dept_counts.items()
    ]

    recent_students = (
        Student.query.order_by(Student.created_at.desc()).limit(5).all()
    )

    return {
        "total_universities": len(universities),
        "total_students": total_students,
        "average_attendance": avg_attendance,
        "average_cgpa": avg_cgpa,
        "students_per_university": students_per_university,
        "attendance_distribution": [
            {"range": k, "count": v} for k, v in buckets.items()
        ],
        "department_distribution": department_distribution,
        "recent_students": [s.to_dict() for s in recent_students],
    }
