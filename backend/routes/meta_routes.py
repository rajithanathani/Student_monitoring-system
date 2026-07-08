"""Small utility routes: dropdown option lists and serving uploaded photos."""

import os
from flask import Blueprint, jsonify, send_from_directory, current_app

from config import DEPARTMENTS, STATUS_OPTIONS, YEAR_OPTIONS, SEMESTER_OPTIONS, GENDER_OPTIONS

meta_bp = Blueprint("meta", __name__)


@meta_bp.route("/meta/options", methods=["GET"])
def get_options():
    return jsonify({
        "success": True,
        "data": {
            "departments": DEPARTMENTS,
            "statuses": STATUS_OPTIONS,
            "years": YEAR_OPTIONS,
            "semesters": SEMESTER_OPTIONS,
            "genders": GENDER_OPTIONS,
        },
    })


@meta_bp.route("/uploads/<path:filename>", methods=["GET"])
def get_upload(filename):
    upload_folder = current_app.config["UPLOAD_FOLDER"]
    if not os.path.exists(os.path.join(upload_folder, filename)):
        return jsonify({"success": False, "message": "File not found."}), 404
    return send_from_directory(upload_folder, filename)
