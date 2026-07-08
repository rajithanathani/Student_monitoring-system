"""
Student Monitoring System - Flask application entrypoint.

Run with:
    python app.py

The app serves the JSON API under /api/* and also serves the static
frontend (HTML/CSS/JS) directly, so the whole project can be run with a
single command and no separate frontend server.
"""

import os
import sys

# Ensure backend/ is on sys.path so "import models", "import services" etc. work
# regardless of the working directory the app is launched from.
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))

from flask import Flask, send_from_directory
from flask_cors import CORS

from config import Config, PROJECT_ROOT
from database import db
from routes.student_routes import student_bp
from routes.university_routes import university_bp
from routes.dashboard_routes import dashboard_bp
from routes.meta_routes import meta_bp
from services.seed_service import seed_if_empty

FRONTEND_DIR = os.path.join(PROJECT_ROOT, "frontend")


def create_app():
    app = Flask(
        __name__,
        static_folder=FRONTEND_DIR,
        static_url_path="",
    )
    app.config.from_object(Config)

    CORS(app, resources={r"/api/*": {"origins": Config.CORS_ORIGINS}})

    db.init_app(app)

    # Register all API blueprints under the /api prefix
    app.register_blueprint(student_bp, url_prefix="/api")
    app.register_blueprint(university_bp, url_prefix="/api")
    app.register_blueprint(dashboard_bp, url_prefix="/api")
    app.register_blueprint(meta_bp, url_prefix="/api")

    with app.app_context():
        os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
        db.create_all()
        seed_if_empty(students_per_university=20)

    # ---- Frontend static file serving ----
    @app.route("/")
    def serve_index():
        return send_from_directory(FRONTEND_DIR, "index.html")

    @app.route("/<path:path>")
    def serve_static(path):
        full_path = os.path.join(FRONTEND_DIR, path)
        if os.path.exists(full_path):
            return send_from_directory(FRONTEND_DIR, path)
        # Fallback to index.html for any unknown path (simple SPA-style routing)
        return send_from_directory(FRONTEND_DIR, "index.html")

    @app.errorhandler(404)
    def not_found(e):
        return {"success": False, "message": "Resource not found."}, 404

    @app.errorhandler(500)
    def server_error(e):
        return {"success": False, "message": "Internal server error."}, 500

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)
