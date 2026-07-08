"""
Seeds the database with the 3 universities and 60 sample students the
first time the app runs (i.e. whenever the students table is empty).
"""

import json
import random
from datetime import date, timedelta

from database import db
from models.university import University
from models.student import Student
from config import DEPARTMENTS, UNIVERSITIES_SEED, STATUS_OPTIONS, DATA_DIR

FIRST_NAMES = [
    "Rahul", "Sneha", "Arjun", "Priya", "Karthik", "Ananya", "Vivek", "Meghana",
    "Rohit", "Pooja", "Akash", "Divya", "Harsha", "Nikhila", "Sai", "Kiran",
    "Lakshmi", "Naveen", "Swathi", "Manoj", "Deepika", "Suresh", "Anjali", "Ravi",
    "Bhavana", "Chaitanya", "Deepak", "Esha", "Gopal", "Haritha", "Indra", "Jyothi",
    "Kavya", "Lokesh", "Madhavi", "Nithin", "Om", "Pallavi", "Ramesh", "Sandhya",
    "Tarun", "Uday", "Varun", "Yamini", "Zoya", "Aditya", "Bhavya", "Charan",
    "Dhruv", "Eshwar", "Farhan", "Geetha", "Hemanth", "Ishita", "Jagan", "Keerthi",
    "Lavanya", "Mahesh", "Nandini", "Omkar",
]

LAST_NAMES = [
    "Kumar", "Reddy", "Varma", "Sharma", "Sai", "Rao", "Patel", "N", "Krishna",
    "Singh", "Lakshmi", "Vardhan", "S", "Teja", "Naidu", "Chowdary", "Prasad",
    "Rani", "Babu", "Gupta", "Verma", "Iyer", "Menon", "Pillai", "Chandra",
    "Raju", "Devi", "Murthy", "Reddy", "Goud",
]

STREETS = [
    "Gandhi Road", "Nehru Street", "MG Road", "Ring Road", "Temple Street",
    "Market Road", "Station Road", "Park Avenue", "Lake View Road", "Hill Colony",
]

CITIES = [
    "Guntur", "Vijayawada", "Vaddeswaram", "Vadlamudi", "Tenali", "Mangalagiri",
    "Chilakaluripet", "Narasaraopet", "Bapatla", "Ongole",
]


def _random_dob():
    # Ages roughly 18-23 for undergrads
    start = date.today() - timedelta(days=23 * 365)
    end = date.today() - timedelta(days=18 * 365)
    delta_days = (end - start).days
    return start + timedelta(days=random.randint(0, delta_days))


def _generate_student(index, university_id, used_emails, used_rolls):
    first = random.choice(FIRST_NAMES)
    last = random.choice(LAST_NAMES)
    full_name = f"{first} {last}"

    student_id = f"STU{index:03d}"
    roll_number = f"R{university_id}{index:04d}"
    while roll_number in used_rolls:
        roll_number = f"R{university_id}{random.randint(1000, 9999)}"
    used_rolls.add(roll_number)

    email = f"{first.lower()}.{last.lower()}{index}@example.edu.in"
    while email in used_emails:
        email = f"{first.lower()}.{last.lower()}{index}{random.randint(1,999)}@example.edu.in"
    used_emails.add(email)

    year = random.choice([1, 2, 3, 4])
    semester = min(year * 2, 8) - random.choice([0, 1])
    department = random.choice(DEPARTMENTS)
    gender = random.choice(["Male", "Female"])
    phone = f"{random.choice('6789')}{random.randint(100000000, 999999999)}"
    parent_phone = f"{random.choice('6789')}{random.randint(100000000, 999999999)}"
    address = f"{random.randint(1, 99)}-{random.randint(1,20)}, {random.choice(STREETS)}, {random.choice(CITIES)}"
    attendance = round(random.uniform(65, 100), 1)
    cgpa = round(random.uniform(6.0, 10.0), 2)
    status = random.choices(STATUS_OPTIONS, weights=[80, 8, 8, 4])[0]

    scale = cgpa / 10.0
    internal_1 = round(30.0 * scale, 1)
    internal_2 = round(30.0 * scale, 1)
    assignments = round(10.0 * scale, 1)
    mid = round(30.0 * scale, 1)
    lab = round(50.0 * scale, 1)
    final_exam = round(100.0 * scale, 1)
    gpa = cgpa

    return Student(
        student_id=student_id,
        university_id=university_id,
        full_name=full_name,
        roll_number=roll_number,
        department=department,
        year=year,
        semester=semester,
        gender=gender,
        dob=_random_dob(),
        phone=phone,
        email=email,
        parent_name=f"{random.choice(FIRST_NAMES)} {last}",
        parent_phone=parent_phone,
        address=address,
        attendance=attendance,
        cgpa=cgpa,
        gpa=gpa,
        internal_1=internal_1,
        internal_2=internal_2,
        assignments=assignments,
        mid=mid,
        lab=lab,
        final_exam=final_exam,
        status=status,
        photo=None,
    )


def seed_if_empty(students_per_university=20):
    """Seeds universities + students only if the students table is empty."""
    if Student.query.first() is not None:
        return  # already seeded, nothing to do

    # --- Universities ---
    universities = []
    for uni_data in UNIVERSITIES_SEED:
        existing = University.query.filter_by(name=uni_data["name"]).first()
        if existing:
            universities.append(existing)
            continue
        uni = University(name=uni_data["name"], location=uni_data["location"])
        db.session.add(uni)
        universities.append(uni)
    db.session.commit()

    # --- Students ---
    used_emails, used_rolls = set(), set()
    index = 1
    for uni in universities:
        for _ in range(students_per_university):
            student = _generate_student(index, uni.id, used_emails, used_rolls)
            db.session.add(student)
            index += 1
    db.session.commit()

    _write_seed_snapshot(universities)


def _write_seed_snapshot(universities):
    """Writes data/universities.json and data/students.csv snapshots for reference."""
    import os
    import csv

    os.makedirs(DATA_DIR, exist_ok=True)

    with open(os.path.join(DATA_DIR, "universities.json"), "w") as f:
        json.dump(
            [{"id": u.id, "name": u.name, "location": u.location} for u in universities],
            f,
            indent=2,
        )

    students = Student.query.order_by(Student.id.asc()).all()
    with open(os.path.join(DATA_DIR, "students.csv"), "w", newline="") as f:
        writer = csv.writer(f)
        writer.writerow([
            "student_id", "university", "full_name", "roll_number", "department",
            "year", "semester", "gender", "dob", "phone", "email", "parent_name",
            "parent_phone", "address", "attendance", "cgpa", "gpa", 
            "internal_1", "internal_2", "assignments", "mid", "lab", "final_exam", "status",
        ])
        for s in students:
            writer.writerow([
                s.student_id, s.university.name, s.full_name, s.roll_number,
                s.department, s.year, s.semester, s.gender, s.dob.isoformat(),
                s.phone, s.email, s.parent_name, s.parent_phone, s.address,
                s.attendance, s.cgpa, s.gpa,
                s.internal_1, s.internal_2, s.assignments, s.mid, s.lab, s.final_exam, s.status,
            ])
