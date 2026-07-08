"""API route serving aggregated statistics for the dashboard page."""

from flask import Blueprint, jsonify

from services.dashboard_service import get_dashboard_stats

dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/dashboard/stats", methods=["GET"])
def dashboard_stats():
    return jsonify({"success": True, "data": get_dashboard_stats()})
