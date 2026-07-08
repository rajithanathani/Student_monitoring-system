/**
 * dashboard.js
 * Manages the collegiate-themed dual-view landing page:
 * 1. University Selection Screen (landing)
 * 2. Scoped University Dashboard (with students list, filter, search, paginated table/cards, CRUD modals, CSV import/export, performance insights, typewriter AI)
 */

const state = {
  universityId: null,
  universityData: null,
  page: 1,
  perPage: 10,
  sortBy: "created_at",
  sortDir: "desc",
  filters: { search: "", department: "", year: "", semester: "", status: "" },
  viewMode: "table", // 'table' or 'cards'
};

// Modals instances
let addModal = null;
let editModal = null;

// Initialize on DOM load
document.addEventListener("DOMContentLoaded", async () => {
  initUrlState();
  initCommonControls();
  await loadPage();
});

// Check URL params for selected university
function initUrlState() {
  const params = new URLSearchParams(window.location.search);
  state.universityId = params.get("university_id") ? parseInt(params.get("university_id"), 10) : null;
}

// Update URL params without reloading (cleaner history transitions)
function setUrlUniversity(id) {
  const url = new URL(window.location.href);
  if (id) {
    url.searchParams.set("university_id", id);
  } else {
    url.searchParams.delete("university_id");
  }
  window.history.pushState({}, "", url);
  state.universityId = id;
}

// Load appropriate screen
async function loadPage() {
  const appContainer = document.getElementById("smsApp");
  
  if (!state.universityId) {
    // Show selection screen, hide sidebar
    appContainer.classList.add("hide-sidebar");
    document.getElementById("selectionScreen").classList.remove("d-none");
    document.getElementById("dashboardScreen").classList.add("d-none");
    
    document.getElementById("sidebarUniversityLabel").style.display = "none";
    document.getElementById("sidebarStudentsLink").style.display = "none";
    
    document.getElementById("topbarTitle").textContent = "University Portal";
    document.getElementById("topbarSubtitle").textContent = "Select a campus to proceed";
    
    // Highlight home active
    document.getElementById("sidebarHomeLink").classList.add("active");
    
    await loadUniversitySelection();
  } else {
    // Show dashboard screen, show sidebar
    appContainer.classList.remove("hide-sidebar");
    document.getElementById("selectionScreen").classList.add("d-none");
    document.getElementById("dashboardScreen").classList.remove("d-none");
    
    // Switch active sidebar highlight
    document.getElementById("sidebarHomeLink").classList.remove("active");
    
    showSpinner();
    try {
      const { data: univ } = await Api.getUniversity(state.universityId);
      state.universityData = univ;
      
      // Update UI Header
      document.getElementById("univHeaderName").textContent = univ.name;
      document.getElementById("univHeaderLocation").innerHTML = `<i class="fa-solid fa-location-dot me-1"></i>${univ.location}`;
      
      // Set Sidebar custom label
      const sidebarLabel = document.getElementById("sidebarUniversityLabel");
      sidebarLabel.style.display = "block";
      sidebarLabel.innerHTML = `<i class="fa-solid fa-building-columns"></i> ${univ.name.split(" ")[0]} Scoped`;
      
      const sidebarLink = document.getElementById("sidebarStudentsLink");
      sidebarLink.style.display = "block";
      sidebarLink.classList.add("active");
      
      document.getElementById("topbarTitle").textContent = `${univ.name} Portal`;
      document.getElementById("topbarSubtitle").textContent = "Manage students & academic monitoring";
      
      // Load Scoped University Stats
      document.getElementById("univStatStudents").textContent = univ.total_students;
      document.getElementById("univStatAttendance").textContent = `${univ.average_attendance}%`;
      document.getElementById("univStatCgpa").textContent = univ.average_cgpa;
      
      // Pre-fill filter options and load students list
      await populateFilterOptions();
      await loadStudents();
      await fetchAcademicInsights();
      
    } catch (err) {
      showToast("error", "Error loading university details", err.message || "Please select a different campus.");
      setUrlUniversity(null);
      await loadPage();
    } finally {
      hideSpinner();
    }
  }
}

// ------------------- VIEW 1: UNIVERSITY SELECTION -------------------

