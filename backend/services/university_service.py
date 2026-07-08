"""Business logic for university-related operations."""

from database import db
from models.university import University


def get_all_universities(include_stats=True):
    universities = University.query.order_by(University.id.asc()).all()
    return [u.to_dict(include_stats=include_stats) for u in universities]


def get_university_by_id(university_id, include_stats=True):
    university = University.query.get(university_id)
    if not university:
        return None
    return university.to_dict(include_stats=include_stats)


def university_exists(university_id):
    return University.query.get(university_id) is not None
