/**
 * api.js
 * Thin wrapper around the Fetch API for every backend endpoint.
 * All other JS modules go through this file instead of calling fetch directly.
 */

const API_BASE = "/api";

async function handleResponse(response) {
  let body;
  try {
    body = await response.json();
  } catch (err) {
    body = { success: false, message: "Unexpected server response." };
  }
  if (!response.ok && !body.errors) {
    throw { status: response.status, message: body.message || "Request failed.", body };
  }
  if (!response.ok && body.errors) {
    throw { status: response.status, message: body.message, errors: body.errors, body };
  }
  return body;
}

const Api = {
  // ---------------- Dashboard ----------------
  getDashboardStats() {
    return fetch(`${API_BASE}/dashboard/stats`).then(handleResponse);
  },

  // ---------------- Universities ----------------
  getUniversities() {
    return fetch(`${API_BASE}/universities`).then(handleResponse);
  },
  getUniversity(id) {
    return fetch(`${API_BASE}/universities/${id}`).then(handleResponse);
  },

  // ---------------- Meta / options ----------------
  getOptions() {
    return fetch(`${API_BASE}/meta/options`).then(handleResponse);
  },

  // ---------------- Students ----------------
  getStudents(params = {}) {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
    ).toString();
    return fetch(`${API_BASE}/students${query ? "?" + query : ""}`).then(handleResponse);
  },

  getStudent(id) {
    return fetch(`${API_BASE}/students/${id}`).then(handleResponse);
  },

  createStudent(formData) {
    return fetch(`${API_BASE}/students`, {
      method: "POST",
      body: formData,
    }).then(handleResponse);
  },

  updateStudent(id, formData) {
    return fetch(`${API_BASE}/students/${id}`, {
      method: "PUT",
      body: formData,
    }).then(handleResponse);
  },

  deleteStudent(id) {
    return fetch(`${API_BASE}/students/${id}`, { method: "DELETE" }).then(handleResponse);
  },

  exportCsvUrl() {
    return `${API_BASE}/students/export/csv`;
  },

  importCsv(formData) {
    return fetch(`${API_BASE}/students/import/csv`, {
      method: "POST",
      body: formData,
    }).then(handleResponse);
  },

  photoUrl(filename) {
    return filename ? `${API_BASE}/uploads/${filename}` : null;
  },
};
