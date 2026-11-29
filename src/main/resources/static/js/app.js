const state = {
    currentUser: null,
    page: 0,
    size: 5,
    sortBy: "id",
    sortDir: "asc",
    search: "",
    status: "ALL",
    role: "ALL",
    totalPages: 0
};

let searchDebounceTimer = null;

document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    checkSession();
});

function bindEvents() {
    document.getElementById("openRegisterBtn").addEventListener("click", () => openModal("registerModal"));
    document.getElementById("loginToRegisterLink").addEventListener("click", () => openModal("registerModal"));

    document.querySelectorAll("[data-close]").forEach(btn => {
        btn.addEventListener("click", () => closeModal(btn.getAttribute("data-close")));
    });

    document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
        backdrop.addEventListener("click", (e) => {
            if (e.target === backdrop) closeModal(backdrop.id);
        });
    });

    document.getElementById("loginForm").addEventListener("submit", handleLogin);
    document.getElementById("registerForm").addEventListener("submit", handleRegister);
    document.getElementById("editForm").addEventListener("submit", handleEditSubmit);

    document.getElementById("searchInput").addEventListener("input", (e) => {
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
            state.search = e.target.value;
            state.page = 0;
            loadUsers();
        }, 300);
    });

    document.getElementById("statusFilter").addEventListener("change", (e) => {
        state.status = e.target.value;
        state.page = 0;
        loadUsers();
    });

    document.getElementById("roleFilter").addEventListener("change", (e) => {
        state.role = e.target.value;
        state.page = 0;
        loadUsers();
    });

    document.getElementById("pageSizeSelect").addEventListener("change", (e) => {
        state.size = parseInt(e.target.value, 10);
        state.page = 0;
        loadUsers();
    });

    document.getElementById("resetFiltersBtn").addEventListener("click", () => {
        state.search = "";
        state.status = "ALL";
        state.role = "ALL";
        state.sortBy = "id";
        state.sortDir = "asc";
        state.page = 0;

        document.getElementById("searchInput").value = "";
        document.getElementById("statusFilter").value = "ALL";
        document.getElementById("roleFilter").value = "ALL";
        updateSortIndicators();
        loadUsers();
    });

    document.querySelectorAll("th.sortable").forEach(th => {
        th.addEventListener("click", () => {
            const field = th.getAttribute("data-sort");
            if (state.sortBy === field) {
                state.sortDir = state.sortDir === "asc" ? "desc" : "asc";
            } else {
                state.sortBy = field;
                state.sortDir = "asc";
            }
            state.page = 0;
            updateSortIndicators();
            loadUsers();
        });
    });
}

function hasRole(roleName) {
    return Array.isArray(state.currentUser?.roles) && state.currentUser.roles.includes(roleName);
}

/* ==================== AUTHENTICATION ==================== */

async function checkSession() {
    try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
            state.currentUser = await res.json();
            renderAuthenticatedUI();
            loadUsers();
        } else {
            renderUnauthenticatedUI();
        }
    } catch {
        renderUnauthenticatedUI();
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const errorBox = document.getElementById("loginErrorBox");
    errorBox.classList.add("hidden");

    const formData = new URLSearchParams();
    formData.append("email", document.getElementById("loginEmail").value.trim());
    formData.append("password", document.getElementById("loginPassword").value);

    try {
        const res = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: formData
        });

        const data = await res.json();
        if (!res.ok) {
            errorBox.textContent = data.error || "Login failed.";
            errorBox.classList.remove("hidden");
            return;
        }

        document.getElementById("loginForm").reset();
        await checkSession();
        showToast("Welcome back!", "success");
    } catch {
        errorBox.textContent = "Network error while signing in.";
        errorBox.classList.remove("hidden");
    }
}

async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    state.currentUser = null;
    renderUnauthenticatedUI();
    showToast("You have been logged out.", "success");
}

function renderAuthenticatedUI() {
    document.getElementById("loginSection").classList.add("hidden");
    document.getElementById("dashboardSection").classList.remove("hidden");

    const rolesText = (state.currentUser.roles || []).join(", ");
    const navActions = document.getElementById("navActions");
    navActions.innerHTML = `
        <span class="user-pill">${escapeHtml(state.currentUser.firstName)} (${escapeHtml(rolesText)})</span>
        <button type="button" class="btn btn-outline btn-sm" id="navRegisterBtn">+ Register User</button>
        <button type="button" class="btn btn-secondary btn-sm" id="logoutBtn">Logout</button>
    `;
    document.getElementById("navRegisterBtn").addEventListener("click", () => openModal("registerModal"));
    document.getElementById("logoutBtn").addEventListener("click", handleLogout);
    updateSortIndicators();
}

