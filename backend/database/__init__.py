"""
Database package.

Exposes a single shared SQLAlchemy() instance (`db`) that every model and
the main app factory import from, avoiding circular imports.
"""

from flask_sqlalchemy import SQLAlchemy

db = SQLAlchemy()
