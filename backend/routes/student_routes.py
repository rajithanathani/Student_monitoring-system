"""API routes for student CRUD, search/filter/sort/pagination, and CSV import/export."""

import os
import uuid

from flask import Blueprint, request, jsonify, send_file, current_app
from werkzeug.utils import secure_filename
import io

from database import db
from services import student_service
from services.university_service import university_exists
from utils.validators import ValidationError, allowed_photo_file
from config import ALLOWED_PHOTO_EXTENSIONS

student_bp = Blueprint("students", __name__)


@student_bp.route("/students", methods=["GET"])
def list_students():
    items, meta = student_service.query_students(request.args)
    return jsonify({
        "success": True,
        "data": [s.to_dict() for s in items],
        "meta": meta,
    })


@student_bp.route("/students/<int:student_id>", methods=["GET"])
def get_student(student_id):
    student = student_service.get_student(student_id)
    if not student:
        return jsonify({"success": False, "message": "Student not found."}), 404
    return jsonify({"success": True, "data": student.to_dict()})


@student_bp.route("/students", methods=["POST"])
def create_student():
    payload = request.form.to_dict() if request.form else (request.json or {})

    if payload.get("university_id") and not university_exists(payload["university_id"]):
        return jsonify({
            "success": False, "message": "Invalid university.",
            "errors": {"university_id": "University does not exist."},
        }), 400

    try:
        student = student_service.create_student(payload)
    except ValidationError as exc:
        return jsonify({
            "success": False, "message": "Validation failed.", "errors": exc.errors,
        }), 422

    # Handle optional photo upload
    if "photo" in request.files and request.files["photo"].filename:
        _save_photo(request.files["photo"], student)

    return jsonify({
        "success": True, "message": "Student created successfully.",
        "data": student.to_dict(),
    }), 201


@student_bp.route("/students/<int:student_id>", methods=["PUT"])
def update_student(student_id):
    payload = request.form.to_dict() if request.form else (request.json or {})

    if payload.get("university_id") and not university_exists(payload["university_id"]):
        return jsonify({
            "success": False, "message": "Invalid university.",
            "errors": {"university_id": "University does not exist."},
        }), 400

    try:
        student = student_service.update_student(student_id, payload)
    except ValidationError as exc:
        return jsonify({
            "success": False, "message": "Validation failed.", "errors": exc.errors,
        }), 422

    if not student:
        return jsonify({"success": False, "message": "Student not found."}), 404

    if "photo" in request.files and request.files["photo"].filename:
        _save_photo(request.files["photo"], student)

    return jsonify({
        "success": True, "message": "Student updated successfully.",
        "data": student.to_dict(),
    })


@student_bp.route("/students/<int:student_id>", methods=["DELETE"])
def delete_student(student_id):
    deleted = student_service.delete_student(student_id)
    if not deleted:
        return jsonify({"success": False, "message": "Student not found."}), 404
    return jsonify({"success": True, "message": "Student deleted successfully."})


@student_bp.route("/students/export/csv", methods=["GET"])
def export_csv():
    csv_data = student_service.export_students_csv()
    buffer = io.BytesIO(csv_data.encode("utf-8"))
    return send_file(
        buffer,
        mimetype="text/csv",
        as_attachment=True,
        download_name="students_export.csv",
    )


@student_bp.route("/students/import/csv", methods=["POST"])
def import_csv():
    if "file" not in request.files:
        return jsonify({"success": False, "message": "No file uploaded."}), 400
    file = request.files["file"]
    if not file.filename.lower().endswith(".csv"):
        return jsonify({"success": False, "message": "File must be a .csv"}), 400

    created, errors = student_service.import_students_csv(file)
    return jsonify({
        "success": True,
        "message": f"{created} students imported successfully.",
        "created": created,
        "errors": errors,
    })


def _save_photo(file, student):
    if not allowed_photo_file(file.filename, ALLOWED_PHOTO_EXTENSIONS):
        return
    ext = file.filename.rsplit(".", 1)[1].lower()
    filename = secure_filename(f"{student.student_id}_{uuid.uuid4().hex[:8]}.{ext}")
    upload_folder = current_app.config["UPLOAD_FOLDER"]
    os.makedirs(upload_folder, exist_ok=True)
    file.save(os.path.join(upload_folder, filename))
    student.photo = filename
    db.session.commit()
