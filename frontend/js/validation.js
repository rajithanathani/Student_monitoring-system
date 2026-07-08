/**
 * validation.js
 * Client-side validation mirroring the backend rules, so users get
 * instant feedback before a request is ever sent to the server.
 */

const Validation = {
  EMAIL_REGEX: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
  PHONE_REGEX: /^[6-9]\d{9}$/,

  validateStudentForm(form) {
    const errors = {};
    const get = (name) => form.querySelector(`[name="${name}"]`)?.value?.trim() || "";

    const required = [
      ["university_id", "University"],
      ["full_name", "Full name"],
      ["student_id", "Student ID"],
      ["roll_number", "Roll number"],
      ["department", "Department"],
      ["year", "Year"],
      ["semester", "Semester"],
      ["gender", "Gender"],
      ["dob", "Date of birth"],
      ["phone", "Phone"],
      ["email", "Email"],
      ["parent_name", "Parent name"],
      ["parent_phone", "Parent phone"],
      ["address", "Address"],
      ["attendance", "Attendance"],
      ["cgpa", "CGPA"],
      ["status", "Status"],
    ];

    required.forEach(([field, label]) => {
      if (!get(field)) errors[field] = `${label} is required.`;
    });

    const email = get("email");
    if (email && !this.EMAIL_REGEX.test(email)) {
      errors.email = "Enter a valid email address.";
    }

    const phone = get("phone");
    if (phone && !this.PHONE_REGEX.test(phone)) {
      errors.phone = "Enter a valid 10-digit mobile number.";
    }

    const parentPhone = get("parent_phone");
    if (parentPhone && !this.PHONE_REGEX.test(parentPhone)) {
      errors.parent_phone = "Enter a valid 10-digit mobile number.";
    }

    const attendance = parseFloat(get("attendance"));
    if (get("attendance") && (isNaN(attendance) || attendance < 0 || attendance > 100)) {
      errors.attendance = "Attendance must be between 0 and 100.";
    }

    const cgpa = parseFloat(get("cgpa"));
    if (get("cgpa") && (isNaN(cgpa) || cgpa < 0 || cgpa > 10)) {
      errors.cgpa = "CGPA must be between 0 and 10.";
    }

    const dob = get("dob");
    if (dob) {
      const age = (new Date() - new Date(dob)) / (1000 * 60 * 60 * 24 * 365.25);
      if (age < 15 || age > 60) {
        errors.dob = "Please enter a realistic date of birth.";
      }
    }

    return errors;
  },

  applyErrors(form, errors) {
    // Clear old state
    form.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    form.querySelectorAll(".invalid-feedback").forEach((el) => (el.textContent = ""));

    Object.entries(errors).forEach(([field, message]) => {
      const input = form.querySelector(`[name="${field}"]`);
      if (!input) return;
      input.classList.add("is-invalid");
      let feedback = input.closest(".sms-form-group")?.querySelector(".invalid-feedback");
      if (!feedback) {
        feedback = document.createElement("div");
        feedback.className = "invalid-feedback";
        input.insertAdjacentElement("afterend", feedback);
      }
      feedback.textContent = message;
    });
  },

  clearErrors(form) {
    form.querySelectorAll(".is-invalid").forEach((el) => el.classList.remove("is-invalid"));
    form.querySelectorAll(".invalid-feedback").forEach((el) => (el.textContent = ""));
  },
};
