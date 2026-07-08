"""Models package - import both models so db.create_all() can discover them."""

from models.university import University
from models.student import Student

__all__ = ["University", "Student"]