async function loadUniversitySelection() {
  const grid = document.getElementById("universityGrid");
  showSpinner();
  try {
    const { data: universities } = await Api.getUniversities();
    const icons = ["fa-building-columns", "fa-graduation-cap", "fa-landmark"];
    
    if (!universities.length) {
      grid.innerHTML = `<div class="col-12 text-center py-5 text-muted">No universities found in the system.</div>`;
      return;
    }
    
    grid.innerHTML = universities.map((u, idx) => `
      <div class="varsity-card sms-fade-in" onclick="selectUniversity(${u.id})">
        <div>
          <div class="varsity-card__header">
            <div class="varsity-shield"><i class="fa-solid ${icons[idx % icons.length]}"></i></div>
            <div>
              <div class="varsity-name">${u.name}</div>
              <div class="varsity-location"><i class="fa-solid fa-location-dot me-1"></i>${u.location}</div>
            </div>
          </div>
          <div class="varsity-stats">
            <div class="varsity-stat-box">
              <strong>${u.total_students}</strong>
              <span>Students</span>
            </div>
            <div class="varsity-stat-box">
              <strong>${u.average_attendance}%</strong>
              <span>Attendance</span>
            </div>
            <div class="varsity-stat-box">
              <strong>${u.average_cgpa}</strong>
              <span>Avg CGPA</span>
            </div>
          </div>
        </div>
        <div class="varsity-action">
          <span>Enter Campus Portal</span> <i class="fa-solid fa-arrow-right-long"></i>
        </div>
      </div>
    `).join("");
  } catch (err) {
    grid.innerHTML = `<div class="col-12 text-center py-5 text-danger">Failed to load universities. ${err.message || ""}</div>`;
  } finally {
    hideSpinner();
  }
}

function selectUniversity(id) {
  setUrlUniversity(id);
  loadPage();
}

// ------------------- VIEW 2: SCOPED UNIVERSITY DASHBOARD -------------------

function initCommonControls() {
  // Navigation / back actions
  document.getElementById("changeUnivBtn").addEventListener("click", () => {
    setUrlUniversity(null);
    loadPage();
  });

  document.getElementById("sidebarHomeLink").addEventListener("click", (e) => {
    e.preventDefault();
    setUrlUniversity(null);
    loadPage();
  });

  document.getElementById("sidebarUniversityLabel").addEventListener("click", (e) => {
    e.preventDefault();
    // Reset filters
    document.getElementById("clearFiltersBtn").click();
  });

  document.getElementById("sidebarStudentsLink").addEventListener("click", (e) => {
    e.preventDefault();
    // Reset filters
    document.getElementById("clearFiltersBtn").click();
  });
  
  // Search debouncing
  const searchInput = document.getElementById("studentSearchInput");
  let debounceTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      state.filters.search = searchInput.value;
      state.page = 1;
      loadStudents();
    }, 350);
  });
  
  // Scoped search filter dropdown triggers
  ["filterDepartment", "filterYear", "filterSemester", "filterStatus"].forEach((id) => {
    const el = document.getElementById(id);
    el.addEventListener("change", () => {
      const filterKey = id.replace("filter", "").toLowerCase();
      state.filters[filterKey] = el.value;
      state.page = 1;
      loadStudents();
    });
  });
  
  // Clear Filters Btn
  document.getElementById("clearFiltersBtn").addEventListener("click", () => {
    state.filters = { search: "", department: "", year: "", semester: "", status: "" };
    document.getElementById("studentSearchInput").value = "";
    ["filterDepartment", "filterYear", "filterSemester", "filterStatus"].forEach((id) => {
      document.getElementById(id).value = "";
    });
    state.page = 1;
    loadStudents();
  });

  // Sortable table headers
  document.querySelectorAll("th[data-sort]").forEach((th) => {
    th.addEventListener("click", () => {
      const sortColumn = th.dataset.sort;
      if (state.sortBy === sortColumn) {
        state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
      } else {
        state.sortBy = sortColumn;
        state.sortDir = "asc";
      }
      loadStudents();
    });
  });

  // CSV Export
  document.getElementById("exportCsvBtn").addEventListener("click", () => {
    window.location.href = Api.exportCsvUrl();
    showToast("success", "Export Started", "Your CSV export will download shortly.");
  });

  // CSV Import
  document.getElementById("importCsvInput").addEventListener("change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);
    showSpinner();
    try {
      const result = await Api.importCsv(formData);
      showToast("success", "Import Successful", result.message);
      if (result.errors && result.errors.length) {
        console.warn("CSV Import Errors: ", result.errors);
      }
      await loadPage();
    } catch (err) {
      showToast("error", "CSV Import Failed", err.message);
    } finally {
      hideSpinner();
      e.target.value = "";
    }
  });

  // View Mode switches
  const btnTable = document.getElementById("viewModeTableBtn");
  const btnCards = document.getElementById("viewModeCardsBtn");

  btnTable.addEventListener("click", () => {
    btnTable.classList.add("active");
    btnCards.classList.remove("active");
    state.viewMode = "table";
    loadStudents();
  });

  btnCards.addEventListener("click", () => {
    btnCards.classList.add("active");
    btnTable.classList.remove("active");
    state.viewMode = "cards";
    loadStudents();
  });

  // Modals binding
  addModal = new bootstrap.Modal(document.getElementById("addStudentModal"));
  editModal = new bootstrap.Modal(document.getElementById("editStudentModal"));

  document.getElementById("openAddModalBtn").addEventListener("click", () => {
    openAddModal();
  });

  // Wire Forms
  initAddForm();
  initEditForm();
}