function renderUnauthenticatedUI() {
    document.getElementById("dashboardSection").classList.add("hidden");
    document.getElementById("loginSection").classList.remove("hidden");

    const navActions = document.getElementById("navActions");
    navActions.innerHTML = `
        <button type="button" class="btn btn-outline" id="openRegisterBtn">Register New User</button>
    `;
    document.getElementById("openRegisterBtn").addEventListener("click", () => openModal("registerModal"));
}

/* ==================== REGISTRATION ==================== */

async function handleRegister(e) {
    e.preventDefault();
    clearFormErrors("reg", "registerGeneralError");

    const ageVal = document.getElementById("regAge").value;
    const payload = {
        firstName: document.getElementById("regFirstName").value,
        lastName: document.getElementById("regLastName").value,
        email: document.getElementById("regEmail").value,
        age: ageVal !== "" ? parseInt(ageVal, 10) : null,
        password: document.getElementById("regPassword").value
    };

    try {
        const res = await fetch("/api/auth/register", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
            displayValidationErrors("reg", "registerGeneralError", data);
            return;
        }

        document.getElementById("registerForm").reset();
        closeModal("registerModal");
        showToast(data.message, "success");

        if (state.currentUser) {
            loadUsers();
        }
    } catch {
        displayValidationErrors("reg", "registerGeneralError", { message: "Server error during registration." });
    }
}

/* ==================== USERS TABLE, SORTING & FILTERING ==================== */

async function loadUsers() {
    const params = new URLSearchParams({
        page: state.page,
        size: state.size,
        sortBy: state.sortBy,
        sortDir: state.sortDir
    });

    if (state.search.trim()) params.append("search", state.search.trim());
    if (state.status !== "ALL") params.append("status", state.status);
    if (state.role !== "ALL") params.append("role", state.role);

    try {
        const res = await fetch(`/api/users?${params.toString()}`);
        if (res.status === 401) {
            renderUnauthenticatedUI();
            return;
        }
        const pageData = await res.json();
        state.totalPages = pageData.totalPages;
        renderTable(pageData.content);
        renderPagination(pageData);
    } catch {
        showToast("Failed to load users list.", "error");
    }
}

function renderTable(users) {
    const tbody = document.getElementById("usersTableBody");
    if (!users || users.length === 0) {
        tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding: 2rem; color: var(--muted);">No users found matching your criteria.</td></tr>`;
        return;
    }

    const canEdit = hasRole("ADMIN") || hasRole("EDITOR");
    const isAdmin = hasRole("ADMIN");

    tbody.innerHTML = users.map(u => {
        const isEnabled = u.status === "ENABLED";
        const statusBadge = isEnabled
            ? `<span class="badge badge-enabled">ENABLED</span>`
            : `<span class="badge badge-disabled">DISABLED</span>`;

        const roleBadges = (u.roles || [])
            .map(r => `<span class="badge badge-role">${escapeHtml(r)}</span>`)
            .join("");

        const viewBtn = `<button type="button" class="btn btn-secondary btn-sm" onclick="openViewModal(${u.id})">View</button>`;
        const editBtn = canEdit
            ? `<button type="button" class="btn btn-primary btn-sm" onclick="openEditModal(${u.id})">Edit</button>`
            : "";
        const toggleBtn = isAdmin
            ? `<button type="button" class="btn btn-sm ${isEnabled ? "btn-danger" : "btn-success"}" onclick="toggleUserStatus(${u.id}, '${isEnabled ? "DISABLED" : "ENABLED"}')">
                 ${isEnabled ? "Disable" : "Enable"}
               </button>`
            : "";

        return `
            <tr>
                <td>${u.id}</td>
                <td>${escapeHtml(u.firstName)}</td>
                <td>${escapeHtml(u.lastName)}</td>
                <td>${escapeHtml(u.email)}</td>
                <td>${u.age}</td>
                <td><div class="role-badges">${roleBadges}</div></td>
                <td>${statusBadge}</td>
                <td><div class="action-group">${viewBtn}${editBtn}${toggleBtn}</div></td>
            </tr>
        `;
    }).join("");
}

