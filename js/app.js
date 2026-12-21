(async function initApp() {
  window.showAppNotice = (message, heading = "Periksa isian") => {
    const dialog = document.getElementById("appNoticeDialog");
    if (!dialog) return;
    document.getElementById("appNoticeHeading").textContent = heading;
    document.getElementById("appNoticeMessage").textContent = message;
    if (!dialog.open) dialog.showModal();
  };
  window.showAppConfirm = (
    message,
    heading = "Konfirmasi tindakan",
    confirmLabel = "Konfirmasi",
    danger = false,
  ) =>
    new Promise((resolve) => {
      const dialog = document.getElementById("appConfirmDialog");
      if (!dialog) return resolve(false);
      const cancelButton = document.getElementById("appConfirmCancel");
      const acceptButton = document.getElementById("appConfirmAccept");
      let settled = false;
      const finish = (confirmed) => {
        if (settled) return;
        settled = true;
        dialog.removeEventListener("cancel", handleCancel);
        dialog.close();
        resolve(confirmed);
      };
      const handleCancel = (event) => {
        event.preventDefault();
        finish(false);
      };
      document.getElementById("appConfirmHeading").textContent = heading;
      document.getElementById("appConfirmMessage").textContent = message;
      acceptButton.textContent = confirmLabel;
      acceptButton.classList.toggle("danger-confirm", danger);
      cancelButton.onclick = () => finish(false);
      acceptButton.onclick = () => finish(true);
      dialog.addEventListener("cancel", handleCancel);
      dialog.showModal();
      cancelButton.focus();
    });
  // Shared app bootstrap and account session.
  const sidebarMount = document.getElementById("sidebarMount");
  try {
    const response = await fetch("html/sidebar.html");
    sidebarMount.innerHTML = await response.text();
  } catch (error) {
    sidebarMount.innerHTML = `<aside class="sidebar">
  <div class="brand"><div class="brand-mark">✳</div><div>Studio Plan<small>CONTENT WORKSPACE</small></div></div>
  <div class="nav-label">Main Menu</div>
  <a class="nav-item" href="#dashboard" id="dashboardLink"><span class="icon">▤</span><span class="label">Dashboard</span></a>
  <div class="nav-label">Workspace</div>
  <button class="nav-item active parent-nav" id="platformToggle" aria-expanded="true"><span class="icon">▦</span><span class="label">Content Plan</span><span class="chevron">⌄</span></button>
  <div class="subnav" id="platformNav"><a class="subnav-item active" href="#instagram" data-platform="Instagram">Content Plan Instagram</a><a class="subnav-item" href="#tiktok" data-platform="TikTok">Content Plan TikTok</a><a class="subnav-item" href="#youtube" data-platform="YouTube">Content Plan Youtube</a><a class="subnav-item" href="#threads" data-platform="Threads">Content Plan Threads</a></div>
  <a class="nav-item" href="#tasks" id="tasksLink"><span class="icon">✓</span><span class="label">Task</span><span class="review-task-badge" id="reviewTaskBadge" hidden>0</span></a>
  <a class="nav-item" href="#chat" id="chatLink"><span class="icon">✉</span><span class="label">Chat</span><span class="chat-unread-badge" id="chatUnreadBadge" hidden>0</span></a>
  <a class="nav-item" href="#contact-list" id="contactListLink"><span class="icon">♧</span><span class="label">Contact List</span></a>
  <footer class="sidebar-footer"><div class="footer-copy"><strong>&copy; 2026 Digital Marketing</strong><span>Seluruh hak cipta dilindungi.</span></div><div class="footer-credit">Crafted by <a href="https://www.instagram.com/iamnotafra1d/" target="_blank" rel="noopener noreferrer">iamnotafra1d</a></div></footer>
</aside>`;
  }
  const accountProfiles = {
    ilham: { name: "Ilham", role: "pic", pic: "Ilham" },
    adha: { name: "Adha", role: "pic", pic: "Adha" },
    deby: { name: "Deby", role: "pic", pic: "Deby" },
    junin: {
      name: "Junin",
      role: "pic",
      pic: "Junin",
      canViewAllTasks: true,
      canReviewTasks: true,
    },
    yoga: { name: "Yoga", role: "admin", pic: "Yoga" },
    head: { name: "Head", role: "admin" },
    superadmin: { name: "Super Admin", role: "admin" },
  };
  const API_BASE = window.StudioConfig?.apiBaseUrl || window.location.origin;
  let currentUserId = null;
  let currentUser = null;
  let loggedInThisLoad = false;
  const appShell = document.getElementById("appShell");
  const loginPage = document.getElementById("loginPageMount");
  const sidebarToggle = document.getElementById("sidebarToggle");
  const sidebarBackdrop = document.getElementById("sidebarBackdrop");
  const mobileSidebarQuery = window.matchMedia("(max-width: 650px)");
  const loginForm = document.getElementById("loginForm");
  const loginButton = document.getElementById("loginButton");
  const loginError = document.getElementById("loginError");

  function setSidebarToggleState(expanded) {
    sidebarToggle.setAttribute("aria-expanded", String(expanded));
    sidebarToggle.setAttribute(
      "aria-label",
      expanded ? "Sembunyikan sidebar" : "Tampilkan sidebar",
    );
    sidebarToggle.title = expanded ? "Sembunyikan sidebar" : "Tampilkan sidebar";
  }
  function closeMobileSidebar() {
    appShell.classList.remove("mobile-sidebar-open");
    sidebarBackdrop.hidden = true;
    setSidebarToggleState(false);
  }
  sidebarToggle.onclick = () => {
    if (mobileSidebarQuery.matches) {
      appShell.classList.remove("sidebar-hidden");
      const isOpen = appShell.classList.toggle("mobile-sidebar-open");
      sidebarBackdrop.hidden = !isOpen;
      setSidebarToggleState(isOpen);
      return;
    }
    appShell.classList.remove("mobile-sidebar-open");
    sidebarBackdrop.hidden = true;
    const isHidden = appShell.classList.toggle("sidebar-hidden");
    setSidebarToggleState(!isHidden);
  };
  sidebarBackdrop.onclick = closeMobileSidebar;
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && appShell.classList.contains("mobile-sidebar-open")) {
      closeMobileSidebar();
    }
  });
  sidebarMount.addEventListener("click", (event) => {
    if (mobileSidebarQuery.matches && event.target.closest("a.nav-item, .subnav-item")) {
      closeMobileSidebar();
    }
  });
  window.addEventListener("resize", () => {
    appShell.classList.remove("sidebar-hidden", "mobile-sidebar-open");
    sidebarBackdrop.hidden = true;
    setSidebarToggleState(!mobileSidebarQuery.matches);
  });
  setSidebarToggleState(!mobileSidebarQuery.matches);

  function hydrateAccount(user) {
    if (!user) return null;
    const profile = accountProfiles[user.id] || {};
    return {
      ...user,
      ...profile,
      name: user.name || profile.name,
      pic: profile.pic || user.name,
    };
  }

  function loginFieldsAreValid() {
    const username = document.getElementById("loginUsername");
    const password = document.getElementById("loginPassword");
    if (username.value.trim() && password.value) return true;
    window.showAppNotice(
      "Username dan password wajib diisi.",
      "Login belum lengkap",
    );
    (username.value.trim() ? password : username).focus();
    return false;
  }

  async function loadSession() {
    try {
      const response = await fetch(`${API_BASE}/api/auth/me`, { credentials: "include" });
      if (!response.ok) return null;
      const payload = await response.json();
      return hydrateAccount(payload.user);
    } catch {
      loginError.textContent = "Server login tidak dapat dijangkau. Coba muat ulang halaman.";
      loginError.hidden = false;
      return null;
    }
  }

  currentUser = await loadSession();
  if (currentUser) currentUserId = currentUser.id;
  if (!currentUser) {
    try {
      const response = await fetch(`${API_BASE}/api/public/dashboard`, {
        cache: "no-store",
      });
      if (response.ok) {
        const publicData = await response.json();
        window.StudioPublicDashboard.create({
          data: publicData,
          allPics: window.StudioSchemas.allPics,
          onLogin() {
            appShell.hidden = true;
            loginPage.hidden = false;
            loginError.hidden = true;
            document.getElementById("loginUsername").focus();
          },
        });
        loginForm.onsubmit = async (event) => {
          event.preventDefault();
          if (!loginFieldsAreValid()) return;
          loginError.hidden = true;
          loginButton.disabled = true;
          loginButton.textContent = "Memeriksa...";
          try {
            const loginResponse = await fetch(`${API_BASE}/api/auth/login`, {
              method: "POST",
              credentials: "include",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                username: document.getElementById("loginUsername").value.trim(),
                password: document.getElementById("loginPassword").value,
                rememberMe: document.getElementById("rememberMe").checked,
              }),
            });
            const payload = await loginResponse.json().catch(() => ({}));
            if (!loginResponse.ok) {
              loginError.textContent = payload.error || "Login gagal. Periksa username dan password.";
              loginError.hidden = false;
              return;
            }
            loginButton.textContent = "Memuat workspace...";
            location.reload();
          } catch {
            loginError.textContent = "Server login tidak dapat dijangkau. Coba lagi.";
            loginError.hidden = false;
          } finally {
            loginButton.disabled = false;
            loginButton.textContent = "Masuk ke dashboard";
          }
        };
        return;
      }
    } catch (error) {
      console.warn("Dashboard publik belum dapat dimuat:", error.message);
    }
    loginPage.hidden = false;
    await new Promise((resolve) => {
      loginForm.onsubmit = async (event) => {
        event.preventDefault();
        if (!loginFieldsAreValid()) return;
        loginError.hidden = true;
        loginButton.disabled = true;
        loginButton.textContent = "Memeriksa...";
        try {
          const response = await fetch(`${API_BASE}/api/auth/login`, {
            method: "POST",
            credentials: "include",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              username: document.getElementById("loginUsername").value.trim(),
              password: document.getElementById("loginPassword").value,
              rememberMe: document.getElementById("rememberMe").checked,
            }),
          });
          const payload = await response.json().catch(() => ({}));
          if (!response.ok) {
            loginError.textContent = payload.error || "Login gagal. Periksa username dan password.";
            loginError.hidden = false;
            return;
          }
          currentUser = hydrateAccount(payload.user);
          currentUserId = currentUser.id;
          loggedInThisLoad = true;
          loginButton.textContent = "Memuat dashboard...";
          resolve();
        } catch {
          loginError.textContent = "Server login tidak dapat dijangkau. Coba lagi.";
          loginError.hidden = false;
        } finally {
          if (!currentUser) {
            loginButton.disabled = false;
            loginButton.textContent = "Masuk ke dashboard";
          }
        }
      };
    });
  }
  document.getElementById("accountButton").textContent =
    `${currentUser.name} · Keluar`;
  await window.StudioSync?.start(currentUser);
  const contactFeature = await window.StudioContacts.create({ apiBaseUrl: API_BASE });
  loginPage.hidden = true;
  appShell.hidden = false;
  document.getElementById("accountButton").onclick = async () => {
    try {
      await fetch(`${API_BASE}/api/auth/logout`, { method: "POST", credentials: "include" });
    } finally {
      sessionStorage.removeItem("content-plan-user");
      location.reload();
    }
  };
  // Chat behavior lives in chat.js.
  let chatFeature = null;
  // Notification center behavior lives in notifications.js.
  let notificationFeature = null;
  let notifyUser = null;
  // INSTAGRAM CONTENT PLAN: primary table, filters, and CSV import/export.
  const {
    allPics: ALL_PICS,
    instagram: fields,
    youtube: ytFields,
    tiktok: ttFields,
    threads: thFields,
  } = window.StudioSchemas;
  const KEY = "studio-content-plan-v1";
  let activePlatform = "Instagram";
  let rows = load();
  let toastTimer;
  function load() {
    try {
      return JSON.parse(localStorage.getItem(KEY) || "[]");
    } catch {
      return [];
    }
  }
  function persist() {
    localStorage.setItem(KEY, JSON.stringify(rows));
    document.getElementById("saveState").textContent = "Tersimpan";
    renderStats();
    showToast();
  }
  function showToast() {
    const t = document.getElementById("toast");
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), 1500);
  }
  function esc(s) {
    return String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  function httpLinkUrl(value) {
    let candidate = String(value ?? "").trim();
    if (/^www\./i.test(candidate)) candidate = `https://${candidate}`;
    try {
      const url = new URL(candidate);
      return ["http:", "https:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }
  function csvLinkInfo(value) {
    const raw = String(value ?? "").trim();
    const formula = raw.match(
      /^=?HYPERLINK\(\s*"((?:[^"]|"")*)"\s*[,;]\s*"((?:[^"]|"")*)"\s*\)$/i,
    );
    if (formula) {
      const href = httpLinkUrl(formula[1].replace(/""/g, '"'));
      if (href)
        return {
          href,
          label: formula[2].replace(/""/g, '"'),
          mode: "formula",
        };
    }

    const match = raw.match(/(?:https?:\/\/|www\.)[^\s<>"']+/i);
    if (!match) return null;
    const matchText = match[0].replace(/[.,;:!?)}\]]+$/, "");
    const href = httpLinkUrl(matchText);
    return href
      ? { href, label: raw, mode: "url", matchIndex: match.index, matchText }
      : null;
  }
  function cellValueAfterEdit(element) {
    if (element.dataset.cellKind === "date") {
      const value = element.value.trim();
      if (!value) return "";
      return normalizeCsvDate(value) || null;
    }
    const value = element.value;
    if (element.dataset.linkMode !== "formula") return value;
    const href = httpLinkUrl(element.dataset.linkHref);
    if (!href) return value;
    const quote = (part) => String(part).replace(/"/g, '""');
    return `=HYPERLINK("${quote(href)}","${quote(value)}")`;
  }
  function textCellControl(value, options = {}) {
    const { type = "text", label = "", attributes = "", className = "" } = options;
    if (type === "date") {
      const isoDate = normalizeCsvDate(value);
      const displayDate = isoDate
        ? `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}/${isoDate.slice(0, 4)}`
        : String(value ?? "");
      return `<div class="date-cell"><input class="${esc(className)}" type="text" inputmode="numeric" aria-label="${esc(label)}" placeholder="dd/mm/yyyy" value="${esc(displayDate)}" data-cell-kind="date" ${attributes} /><button class="date-picker-toggle" type="button" data-date-picker title="Pilih tanggal" aria-label="Pilih tanggal"><svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="13" rx="2"/><path d="M6.5 2.5v4M13.5 2.5v4M3 8.5h14M6.5 11.5h.01M10 11.5h.01M13.5 11.5h.01M6.5 14.5h.01M10 14.5h.01"/></svg></button></div>`;
    }
    const rawValue = String(value ?? "");
    const link = csvLinkInfo(rawValue);
    const displayValue = link?.mode === "formula" ? link.label : rawValue;
    const linkAttributes = link
      ? `data-link-href="${esc(link.href)}" data-link-mode="${link.mode}"`
      : "";
    const controlAttributes = [attributes, linkAttributes].filter(Boolean).join(" ");
    const safeClass = esc(className);
    const control = type === "textarea"
      ? `<textarea class="${safeClass}" aria-label="${esc(label)}" placeholder="${esc(label)}" ${controlAttributes}>${esc(displayValue)}</textarea>`
      : `<input class="${safeClass}" type="${esc(type)}" aria-label="${esc(label)}" placeholder="${esc(label)}" value="${esc(displayValue)}" ${controlAttributes} />`;
    if (!link) return control;
    return `<div class="table-link-cell">${control}<a class="table-link-action" href="${esc(link.href)}" target="_blank" rel="noopener noreferrer" title="Buka tautan" aria-label="Buka tautan"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M11 3h6v6M17 3l-8 8"/><path d="M15 11v5a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/></svg></a></div>`;
  }
  function linkedText(value) {
    const raw = String(value ?? "");
    const link = csvLinkInfo(raw);
    if (!link) return esc(raw);
    const anchor = (text) =>
      `<a href="${esc(link.href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
    if (link.mode === "formula") return anchor(link.label || link.href);
    const start = link.matchIndex ?? 0;
    return `${esc(raw.slice(0, start))}${anchor(link.matchText)}${esc(raw.slice(start + link.matchText.length))}`;
  }
  let datePickerPopup = null;
  let datePickerInput = null;
  let datePickerMonth = new Date();
  const datePickerMonths = [
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember",
  ];
  function localISODate(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  }
  function parseLocalISODate(value) {
    const normalized = normalizeCsvDate(value);
    if (!normalized) return null;
    const [year, month, day] = normalized.split("-").map(Number);
    return new Date(year, month - 1, day);
  }
  function ensureDatePicker() {
    if (datePickerPopup) return datePickerPopup;
    datePickerPopup = document.createElement("div");
    datePickerPopup.className = "date-picker-popover";
    datePickerPopup.hidden = true;
    datePickerPopup.setAttribute("role", "dialog");
    datePickerPopup.setAttribute("aria-label", "Pilih tanggal");
    document.body.append(datePickerPopup);
    datePickerPopup.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-date-action]");
      if (!button || !datePickerInput) return;
      event.preventDefault();
      const action = button.dataset.dateAction;
      if (action === "previous" || action === "next") {
        datePickerMonth = new Date(
          datePickerMonth.getFullYear(),
          datePickerMonth.getMonth() + (action === "next" ? 1 : -1),
          1,
        );
        renderDatePicker();
        positionDatePicker();
        return;
      }
      const value = action === "clear"
        ? ""
        : action === "today"
          ? localISODate(new Date())
          : button.dataset.dateValue || "";
      const input = datePickerInput;
      closeDatePicker();
      input.value = value
        ? `${value.slice(8, 10)}/${value.slice(5, 7)}/${value.slice(0, 4)}`
        : "";
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    document.addEventListener("pointerdown", (event) => {
      if (
        !datePickerPopup.hidden &&
        !event.target.closest(".date-picker-popover, .date-cell")
      )
        closeDatePicker();
    });
    window.addEventListener("resize", closeDatePicker);
    return datePickerPopup;
  }
  function renderDatePicker() {
    const year = datePickerMonth.getFullYear();
    const month = datePickerMonth.getMonth();
    const selected = normalizeCsvDate(datePickerInput?.value || "");
    const today = localISODate(new Date());
    const firstDay = new Date(year, month, 1);
    const mondayOffset = (firstDay.getDay() + 6) % 7;
    const gridStart = new Date(year, month, 1 - mondayOffset);
    const weekdays = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
    const days = Array.from({ length: 42 }, (_, index) => {
      const day = new Date(gridStart);
      day.setDate(gridStart.getDate() + index);
      const iso = localISODate(day);
      const classes = [
        "date-picker-day",
        day.getMonth() === month ? "" : "outside-month",
        iso === selected ? "selected" : "",
        iso === today ? "today" : "",
      ].filter(Boolean).join(" ");
      return `<button class="${classes}" type="button" data-date-action="select" data-date-value="${iso}" aria-label="${day.getDate()} ${datePickerMonths[day.getMonth()]} ${day.getFullYear()}">${day.getDate()}</button>`;
    }).join("");
    datePickerPopup.innerHTML = `<div class="date-picker-header"><button type="button" data-date-action="previous" aria-label="Bulan sebelumnya"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12.5 4.5-5 5 5 5"/></svg></button><strong>${datePickerMonths[month]} ${year}</strong><button type="button" data-date-action="next" aria-label="Bulan berikutnya"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m7.5 4.5 5 5-5 5"/></svg></button></div><div class="date-picker-grid">${weekdays.map((day) => `<span class="date-picker-weekday">${day}</span>`).join("")}${days}</div><div class="date-picker-footer"><button type="button" data-date-action="clear">Hapus tanggal</button><button type="button" data-date-action="today">Hari ini</button></div>`;
  }
  function positionDatePicker() {
    if (!datePickerPopup || !datePickerInput) return;
    const rect = datePickerInput.getBoundingClientRect();
    const popupRect = datePickerPopup.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, innerWidth - popupRect.width - 8));
    const below = rect.bottom + 7;
    const top = below + popupRect.height <= innerHeight - 8
      ? below
      : Math.max(8, rect.top - popupRect.height - 7);
    datePickerPopup.style.left = `${left}px`;
    datePickerPopup.style.top = `${top}px`;
  }
  function closeDatePicker() {
    if (datePickerPopup) datePickerPopup.hidden = true;
    datePickerInput = null;
  }
  function bindDatePickers(container) {
    ensureDatePicker();
    container.querySelectorAll("[data-date-picker]").forEach((button) => {
      button.onclick = (event) => {
        event.preventDefault();
        event.stopPropagation();
        datePickerInput = button.closest(".date-cell")?.querySelector("input");
        if (!datePickerInput) return;
        datePickerMonth = parseLocalISODate(datePickerInput.value) || new Date();
        datePickerMonth = new Date(
          datePickerMonth.getFullYear(),
          datePickerMonth.getMonth(),
          1,
        );
        renderDatePicker();
        const openDialog = datePickerInput.closest("dialog[open]");
        const popupHost = openDialog || document.body;
        if (datePickerPopup.parentElement !== popupHost) {
          popupHost.append(datePickerPopup);
        }
        datePickerPopup.hidden = false;
        positionDatePicker();
      };
    });
  }
  function formatDateForDisplay(value) {
    const isoDate = normalizeCsvDate(value);
    return isoDate
      ? `${isoDate.slice(8, 10)}/${isoDate.slice(5, 7)}/${isoDate.slice(0, 4)}`
      : "";
  }
  function setFormDateValue(id, value) {
    const storedInput = document.getElementById(id);
    if (!storedInput) return;
    storedInput.value = normalizeCsvDate(value) || "";
    const displayInput = storedInput.parentElement?.querySelector(
      "[data-form-date-display]",
    );
    if (displayInput) displayInput.value = formatDateForDisplay(storedInput.value);
  }
  function enhanceFormDateInputs() {
    document.querySelectorAll('input[type="date"]').forEach((storedInput) => {
      const label = storedInput.closest("label");
      const required = storedInput.required;
      const wrapper = document.createElement("div");
      wrapper.className = "date-cell date-field";
      const displayInput = document.createElement("input");
      displayInput.className = "date-display-input";
      displayInput.type = "text";
      displayInput.inputMode = "numeric";
      displayInput.autocomplete = "off";
      displayInput.placeholder = "dd/mm/yyyy";
      displayInput.value = formatDateForDisplay(storedInput.value);
      displayInput.required = required;
      displayInput.dataset.formDateDisplay = storedInput.id;
      displayInput.setAttribute(
        "aria-label",
        label?.firstChild?.textContent?.trim() || "Tanggal",
      );
      const button = document.createElement("button");
      button.className = "date-picker-toggle";
      button.type = "button";
      button.dataset.datePicker = "";
      button.title = "Pilih tanggal";
      button.setAttribute("aria-label", "Pilih tanggal");
      button.innerHTML = '<svg viewBox="0 0 20 20" aria-hidden="true"><rect x="3" y="4.5" width="14" height="13" rx="2"/><path d="M6.5 2.5v4M13.5 2.5v4M3 8.5h14M6.5 11.5h.01M10 11.5h.01M13.5 11.5h.01M6.5 14.5h.01M10 14.5h.01"/></svg>';
      storedInput.before(wrapper);
      wrapper.append(displayInput, button, storedInput);
      storedInput.type = "hidden";
      storedInput.required = false;
      const syncValue = () => {
        const value = displayInput.value.trim();
        if (!value) storedInput.value = "";
        else storedInput.value = normalizeCsvDate(value) || storedInput.value;
      };
      displayInput.addEventListener("input", syncValue);
      displayInput.addEventListener("change", () => {
        const value = displayInput.value.trim();
        const normalized = normalizeCsvDate(value);
        if (value && !normalized) {
          window.showAppNotice("Gunakan format tanggal dd/mm/yyyy.");
          displayInput.value = formatDateForDisplay(storedInput.value);
          return;
        }
        storedInput.value = normalized;
        displayInput.value = formatDateForDisplay(normalized);
      });
    });
    bindDatePickers(document);
  }
  function dropdownCell(key, value, options, prompt, attributes = "") {
    const safeValue = esc(value || "");
    const menu = options
      .map(
        (option) =>
          `<button type="button" class="table-dropdown-option ${value === option ? "selected" : ""}" data-value="${esc(option)}">${esc(option)}</button>`,
      )
      .join("");
    const nativeOptions = [
      `<option value="">${prompt}</option>`,
      ...options.map(
        (option) =>
          `<option value="${esc(option)}" ${value === option ? "selected" : ""}>${esc(option)}</option>`,
      ),
    ].join("");
    return `<div class="table-dropdown"><button type="button" class="table-dropdown-trigger" data-dropdown-trigger>${safeValue || prompt}<span>⌄</span></button><div class="table-dropdown-menu" popover data-dropdown-menu>${menu}</div><select class="native-table-select" data-enhanced-select data-k="${key}" ${attributes}>${nativeOptions}</select></div>`;
  }
  function bindTableDropdowns(container) {
    container.querySelectorAll(".table-dropdown").forEach((wrapper) => {
      const trigger = wrapper.querySelector("[data-dropdown-trigger]");
      const menu = wrapper.querySelector("[data-dropdown-menu]");
      const select = wrapper.querySelector("[data-enhanced-select]");
      trigger.onclick = () => {
        if (menu.matches(":popover-open")) {
          menu.hidePopover();
          return;
        }
        const rect = trigger.getBoundingClientRect();
        menu.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - Math.max(rect.width, 180) - 8))}px`;
        menu.style.top = `${Math.min(rect.bottom + 6, innerHeight - 190)}px`;
        menu.style.width = `${Math.max(rect.width, 180)}px`;
        menu.showPopover();
      };
      menu.querySelectorAll("[data-value]").forEach(
        (option) =>
          (option.onclick = () => {
            select.value = option.dataset.value;
            trigger.innerHTML = `${select.value || "Pilih"}<span>⌄</span>`;
            menu.hidePopover();
            select.dispatchEvent(new Event("change", { bubbles: true }));
          }),
      );
    });
  }
  function control(row, idx, field) {
    const [key, label, kind, cls] = field;
    const value = row[key] || "";
    if (kind === "select")
      return dropdownCell(
        key,
        row[key],
        key === "pic" ? ALL_PICS : ["Single Image", "Carousel", "Reels"],
        "Pilih " + label,
        `class="${cls}" data-i="${idx}"`,
      );
    return textCellControl(value, {
      type: kind,
      label,
      className: cls,
      attributes: `data-i="${idx}" data-k="${key}"`,
    });
  }
  function render() {
    const yearSelect = document.getElementById("yearFilter");
    const selectedYear = yearSelect.value;
    const years = [
      ...new Set(
        rows.map((row) => (row.date || "").slice(0, 4)).filter(Boolean),
      ),
    ].sort((a, b) => b.localeCompare(a));
    yearSelect.innerHTML =
      '<option value="">Semua tahun</option>' +
      years.map((year) => `<option value="${year}">${year}</option>`).join("");
    yearSelect.value = selectedYear;
    const query = document.getElementById("searchInput").value.toLowerCase();
    const month = document.getElementById("monthFilter").value;
    const year = document.getElementById("yearFilter").value;
    const filtered = rows
      .map((row, index) => ({ ...row, _i: index }))
      .filter((row) => {
        const date = row.date || "";
        return (
          (!month || date.slice(5, 7) === month) &&
          (!year || date.slice(0, 4) === year) &&
          (!query || Object.values(row).join(" ").toLowerCase().includes(query))
        );
      });
    const navCount = document.getElementById("navCount");
    if (navCount) navCount.textContent = rows.length;
    const count = document.getElementById("resultCount");
    if (count)
      count.textContent = `${filtered.length} dari ${rows.length} item`;
    const body = document.getElementById("tableBody");
    if (!body) return;
    if (!filtered.length) {
      body.innerHTML = `<tr><td class="empty" colspan="13">${rows.length ? "Tidak ada konten yang cocok." : "Belum ada konten. Klik Tambah konten atau impor spreadsheet CSV untuk mulai."}</td></tr>`;
      return;
    }
    body.innerHTML = filtered
      .map(
        (row) =>
          `<tr>${fields.map((field) => `<td>${control(row, row._i, field)}</td>`).join("")}<td><button class="icon-btn" title="Hapus konten" data-delete="${row._i}">Hapus</button></td></tr>`,
      )
      .join("");
    body.querySelectorAll("[data-k]").forEach((element) =>
      element.addEventListener("change", (event) => {
        const input = event.target;
        const value = cellValueAfterEdit(input);
        if (value === null) {
          window.showAppNotice("Gunakan format tanggal dd/mm/yyyy.");
          render();
          return;
        }
        rows[Number(input.dataset.i)][input.dataset.k] = value;
        persist();
        render();
      }),
    );
    body
      .querySelectorAll("textarea,input:not([type=date])")
      .forEach((element) =>
        element.addEventListener("input", (event) => {
          const input = event.target;
          const value = cellValueAfterEdit(input);
          if (value === null) return;
          rows[Number(input.dataset.i)][input.dataset.k] = value;
          const state = document.getElementById("saveState");
          if (state) state.textContent = "Menyimpan…";
          clearTimeout(window.saveDebounce);
          window.saveDebounce = setTimeout(persist, 350);
        }),
      );
    bindDatePickers(body);
    body.querySelectorAll("[data-delete]").forEach((element) =>
      element.addEventListener("click", () => {
        rows.splice(Number(element.dataset.delete), 1);
        persist();
        render();
      }),
    );
    bindTableDropdowns(body);
  }
  // Dashboard behavior lives in dashboard.js.
  let dashboardFeature = null;
  function renderStats() {
    dashboardFeature?.renderStats();
  }

  function openNotificationTask(destination) {
    document.getElementById("tasksLink").click();
    window.setTimeout(() => {
      let task = findTaskByDestination(destination);
      if (!task && destination.legacyIndex !== undefined) {
        const source = activeDatasetFor(destination.platform);
        const index = Number(destination.legacyIndex);
        task = source?.[index] ? { index, row: source[index] } : null;
      }
      if (task) renderTasks();
      const card =
        task &&
        [...document.querySelectorAll(".task-card")].find(
          (item) =>
            item.dataset.taskPlatform === destination.platform &&
            Number(item.dataset.taskIndex) === task.index,
        );
      if (!card) return;
      card.scrollIntoView({
        behavior: "smooth",
        block: "center",
        inline: "center",
      });
      card.classList.add("notification-highlight");
      window.setTimeout(
        () => card.classList.remove("notification-highlight"),
        2400,
      );
    }, 0);
  }
  document.getElementById("platformToggle").onclick = () => {
    const nav = document.getElementById("platformNav");
    nav.hidden = !nav.hidden;
    document
      .getElementById("platformToggle")
      .setAttribute("aria-expanded", String(!nav.hidden));
  };

  document.querySelectorAll("[data-platform]").forEach((link) => {
    link.onclick = (event) => {
      event.preventDefault();
      document.querySelectorAll("[data-platform]").forEach((item) => {
        item.classList.toggle("active", item === link);
      });

      document.getElementById("dashboardLink").classList.remove("active");
      document.getElementById("tasksLink").classList.remove("active");
      document.getElementById("chatLink").classList.remove("active");
      document.getElementById("contactListLink").classList.remove("active");
      document.getElementById("platformToggle").classList.add("active");
      const platform = link.dataset.platform;
      activePlatform = platform;
      const isInstagram = platform === "Instagram";
      document.getElementById("crumbTitle").textContent =
        `Content Plan ${platform}`;
      document.querySelector("#listView .platform-head h1").textContent =
        `Content Plan ${platform}`;
      document.getElementById("listActions").hidden = false;
      document.getElementById("listView").hidden = !isInstagram;
      document.getElementById("platformPlaceholder").hidden = isInstagram;
      document.getElementById("overviewView").hidden = true;
      document.getElementById("taskView").hidden = true;
      document.getElementById("chatView").hidden = true;
      document.getElementById("contactListView").hidden = true;
      document.querySelectorAll(".tab").forEach((tab) => {
        tab.hidden = !isInstagram;
      });

      if (isInstagram) return;
      const placeholder = document.getElementById("platformPlaceholder");
      placeholder.hidden = false;
      if (platform === "YouTube") {
        placeholder.innerHTML = youtubeMarkup();
        bindYoutube();
      } else if (platform === "TikTok") {
        placeholder.innerHTML = tiktokMarkup();
        bindTiktok();
      } else if (platform === "Threads") {
        placeholder.innerHTML = threadsMarkup();
        bindThreads();
      }
    };
  });
  // OTHER PLATFORM PLANS: shared table renderer for TikTok, YouTube, Threads.
  let youtubeRows = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("studio-content-youtube-v1") || "[]",
      );
    } catch {
      return [];
    }
  })();
  let manualTaskRows = (() => {
    try {
      return JSON.parse(localStorage.getItem("studio-manual-tasks-v1") || "[]");
    } catch {
      return [];
    }
  })();
  function youtubeMarkup() {
    return platformTable("YouTube", ytFields, youtubeRows, "youtube", ALL_PICS);
  }
  function bindYoutube() {
    bindPlatform("youtube", ytFields, youtubeRows, ALL_PICS);
  }
  function saveYoutube() {
    localStorage.setItem(
      "studio-content-youtube-v1",
      JSON.stringify(youtubeRows),
    );
  }
  function renderYoutube() {
    document.getElementById("platformPlaceholder").innerHTML = youtubeMarkup();
    bindYoutube();
  }
  let tiktokRows = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("studio-content-tiktok-v1") || "[]",
      );
    } catch {
      return [];
    }
  })();
  let threadsRows = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("studio-content-threads-v1") || "[]",
      );
    } catch {
      return [];
    }
  })();
  function backfillEstimatedTaskStarts() {
    function subtractWorkMinutesFromTarget(targetFinishAt, minutes) {
      let cursor = targetFinishAt;
      let remaining = minutes;
      while (remaining > 0) {
        const current = new Date(cursor);
        const shiftStart = new Date(
          current.getFullYear(),
          current.getMonth(),
          current.getDate(),
          9,
          0,
          0,
        ).getTime();
        const shiftEnd = new Date(
          current.getFullYear(),
          current.getMonth(),
          current.getDate(),
          17,
          0,
          0,
        ).getTime();
        cursor = Math.min(cursor, shiftEnd);
        if (cursor <= shiftStart) {
          cursor = new Date(
            current.getFullYear(),
            current.getMonth(),
            current.getDate() - 1,
            17,
            0,
            0,
          ).getTime();
          continue;
        }
        const available = (cursor - shiftStart) / 60_000;
        const used = Math.min(remaining, available);
        cursor -= used * 60_000;
        remaining -= used;
        if (remaining > 0 && cursor <= shiftStart) {
          cursor = new Date(
            current.getFullYear(),
            current.getMonth(),
            current.getDate() - 1,
            17,
            0,
            0,
          ).getTime();
        }
      }
      return new Date(cursor).toISOString();
    }
    const collections = [
      [KEY, rows],
      ["studio-content-tiktok-v1", tiktokRows],
      ["studio-content-youtube-v1", youtubeRows],
      ["studio-content-threads-v1", threadsRows],
      ["studio-manual-tasks-v1", manualTaskRows],
    ];
    collections.forEach(([storageKey, items]) => {
      let changed = false;
      items.forEach((row) => {
        if (!row || (row.taskStatus || "todo") === "todo") return;
        const details = row.taskDetails || {};
        if (details.startedAt && !details.startedAtEstimated) return;
        const deadline = normalizeCsvDate(details.deadline);
        const plannedMinutes =
          (Number(details.days) || 0) * 480 +
          (Number(details.hours) || 0) * 60 +
          (Number(details.minutes) || 0);
        if (!deadline || plannedMinutes <= 0) return;
        const [year, month, day] = deadline.split("-").map(Number);
        const deadlineTarget = new Date(
          year,
          month - 1,
          day,
          17,
          0,
          0,
        ).getTime();
        const actualQcTime = Date.parse(details.firstQcAt || "");
        const targetFinishAt = Number.isFinite(actualQcTime)
          ? Math.min(deadlineTarget, actualQcTime)
          : deadlineTarget;
        row.taskDetails = {
          ...details,
          startedAt: subtractWorkMinutesFromTarget(
            targetFinishAt,
            plannedMinutes,
          ),
          startedAtEstimated: true,
        };
        changed = true;
      });
      if (changed) localStorage.setItem(storageKey, JSON.stringify(items));
    });
  }
  backfillEstimatedTaskStarts();
  const platformFilterState = {};
  function platformTable(platform, fields, data, key, pics) {
    const state =
      platformFilterState[key] ||
      (platformFilterState[key] = { month: "", year: "", search: "" });
    const visibleRows = data
      .map((row, index) => ({ ...row, _index: index }))
      .filter((row) => {
        const date = row.date || "";
        return (
          (!state.month || date.slice(5, 7) === state.month) &&
          (!state.year || date.slice(0, 4) === state.year) &&
          (!state.search ||
            Object.values(row)
              .join(" ")
              .toLowerCase()
              .includes(state.search.toLowerCase()))
        );
      });
    const years = [
      ...new Set(
        data.map((row) => (row.date || "").slice(0, 4)).filter(Boolean),
      ),
    ].sort((a, b) => b.localeCompare(a));
    const monthOptions = [
      ["01", "Januari"],
      ["02", "Februari"],
      ["03", "Maret"],
      ["04", "April"],
      ["05", "Mei"],
      ["06", "Juni"],
      ["07", "Juli"],
      ["08", "Agustus"],
      ["09", "September"],
      ["10", "Oktober"],
      ["11", "November"],
      ["12", "Desember"],
    ];
    const del = "data-del-" + key,
      mark = "data-row-" + key;
    return `<div class="platform-head"><div><div class="eyebrow">${platform} workspace</div><h1>Content Plan ${platform}</h1></div></div>
        <div class="toolbar platform-toolbar"><div class="search"><span>⌕</span><input id="search-${key}" type="search" placeholder="Cari konten…" value="${esc(state.search)}" /></div>
        <select id="month-${key}" class="filter"><option value="">Semua bulan</option>${monthOptions.map(([value, label]) => `<option value="${value}" ${state.month === value ? "selected" : ""}>${label}</option>`).join("")}</select>
        <select id="year-${key}" class="filter"><option value="">Semua tahun</option>${years.map((year) => `<option value="${year}" ${state.year === year ? "selected" : ""}>${year}</option>`).join("")}</select><button class="btn" id="reset-${key}">Reset filter</button></div>
        <div class="table-card"><div class="table-head"><strong>Daftar konten ${platform}</strong><span>${visibleRows.length} dari ${data.length} item</span></div><div class="table-wrap"><table><thead><tr>${fields.map((field) => `<th>${field[1]}</th>`).join("")}<th></th></tr></thead><tbody>${visibleRows.length ? visibleRows.map((row) => `<tr>${fields.map(([field, label]) => `<td>${field === "pic" ? dropdownCell(field, row[field], pics, "Pilih PIC", `${mark}="${row._index}" data-k="${field}"`) : field === "size" ? dropdownCell(field, row[field], ["Short", "Long"], "Pilih Size", `${mark}="${row._index}" data-k="${field}"`) : textCellControl(row[field] || "", { type: field === "date" ? "date" : "text", label, attributes: `${mark}="${row._index}" data-k="${field}"` })}</td>`).join("")}<td><button class="icon-btn" ${del}="${row._index}">Hapus</button></td></tr>`).join("") : `<tr><td colspan="${fields.length + 1}" class="empty">Belum ada konten yang cocok.</td></tr>`}</tbody></table></div><div class="table-foot"><span>Edit sel langsung; data tersimpan otomatis.</span><span>Data lokal</span></div></div>`;
  }
  function bindPlatform(key, fields, data, pics) {
    const box = document.getElementById("platformPlaceholder");
    const mark = "[data-row-" + key + "]";
    const del = "[data-del-" + key + "]";
    const save = () =>
      localStorage.setItem(
        "studio-content-" + key + "-v1",
        JSON.stringify(data),
      );
    const renderPlatform = () => {
      const names = {
        youtube: "YouTube",
        tiktok: "TikTok",
        threads: "Threads",
      };
      box.innerHTML = platformTable(names[key], fields, data, key, pics);
      box.scrollLeft = 0;
      bindPlatform(key, fields, data, pics);
    };
    const state =
      platformFilterState[key] ||
      (platformFilterState[key] = { month: "", year: "", search: "" });
    box.querySelector("#month-" + key).onchange = (event) => {
      state.month = event.target.value;
      renderPlatform();
    };
    box.querySelector("#year-" + key).onchange = (event) => {
      state.year = event.target.value;
      renderPlatform();
    };
    box.querySelector("#search-" + key).oninput = (event) => {
      state.search = event.target.value;
      renderPlatform();
      const input = box.querySelector("#search-" + key);
      input.focus();
      input.setSelectionRange(state.search.length, state.search.length);
    };
    box.querySelector("#reset-" + key).onclick = () => {
      state.month = "";
      state.year = "";
      state.search = "";
      renderPlatform();
    };
    box.querySelectorAll(mark).forEach((element) => {
      const saveCell = () => {
        const value = cellValueAfterEdit(element);
        if (value === null) return false;
        data[+element.getAttribute("data-row-" + key)][element.dataset.k] = value;
        save();
        return true;
      };
      element.oninput = saveCell;
      element.onchange = () => {
        if (
          element.dataset.cellKind === "date" &&
          element.value.trim() &&
          !normalizeCsvDate(element.value)
        ) {
          window.showAppNotice("Gunakan format tanggal dd/mm/yyyy.");
          renderPlatform();
          return;
        }
        if (saveCell()) renderPlatform();
      };
    });
    box.querySelectorAll(del).forEach(
      (element) =>
        (element.onclick = () => {
          data.splice(+element.getAttribute("data-del-" + key), 1);
          save();
          renderPlatform();
        }),
    );
    bindTableDropdowns(box);
    bindDatePickers(box);
  }
  function tiktokMarkup() {
    return platformTable("TikTok", ttFields, tiktokRows, "tiktok", ALL_PICS);
  }
  function bindTiktok() {
    bindPlatform("tiktok", ttFields, tiktokRows, ALL_PICS);
  }
  function renderTiktok() {
    document.getElementById("platformPlaceholder").innerHTML = tiktokMarkup();
    bindTiktok();
  }
  function threadsMarkup() {
    return platformTable("Threads", thFields, threadsRows, "threads", ALL_PICS);
  }
  function bindThreads() {
    bindPlatform("threads", thFields, threadsRows, ALL_PICS);
  }
  document.getElementById("searchInput").addEventListener("input", render);
  document.getElementById("monthFilter").addEventListener("change", render);
  document.getElementById("yearFilter").addEventListener("change", render);
  document.getElementById("clearFilter").onclick = () => {
    document.getElementById("searchInput").value = "";
    document.getElementById("monthFilter").value = "";
    document.getElementById("yearFilter").value = "";
    render();
  };
  const csvHeaders = [
    "PIC",
    "Date",
    "Topik",
    "Content Type",
    "Tittle / Hook / Headline",
    "Subline",
    "POV",
    "Theme/Remarks",
    "Reference (Copy Design/Editing/Etc)",
    "Reference Content",
    "Caption",
    "#Hashtag",
  ];
  const keys = fields.map((f) => f[0]);
  function csvCell(v) {
    return '"' + String(v ?? "").replace(/"/g, '""') + '"';
  }
  document.getElementById("exportBtn").onclick = () => {
    const content =
      "\ufeff" +
      [csvHeaders, ...rows.map((r) => keys.map((k) => r[k] || ""))]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([content], { type: "text/csv;charset=utf-8" }),
    );
    a.download = "content-plan.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  document.getElementById("importBtn").onclick = () =>
    document.getElementById("fileInput").click();
  function normalizeCsvDate(value) {
    let input = String(value ?? "")
      .replace(/^\uFEFF/, "")
      .trim();
    if (!input) return "";

    input = input.replace(/(?:\s|T)\d{1,2}:\d{2}(?::\d{2})?.*$/, "").trim();
    const makeDate = (year, month, day) => {
      const y = Number(year),
        m = Number(month),
        d = Number(day);
      const date = new Date(Date.UTC(y, m - 1, d));
      if (
        !Number.isInteger(y) ||
        !Number.isInteger(m) ||
        !Number.isInteger(d) ||
        date.getUTCFullYear() !== y ||
        date.getUTCMonth() !== m - 1 ||
        date.getUTCDate() !== d
      )
        return "";
      return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    };

    let match = input.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) return makeDate(match[1], match[2], match[3]);

    match = input.match(/^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/);
    if (match) return makeDate(match[3], match[2], match[1]);

    const withoutWeekday = input.replace(/^[^,]+,\s*/, "");
    match = withoutWeekday.match(/^(\d{1,2})\s+([\p{L}.]+)\s+(\d{4})$/u);
    if (match) {
      const monthName = match[2]
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\.$/, "")
        .toLowerCase();
      const months = {
        januari: 1, jan: 1, january: 1,
        februari: 2, feb: 2, february: 2,
        maret: 3, mar: 3, march: 3,
        april: 4, apr: 4,
        mei: 5, may: 5,
        juni: 6, jun: 6, june: 6,
        juli: 7, jul: 7, july: 7,
        agustus: 8, agu: 8, agt: 8, aug: 8, august: 8,
        september: 9, sep: 9, sept: 9,
        oktober: 10, okt: 10, oct: 10, october: 10,
        november: 11, nov: 11,
        desember: 12, des: 12, dec: 12, december: 12,
      };
      if (months[monthName]) return makeDate(match[3], months[monthName], match[1]);
    }

    if (/^\d+(?:\.0+)?$/.test(input)) {
      const serial = Math.floor(Number(input));
      if (serial > 0 && serial < 2958466) {
        const date = new Date(Date.UTC(1899, 11, 30 + serial));
        return makeDate(
          date.getUTCFullYear(),
          date.getUTCMonth() + 1,
          date.getUTCDate(),
        );
      }
    }
    return "";
  }
  function parseCSV(text) {
    const out = [];
    let row = [],
      cell = "",
      quoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"' && text[i + 1] === '"') {
          cell += '"';
          i++;
        } else if (c === '"') quoted = false;
        else cell += c;
      } else if (c === '"') quoted = true;
      else if (c === ",") {
        row.push(cell);
        cell = "";
      } else if (c === "\n") {
        row.push(cell.replace(/\r$/, ""));
        out.push(row);
        row = [];
        cell = "";
      } else cell += c;
    }
    if (cell || row.length) {
      row.push(cell.replace(/\r$/, ""));
      out.push(row);
    }
    return out;
  }
  document.getElementById("fileInput").onchange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const parsed = parseCSV(await file.text()).filter((r) =>
      r.some((v) => v.trim()),
    );
    if (parsed.length < 2) {
      window.showAppNotice("CSV belum memiliki baris data.");
      return;
    }
    const heads = parsed.shift().map((h) => h.trim().toLowerCase());
    const aliases = [
      ["pic", "pic"],
      ["date", "date"],
      ["topik", "topic"],
      ["content type", "type"],
      ["tittle / hook / headline", "title"],
      ["title / hook / headline", "title"],
      ["subline", "subline"],
      ["pov", "pov"],
      ["theme/remarks", "theme"],
      ["theme / remarks", "theme"],
      ["reference (copy design/editing/etc)", "reference"],
      ["reference content", "referenceContent"],
      ["caption", "caption"],
      ["#hashtag", "hashtag"],
    ];
    const mapping = {};
    heads.forEach((h, i) => {
      const a = aliases.find((a) => a[0] === h);
      if (a) mapping[a[1]] = i;
    });
    const imported = parsed.map((line) =>
      Object.fromEntries(
        fields.map(([key]) => {
          const value = line[mapping[key]] || "";
          return [key, key === "date" ? normalizeCsvDate(value) : value];
        }),
      ),
    );
    if (!Object.values(mapping).some((i) => i !== undefined)) {
      window.showAppNotice(
        "Header CSV tidak dikenali. Gunakan header content plan yang sudah diberikan.",
      );
      return;
    }
    rows = imported;
    persist();
    render();
    e.target.value = "";
  };
  function activeDataset() {
    if (activePlatform === "YouTube")
      return {
        fields: ytFields,
        rows: youtubeRows,
        save: saveYoutube,
        render: renderYoutube,
      };
    if (activePlatform === "TikTok")
      return {
        fields: ttFields,
        rows: tiktokRows,
        save: () =>
          localStorage.setItem(
            "studio-content-tiktok-v1",
            JSON.stringify(tiktokRows),
          ),
        render: renderTiktok,
      };
    if (activePlatform === "Threads")
      return {
        fields: thFields,
        rows: threadsRows,
        save: () =>
          localStorage.setItem(
            "studio-content-threads-v1",
            JSON.stringify(threadsRows),
          ),
        render: renderThreads,
      };
    return {
      fields,
      rows,
      save: () => {
        localStorage.setItem(KEY, JSON.stringify(rows));
        renderStats();
        showToast();
      },
      render: () => {
        render();
        renderStats();
      },
    };
  }
  function renderThreads() {
    document.getElementById("platformPlaceholder").innerHTML = threadsMarkup();
    bindThreads();
  }
  // TASK BOARD: complete, assigned content becomes role-scoped kanban cards.
  const taskColumns = [
    ["todo", "To do"],
    ["progress", "In progress"],
    ["review", "Review / QC"],
    ["done", "Done"],
  ];
  const taskStorageKeys = {
    Instagram: KEY,
    TikTok: "studio-content-tiktok-v1",
    YouTube: "studio-content-youtube-v1",
    Threads: "studio-content-threads-v1",
    "Task Tambahan": "studio-manual-tasks-v1",
  };
  function taskTitle(row) {
    return (
      row.title || row.headline || row.copy || row.topic || "Konten tanpa judul"
    );
  }
  function isKanbanEligible(platform, row) {
    if (platform === "Task Tambahan") return true;
    return Boolean(
      String(row?.pic ?? "").trim() && String(row?.topic ?? "").trim(),
    );
  }
  function kanbanDatasets() {
    return [
      ["Instagram", rows],
      ["TikTok", tiktokRows],
      ["YouTube", youtubeRows],
      ["Threads", threadsRows],
      ["Task Tambahan", manualTaskRows],
    ].map(([platform, items]) => [
      platform,
      items.filter((row) => isKanbanEligible(platform, row)),
    ]);
  }
  function renderReviewBadge() {
    const badge = document.getElementById("reviewTaskBadge");
    if (!badge) return;
    const count = kanbanDatasets().reduce(
      (total, [, items]) =>
        total +
        items.filter(
          (row) =>
            Boolean(row.pic && row.pic.trim()) && row.taskStatus === "review",
        ).length,
      0,
    );
    badge.textContent = count > 99 ? "99+" : String(count);
    badge.hidden =
      !(currentUser.role === "admin" || currentUser.canReviewTasks) ||
      count === 0;
    badge.setAttribute("aria-label", `${count} konten menunggu Review / QC`);
  }
  function canReviewTasks() {
    return currentUser.role === "admin" || currentUser.canReviewTasks === true;
  }
  function isContentDateDueSoon(value) {
    const normalized = normalizeCsvDate(value);
    if (!normalized) return false;
    const [year, month, day] = normalized.split("-").map(Number);
    const dueDate = new Date(year, month - 1, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.ceil((dueDate - today) / 86400000) <= 3;
  }
  function formatTaskDeadline(value) {
    const normalized = normalizeCsvDate(value);
    if (!normalized) return "Tanggal belum diatur";
    const [year, month, day] = normalized.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
    });
  }
  function taskDoneTimestamp(row) {
    for (const value of [
      row.taskDetails?.completedAt,
      row.taskDetails?.firstQcAt,
    ]) {
      const timestamp = Date.parse(value || "");
      if (Number.isFinite(timestamp)) return timestamp;
    }
    const date = normalizeCsvDate(row.date || row.taskDetails?.deadline);
    return date ? Date.parse(`${date}T00:00:00`) : 0;
  }
  function taskPlatformIcon(platform) {
    if (platform === "Instagram")
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="12" cy="12" r="3.5"/><circle class="platform-icon-dot" cx="17.5" cy="6.8" r=".9"/></svg>';
    if (platform === "YouTube")
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><rect class="platform-icon-fill" x="2.5" y="5" width="19" height="14" rx="4"/><path class="platform-icon-play" d="m10 9 5.5 3-5.5 3z"/></svg>';
    if (platform === "TikTok")
      return '<span class="task-platform-glyph" aria-hidden="true">&#9835;</span>';
    if (platform === "Threads")
      return '<span class="task-platform-glyph" aria-hidden="true">@</span>';
    return '<span class="task-platform-glyph" aria-hidden="true">&#9711;</span>';
  }
  function renderTasks() {
    const board = document.getElementById("taskBoard");
    let activeDragCard = null;
    let normalizedSpecialTasks = false;
    manualTaskRows.forEach((task) => {
      if (
        ["Dinas Luar", "LiveStream"].includes(task.taskType) &&
        task.taskStatus !== "done"
      ) {
        task.taskStatus = "done";
        normalizedSpecialTasks = true;
      }
    });
    if (normalizedSpecialTasks)
      localStorage.setItem(
        taskStorageKeys["Task Tambahan"],
        JSON.stringify(manualTaskRows),
      );
    const datasets = [
      ["Instagram", rows],
      ["TikTok", tiktokRows],
      ["YouTube", youtubeRows],
      ["Threads", threadsRows],
      ["Task Tambahan", manualTaskRows],
    ];
    const tasks = datasets.flatMap(([platform, items]) =>
      items
        .map((row, index) => ({ platform, row, index }))
        .filter((task) => Boolean(task.row.pic && task.row.pic.trim()))
        .filter((task) => isKanbanEligible(task.platform, task.row))
        .filter(
          (task) =>
            currentUser.role === "admin" ||
            currentUser.canViewAllTasks ||
            task.row.pic === currentUser.pic,
        ),
    );
    const selectedPlatform =
      document.getElementById("taskPlatformFilter")?.value || "all";
    const visibleTasks =
      selectedPlatform === "all"
        ? tasks
        : tasks.filter((task) => task.platform === selectedPlatform);
    board.innerHTML = taskColumns
      .map(([status, label]) => {
        const columnTasks = visibleTasks.filter(
          (task) =>
            (task.row.taskStatus || "todo") === status &&
            (currentUser.role === "admin" ||
              task.row.pic === currentUser.pic ||
              (currentUser.id === "junin" && status !== "progress")),
        );
        const orderedColumnTasks =
          status === "done"
            ? [...columnTasks].sort(
                (a, b) => taskDoneTimestamp(b.row) - taskDoneTimestamp(a.row),
              )
            : columnTasks;
        const cards = orderedColumnTasks
          .map(({ platform, row, index }) => {
            const progressPercent = {
              todo: 0,
              progress: 60,
              review: 90,
              done: 100,
            }[status];
            const priority =
              row.taskDetails?.priority || "Prioritas belum diatur";
            const youtubeCategory =
              platform === "YouTube" ? String(row.size || "").trim() : "";
            const platformIconMarkup =
              platform === "YouTube"
                ? `<span class="task-platform-meta">${youtubeCategory ? `<span class="task-video-category">${esc(youtubeCategory)}</span>` : ""}<span class="task-platform-icon" data-platform="${esc(platform)}" title="${esc(platform)}" aria-label="${esc(platform)}">${taskPlatformIcon(platform)}</span></span>`
                : `<span class="task-platform-icon" data-platform="${esc(platform)}" title="${esc(platform)}" aria-label="${esc(platform)}">${taskPlatformIcon(platform)}</span>`;

            const isPermanentDoneTask =
              platform === "Task Tambahan" &&
              ["Dinas Luar", "LiveStream"].includes(row.taskType);
            const isAdmin = currentUser.role === "admin";
            const canReviewTasks = isAdmin || currentUser.canReviewTasks;
            const canWorkTask = isAdmin || row.pic === currentUser.pic;
            const dragDropDisabled =
              isPermanentDoneTask ||
              !canWorkTask ||
              (!isAdmin && ["review", "done"].includes(status));
            const isDueSoon =
              status === "todo" &&
              isContentDateDueSoon(row.date || row.taskDetails?.deadline);
            let actions =
              '<button class="task-action" type="button" disabled>Task selesai</button>';
            if (status === "todo")
              actions = canWorkTask
                ? `<button class="task-action" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="progress">Mulai mengerjakan</button>`
                : '<span class="task-awaiting-qc">Menunggu PIC</span>';
            if (status === "progress")
              actions = !canWorkTask
                ? '<span class="task-awaiting-qc">Sedang dikerjakan PIC</span>'
                : isAdmin
                  ? `<div class="task-actions"><button class="task-action" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="review">Kirim ke Review / QC</button><button class="task-action secondary" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="todo">Kembalikan ke To do</button></div>`
                  : `<button class="task-action" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="review">Kirim ke Review / QC</button>`;
            if (status === "review")
              actions =
                canReviewTasks
                  ? `<div class="task-actions"><button class="task-action" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="done">Lolos QC · Selesaikan</button><button class="task-action secondary" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="revision">Perlu Revisi</button></div>`
                  : '<span class="task-awaiting-qc">Menunggu review / QC</span>';
            if (status === "done" && isAdmin)
              actions = isPermanentDoneTask
                ? `<button class="task-action task-delete-action" type="button" data-task-action="${platform}" data-task-index="${index}" data-confirm-action="delete">Hapus task</button>`
                : `<div class="task-actions task-done-actions"><button class="task-action secondary" type="button" data-task-action="${platform}" data-task-index="${index}" data-task-next="todo" data-confirm-action="todo">Kembalikan ke To do</button><button class="task-action task-delete-action" type="button" data-task-action="${platform}" data-task-index="${index}" data-confirm-action="delete">Hapus task</button></div>`;
            const revision = row.taskDetails?.revisions?.at(-1);
            const revisionNote =
              revision && status === "progress"
                ? `<div class="task-revision"><strong>Revisi:</strong> ${esc(revision.note)}</div>`
                : "";
            const canRetryDiscordNotification =
              status === "review" &&
              canReviewTasks &&
              row.taskDetails?.discordChannels?.length &&
              !row.taskDetails?.discordNotifiedAt &&
              !row.taskDetails?.discordNotificationPending;
            const discordRetryAction = canRetryDiscordNotification
              ? `<button class="task-action secondary task-discord-retry" type="button" data-discord-retry="${platform}" data-task-index="${index}">Kirim notifikasi Discord</button>`
              : "";
            return `<article class="task-card${dragDropDisabled ? " is-drag-locked" : ""}${isDueSoon ? " task-deadline-near" : ""}" draggable="${dragDropDisabled ? "false" : "true"}" data-task-status="${status}" data-task-platform="${platform}" data-task-index="${index}"><div class="task-card-top"><span class="task-priority priority-${priority.toLowerCase()}">${esc(priority)}</span>${platformIconMarkup}${dragDropDisabled ? '<span class="task-lock" title="Drag-and-drop dinonaktifkan" aria-label="Task terkunci"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></span>' : ""}</div><h3>${esc(taskTitle(row))}</h3><p class="task-note">${esc(row.topic || row.theme || row.pov || "Konten dari content plan")}</p><div class="task-progress-label"><span>Progress</span><span>${progressPercent}%</span></div><div class="task-progress-track"><span style="width:${progressPercent}%"></span></div><div class="task-card-bottom"><span class="task-assignee-label">${esc(row.pic)}</span><time>Deadline ${esc(formatTaskDeadline(row.taskDetails?.deadline || row.date))}</time></div>${revisionNote}<div class="task-card-tools"><button class="task-detail-button" type="button" data-task-detail="${platform}" data-task-index="${index}">Lihat detail</button><button class="task-question-button" type="button" data-task-question="${platform}" data-task-index="${index}" title="Tanyakan detail lewat chat" aria-label="Tanyakan detail task lewat chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5.5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-7l-4.5 3v-3H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2Z"/></svg><span>Tanya</span></button></div>${actions}${discordRetryAction}</article>`;
          })
          .join("");
        return `<section class="task-column" data-task-column="${status}"><header><strong>${label}</strong><span>${columnTasks.length}</span><i class="task-drop-lock" title="Drop tidak diizinkan" aria-label="Drop tidak diizinkan"><svg viewBox="0 0 16 16" aria-hidden="true"><rect x="3" y="7" width="10" height="8" rx="2" fill="currentColor"/><path d="M5 7V5a3 3 0 0 1 6 0v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></i></header><div class="task-list">${cards || '<div class="task-empty">Belum ada task</div>'}</div></section>`;
      })
      .join("");
    const statusOrder = { todo: 0, progress: 1, review: 2, done: 3 };
    board.querySelectorAll("[data-task-column]").forEach((column) => {
      column.ondragover = (event) => {
        event.preventDefault();
        if (!activeDragCard) return;
        const fromStatus = activeDragCard.dataset.taskStatus;
        const toStatus = column.dataset.taskColumn;
        const blocked =
          activeDragCard.classList.contains("is-drag-locked") ||
          (currentUser.role !== "admin" &&
            (fromStatus === "review" ||
              statusOrder[toStatus] !== statusOrder[fromStatus] + 1));
        column.classList.toggle("drag-over", !blocked);
        column.classList.toggle("drag-blocked", blocked);
      };
      column.ondragleave = (event) => {
        if (column.contains(event.relatedTarget)) return;
        column.classList.remove("drag-over", "drag-blocked");
      };
      column.ondrop = (event) => {
        event.preventDefault();
        column.classList.remove("drag-over", "drag-blocked");
        const payload = JSON.parse(event.dataTransfer.getData("text/plain"));
        const source = datasets.find(
          ([platform]) => platform === payload.platform,
        )?.[1];
        const row = source?.[payload.index];
        if (!row) return;
        if (currentUser.role !== "admin" && row.pic !== currentUser.pic) return;
        if (
          payload.platform === "Task Tambahan" &&
          ["Dinas Luar", "LiveStream"].includes(row.taskType)
        )
          return;
        const currentStatus = row.taskStatus || "todo",
          nextStatus = column.dataset.taskColumn;
        if (nextStatus === "progress" && currentStatus === "todo") {
          openTaskStart(payload.platform, payload.index);
          return;
        }
        if (nextStatus === "review" && currentStatus === "progress") {
          openQcSubmit(payload.platform, payload.index);
          return;
        }
        if (
          currentUser.role !== "admin" &&
          (currentStatus === "review" ||
            statusOrder[nextStatus] !== statusOrder[currentStatus] + 1)
        )
          return;
        setTaskStatus(row, nextStatus);
        localStorage.setItem(
          taskStorageKeys[payload.platform],
          JSON.stringify(source),
        );
        if (
          canReviewTasks() &&
          currentStatus === "review" &&
          nextStatus === "done"
        ) {
          notifyUser(
            row.pic.toLowerCase(),
            "QC lolos",
            `${currentUser.name} meloloskan ${taskTitle(row)} dari ${payload.platform} di tahap QC.`,
            taskDestination(payload.platform, payload.index, row),
          );
        }
        renderTasks();
      };
    });
    board.querySelectorAll(".task-card").forEach(
      (card) =>
        (card.ondragstart = (event) => {
          activeDragCard = card;
          event.dataTransfer.setData(
            "text/plain",
            JSON.stringify({
              platform: card.dataset.taskPlatform,
              index: Number(card.dataset.taskIndex),
            }),
          );
          event.dataTransfer.effectAllowed = "move";
        }),
    );
    board.ondragend = () => {
      board
        .querySelectorAll(".task-column.drag-over, .task-column.drag-blocked")
        .forEach((column) =>
          column.classList.remove("drag-over", "drag-blocked"),
        );
      activeDragCard = null;
    };
    board.querySelectorAll("[data-task-action]").forEach(
      (button) =>
        (button.onclick = () => {
          if (button.dataset.confirmAction) {
            if (currentUser.role !== "admin") return;
            const platform = button.dataset.taskAction;
            const index = Number(button.dataset.taskIndex);
            const row = activeDatasetFor(platform)?.[index];
            if (!row) return;
            if (
              platform === "Task Tambahan" &&
              ["Dinas Luar", "LiveStream"].includes(row.taskType) &&
              button.dataset.confirmAction !== "delete"
            )
              return;
            pendingDoneTaskAction = {
              platform,
              index,
              action: button.dataset.confirmAction,
            };
            const deleting = button.dataset.confirmAction === "delete";
            document.getElementById("confirmDoneTaskTitle").textContent =
              deleting ? "Hapus task?" : "Kembalikan task ke To do?";
            document.getElementById("confirmDoneTaskMessage").textContent =
              deleting
                ? `Task “${taskTitle(row)}” akan dihapus permanen dari daftar task.`
                : `Task “${taskTitle(row)}” akan dipindahkan kembali ke kolom To do.`;
            document.getElementById("confirmDoneTaskButton").textContent =
              deleting ? "Ya, hapus task" : "Ya, kembalikan";
            document
              .getElementById("confirmDoneTaskButton")
              .classList.toggle("danger-confirm", deleting);
            document.getElementById("confirmDoneTaskDialog").showModal();
            return;
          }
          const platform = button.dataset.taskAction;
          const source = datasets.find(([name]) => name === platform)?.[1];
          const index = Number(button.dataset.taskIndex);
          const row = source?.[index];
          if (!row) return;
          const next = button.dataset.taskNext;
          const previousStatus = row.taskStatus || "todo";
          const isReviewDecision =
            previousStatus === "review" && ["done", "revision"].includes(next);
          if (isReviewDecision && !canReviewTasks()) return;
          if (next === "todo" && currentUser.role !== "admin") return;
          if (!isReviewDecision && currentUser.role !== "admin" && row.pic !== currentUser.pic) return;
          if (button.dataset.taskNext === "progress") {
            openTaskStart(platform, index);
            return;
          }
          if (button.dataset.taskNext === "review") {
            openQcSubmit(platform, index);
            return;
          }
          if (button.dataset.taskNext === "revision") {
            openRevision(platform, index);
            return;
          }
          setTaskStatus(row, button.dataset.taskNext);
          localStorage.setItem(
            taskStorageKeys[platform],
            JSON.stringify(source),
          );
          if (
            canReviewTasks() &&
            previousStatus === "review" &&
            row.taskStatus === "done"
          ) {
            notifyUser(
              row.pic.toLowerCase(),
              "QC lolos",
              `${currentUser.name} meloloskan ${taskTitle(row)} dari ${platform} di tahap QC.`,
              taskDestination(platform, index, row),
            );
          }
          renderTasks();
        }),
    );
    board.querySelectorAll("[data-discord-retry]").forEach((button) => {
      button.onclick = () => {
        if (!canReviewTasks()) return;
        const platform = button.dataset.discordRetry;
        const index = Number(button.dataset.taskIndex);
        const row = activeDatasetFor(platform)?.[index];
        if (!row || row.taskStatus !== "review") return;
        void sendDiscordQcNotification(platform, row);
      };
    });
    board
      .querySelectorAll("[data-task-detail]")
      .forEach(
        (button) =>
          (button.onclick = () =>
            showTaskDetails(
              button.dataset.taskDetail,
              Number(button.dataset.taskIndex),
            )),
      );
    board.querySelectorAll("[data-task-question]").forEach(
      (button) =>
        (button.onclick = () => {
          const platform = button.dataset.taskQuestion;
          const index = Number(button.dataset.taskIndex);
          const row = activeDatasetFor(platform)?.[index];
          if (!row) return;
          const ref = taskDestination(platform, index, row);
          localStorage.setItem(
            taskStorageKeys[platform],
            JSON.stringify(activeDatasetFor(platform)),
          );
          chatFeature.startTaskReply({
            ...ref,
            title: taskTitle(row),
            pic: row.pic || "",
            date: row.date || "",
          });
          document.getElementById("chatLink").click();
          document.getElementById("chatInput").focus();
        }),
    );
    renderReviewBadge();
  }
  let pendingDoneTaskAction = null;
  document.getElementById("cancelDoneTaskAction").onclick = () => {
    pendingDoneTaskAction = null;
    document.getElementById("confirmDoneTaskDialog").close();
  };
  document.getElementById("confirmDoneTaskButton").onclick = () => {
    if (!pendingDoneTaskAction || currentUser.role !== "admin") return;
    const { platform, index, action } = pendingDoneTaskAction;
    const source = activeDatasetFor(platform),
      row = source?.[index];
    if (!row) return;
    if (action === "delete") source.splice(index, 1);
    else setTaskStatus(row, "todo");
    localStorage.setItem(taskStorageKeys[platform], JSON.stringify(source));
    pendingDoneTaskAction = null;
    document.getElementById("confirmDoneTaskDialog").close();
    renderTasks();
    renderStats();
  };
  let pendingTask = null;
  let pendingQcTask = null;
  let pendingRevisionTask = null;
  const taskFieldSets = {
    Instagram: fields,
    TikTok: ttFields,
    YouTube: ytFields,
    Threads: thFields,
  };
  function openTaskStart(platform, index) {
    const source = activeDatasetFor(platform);
    const row = source?.[index];
    if (!row) return;
    pendingTask = { platform, index };
    document.getElementById("taskStartTitle").textContent =
      `${platform} · ${taskTitle(row)}`;
    const details = row.taskDetails || {};
    document.getElementById("durationDays").value = details.days ?? 0;
    document.getElementById("durationHours").value = details.hours ?? 0;
    document.getElementById("durationMinutes").value = details.minutes ?? 0;
    document.getElementById("taskPriority").value = details.priority || "";
    setFormDateValue("taskDeadline", details.deadline || "");
    document.getElementById("taskStartDialog").showModal();
  }
  function activeDatasetFor(platform) {
    return {
      Instagram: rows,
      TikTok: tiktokRows,
      YouTube: youtubeRows,
      Threads: threadsRows,
      "Task Tambahan": manualTaskRows,
    }[platform];
  }
  function taskDestination(platform, index, row) {
    row.taskId =
      row.taskId ||
      `${platform}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    return { platform, rowId: row.taskId, legacyIndex: index };
  }
  function setTaskStatus(row, status) {
    row.taskStatus = status;
    if (status === "progress") {
      row.taskDetails = row.taskDetails || {};
      row.taskDetails.startedAt ||= new Date().toISOString();
    } else if (status === "todo") {
      delete row.taskDetails;
    } else if (status === "done") {
      row.taskDetails = row.taskDetails || {};
      row.taskDetails.completedAt ||= new Date().toISOString();
    } else if (status !== "done" && row.taskDetails) {
      delete row.taskDetails.completedAt;
    }
  }
  function findTaskByDestination(destination) {
    if (!destination?.platform || !destination.rowId) return null;
    const source = activeDatasetFor(destination.platform);
    const index =
      source?.findIndex((row) => row.taskId === destination.rowId) ?? -1;
    return index >= 0 ? { index, row: source[index] } : null;
  }
  function openChatTaskReference(reference) {
    const task = findTaskByDestination(reference);
    if (!task) {
      window.showAppNotice("Konten terkait sudah tidak tersedia.");
      return;
    }
    document.getElementById("tasksLink").click();
    window.setTimeout(() => showTaskDetails(reference.platform, task.index), 0);
  }
  function normalizeHttpLink(value) {
    try {
      const url = new URL(String(value || "").trim());
      return url.protocol === "http:" || url.protocol === "https:"
        ? url.href
        : "";
    } catch {
      return "";
    }
  }
  function suggestedDiscordChannels(platform, row) {
    const platformChannels = {
      Instagram: ["instagram"],
      TikTok: ["tiktok"],
      YouTube: ["youtube"],
    };
    if (platformChannels[platform]) return platformChannels[platform];
    const title = taskTitle(row).toLowerCase();
    const channels = [];
    if (title.includes("permintaan design")) channels.push("design_request");
    if (title.includes("banner perusahaan")) channels.push("company_banner");
    if (title.includes("banner independent"))
      channels.push("independent_banner");
    return channels;
  }
  async function sendDiscordQcNotification(platform, row) {
    const details = row.taskDetails || {};
    const channels = Array.isArray(details.discordChannels)
      ? details.discordChannels.slice(0, 1)
      : [];
    if (
      !channels.length ||
      details.discordNotifiedAt ||
      details.discordNotificationPending
    )
      return;
    details.discordNotificationPending = true;
    renderTasks();
    try {
      const response = await fetch(`${API_BASE}/api/discord/notify`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          channels,
          title: taskTitle(row),
          platform,
          pic: row.pic,
          itemCount: details.itemCount ?? null,
          resultLink: details.resultLink || "",
          discordMessageLink: details.discordMessageLink || null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.failed?.length) {
        delete details.discordNotificationPending;
        window.showAppNotice(
          result.error ||
            `Task sudah masuk Review / QC, tetapi notifikasi Discord gagal dikirim ke: ${(result.failed || []).map((item) => item.channel).join(", ") || "Discord"}.`,
          "Notifikasi Discord belum terkirim",
        );
        renderTasks();
        return;
      }
      delete details.discordNotificationPending;
      details.discordNotifiedAt = new Date().toISOString();
      localStorage.setItem(
        taskStorageKeys[platform],
        JSON.stringify(activeDatasetFor(platform)),
      );
      renderTasks();
    } catch {
      delete details.discordNotificationPending;
      window.showAppNotice(
        "Task sudah masuk Review / QC, tetapi notifikasi Discord gagal dikirim. Periksa koneksi dan pengaturan webhook.",
        "Notifikasi Discord belum terkirim",
      );
      renderTasks();
    }
  }
  const bannerDiscordChannels = new Set([
    "company_banner",
    "independent_banner",
  ]);
  const qcDiscordReplyFields = document.getElementById("qcDiscordReplyFields");
  const qcDiscordMessageLink = document.getElementById("qcDiscordMessageLink");
  const qcDiscordInputs = [
    ...document.querySelectorAll("[data-discord-channel]"),
  ];
  function syncQcDiscordReplyFields() {
    const bannerInputs = qcDiscordInputs.filter((input) =>
      bannerDiscordChannels.has(input.dataset.discordChannel),
    );
    const bannerSelected = bannerInputs.some((input) => input.checked);
    qcDiscordReplyFields.hidden = !bannerSelected;
    qcDiscordMessageLink.required = bannerSelected;
  }
  qcDiscordInputs.forEach((input) =>
    input.addEventListener("change", syncQcDiscordReplyFields),
  );
  function openQcSubmit(platform, index) {
    const row = activeDatasetFor(platform)?.[index];
    if (!row || (currentUser.role !== "admin" && row.pic !== currentUser.pic)) return;
    pendingQcTask = { platform, index };
    document.getElementById("qcTaskTitle").textContent =
      `${platform} · ${taskTitle(row)}`;
    document.getElementById("qcResultLink").value = normalizeHttpLink(
      row.taskDetails?.resultLink || row.taskDetails?.result,
    );
    document.getElementById("qcItemCount").value =
      row.taskDetails?.itemCount ?? "";
    const selectedChannels = Array.isArray(row.taskDetails?.discordChannels)
      ? row.taskDetails.discordChannels
      : suggestedDiscordChannels(platform, row);
    const selectedChannel = selectedChannels[0] || "";
    document.querySelectorAll("[data-discord-channel]").forEach((input) => {
      input.checked = input.dataset.discordChannel === selectedChannel;
    });
    qcDiscordMessageLink.value = row.taskDetails?.discordMessageLink || "";
    syncQcDiscordReplyFields();
    document.getElementById("qcSubmitDialog").showModal();
  }
  document.getElementById("cancelQcSubmit").onclick = () => {
    pendingQcTask = null;
    document.getElementById("qcSubmitDialog").close();
  };
  document.getElementById("confirmQcSubmit").onclick = () => {
    const input = document.getElementById("qcResultLink");
    const itemCountInput = document.getElementById("qcItemCount");
    const itemCountValue = itemCountInput.value.trim();
    if (itemCountValue && !itemCountInput.checkValidity()) {
      window.showAppNotice(
        "Jumlah item harus berupa bilangan bulat nol atau lebih.",
        "Jumlah item tidak valid",
      );
      itemCountInput.focus();
      return;
    }
    const resultLink = normalizeHttpLink(input.value);
    if (!input.value.trim() || !resultLink) {
      window.showAppNotice(
        input.value.trim()
          ? "Masukkan URL yang valid, contohnya https://example.com."
          : "Masukkan link hasil task terlebih dahulu.",
        "Link hasil diperlukan",
      );
      input.focus();
      return;
    }
    if (!pendingQcTask) return;
    const task = pendingQcTask;
    const source = activeDatasetFor(task.platform),
      row = source?.[task.index];
    if (!row || (currentUser.role !== "admin" && row.pic !== currentUser.pic)) return;
    const discordChannels = [
      ...document.querySelectorAll("[data-discord-channel]:checked"),
    ].map((checkbox) => checkbox.dataset.discordChannel);
    const bannerChannelSelected = discordChannels.some((channel) =>
      bannerDiscordChannels.has(channel),
    );
    const discordMessageLink = normalizeHttpLink(qcDiscordMessageLink.value);
    if (bannerChannelSelected && !discordMessageLink) {
      window.showAppNotice(
        "Masukkan link pesan Discord yang akan dibalas.",
        "Link pesan Discord diperlukan",
      );
      qcDiscordMessageLink.focus();
      return;
    }
    row.taskDetails = {
      ...(row.taskDetails || {}),
      resultLink,
      discordChannels,
    };
    if (bannerChannelSelected) {
      row.taskDetails.discordMessageLink = discordMessageLink;
      delete row.taskDetails.branchAgentName;
    } else {
      delete row.taskDetails.discordMessageLink;
      delete row.taskDetails.branchAgentName;
    }
    if (itemCountValue) row.taskDetails.itemCount = Number(itemCountValue);
    else delete row.taskDetails.itemCount;
    if (!row.taskDetails.firstQcAt)
      row.taskDetails.firstQcAt = new Date().toISOString();
    row.taskStatus = "review";
    localStorage.setItem(
      taskStorageKeys[task.platform],
      JSON.stringify(source),
    );
    void sendDiscordQcNotification(task.platform, row);
    const picId = (row.pic || "").trim().toLowerCase();
    if (["ilham", "adha", "deby", "junin"].includes(picId)) {
      notifyUser(
        "yoga",
        "Task menunggu QC",
        `${row.pic} mengirim ${taskTitle(row)} dari ${task.platform} untuk diperiksa.`,
        taskDestination(task.platform, task.index, row),
      );
    }
    pendingQcTask = null;
    document.getElementById("qcSubmitDialog").close();
    renderTasks();
  };
  function openRevision(platform, index) {
    const row = activeDatasetFor(platform)?.[index];
    if (!row || row.taskStatus !== "review" || !canReviewTasks()) return;
    pendingRevisionTask = { platform, index };
    document.getElementById("revisionTaskTitle").textContent =
      `${platform} · ${taskTitle(row)}`;
    document.getElementById("revisionNotes").value = "";
    document.getElementById("revisionDialog").showModal();
  }
  document.getElementById("cancelRevision").onclick = () => {
    pendingRevisionTask = null;
    document.getElementById("revisionDialog").close();
  };
  document.getElementById("confirmRevision").onclick = () => {
    const note = document.getElementById("revisionNotes").value.trim();
    if (!note) {
      document.getElementById("revisionNotes").focus();
      return;
    }
    if (!pendingRevisionTask || !canReviewTasks()) return;
    const task = pendingRevisionTask;
    const source = activeDatasetFor(task.platform),
      row = source?.[task.index];
    if (!row || row.taskStatus !== "review") return;
    row.taskDetails = row.taskDetails || {};
    row.taskDetails.revisions = [
      ...(row.taskDetails.revisions || []),
      { note, date: new Date().toISOString() },
    ];
    row.taskStatus = "progress";
    delete row.taskDetails.discordNotifiedAt;
    delete row.taskDetails.discordNotificationPending;
    localStorage.setItem(
      taskStorageKeys[task.platform],
      JSON.stringify(source),
    );
    const picId = (row.pic || "").trim().toLowerCase();
    if (picId)
      notifyUser(
        picId,
        "Task perlu revisi",
        `${currentUser.name} meminta revisi untuk ${taskTitle(row)} dari ${task.platform}: ${note}`,
        taskDestination(task.platform, task.index, row),
      );
    pendingRevisionTask = null;
    document.getElementById("revisionDialog").close();
    renderTasks();
  };
  let taskStartEditTarget = null;
  let taskQcEditTarget = null;
  function taskStartInputParts(value) {
    const date = new Date(value || "");
    if (!Number.isFinite(date.getTime())) return { date: "", time: "" };
    const pad = (part) => String(part).padStart(2, "0");
    return {
      date: `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`,
      time: `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`,
    };
  }
  function showTaskDetails(platform, index) {
    const row = activeDatasetFor(platform)?.[index];
    if (!row) return;
    document.getElementById("taskDetailPlatform").textContent =
      `${platform} · ${row.pic || ""}`;
    document.getElementById("taskDetailTitle").textContent = taskTitle(row);
    const entries = (taskFieldSets[platform] || [])
      .map(([key, label]) => [label, row[key]])
      .filter(([, value]) => value !== undefined && value !== "");
    if (row.manualDetails)
      Object.entries(row.manualDetails).forEach(([key, value]) =>
        entries.push([key, value]),
      );
    if (row.taskDetails) {
      if (row.taskDetails.startedAt) {
        const startedAt = new Date(row.taskDetails.startedAt);
        entries.push([
          "Mulai dikerjakan",
          Number.isFinite(startedAt.getTime())
            ? startedAt.toLocaleString("id-ID", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hourCycle: "h23",
              })
            : "Belum tercatat",
        ]);
      } else if (row.taskStatus && row.taskStatus !== "todo") {
        entries.push(["Mulai dikerjakan", "Belum tercatat"]);
      }
      if (row.taskDetails.firstQcAt) {
        const firstQcAt = new Date(row.taskDetails.firstQcAt);
        entries.push([
          "Pertama kali dikirim ke QC",
          Number.isFinite(firstQcAt.getTime())
            ? firstQcAt.toLocaleString("id-ID", {
                day: "2-digit",
                month: "2-digit",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
                hourCycle: "h23",
              })
            : "Belum tercatat",
        ]);
      }
      if (row.taskDetails.days !== undefined)
        entries.push([
          "Waktu pengerjaan",
          `${row.taskDetails.days} hari, ${row.taskDetails.hours} jam, ${row.taskDetails.minutes} menit`,
        ]);
      if (row.taskDetails.priority)
        entries.push(["Prioritas", row.taskDetails.priority]);
      if (row.taskDetails.deadline)
        entries.push(["Deadline", row.taskDetails.deadline]);
      if (
        row.taskDetails.itemCount !== undefined &&
        row.taskDetails.itemCount !== null &&
        row.taskDetails.itemCount !== ""
      )
        entries.push(["Jumlah item", row.taskDetails.itemCount]);
      if (row.taskDetails.resultLink)
        entries.push(["Link hasil task", row.taskDetails.resultLink]);
    }
    if (row.taskDetails?.result)
      entries.push(["Hasil", row.taskDetails.result]);
    (row.taskDetails?.revisions || []).forEach((revision, index) =>
      entries.push([`Revisi ${index + 1}`, revision.note]),
    );
    document.getElementById("taskDetailContent").innerHTML =
      entries
        .map(
          ([label, value]) =>
            `<div class="task-detail-row"><span>${esc(label)}</span><strong>${linkedText(value)}</strong></div>`,
        )
        .join("") || "<p>Belum ada detail konten.</p>";
    const editStartButton = document.getElementById("editTaskStartTime");
    const canEditStart =
      currentUserId === "superadmin" && row.taskStatus !== "todo";
    editStartButton.hidden = !canEditStart;
    editStartButton.textContent = row.taskDetails?.startedAt
      ? "Perbarui waktu mulai"
      : "Isi waktu mulai aktual";
    taskStartEditTarget = canEditStart ? { platform, index } : null;
    const editQcButton = document.getElementById("editTaskQcTime");
    const canEditQc =
      currentUserId === "superadmin" && row.taskStatus === "done";
    editQcButton.hidden = !canEditQc;
    editQcButton.textContent = row.taskDetails?.firstQcAt
      ? "Perbarui waktu QC"
      : "Isi waktu QC";
    taskQcEditTarget = canEditQc ? { platform, index } : null;
    document.getElementById("taskDetailDialog").showModal();
  }
  document.getElementById("editTaskStartTime").onclick = () => {
    if (currentUserId !== "superadmin" || !taskStartEditTarget) return;
    const { platform, index } = taskStartEditTarget;
    const row = activeDatasetFor(platform)?.[index];
    if (!row) return;
    const parts = taskStartInputParts(row.taskDetails?.startedAt);
    document.getElementById("editTaskStartTitle").textContent =
      `${platform} · ${taskTitle(row)}`;
    setFormDateValue("editTaskStartDate", parts.date);
    document.getElementById("editTaskStartClock").value = parts.time;
    document.getElementById("editTaskStartDialog").showModal();
  };
  document.getElementById("cancelEditTaskStart").onclick = () =>
    document.getElementById("editTaskStartDialog").close();
  document.getElementById("saveEditTaskStart").onclick = () => {
    if (currentUserId !== "superadmin" || !taskStartEditTarget) return;
    const { platform, index } = taskStartEditTarget;
    const source = activeDatasetFor(platform);
    const row = source?.[index];
    const date = document.getElementById("editTaskStartDate").value;
    const time = document.getElementById("editTaskStartClock").value;
    if (!row || !date || !time) {
      window.showAppNotice("Isi tanggal dan pukul mulai yang sebenarnya.");
      return;
    }
    const startedAt = new Date(`${date}T${time}:00`);
    if (!Number.isFinite(startedAt.getTime())) {
      window.showAppNotice("Tanggal atau pukul mulai tidak valid.");
      return;
    }
    const firstQcAt = Date.parse(row.taskDetails?.firstQcAt || "");
    if (Number.isFinite(firstQcAt) && startedAt.getTime() > firstQcAt) {
      window.showAppNotice("Waktu mulai harus sebelum waktu pertama kali dikirim ke QC.");
      return;
    }
    row.taskDetails = row.taskDetails || {};
    row.taskDetails.startedAt = startedAt.toISOString();
    delete row.taskDetails.startedAtEstimated;
    localStorage.setItem(taskStorageKeys[platform], JSON.stringify(source));
    document.getElementById("editTaskStartDialog").close();
    renderTasks();
    renderStats();
    showTaskDetails(platform, index);
  };
  document.getElementById("editTaskQcTime").onclick = () => {
    if (currentUserId !== "superadmin" || !taskQcEditTarget) return;
    const { platform, index } = taskQcEditTarget;
    const row = activeDatasetFor(platform)?.[index];
    if (!row) return;
    const parts = taskStartInputParts(row.taskDetails?.firstQcAt);
    document.getElementById("editTaskQcTitle").textContent =
      `${platform} Â· ${taskTitle(row)}`;
    setFormDateValue("editTaskQcDate", parts.date);
    document.getElementById("editTaskQcClock").value = parts.time;
    document.getElementById("editTaskQcDialog").showModal();
  };
  document.getElementById("cancelEditTaskQc").onclick = () =>
    document.getElementById("editTaskQcDialog").close();
  document.getElementById("saveEditTaskQc").onclick = () => {
    if (currentUserId !== "superadmin" || !taskQcEditTarget) return;
    const { platform, index } = taskQcEditTarget;
    const source = activeDatasetFor(platform);
    const row = source?.[index];
    const date = document.getElementById("editTaskQcDate").value;
    const time = document.getElementById("editTaskQcClock").value;
    if (!row || !date || !time) {
      window.showAppNotice("Isi tanggal dan pukul kirim QC dengan benar.");
      return;
    }
    const firstQcAt = new Date(`${date}T${time}:00`);
    const startedAt = Date.parse(row.taskDetails?.startedAt || "");
    if (!Number.isFinite(firstQcAt.getTime())) {
      window.showAppNotice("Tanggal atau pukul QC tidak valid.");
      return;
    }
    if (Number.isFinite(startedAt) && firstQcAt.getTime() < startedAt) {
      window.showAppNotice("Waktu kirim QC harus setelah task mulai dikerjakan.");
      return;
    }
    row.taskDetails = row.taskDetails || {};
    row.taskDetails.firstQcAt = firstQcAt.toISOString();
    row.taskDetails.firstQcAtEstimated = true;
    localStorage.setItem(taskStorageKeys[platform], JSON.stringify(source));
    document.getElementById("editTaskQcDialog").close();
    renderTasks();
    renderStats();
    showTaskDetails(platform, index);
  };
  document.getElementById("cancelStartTask").onclick = () =>
    document.getElementById("taskStartDialog").close();
  document.getElementById("confirmStartTask").onclick = () => {
    if (!pendingTask) return;
    const days = Number(document.getElementById("durationDays").value || 0);
    const hours = Number(document.getElementById("durationHours").value || 0);
    const minutes = Number(
      document.getElementById("durationMinutes").value || 0,
    );
    const priority = document.getElementById("taskPriority").value;
    const deadline = document.getElementById("taskDeadline").value;
    if (
      !priority ||
      !deadline ||
      days < 0 ||
      hours < 0 ||
      hours > 23 ||
      minutes < 0 ||
      minutes > 59 ||
      days + hours + minutes === 0
    ) {
      window.showAppNotice("Isi target waktu, prioritas, dan deadline dengan benar.");
      return;
    }
    const source = activeDatasetFor(pendingTask.platform),
      row = source?.[pendingTask.index];
    if (!row) return;
    const currentDetails = row.taskDetails || {};
    row.taskDetails = {
      ...currentDetails,
      days,
      hours,
      minutes,
      priority,
      deadline,
      startedAt: currentDetails.startedAt || new Date().toISOString(),
    };
    row.taskStatus = "progress";
    localStorage.setItem(
      taskStorageKeys[pendingTask.platform],
      JSON.stringify(source),
    );
    document.getElementById("taskStartDialog").close();
    pendingTask = null;
    renderTasks();
  };
  const manualTaskDialog = document.getElementById("manualTaskDialog");
  const manualTaskType = document.getElementById("manualTaskType");
  const manualTaskPic = document.getElementById("manualTaskPic");
  const manualTaskPicField = manualTaskPic.closest("label");
  if (currentUser.role === "admin") {
    manualTaskPicField.hidden = false;
  } else {
    manualTaskPic.innerHTML = `<option value="${esc(currentUser.pic)}">${esc(currentUser.pic)}</option>`;
    manualTaskPic.value = currentUser.pic;
    manualTaskPic.disabled = true;
    manualTaskPicField.hidden = true;
  }
  function updateManualTaskFields() {
    const type = manualTaskType.value;
    document.getElementById("customTaskNameField").hidden = type !== "Custom";
    document.getElementById("fieldTripFields").hidden = type !== "Dinas Luar";
    document.getElementById("liveStreamFields").hidden = type !== "LiveStream";
    document.getElementById("customTaskFields").hidden = type !== "Custom";
  }
  manualTaskType.onchange = updateManualTaskFields;
  document.getElementById("addManualTaskBtn").onclick = () => {
    updateManualTaskFields();
    manualTaskDialog.showModal();
  };
  document.getElementById("cancelManualTask").onclick = () =>
    manualTaskDialog.close();
  document.getElementById("saveManualTask").onclick = () => {
    const type = manualTaskType.value;
    const pic =
      currentUser.role === "admin" ? manualTaskPic.value : currentUser.pic;
    if (!pic) {
      window.showAppNotice("Pilih PIC yang mengerjakan task.");
      return;
    }
    const task = { pic, taskType: type, taskStatus: "done", manualDetails: {} };
    if (type === "Dinas Luar") {
      const date = document.getElementById("fieldTripDate").value;
      const destination = document
        .getElementById("fieldTripDestination")
        .value.trim();
      const duration = document
        .getElementById("fieldTripDuration")
        .value.trim();
      if (!date || !destination || !duration) {
        window.showAppNotice("Lengkapi hari & tanggal, tujuan, dan durasi dinas.");
        return;
      }
      task.title = "Dinas Luar";
      task.date = date;
      task.manualDetails = {
        "Hari & Tanggal": date,
        Tujuan: destination,
        "Durasi Dinas": duration,
      };
      task.taskDetails = {
        deadline: date,
        firstQcAt: `${date}T12:00:00`,
        priority: "Sedang",
      };
    } else if (type === "LiveStream") {
      const date = document.getElementById("liveStreamDate").value;
      const location = document
        .getElementById("liveStreamLocation")
        .value.trim();
      if (!date || !location) {
        window.showAppNotice("Lengkapi hari & tanggal dan lokasi LiveStream.");
        return;
      }
      task.title = "LiveStream";
      task.date = date;
      task.manualDetails = { "Hari & Tanggal": date, Lokasi: location };
      task.taskDetails = {
        deadline: date,
        firstQcAt: `${date}T12:00:00`,
        priority: "Sedang",
      };
    } else {
      const title = document.getElementById("customTaskName").value.trim();
      const days = Number(
        document.getElementById("manualDurationDays").value || 0,
      );
      const hours = Number(
        document.getElementById("manualDurationHours").value || 0,
      );
      const minutes = Number(
        document.getElementById("manualDurationMinutes").value || 0,
      );
      const priority = document.getElementById("manualPriority").value;
      const deadline = document.getElementById("manualDeadline").value;
      if (
        !title ||
        !deadline ||
        !priority ||
        days < 0 ||
        hours < 0 ||
        hours > 23 ||
        minutes < 0 ||
        minutes > 59 ||
        days + hours + minutes === 0
      ) {
        window.showAppNotice("Lengkapi nama task, target waktu, prioritas, dan deadline.");
        return;
      }
      task.title = title;
      task.topic = "Custom";
      task.date = new Date().toISOString().slice(0, 10);
      task.taskStatus = "progress";
      task.taskDetails = {
        days,
        hours,
        minutes,
        priority,
        deadline,
        startedAt: new Date().toISOString(),
      };
    }
    manualTaskRows.unshift(task);
    localStorage.setItem(
      "studio-manual-tasks-v1",
      JSON.stringify(manualTaskRows),
    );
    manualTaskDialog.close();
    manualTaskType.value = "Dinas Luar";
    manualTaskPic.value = currentUser.role === "admin" ? "" : currentUser.pic;
    manualTaskDialog.querySelectorAll("input,textarea").forEach((input) => {
      if (input.type === "number") input.value = "0";
      else input.value = "";
    });
    document.getElementById("manualPriority").value = "";
    updateManualTaskFields();
    renderStats();
    renderTasks();
    showToast();
  };
  document.getElementById("closeTaskDetail").onclick = () =>
    document.getElementById("taskDetailDialog").close();
  function addActiveContent(month, year) {
    const data = activeDataset();
    const daysInMonth = new Date(Number(year), Number(month), 0).getDate();
    const existingDates = new Set(
      data.rows.map((row) => row.date).filter(Boolean),
    );
    let added = 0;
    for (let day = daysInMonth; day >= 1; day--) {
      const date = `${year}-${month}-${String(day).padStart(2, "0")}`;
      if (existingDates.has(date)) continue;
      const row = Object.fromEntries(data.fields.map(([key]) => [key, ""]));
      row.date = date;
      data.rows.unshift(row);
      added++;
    }
    if (!added) {
      window.showAppNotice("Semua tanggal di bulan tersebut sudah memiliki baris konten.");
      return;
    }
    data.save();
    data.render();
    document.getElementById("addMonthDialog").close();
  }
  const yearSelect = document.getElementById("addYearSelect");
  const availableYears = new Set([
    new Date().getFullYear(),
    ...Array.from(
      { length: 7 },
      (_, index) => new Date().getFullYear() - 3 + index,
    ),
  ]);
  for (const dataset of [rows, youtubeRows, tiktokRows, threadsRows]) {
    dataset.forEach((row) => {
      if (row.date) availableYears.add(Number(row.date.slice(0, 4)));
    });
  }
  [...availableYears]
    .sort((a, b) => b - a)
    .forEach((year) => yearSelect.add(new Option(year, year)));
  function bindCustomSelect(
    triggerId,
    menuId,
    selectId,
    placeholder,
    includeEmpty = false,
  ) {
    const trigger = document.getElementById(triggerId);
    const menu = document.getElementById(menuId);
    const select = document.getElementById(selectId);
    const refresh = () => {
      menu.innerHTML = [...select.options]
        .filter((option) => includeEmpty || option.value)
        .map(
          (option) =>
            `<button type="button" class="custom-select-option ${option.value === select.value ? "selected" : ""}" data-value="${option.value}">${option.textContent}</button>`,
        )
        .join("");
      trigger.innerHTML = `${select.selectedOptions[0]?.textContent || placeholder}<span>⌄</span>`;
      menu.querySelectorAll("[data-value]").forEach(
        (option) =>
          (option.onclick = () => {
            select.value = option.dataset.value;
            refresh();
            menu.hidden = true;
            select.dispatchEvent(new Event("change", { bubbles: true }));
          }),
      );
    };
    trigger.onclick = () => {
      menu.hidden = !menu.hidden;
    };
    refresh();
    return { refresh, menu };
  }
  const monthPicker = bindCustomSelect(
    "monthTrigger",
    "monthMenu",
    "addMonthSelect",
    "Pilih bulan",
  );
  const yearPicker = bindCustomSelect(
    "yearTrigger",
    "yearMenu",
    "addYearSelect",
    "Pilih tahun",
  );
  fieldTripMonthPicker = bindCustomSelect(
    "fieldTripMonthTrigger",
    "fieldTripMonthMenu",
    "fieldTripMonthFilter",
    "Semua bulan",
    true,
  );
  fieldTripYearPicker = bindCustomSelect(
    "fieldTripYearTrigger",
    "fieldTripYearMenu",
    "fieldTripYearFilter",
    "Semua tahun",
    true,
  );
  performancePicPicker = bindCustomSelect(
    "performancePicTrigger",
    "performancePicMenu",
    "performancePicFilter",
    "Semua PIC",
  );
  performanceTablePicker = bindCustomSelect(
    "performanceTableTrigger",
    "performanceTableMenu",
    "performanceTableFilter",
    "Semua PIC",
  );
  const taskPlatformPicker = bindCustomSelect(
    "taskPlatformTrigger",
    "taskPlatformMenu",
    "taskPlatformFilter",
    "Semua platform",
  );
  document
    .getElementById("taskPlatformFilter")
    .addEventListener("change", renderTasks);
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".custom-select")) {
      monthPicker.menu.hidden = true;
      yearPicker.menu.hidden = true;
      fieldTripMonthPicker.menu.hidden = true;
      fieldTripYearPicker.menu.hidden = true;
      performancePicPicker.menu.hidden = true;
      performanceTablePicker.menu.hidden = true;
      taskPlatformPicker.menu.hidden = true;
    }
  });
  document.getElementById("addBtn").onclick = () =>
    document.getElementById("addMonthDialog").showModal();
  document.getElementById("cancelAddMonth").onclick = () =>
    document.getElementById("addMonthDialog").close();
  document.getElementById("confirmAddMonth").onclick = () => {
    const month = document.getElementById("addMonthSelect").value;
    const year = document.getElementById("addYearSelect").value;
    if (!month || !year) {
      window.showAppNotice("Pilih bulan dan tahun terlebih dahulu.");
      return;
    }
    addActiveContent(month, year);
  };
  document.getElementById("exportBtn").onclick = () => {
    const data = activeDataset();
    const csv =
      "\ufeff" +
      [
        data.fields.map(([, label]) => label),
        ...data.rows.map((row) => data.fields.map(([key]) => row[key] || "")),
      ]
        .map((row) => row.map(csvCell).join(","))
        .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `content-plan-${activePlatform.toLowerCase()}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };
  document.getElementById("importBtn").onclick = () =>
    document.getElementById("fileInput").click();
  document.getElementById("deleteAllBtn").onclick = async () => {
    const data = activeDataset();
    if (!data.rows.length) {
      window.showAppNotice("Tabel ini sudah kosong.");
      return;
    }
    if (
      !(await window.showAppConfirm(
        `Hapus semua ${data.rows.length} baris dari Content Plan ${activePlatform}?`,
        "Hapus seluruh tabel?",
        "Hapus semua",
        true,
      ))
    )
      return;
    data.rows.splice(0, data.rows.length);
    data.save();
    data.render();
  };
  document.getElementById("fileInput").onchange = async (event) => {
    const file = event.target.files[0];
    if (!file) return;
    const parsed = parseCSV(await file.text()).filter((row) =>
      row.some((cell) => cell.trim()),
    );
    if (parsed.length < 2) {
      window.showAppNotice("CSV belum memiliki baris data.");
      return;
    }
    const data = activeDataset(),
      headers = parsed.shift().map((value) =>
        value
          .replace(/^\uFEFF/, "")
          .trim()
          .toLowerCase(),
      );
    const indexes = data.fields.map(([key, label]) =>
      headers.indexOf(label.toLowerCase()) >= 0
        ? headers.indexOf(label.toLowerCase())
        : headers.indexOf(key.toLowerCase()),
    );
    if (indexes.every((index) => index < 0)) {
      window.showAppNotice("Header CSV tidak cocok dengan platform yang dipilih.");
      return;
    }
    data.rows.splice(
      0,
      data.rows.length,
      ...parsed.map((line) =>
        Object.fromEntries(
          data.fields.map(([key], i) => {
            const value = indexes[i] < 0 ? "" : line[indexes[i]] || "";
            return [key, key === "date" ? normalizeCsvDate(value) : value];
          }),
        ),
      ),
    );
    data.save();
    data.render();
    event.target.value = "";
  };
  notificationFeature = window.StudioNotifications.create({
    currentUserId,
    currentUser,
    loggedInThisLoad,
    esc,
    resolveTaskRecipient(destination) {
      const source = activeDatasetFor(destination?.platform);
      if (!source) return "";
      const rowById = destination?.rowId
        ? source.find((item) => item.taskId === destination.rowId)
        : null;
      const index = Number(destination?.legacyIndex);
      const row = rowById || (Number.isInteger(index) ? source[index] : null);
      return String(row?.pic || "").trim().toLowerCase();
    },
    openNotificationTask,
    openChatTarget(target) {
      chatFeature.setTarget(target);
      document.getElementById("chatLink").click();
    },
  });
  notifyUser = notificationFeature.notifyUser;
  chatFeature = window.StudioChat.create({
    accountProfiles,
    currentUserId,
    currentUser,
    esc,
    notifyUser,
    openChatTaskReference,
  });
  dashboardFeature = window.StudioDashboard.create({
    ALL_PICS,
    rows,
    manualTaskRows,
    currentUser,
    esc,
    taskTitle,
    kanbanDatasets,
    renderTasks,
    chatFeature,
    contactFeature,
  });
  window.addEventListener("storage", (event) => {
    const platform = Object.keys(taskStorageKeys).find(
      (name) => taskStorageKeys[name] === event.key,
    );
    if (!platform) return;
    const source = activeDatasetFor(platform);
    if (!source) return;
    try {
      const updatedRows = JSON.parse(event.newValue || "[]");
      source.splice(0, source.length, ...updatedRows);
      renderReviewBadge();
      if (!document.getElementById("taskView").hidden) renderTasks();
      const activeKey = {
        Instagram: KEY,
        TikTok: taskStorageKeys.TikTok,
        YouTube: taskStorageKeys.YouTube,
        Threads: taskStorageKeys.Threads,
      }[activePlatform];
      if (
        activeKey === event.key &&
        !document.getElementById("listView").hidden
      ) {
        activeDataset().render();
      }
      renderStats();
    } catch {
      // Ignore invalid external storage updates.
    }
  });
  enhanceFormDateInputs();
  renderReviewBadge();
  renderStats();
  render();
  document.getElementById("listView").hidden = true;
  document.getElementById("platformPlaceholder").hidden = true;
  document.getElementById("overviewView").hidden = false;
  document.getElementById("taskView").hidden = true;
  document.getElementById("listActions").hidden = true;
  document.getElementById("crumbTitle").textContent = "Dashboard";
  document
    .querySelectorAll("[data-platform]")
    .forEach((item) => item.classList.remove("active"));
  document.getElementById("platformToggle").classList.remove("active");
  document.getElementById("platformNav").hidden = true;
  document
    .getElementById("platformToggle")
    .setAttribute("aria-expanded", "false");
  document.getElementById("tasksLink").classList.remove("active");
  document.getElementById("dashboardLink").classList.add("active");
  document.getElementById("chatLink").classList.remove("active");
  chatFeature.render();
})();