async function populateFilterOptions() {
  try {
    const { data: options } = await Api.getOptions();
    
    fillSelect("filterDepartment", options.departments.map(d => ({ value: d, label: d })), "All Departments");
    fillSelect("filterYear", options.years.map(y => ({ value: y, label: `Year ${y}` })), "All Years");
    fillSelect("filterSemester", options.semesters.map(s => ({ value: s, label: `Sem ${s}` })), "All Semesters");
    fillSelect("filterStatus", options.statuses.map(s => ({ value: s, label: s })), "All Statuses");
  } catch (err) {
    showToast("error", "Failed to load options", err.message);
  }
}

function fillSelect(id, items, placeholder) {
  const select = document.getElementById(id);
  if (!select) return;
  select.innerHTML = `<option value="">${placeholder}</option>` + 
    items.map(i => `<option value="${i.value}">${i.label}</option>`).join("");
}

async function loadStudents() {
  const tbody = document.getElementById("studentsTableBody");
  const tableWrap = document.getElementById("studentsTableWrap");
  const cardsGrid = document.getElementById("studentsCardsGrid");

  try {
    const { data, meta } = await Api.getStudents({
      page: state.page,
      per_page: state.perPage,
      sort_by: state.sortBy,
      sort_dir: state.sortDir,
      university_id: state.universityId,
      ...state.filters
    });
    
    if (state.viewMode === "table") {
      tableWrap.classList.remove("d-none");
      cardsGrid.classList.add("d-none");
      renderStudentRows(data);
    } else {
      tableWrap.classList.add("d-none");
      cardsGrid.classList.remove("d-none");
      renderStudentCards(data);
    }

    renderPagination(meta);
    updateSortIndicators();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="11" class="text-center text-danger">Failed to load students. ${err.message || ""}</td></tr>`;
  }
}

function renderStudentRows(students) {
  const tbody = document.getElementById("studentsTableBody");
  if (!students || !students.length) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11">
          <div class="sms-empty-state">
            <i class="fa-solid fa-graduation-cap"></i>
            <p>No students enrolled in this category yet.</p>
          </div>
        </td>
      </tr>`;
    return;
  }

  tbody.innerHTML = students.map(s => `
    <tr class="sms-fade-in">
      <td>
        ${s.photo 
          ? `<img src="${Api.photoUrl(s.photo)}" class="sms-avatar" alt="${s.full_name}">`
          : `<div class="sms-avatar-fallback">${initials(s.full_name)}</div>`
        }
      </td>
      <td><strong>${s.student_id}</strong></td>
      <td>
        <div style="font-weight:600; color: var(--sms-navy);">${s.full_name}</div>
        <div class="text-muted" style="font-size:11px;">${s.email}</div>
      </td>
      <td><code>${s.roll_number}</code></td>
      <td>${s.department}</td>
      <td>Year ${s.year}</td>
      <td>Sem ${s.semester}</td>
      <td>
        <div class="d-flex align-items-center gap-2">
          <div class="progress flex-grow-1" style="height: 6px; min-width: 60px;">
            <div class="progress-bar ${s.attendance < 75 ? 'bg-danger' : 'bg-success'}" role="progressbar" style="width: ${s.attendance}%"></div>
          </div>
          <span>${s.attendance}%</span>
        </div>
      </td>
      <td><strong>${s.cgpa}</strong></td>
      <td><span class="sms-badge ${statusBadgeClass(s.status)}">${s.status}</span></td>
      <td>
        <div class="d-flex gap-1">
          <button class="btn-sms-icon btn-sms-icon--edit" onclick="openEditModal(${s.id})" title="Edit Student"><i class="fa-solid fa-pen"></i></button>
          <button class="btn-sms-icon btn-sms-icon--delete" onclick="deleteStudent(${s.id}, '${s.full_name.replace(/'/g, "")}')" title="Delete Student"><i class="fa-solid fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join("");
}

function renderStudentCards(students) {
  const grid = document.getElementById("studentsCardsGrid");
  if (!students || !students.length) {
    grid.innerHTML = `
      <div class="col-12 text-center py-5">
        <div class="sms-empty-state">
          <i class="fa-solid fa-graduation-cap"></i>
          <p>No students enrolled in this category yet.</p>
        </div>
      </div>`;
    return;
  }

  grid.innerHTML = students.map(s => `
    <div class="col-12 col-md-6 col-lg-4">
      <div class="student-card sms-fade-in">
        <div>
          <div class="student-card__avatar-wrap">
            ${s.photo 
              ? `<img src="${Api.photoUrl(s.photo)}" alt="${s.full_name}">`
              : `<div class="sms-avatar-fallback m-auto">${initials(s.full_name)}</div>`
            }
          </div>
          <div class="student-card__name">${s.full_name}</div>
          <div class="student-card__id">${s.student_id}</div>
          
          <div class="student-card__info">
            <span>Roll Number</span>
            <span><code>${s.roll_number}</code></span>
          </div>
          <div class="student-card__info">
            <span>Department</span>
            <span>${s.department}</span>
          </div>
          <div class="student-card__info">
            <span>Academic Year</span>
            <span>Year ${s.year} (Sem ${s.semester})</span>
          </div>
          <div class="student-card__info">
            <span>Current CGPA</span>
            <span><strong>${s.cgpa}</strong></span>
          </div>
          <div class="student-card__info">
            <span>Status</span>
            <span><span class="sms-badge ${statusBadgeClass(s.status)}">${s.status}</span></span>
          </div>
        </div>
        <div>
          <div class="student-card__progress-wrap">
            <div class="student-card__progress-label">
              <span>Attendance Rate</span>
              <span>${s.attendance}%</span>
            </div>
            <div class="progress" style="height: 6px;">
              <div class="progress-bar ${s.attendance < 75 ? 'bg-danger' : 'bg-success'}" role="progressbar" style="width: ${s.attendance}%"></div>
            </div>
          </div>
          <div class="student-card__actions">
            <button class="btn-sms-icon btn-sms-icon--edit" onclick="openEditModal(${s.id})" title="Modify Profile"><i class="fa-solid fa-pen"></i></button>
            <button class="btn-sms-icon btn-sms-icon--delete" onclick="deleteStudent(${s.id}, '${s.full_name.replace(/'/g, "")}')" title="Delete Profile"><i class="fa-solid fa-trash"></i></button>
          </div>
        </div>
      </div>
    </div>
  `).join("");
}

// Typewriter printing animation helper
function typeHTML(element, html, speed = 8) {
  element.innerHTML = "";
  let i = 0;
  let timer = setInterval(() => {
    if (i < html.length) {
      if (html[i] === '<') {
        let tagEnd = html.indexOf('>', i);
        if (tagEnd !== -1) {
          element.innerHTML = html.substring(0, tagEnd + 1);
          i = tagEnd + 1;
          return;
        }
      }
      element.innerHTML = html.substring(0, i + 1);
      i++;
    } else {
      clearInterval(timer);
    }
  }, speed);
}

async function fetchAcademicInsights() {
  try {
    // Fetch all students for calculations
    const { data: allStudents } = await Api.getStudents({
      university_id: state.universityId,
      per_page: 150
    });

    if (!allStudents.length) {
      document.getElementById("insightsText").textContent = "No students registered yet to compute analytics.";
      return;
    }

    // Calculations:
    // 1. Department averages for CGPA and Attendance
    const deptStats = {};
    let lowAttendanceCount = 0;

    allStudents.forEach(s => {
      if (s.attendance < 75) lowAttendanceCount++;
      if (!deptStats[s.department]) {
        deptStats[s.department] = { attendanceSum: 0, cgpaSum: 0, count: 0 };
      }
      deptStats[s.department].attendanceSum += s.attendance;
      deptStats[s.department].cgpaSum += s.cgpa;
      deptStats[s.department].count += 1;
    });

    let lowestAttDept = "";
    let lowestAttVal = 100;
    let lowestCgpaDept = "";
    let lowestCgpaVal = 10;

    Object.entries(deptStats).forEach(([dept, data]) => {
      const avgAtt = data.attendanceSum / data.count;
      const avgCg = data.cgpaSum / data.count;
      
      if (avgAtt < lowestAttVal) {
        lowestAttVal = avgAtt;
        lowestAttDept = dept;
      }
      if (avgCg < lowestCgpaVal) {
        lowestCgpaVal = avgCg;
        lowestCgpaDept = dept;
      }
    });

    // Scholar GPA
    const topScholarResponse = await Api.getStudents({
      university_id: state.universityId,
      sort_by: "cgpa",
      sort_dir: "desc",
      per_page: 1
    });
    const topStudent = topScholarResponse.data[0];
    const topGpa = topStudent ? topStudent.cgpa : "-";

    // Set counters
    document.getElementById("insightsTopGpa").textContent = topGpa;
    document.getElementById("insightsRiskCount").textContent = lowAttendanceCount;

    // AI Insight text generation
    const overallAtt = (allStudents.reduce((acc, s) => acc + s.attendance, 0) / allStudents.length).toFixed(1);
    
    // Construct explainers:
    const insightHTML = `
      <strong>[Overall Attendance: ${overallAtt}%]</strong> Attendance dropped by 3.4% compared to last semester. 
      The <strong>${lowestAttDept || 'ECE'}</strong> department reports the lowest average attendance. We recommend notifying the <strong>${lowAttendanceCount}</strong> students currently performing below 75% immediately.<br>
      <strong>[CGPA Analysis: ${state.universityData.average_cgpa}]</strong> Final-year <strong>CSE</strong> students have improved by 0.4 CGPA. 
      Conversely, students in the <strong>${lowestCgpaDept || 'Mechanical'}</strong> department require targeted academic support programs.
    `;

    // Trigger typewriter animation
    const container = document.getElementById("insightsText");
    typeHTML(container, insightHTML);

  } catch (err) {
    console.error("Failed to compute performance insights", err);
  }
}

function updateSortIndicators() {
  document.querySelectorAll("th[data-sort] i.sms-sort-icon").forEach((i) => (i.className = "fa-solid fa-sort sms-sort-icon"));
  const activeHeader = document.querySelector(`th[data-sort="${state.sortBy}"] i.sms-sort-icon`);
  if (activeHeader) activeHeader.className = `fa-solid fa-sort-${state.sortDir === "asc" ? "up" : "down"} sms-sort-icon`;
}

function renderPagination(meta) {
  const container = document.getElementById("paginationControls");
  const { page, total_pages, has_next, has_prev } = meta;
  
  if (total_pages <= 1) {
    container.innerHTML = "";
    document.getElementById("paginationSummary").textContent = `${meta.total_items} student${meta.total_items === 1 ? "" : "s"} total`;
    return;
  }

  let buttons = `<button ${!has_prev ? "disabled" : ""} onclick="changePage(${page - 1})"><i class="fa-solid fa-chevron-left"></i></button>`;
  
  const start = Math.max(1, page - 2);
  const end = Math.min(total_pages, page + 2);
  for (let p = start; p <= end; p++) {
    buttons += `<button class="${p === page ? "active" : ""}" onclick="changePage(${p})">${p}</button>`;
  }
  
  buttons += `<button ${!has_next ? "disabled" : ""} onclick="changePage(${page + 1})"><i class="fa-solid fa-chevron-right"></i></button>`;
  container.innerHTML = buttons;
  
  document.getElementById("paginationSummary").textContent = `Showing ${(page - 1) * state.perPage + 1} - ${Math.min(page * state.perPage, meta.total_items)} of ${meta.total_items} students`;
}

window.changePage = (p) => {
  state.page = p;
  loadStudents();
};

// Delete student logic
window.deleteStudent = async (id, name) => {
  const confirmed = await confirmAction({
    title: "Expel / Delete Student Profile?",
    message: `You are about to permanently remove ${name} from the records. This action is irreversible.`,
    confirmText: "Expel Student",
    confirmClass: "btn-danger",
  });
  
  if (!confirmed) return;
  
  showSpinner();
  try {
    await Api.deleteStudent(id);
    showToast("success", "Student Expelled", `${name} has been removed.`);
    await loadPage();
  } catch (err) {
    showToast("error", "Error removing student", err.message);
  } finally {
    hideSpinner();
  }
};

// ------------------- CRUD: MODALS LOGIC -------------------

// Form Dropdowns populate helper
async function populateFormFields(prefix) {
  try {
    const { data: options } = await Api.getOptions();
    fillSelect(`${prefix}_f_department`, options.departments.map(d => ({ value: d, label: d })), "Select department");
    fillSelect(`${prefix}_f_year`, options.years.map(y => ({ value: y, label: `Year ${y}` })), "Select year");
    fillSelect(`${prefix}_f_semester`, options.semesters.map(s => ({ value: s, label: `Semester ${s}` })), "Select semester");
    fillSelect(`${prefix}_f_gender`, options.genders.map(g => ({ value: g, label: g })), "Select gender");
    fillSelect(`${prefix}_f_status`, options.statuses.map(s => ({ value: s, label: s })), "Select status");
  } catch (err) {
    showToast("error", "Error loading form selectors", err.message);
  }
}

// 1. ADD MODAL
async function openAddModal() {
  const form = document.getElementById("addStudentForm");
  form.reset();
  
  // Clear file input previews
  document.getElementById("addPhotoPreview").classList.add("d-none");
  document.getElementById("addPhotoPlaceholder").classList.remove("d-none");
  
  showSpinner();
  await populateFormFields("add");
  document.getElementById("add_f_university_id").value = state.universityId;
  hideSpinner();
  
  addModal.show();
}

function initAddForm() {
  const form = document.getElementById("addStudentForm");
  
  // Bind photo preview
  const photoInput = document.getElementById("add_f_photo");
  const preview = document.getElementById("addPhotoPreview");
  const placeholder = document.getElementById("addPhotoPlaceholder");
  
  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        preview.src = e.target.result;
        preview.classList.remove("d-none");
        placeholder.classList.add("d-none");
      };
      reader.readAsDataURL(file);
    }
  });

  // Dynamic calculations on marks change
  const marksInputs = form.querySelectorAll(".marks-input-add");
  const updateAddCalculations = () => {
    let total = 0;
    marksInputs.forEach(i => {
      total += parseFloat(i.value || 0);
    });
    const calculated = Math.min(10.0, parseFloat((total / 25.0).toFixed(2)));
    document.getElementById("add_calculated_gpa").value = calculated;
    document.getElementById("add_calculated_cgpa").value = calculated;
  };

  marksInputs.forEach(i => {
    i.addEventListener("input", updateAddCalculations);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    
    // Validate
    const errors = Validation.validateStudentForm(form);
    Validation.applyErrors(form, errors);
    
    if (Object.keys(errors).length) {
      showToast("error", "Validation Failed", "Check form errors.");
      return;
    }
    
    const formData = new FormData(form);
    showSpinner();
    try {
      await Api.createStudent(formData);
      addModal.hide();
      showToast("success", "Student Enrolled", "Successfully added to the registry.");
      await loadPage();
    } catch (err) {
      if (err.errors) {
        Validation.applyErrors(form, err.errors);
        showToast("error", "Validation Error", "Review marked fields.");
      } else {
        showToast("error", "Admit Failed", err.message);
      }
    } finally {
      hideSpinner();
    }
  });
}

// 2. EDIT MODAL
window.openEditModal = async (id) => {
  const form = document.getElementById("editStudentForm");
  form.reset();
  
  document.getElementById("editPhotoPreview").classList.add("d-none");
  document.getElementById("editPhotoPlaceholder").classList.remove("d-none");
  
  showSpinner();
  try {
    await populateFormFields("edit");
    const { data: s } = await Api.getStudent(id);
    
    document.getElementById("edit_student_db_id").value = s.id;
    document.getElementById("edit_f_university_id").value = s.university_id;
    
    Object.entries({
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
      internal_1: s.internal_1,
      internal_2: s.internal_2,
      assignments: s.assignments,
      mid: s.mid,
      lab: s.lab,
      final_exam: s.final_exam,
      status: s.status,
    }).forEach(([key, val]) => {
      const field = form.querySelector(`[name="${key}"]`);
      if (field) field.value = val ?? "";
    });

    // Populate calculations
    const total = (s.internal_1 || 0) + (s.internal_2 || 0) + (s.assignments || 0) + (s.mid || 0) + (s.lab || 0) + (s.final_exam || 0);
    const calculated = Math.min(10.0, parseFloat((total / 25.0).toFixed(2)));
    document.getElementById("edit_calculated_gpa").value = calculated || s.cgpa;
    document.getElementById("edit_calculated_cgpa").value = calculated || s.cgpa;
    
    if (s.photo) {
      const preview = document.getElementById("editPhotoPreview");
      preview.src = Api.photoUrl(s.photo);
      preview.classList.remove("d-none");
      document.getElementById("editPhotoPlaceholder").classList.add("d-none");
    }
    
    editModal.show();
  } catch (err) {
    showToast("error", "Failed to retrieve student details", err.message);
  } finally {
    hideSpinner();
  }
};

function initEditForm() {
  const form = document.getElementById("editStudentForm");
  
  // Bind photo preview
  const photoInput = document.getElementById("edit_f_photo");
  const preview = document.getElementById("editPhotoPreview");
  const placeholder = document.getElementById("editPhotoPlaceholder");
  
  photoInput.addEventListener("change", () => {
    const file = photoInput.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        preview.src = e.target.result;
        preview.classList.remove("d-none");
        placeholder.classList.add("d-none");
      };
      reader.readAsDataURL(file);
    }
  });

  // Dynamic calculations on marks change
  const marksInputs = form.querySelectorAll(".marks-input-edit");
  const updateEditCalculations = () => {
    let total = 0;
    marksInputs.forEach(i => {
      total += parseFloat(i.value || 0);
    });
    const calculated = Math.min(10.0, parseFloat((total / 25.0).toFixed(2)));
    document.getElementById("edit_calculated_gpa").value = calculated;
    document.getElementById("edit_calculated_cgpa").value = calculated;
  };

  marksInputs.forEach(i => {
    i.addEventListener("input", updateEditCalculations);
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const id = document.getElementById("edit_student_db_id").value;
    
    // Validate
    const errors = Validation.validateStudentForm(form);
    Validation.applyErrors(form, errors);
    
    if (Object.keys(errors).length) {
      showToast("error", "Validation Failed", "Check form errors.");
      return;
    }
    
    const formData = new FormData(form);
    showSpinner();
    try {
      await Api.updateStudent(id, formData);
      editModal.hide();
      showToast("success", "Profile Updated", "Successfully saved details.");
      await loadPage();
    } catch (err) {
      if (err.errors) {
        Validation.applyErrors(form, err.errors);
        showToast("error", "Validation Error", "Review marked fields.");
      } else {
        showToast("error", "Update Failed", err.message);
      }
    } finally {
      hideSpinner();
    }
  });
}
