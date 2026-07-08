/**
 * students.js
 * Drives every student-related page: the student list (search / filter /
 * sort / pagination / delete / export / import), the add & edit forms,
 * the student profile page, and the universities overview page.
 *
 * Each init function checks for its page's key DOM element before running,
 * so this single file can be safely included on every page.
 */

const state = {
  page: 1,
  perPage: 10,
  sortBy: "created_at",
  sortDir: "desc",
  filters: { search: "", university_id: "", department: "", year: "", semester: "", status: "" },
};

// ============================================================
// STUDENT LIST PAGE
// ============================================================

function initStudentListPage() {
  const tableBody = document.getElementById("studentsTableBody");
  if (!tableBody) return;

  populateFilterOptions();
  bindListControls();

  // Pre-select a university filter if arriving from the universities page
  const params = new URLSearchParams(window.location.search);
  if (params.get("university_id")) {
    state.filters.university_id = params.get("university_id");
  }

  loadStudents();
}

async function populateFilterOptions() {
  try {
    const [{ data: universities }, { data: options }] = await Promise.all([
      Api.getUniversities(),
      Api.getOptions(),
    ]);

    fillSelect("filterUniversity", universities.map((u) => ({ value: u.id, label: u.name })), "All Universities");
    fillSelect("filterDepartment", options.departments.map((d) => ({ value: d, label: d })), "All Departments");
    fillSelect("filterYear", options.years.map((y) => ({ value: y, label: `Year ${y}` })), "All Years");
    fillSelect("filterSemester", options.semesters.map((s) => ({ value: s, label: `Semester ${s}` })), "All Semesters");
    fillSelect("filterStatus", options.statuses.map((s) => ({ value: s, label: s })), "All Statuses");

    if (state.filters.university_id) {
      document.getElementById("filterUniversity").value = state.filters.university_id;
    }
  } catch (err) {
    showToast("error", "Couldn't load filters", err.message);
  }
}

function fillSelect(id, items, placeholder) {
  const select = document.getElementById(id);
  if (!select) return;
  select.innerHTML =
    `<option value="">${placeholder}</option>` +
    items.map((item) => `<option value="${item.value}">${item.label}</option>`).join("");
}

function bindListControls() {
  const searchInput = document.getElementById("studentSearchInput");
  if (searchInput) {
    let debounce;
    searchInput.addEventListener("input", () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => {
        state.filters.search = searchInput.value;
        state.page = 1;
        loadStudents();
      }, 300);
    });
  }

  ["filterUniversity", "filterDepartment", "filterYear", "filterSemester", "filterStatus"].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const key = id.replace("filter", "").toLowerCase().replace("university", "university_id");
    el.addEventListener("change", () => {
      state.filters[key] = el.value;
      state.page = 1;
      loadStudents();
    });
  });

  document.getElementById("clearFiltersBtn")?.addEventListener("click", () => {
    state.filters = { search: "", university_id: "", department: "", year: "", semester: "", status: "" };
    state.page = 1;
    document.getElementById("studentSearchInput").value = "";
    ["filterUniversity", "filterDepartment", "filterYear", "filterSemester", "filterStatus"].forEach(
      (id) => (document.getElementById(id).value = "")
    );
    loadStudents();
  });

  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const column = th.dataset.sort;
      if (state.sortBy === column) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortBy = column;
        state.sortDir = "asc";
      }
      loadStudents();
    });
  });

  document.getElementById("exportCsvBtn")?.addEventListener("click", () => {
    window.location.href = Api.exportCsvUrl();
    showToast("success", "Export started", "Your CSV download should begin shortly.");
  });

  document.getElementById("importCsvInput")?.addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    showSpinner();
    try {
      const result = await Api.importCsv(formData);
      showToast("success", "Import complete", result.message);
      if (result.errors.length) {
        showToast("info", `${result.errors.length} rows skipped`, "Check console for details.");
        console.warn("CSV import errors:", result.errors);
      }
      loadStudents();
    } catch (err) {
      showToast("error", "Import failed", err.message);
    } finally {
      hideSpinner();
      e.target.value = "";
    }
  });
}

async function loadStudents() {
  const tableBody = document.getElementById("studentsTableBody");
  showSpinner();
  try {
    const { data, meta } = await Api.getStudents({
      page: state.page,
      per_page: state.perPage,
      sort_by: state.sortBy,
      sort_dir: state.sortDir,
      ...state.filters,
    });
    renderStudentRows(data);
    renderPagination(meta);
    updateSortIndicators();
  } catch (err) {
    tableBody.innerHTML = `<tr><td colspan="10" class="text-center text-danger py-4">Failed to load students.</td></tr>`;
    showToast("error", "Couldn't load students", err.message);
  } finally {
    hideSpinner();
  }
}

