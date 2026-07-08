"""
Application configuration.

Centralizes all environment-driven and static configuration values so that
the rest of the codebase never hardcodes paths, secrets, or flags.
"""

import os

# Absolute path to the backend/ directory (this file's directory)
BASE_DIR = os.path.abspath(os.path.dirname(__file__))

# Project root (one level above backend/)
PROJECT_ROOT = os.path.abspath(os.path.join(BASE_DIR, ".."))

# The SQLite database lives at the project root as requested in the spec
DATABASE_PATH = os.path.join(PROJECT_ROOT, "student_monitoring.db")

# Folder used to store uploaded student photos
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")

# Folder holding seed / export data files
DATA_DIR = os.path.join(PROJECT_ROOT, "data")

ALLOWED_PHOTO_EXTENSIONS = {"png", "jpg", "jpeg", "gif", "webp"}
MAX_CONTENT_LENGTH = 5 * 1024 * 1024  # 5 MB max upload size


class Config:
    """Base Flask configuration object consumed by app.py."""

    SECRET_KEY = os.environ.get("SMS_SECRET_KEY", "student-monitoring-dev-secret-key")
    SQLALCHEMY_DATABASE_URI = f"sqlite:///{DATABASE_PATH}"
    SQLALCHEMY_TRACK_MODIFICATIONS = False
    UPLOAD_FOLDER = UPLOAD_FOLDER
    MAX_CONTENT_LENGTH = MAX_CONTENT_LENGTH
    JSON_SORT_KEYS = False

    # Domains allowed to hit the API - "*" is fine for this local/demo app
    CORS_ORIGINS = "*"


# Canonical list of departments offered across all universities
DEPARTMENTS = [
    "Computer Science Engineering",
    "Artificial Intelligence & Machine Learning",
    "Information Technology",
    "Electronics & Communication Engineering",
    "Electrical & Electronics Engineering",
    "Mechanical Engineering",
    "Civil Engineering",
    "Data Science",
]

# The three universities managed by this system
UNIVERSITIES_SEED = [
    {"name": "VVIT University", "location": "Guntur, Andhra Pradesh"},
    {"name": "KL University", "location": "Vaddeswaram, Andhra Pradesh"},
    {"name": "Vignan University", "location": "Vadlamudi, Andhra Pradesh"},
]

STATUS_OPTIONS = ["Active", "Inactive", "Graduated", "Suspended"]
YEAR_OPTIONS = [1, 2, 3, 4]
SEMESTER_OPTIONS = [1, 2, 3, 4, 5, 6, 7, 8]
GENDER_OPTIONS = ["Male", "Female", "Other"]