function updateSortIndicators() {
    document.querySelectorAll("th.sortable").forEach(th => {
        const field = th.getAttribute("data-sort");
        const icon = th.querySelector(".sort-icon");
        if (field === state.sortBy) {
            icon.textContent = state.sortDir === "asc" ? "▲" : "▼";
        } else {
            icon.textContent = "↕";
        }
    });
}

/* ==================== PAGINATION (First, Last, Page 1 Always Visible + Window) ==================== */

function renderPagination(pageData) {
    const info = document.getElementById("paginationInfo");
    const container = document.getElementById("paginationButtons");

    const total = pageData.totalElements;
    const start = total === 0 ? 0 : pageData.page * pageData.size + 1;
    const end = Math.min((pageData.page + 1) * pageData.size, total);
    info.textContent = `Showing ${start} to ${end} of ${total} entries`;

    container.innerHTML = "";
    const totalPages = pageData.totalPages;
    if (totalPages === 0) return;

    const current = pageData.page;

    container.appendChild(createPageButton("First", current === 0, false, () => goToPage(0)));
    container.appendChild(createPageButton("Prev", current === 0, false, () => goToPage(current - 1)));

    const visiblePages = new Set([0]);
    if (totalPages > 1) {
        visiblePages.add(totalPages - 1);
    }
    for (let i = current - 1; i <= current + 1; i++) {
        if (i > 0 && i < totalPages - 1) {
            visiblePages.add(i);
        }
    }

    const sortedPages = Array.from(visiblePages).sort((a, b) => a - b);

    let previousPageIndex = null;
    for (const p of sortedPages) {
        if (previousPageIndex !== null && p - previousPageIndex > 1) {
            const ellipsis = document.createElement("span");
            ellipsis.className = "page-ellipsis";
            ellipsis.textContent = "...";
            container.appendChild(ellipsis);
        }
        container.appendChild(createPageButton(String(p + 1), false, p === current, () => goToPage(p)));
        previousPageIndex = p;
    }

    container.appendChild(createPageButton("Next", current >= totalPages - 1, false, () => goToPage(current + 1)));
    container.appendChild(createPageButton("Last", current >= totalPages - 1, false, () => goToPage(totalPages - 1)));
}

function createPageButton(label, disabled, isActive, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "page-btn" + (isActive ? " active" : "");
    btn.textContent = label;
    btn.disabled = disabled;
    if (!disabled && !isActive) {
        btn.addEventListener("click", onClick);
    }
    return btn;
}

function goToPage(pageIndex) {
    state.page = pageIndex;
    loadUsers();
}

/* ==================== VIEW, EDIT & ADMIN STATUS ACTIONS ==================== */

async function openViewModal(userId) {
    try {
        const res = await fetch(`/api/users/${userId}`);
        if (!res.ok) {
            showToast("Unable to load user details.", "error");
            return;
        }
        const u = await res.json();
        const roleBadges = (u.roles || [])
            .map(r => `<span class="badge badge-role">${escapeHtml(r)}</span>`)
            .join("");

        document.getElementById("viewUserContent").innerHTML = `
            <div class="detail-label">User ID:</div><div>#${u.id}</div>
            <div class="detail-label">First Name:</div><div>${escapeHtml(u.firstName)}</div>
            <div class="detail-label">Last Name:</div><div>${escapeHtml(u.lastName)}</div>
            <div class="detail-label">Email:</div><div>${escapeHtml(u.email)}</div>
            <div class="detail-label">Age:</div><div>${u.age}</div>
            <div class="detail-label">Roles:</div><div><div class="role-badges">${roleBadges}</div></div>
            <div class="detail-label">Status:</div>
            <div><span class="badge ${u.status === "ENABLED" ? "badge-enabled" : "badge-disabled"}">${u.status}</span></div>
        `;
        openModal("viewModal");
    } catch {
        showToast("Network error loading user details.", "error");
    }
}