function renderStudentRows(students) {
  const tableBody = document.getElementById("studentsTableBody");
  if (!students.length) {
    tableBody.innerHTML = `
      <tr><td colspan="10">
        <div class="sms-empty-state">
          <i class="fa-solid fa-user-graduate"></i>
          <p class="mb-0">No students match your search or filters.</p>
        </div>
      </td></tr>`;
    return;
  }

  tableBody.innerHTML = students
    .map(
      (s) => `
    <tr class="sms-fade-in">
      <td>
        ${
          s.photo
            ? `<img src="${Api.photoUrl(s.photo)}" class="sms-avatar" alt="${s.full_name}">`
            : `<div class="sms-avatar-fallback">${initials(s.full_name)}</div>`
        }
      </td>
      <td>${s.student_id}</td>
      <td>
        <div style="font-weight:600;">${s.full_name}</div>
        <div class="text-muted" style="font-size:11.5px;">${s.email}</div>
      </td>
      <td>${s.roll_number}</td>
      <td>${s.department}</td>
      <td>${s.year}</td>
      <td>${s.semester}</td>
      <td>${s.attendance}%</td>
      <td>${s.cgpa}</td>
      <td><span class="sms-badge ${statusBadgeClass(s.status)}">${s.status}</span></td>
      <td>
        <div class="d-flex gap-2">
          <a href="student-profile.html?id=${s.id}" class="btn-sms-icon btn-sms-icon--view" title="View"><i class="fa-solid fa-eye"></i></a>
          <a href="edit-student.html?id=${s.id}" class="btn-sms-icon btn-sms-icon--edit" title="Edit"><i class="fa-solid fa-pen"></i></a>
          <button class="btn-sms-icon btn-sms-icon--delete" title="Delete" onclick="handleDeleteStudent(${s.id}, '${s.full_name.replace(/'/g, "")}')"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>`
    )
    .join("");
}

function updateSortIndicators() {
  document.querySelectorAll("th[data-sort] i.sms-sort-icon").forEach((i) => (i.className = "fa-solid fa-sort sms-sort-icon"));
  const active = document.querySelector(`th[data-sort="${state.sortBy}"] i.sms-sort-icon`);
  if (active) active.className = `fa-solid fa-sort-${state.sortDir === "asc" ? "up" : "down"} sms-sort-icon`;
}

function renderPagination(meta) {
  const container = document.getElementById("paginationControls");
  if (!container) return;
  const { page, total_pages, has_next, has_prev } = meta;

  let buttons = `<button ${!has_prev ? "disabled" : ""} onclick="goToPage(${page - 1})"><i class="fa-solid fa-chevron-left"></i></button>`;

  const start = Math.max(1, page - 2);
  const end = Math.min(total_pages, page + 2);
  for (let p = start; p <= end; p++) {
    buttons += `<button class="${p === page ? "active" : ""}" onclick="goToPage(${p})">${p}</button>`;
  }
  buttons += `<button ${!has_next ? "disabled" : ""} onclick="goToPage(${page + 1})"><i class="fa-solid fa-chevron-right"></i></button>`;

  container.innerHTML = buttons;
  const summary = document.getElementById("paginationSummary");
  if (summary) summary.textContent = `${meta.total_items} student${meta.total_items === 1 ? "" : "s"} found`;
}

function goToPage(page) {
  state.page = page;
  loadStudents();
}

async function handleDeleteStudent(id, name) {
  const confirmed = await confirmAction({
    title: "Delete student?",
    message: `This will permanently remove ${name} from the system. This action cannot be undone.`,
    confirmText: "Delete",
    confirmClass: "btn-danger",
  });
  if (!confirmed) return;

  showSpinner();
  try {
    await Api.deleteStudent(id);
    showToast("success", "Student deleted", `${name} has been removed.`);
    loadStudents();
  } catch (err) {
    showToast("error", "Couldn't delete student", err.message);
  } finally {
    hideSpinner();
  }
}

// ============================================================
// ADD / EDIT STUDENT FORM
// ============================================================

function initStudentFormPage() {
  const form = document.getElementById("studentForm");
  if (!form) return;

  const isEdit = form.dataset.mode === "edit";
  const params = new URLSearchParams(window.location.search);
  const studentId = params.get("id");

  populateFormOptions().then(async () => {
    if (isEdit && studentId) {
      await loadStudentIntoForm(studentId);
    }
  });

  bindPhotoPreview();

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errors = Validation.validateStudentForm(form);
    Validation.applyErrors(form, errors);
    if (Object.keys(errors).length) {
      showToast("error", "Please fix the highlighted fields.");
      return;
    }

    const formData = new FormData(form);
    showSpinner();
    try {
      if (isEdit && studentId) {
        await Api.updateStudent(studentId, formData);
        showToast("success", "Student updated", "Changes have been saved.");
      } else {
        await Api.createStudent(formData);
        showToast("success", "Student added", "The new student has been saved.");
      }
      setTimeout(() => (window.location.href = "students.html"), 700);
    } catch (err) {
      if (err.errors) {
        Validation.applyErrors(form, err.errors);
        showToast("error", "Validation failed", "Please review the highlighted fields.");
      } else {
        showToast("error", "Something went wrong", err.message);
      }
    } finally {
      hideSpinner();
    }
  });
}

