"""API routes for reading universities and their aggregate stats."""

from flask import Blueprint, jsonify

from services import university_service

university_bp = Blueprint("universities", __name__)


@university_bp.route("/universities", methods=["GET"])
def list_universities():
    data = university_service.get_all_universities(include_stats=True)
    return jsonify({"success": True, "data": data})


@university_bp.route("/universities/<int:university_id>", methods=["GET"])
def get_university(university_id):
    data = university_service.get_university_by_id(university_id, include_stats=True)
    if not data:
        return jsonify({"success": False, "message": "University not found."}), 404
    return jsonify({"success": True, "data": data})