async function openEditModal(userId) {
    clearFormErrors("edit", "editGeneralError");
    try {
        const res = await fetch(`/api/users/${userId}`);
        if (!res.ok) {
            showToast("Unable to fetch user for editing.", "error");
            return;
        }
        const u = await res.json();
        document.getElementById("editUserId").value = u.id;
        document.getElementById("editFirstName").value = u.firstName;
        document.getElementById("editLastName").value = u.lastName;
        document.getElementById("editEmail").value = u.email;
        document.getElementById("editAge").value = u.age;
        document.getElementById("editStatusReadonly").value = u.status;

        const assigned = new Set(u.roles || []);
        document.querySelectorAll('input[name="editRoles"]').forEach(cb => {
            cb.checked = assigned.has(cb.value);
        });

        openModal("editModal");
    } catch {
        showToast("Error opening edit modal.", "error");
    }
}

async function handleEditSubmit(e) {
    e.preventDefault();
    clearFormErrors("edit", "editGeneralError");

    const id = document.getElementById("editUserId").value;
    const ageVal = document.getElementById("editAge").value;
    const selectedRoles = Array.from(document.querySelectorAll('input[name="editRoles"]:checked')).map(cb => cb.value);

    const payload = {
        firstName: document.getElementById("editFirstName").value,
        lastName: document.getElementById("editLastName").value,
        email: document.getElementById("editEmail").value,
        age: ageVal !== "" ? parseInt(ageVal, 10) : null,
        roles: selectedRoles
    };

    try {
        const res = await fetch(`/api/users/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
        });

        const data = await res.json();
        if (!res.ok) {
            displayValidationErrors("edit", "editGeneralError", data);
            return;
        }

        closeModal("editModal");
        showToast("User details updated successfully.", "success");
        loadUsers();
    } catch {
        displayValidationErrors("edit", "editGeneralError", { message: "Network error while saving changes." });
    }
}

async function toggleUserStatus(userId, newStatus) {
    try {
        const res = await fetch(`/api/users/${userId}/status`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: newStatus })
        });

        const data = await res.json();
        if (!res.ok) {
            showToast(data.error || data.message || "Failed to update status.", "error");
            return;
        }

        showToast(`User status changed to ${newStatus}.`, "success");
        loadUsers();
    } catch {
        showToast("Network error while changing status.", "error");
    }
}

/* ==================== MODAL & VALIDATION HELPERS ==================== */

function openModal(modalId) {
    if (modalId === "registerModal") {
        clearFormErrors("reg", "registerGeneralError");
    }
    document.getElementById(modalId).classList.remove("hidden");
}

function closeModal(modalId) {
    document.getElementById(modalId).classList.add("hidden");
}

function clearFormErrors(prefix, generalBoxId) {
    const generalBox = document.getElementById(generalBoxId);
    if (generalBox) {
        generalBox.textContent = "";
        generalBox.classList.add("hidden");
    }

    document.querySelectorAll(`[id^="err-${prefix}-"]`).forEach(el => {
        el.textContent = "";
    });

    const modalId = prefix === "reg" ? "registerModal" : "editModal";
    document.querySelectorAll(`#${modalId} input, #${modalId} select`).forEach(input => {
        input.classList.remove("invalid");
    });
}

function displayValidationErrors(prefix, generalBoxId, errorResponse) {
    const generalBox = document.getElementById(generalBoxId);

    if (errorResponse.errors && typeof errorResponse.errors === "object") {
        const messages = [];
        for (const [field, message] of Object.entries(errorResponse.errors)) {
            const errEl = document.getElementById(`err-${prefix}-${field}`);
            const inputEl = document.getElementById(`${prefix}${capitalize(field)}`);
            if (errEl) errEl.textContent = message;
            if (inputEl) inputEl.classList.add("invalid");
            messages.push(message);
        }
        if (generalBox && messages.length > 0) {
            generalBox.innerHTML = `<strong>Please fix the following errors:</strong><ul style="margin-left:1.2rem;margin-top:0.25rem;">${messages.map(m => `<li>${escapeHtml(m)}</li>`).join("")}</ul>`;
            generalBox.classList.remove("hidden");
        }
    } else if (generalBox) {
        generalBox.textContent = errorResponse.error || errorResponse.message || "Validation failed.";
        generalBox.classList.remove("hidden");
    }
}

function showToast(message, type = "success") {
    const toast = document.getElementById("toastBanner");
    toast.textContent = message;
    toast.className = `toast ${type}`;
    setTimeout(() => {
        toast.classList.add("hidden");
    }, 4000);
}

function capitalize(str) {
    return str.charAt(0).toUpperCase() + str.slice(1);
}

function escapeHtml(text) {
    if (text === null || text === undefined) return "";
    return String(text)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}