async function populateFormOptions() {
  try {
    const [{ data: universities }, { data: options }] = await Promise.all([
      Api.getUniversities(),
      Api.getOptions(),
    ]);
    fillSelect("f_university_id", universities.map((u) => ({ value: u.id, label: u.name })), "Select university");
    fillSelect("f_department", options.departments.map((d) => ({ value: d, label: d })), "Select department");
    fillSelect("f_year", options.years.map((y) => ({ value: y, label: `Year ${y}` })), "Select year");
    fillSelect("f_semester", options.semesters.map((s) => ({ value: s, label: `Semester ${s}` })), "Select semester");
    fillSelect("f_status", options.statuses.map((s) => ({ value: s, label: s })), "Select status");
    fillSelect("f_gender", options.genders.map((g) => ({ value: g, label: g })), "Select gender");
  } catch (err) {
    showToast("error", "Couldn't load form options", err.message);
  }
}

async function loadStudentIntoForm(id) {
  showSpinner();
  try {
    const { data: s } = await Api.getStudent(id);
    const form = document.getElementById("studentForm");
    Object.entries({
      university_id: s.university_id,
      full_name: s.full_name,
      student_id: s.student_id,
      roll_number: s.roll_number,
      department: s.department,
      year: s.year,
      semester: s.semester,
      gender: s.gender,
      dob: s.dob,
      phone: s.phone,
      email: s.email,
      parent_name: s.parent_name,
      parent_phone: s.parent_phone,
      address: s.address,
      attendance: s.attendance,
      cgpa: s.cgpa,
      status: s.status,
    }).forEach(([key, value]) => {
      const field = form.querySelector(`[name="${key}"]`);
      if (field) field.value = value ?? "";
    });

    if (s.photo) {
      const preview = document.getElementById("photoPreview");
      if (preview) preview.src = Api.photoUrl(s.photo);
      document.getElementById("photoPlaceholder")?.classList.add("d-none");
      preview?.classList.remove("d-none");
    }

    document.getElementById("formTitle") &&
      (document.getElementById("formTitle").textContent = `Edit ${s.full_name}`);
  } catch (err) {
    showToast("error", "Couldn't load student", err.message);
  } finally {
    hideSpinner();
  }
}

function bindPhotoPreview() {
  const input = document.getElementById("f_photo");
  const preview = document.getElementById("photoPreview");
  const placeholder = document.getElementById("photoPlaceholder");
  if (!input || !preview) return;
  input.addEventListener("change", () => {
    const file = input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      preview.src = e.target.result;
      preview.classList.remove("d-none");
      placeholder?.classList.add("d-none");
    };
    reader.readAsDataURL(file);
  });
}

// ============================================================
// STUDENT PROFILE PAGE
// ============================================================

async function initStudentProfilePage() {
  const container = document.getElementById("profileContainer");
  if (!container) return;

  const params = new URLSearchParams(window.location.search);
  const id = params.get("id");
  if (!id) {
    container.innerHTML = `<div class="sms-empty-state"><i class="fa-solid fa-triangle-exclamation"></i><p>No student specified.</p></div>`;
    return;
  }

  showSpinner();
  try {
    const { data: s } = await Api.getStudent(id);
    renderProfile(s);
  } catch (err) {
    container.innerHTML = `<div class="sms-empty-state"><i class="fa-solid fa-triangle-exclamation"></i><p>Student not found.</p></div>`;
  } finally {
    hideSpinner();
  }
}

