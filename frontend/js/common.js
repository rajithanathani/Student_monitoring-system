/**
 * common.js
 * Shared UI helpers used across every page: toast notifications, the
 * loading spinner overlay, the confirmation dialog, sidebar toggle for
 * mobile, and the dark mode switch.
 */

// ---------------- Toast notifications ----------------
function ensureToastStack() {
  let stack = document.querySelector(".sms-toast-stack");
  if (!stack) {
    stack = document.createElement("div");
    stack.className = "sms-toast-stack";
    document.body.appendChild(stack);
  }
  return stack;
}

const ICONS = {
  success: "fa-circle-check",
  error: "fa-circle-exclamation",
  info: "fa-circle-info",
};

function showToast(type, title, message = "") {
  const stack = ensureToastStack();
  const toast = document.createElement("div");
  toast.className = `sms-toast sms-toast--${type}`;
  toast.innerHTML = `
    <i class="fa-solid ${ICONS[type] || ICONS.info}" style="color: var(--sms-${type === "error" ? "danger" : type === "success" ? "success" : "blue"});"></i>
    <div>
      <strong>${title}</strong>
      ${message ? `<p>${message}</p>` : ""}
    </div>
  `;
  stack.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.25s ease";
    setTimeout(() => toast.remove(), 250);
  }, 3800);
}

// ---------------- Loading spinner ----------------
function showSpinner() {
  if (document.querySelector(".sms-spinner-overlay")) return;
  const overlay = document.createElement("div");
  overlay.className = "sms-spinner-overlay";
  overlay.innerHTML = '<div class="sms-spinner"></div>';
  document.body.appendChild(overlay);
}

function hideSpinner() {
  const overlay = document.querySelector(".sms-spinner-overlay");
  if (overlay) overlay.remove();
}

// ---------------- Confirmation dialog (Bootstrap modal built on the fly) ----------------
function confirmAction({ title = "Are you sure?", message = "", confirmText = "Delete", confirmClass = "btn-danger" } = {}) {
  return new Promise((resolve) => {
    const existing = document.getElementById("sms-confirm-modal");
    if (existing) existing.remove();

    const modalHtml = `
      <div class="modal fade" id="sms-confirm-modal" tabindex="-1" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
          <div class="modal-content" style="border-radius: 16px; border:none;">
            <div class="modal-body p-4 text-center">
              <div class="mb-3">
                <i class="fa-solid fa-triangle-exclamation" style="font-size: 38px; color: var(--sms-warning);"></i>
              </div>
              <h5 class="mb-2">${title}</h5>
              <p class="text-muted mb-4" style="font-size: 13.5px;">${message}</p>
              <div class="d-flex justify-content-center gap-2">
                <button type="button" class="btn btn-sms-outline" data-action="cancel">Cancel</button>
                <button type="button" class="btn ${confirmClass}" data-action="confirm" style="border-radius: 10px; font-weight:600;">${confirmText}</button>
              </div>
            </div>
          </div>
        </div>
      </div>`;
    document.body.insertAdjacentHTML("beforeend", modalHtml);

    const modalEl = document.getElementById("sms-confirm-modal");
    const modal = new bootstrap.Modal(modalEl);

    modalEl.querySelector('[data-action="confirm"]').addEventListener("click", () => {
      modal.hide();
      resolve(true);
    });
    modalEl.querySelector('[data-action="cancel"]').addEventListener("click", () => {
      resolve(false);
    });
    modalEl.addEventListener("hidden.bs.modal", () => modalEl.remove());

    modal.show();
  });
}

// ---------------- Sidebar toggle (mobile) ----------------
function initSidebarToggle() {
  const toggleBtn = document.querySelector(".sms-sidebar-toggle");
  const sidebar = document.querySelector(".sms-sidebar");
  if (!toggleBtn || !sidebar) return;
  toggleBtn.addEventListener("click", () => sidebar.classList.toggle("show"));
  document.addEventListener("click", (e) => {
    if (
      window.innerWidth <= 991 &&
      sidebar.classList.contains("show") &&
      !sidebar.contains(e.target) &&
      !toggleBtn.contains(e.target)
    ) {
      sidebar.classList.remove("show");
    }
  });
}

// ---------------- Dark mode ----------------
function initDarkMode() {
  const toggle = document.getElementById("darkModeToggle");
  const stored = localStorage.getItem("sms-theme");
  if (stored === "dark") {
    document.documentElement.setAttribute("data-theme", "dark");
    if (toggle) toggle.checked = true;
  }
  if (!toggle) return;
  toggle.addEventListener("change", () => {
    if (toggle.checked) {
      document.documentElement.setAttribute("data-theme", "dark");
      localStorage.setItem("sms-theme", "dark");
    } else {
      document.documentElement.removeAttribute("data-theme");
      localStorage.setItem("sms-theme", "light");
    }
  });
}

// ---------------- Active nav link highlighting ----------------
function highlightActiveNav() {
  const current = window.location.pathname.split("/").pop() || "index.html";
  document.querySelectorAll(".sms-nav__link").forEach((link) => {
    const href = link.getAttribute("href").split("/").pop();
    if (href === current) link.classList.add("active");
  });
}

// ---------------- Small formatting helpers ----------------
function formatDate(iso) {
  if (!iso) return "-";
  const d = new Date(iso);
  return d.toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

function statusBadgeClass(status) {
  const map = {
    Active: "sms-badge--active",
    Inactive: "sms-badge--inactive",
    Graduated: "sms-badge--graduated",
    Suspended: "sms-badge--suspended",
  };
  return map[status] || "sms-badge--inactive";
}

function initials(name) {
  if (!name) return "?";
  return name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

document.addEventListener("DOMContentLoaded", () => {
  initSidebarToggle();
  initDarkMode();
  highlightActiveNav();
});