function renderProfile(s) {
  document.getElementById("profileHeaderPhoto").src = s.photo
    ? Api.photoUrl(s.photo)
    : `https://ui-avatars.com/api/?name=${encodeURIComponent(s.full_name)}&background=2f6fed&color=fff&size=128`;
  document.getElementById("profileName").textContent = s.full_name;
  document.getElementById("profileMeta").textContent = `${s.student_id} • ${s.department} • Year ${s.year}`;
  document.getElementById("profileStatus").innerHTML = `<span class="sms-badge ${statusBadgeClass(s.status)}">${s.status}</span>`;

  document.getElementById("editProfileLink").href = `edit-student.html?id=${s.id}`;

  const academic = [
    ["University", s.university_name],
    ["Roll Number", s.roll_number],
    ["Department", s.department],
    ["Year", s.year],
    ["Semester", s.semester],
    ["Attendance", `${s.attendance}%`],
    ["CGPA", s.cgpa],
  ];
  const personal = [
    ["Gender", s.gender],
    ["Date of Birth", formatDate(s.dob)],
    ["Phone", s.phone],
    ["Email", s.email],
    ["Address", s.address],
  ];
  const parent = [
    ["Parent Name", s.parent_name],
    ["Parent Phone", s.parent_phone],
  ];
  const meta = [
    ["Created", formatDate(s.created_at)],
    ["Last Updated", formatDate(s.updated_at)],
  ];

  document.getElementById("academicDetails").innerHTML = renderDetailRows(academic);
  document.getElementById("personalDetails").innerHTML = renderDetailRows(personal);
  document.getElementById("parentDetails").innerHTML = renderDetailRows(parent);
  document.getElementById("metaDetails").innerHTML = renderDetailRows(meta);

  // Render marks details
  const marks = [
    { label: "Internal 1", val: s.internal_1 || 0, max: 30, color: "var(--sms-navy)" },
    { label: "Internal 2", val: s.internal_2 || 0, max: 30, color: "var(--sms-navy)" },
    { label: "Assignments", val: s.assignments || 0, max: 10, color: "var(--sms-sky)" },
    { label: "Mid Exam", val: s.mid || 0, max: 30, color: "var(--sms-warning)" },
    { label: "Lab / Practicals", val: s.lab || 0, max: 50, color: "var(--sms-success)" },
    { label: "Final Exam", val: s.final_exam || 0, max: 100, color: "var(--sms-blue)" }
  ];

  const marksContainer = document.getElementById("marksContainer");
  if (marksContainer) {
    marksContainer.innerHTML = marks.map(m => {
      const pct = ((m.val / m.max) * 100).toFixed(0);
      return `
        <div class="col-6 col-md-2">
          <div class="p-3 border rounded" style="background: var(--sms-sky-light); border-color: var(--sms-gray-100) !important;">
            <div style="font-size:10px; text-transform:uppercase; font-weight:700; color:var(--sms-text-muted);">${m.label}</div>
            <div class="my-2" style="font-size: 18px; font-weight:700; color:${m.color};">${m.val} <span style="font-size:11px; color:var(--sms-text-muted);">/ ${m.max}</span></div>
            <div class="progress" style="height: 5px;">
              <div class="progress-bar" style="width: ${pct}%; background-color: ${m.color};"></div>
            </div>
            <small class="text-muted d-block mt-1" style="font-size: 10px;">${pct}% scored</small>
          </div>
        </div>
      `;
    }).join("");
  }

  document.getElementById("deleteProfileBtn")?.addEventListener("click", () => handleDeleteStudent(s.id, s.full_name).then(() => {
    setTimeout(() => (window.location.href = "students.html"), 700);
  }));
}

function renderDetailRows(pairs) {
  return pairs
    .map(([label, value]) => `<div class="sms-detail-row"><span>${label}</span><span>${value ?? "-"}</span></div>`)
    .join("");
}

// ============================================================
// UNIVERSITIES PAGE
// ============================================================

async function initUniversitiesPage() {
  const container = document.getElementById("universityCards");
  if (!container) return;

  showSpinner();
  try {
    const { data } = await Api.getUniversities();
    renderUniversityCards(data);
  } catch (err) {
    showToast("error", "Couldn't load universities", err.message);
  } finally {
    hideSpinner();
  }
}

function renderUniversityCards(universities) {
  const container = document.getElementById("universityCards");
  const icons = ["fa-building-columns", "fa-graduation-cap", "fa-landmark"];
  container.innerHTML = universities
    .map(
      (u, idx) => `
    <div class="col-md-6 col-lg-4">
      <div class="sms-card sms-university-card sms-fade-in">
        <div class="sms-university-card__header">
          <div class="sms-university-card__badge"><i class="fa-solid ${icons[idx % icons.length]}"></i></div>
          <div>
            <p class="sms-university-card__name">${u.name}</p>
            <p class="sms-university-card__location mb-0"><i class="fa-solid fa-location-dot me-1"></i>${u.location}</p>
          </div>
        </div>
        <div class="sms-university-card__stats">
          <div class="sms-university-card__stat"><strong>${u.total_students}</strong><span>Students</span></div>
          <div class="sms-university-card__stat"><strong>${u.average_attendance}%</strong><span>Attendance</span></div>
          <div class="sms-university-card__stat"><strong>${u.average_cgpa}</strong><span>CGPA</span></div>
        </div>
        <a href="students.html?university_id=${u.id}" class="btn btn-sms-primary w-100">View Students</a>
      </div>
    </div>`
    )
    .join("");
}

// ============================================================
// INIT
// ============================================================

document.addEventListener("DOMContentLoaded", () => {
  initStudentListPage();
  initStudentFormPage();
  initStudentProfilePage();
  initUniversitiesPage();
});
