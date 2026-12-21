// Contact directory UI; records are shared with the other signed-in accounts.
window.StudioContacts = {
  async create({ apiBaseUrl }) {
    const KEY = "studio-contact-list-v1";
    const SEED_VERSION_KEY = "studio-contact-seed-version";
    const SEED_VERSION = "korwil-2026-12-10";
    const apiBase = apiBaseUrl || window.location.origin;
    const state = { contacts: [], category: "all", search: "", editingId: null, deleteId: null, loadError: "" };
    const categories = [
      ["all", "Semua kontak"],
      ["Korwil", "Contact Korwil"],
      ["Cabang", "Contact Cabang"],
      ["Agen", "Contact Agen"],
    ];
    const $ = (id) => document.getElementById(id);
    const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[char]);
    const readStored = () => {
      try {
        const value = JSON.parse(localStorage.getItem(KEY) || "null");
        return Array.isArray(value) ? value : null;
      } catch {
        return null;
      }
    };
    const persist = () => {
      localStorage.setItem(KEY, JSON.stringify(state.contacts));
      render();
    };
    const normalizePhone = (phone) => {
      const firstNumber = String(phone || "").split("/")[0].trim();
      let digits = firstNumber.replace(/\D/g, "");
      if (!digits) return "";
      if (digits.startsWith("0")) digits = `62${digits.slice(1)}`;
      else if (!digits.startsWith("62")) digits = `62${digits}`;
      return digits;
    };
    const initials = (name) => String(name || "?").trim().split(/\s+/).slice(0, 2).map((part) => part[0] || "").join("").toUpperCase();
    const icon = (name) => {
      const paths = {
        edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/>',
        delete: '<path d="M3 6h18M8 6V4h8v2m3 0-1 14H6L5 6m4 4v6m6-6v6"/>',
        phone: '<path d="M21 16.5v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 10.2 18a19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2 3.2 2 2 0 0 1 4 1h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.8L7.6 8.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 1.8-.6l3 .5a2 2 0 0 1 1.3 3.1Z"/>',
        mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
        pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
        arrow: '<path d="M7 17 17 7M8 7h9v9"/>',
        people: '<circle cx="9" cy="8" r="3.5"/><path d="M2.8 20a6.2 6.2 0 0 1 12.4 0M16 5.2a3.5 3.5 0 0 1 0 6.6M17 14a5.5 5.5 0 0 1 4.2 5.3"/>',
        branch: '<path d="M4 21h16M6 21V5l6-2 6 2v16M9 8h1m4 0h1m-6 4h1m4 0h1m-6 4h1m4 0h1"/>',
        agent: '<path d="M3 10h18l-2-6H5l-2 6Zm1 0v10h16V10M8 20v-6h8v6M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0"/>',
        korwil: '<path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/>',
      };
      return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.people}</svg>`;
    };

    async function loadInitialContacts() {
      const existing = readStored();
      state.contacts = existing || [];
      if (localStorage.getItem(SEED_VERSION_KEY) === SEED_VERSION) {
        return;
      }
      if (existing === null) {
        $("contactListStatus").hidden = false;
        $("contactListStatus").textContent = "Memuat data kontak…";
      }
      try {
        const response = await fetch(`${apiBase}/api/contact-seed`, {
          credentials: "include",
          cache: "no-store",
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok || !Array.isArray(payload.contacts)) {
          throw new Error(payload.error || "Data kontak belum dapat dimuat.");
        }
        const knownIds = new Set(state.contacts.map((contact) => String(contact.id)));
        const missingContacts = payload.contacts.filter((contact) => !knownIds.has(String(contact.id)));
        if (existing === null || missingContacts.length) {
          state.contacts = [...state.contacts, ...missingContacts];
          localStorage.setItem(KEY, JSON.stringify(state.contacts));
        }
        localStorage.setItem(SEED_VERSION_KEY, SEED_VERSION);
      } catch (error) {
        if (existing === null) state.loadError = error.message || "Data kontak belum dapat dimuat.";
      }
    }

    function categoryCount(category) {
      return category === "all" ? state.contacts.length : state.contacts.filter((contact) => contact.category === category).length;
    }
    function filteredContacts() {
      const needle = state.search.trim().toLocaleLowerCase("id");
      return state.contacts
        .filter((contact) => state.category === "all" || contact.category === state.category)
        .filter((contact) => !needle || [contact.name, contact.category, contact.area, contact.phone, contact.email, contact.notes, contact.code, contact.sourceStatus].some((value) => String(value || "").toLocaleLowerCase("id").includes(needle)))
        .sort((first, second) => String(first.name || "").localeCompare(String(second.name || ""), "id"));
    }
    function renderCategoryTabs() {
      $("contactCategoryTabs").innerHTML = categories.map(([key, label]) => `
        <button type="button" class="category-tab${state.category === key ? " active" : ""}" role="tab" aria-selected="${state.category === key}" data-contact-category="${escapeHtml(key)}">
          <span class="category-icon">${icon(key === "Cabang" ? "branch" : key === "Agen" ? "agent" : key === "Korwil" ? "korwil" : "people")}</span><span>${escapeHtml(label)}</span><b>${categoryCount(key)}</b>
        </button>`).join("");
    }
    function renderContactCard(contact) {
      const id = escapeHtml(contact.id);
      const category = String(contact.category || "Korwil").toLowerCase();
      const phoneDigits = normalizePhone(contact.phone);
      const phoneHref = phoneDigits ? `https://wa.me/${phoneDigits}` : "";
      const status = contact.sourceStatus ? `<span class="contact-status${contact.sourceStatus === "Belum ada" ? " missing" : ""}">${escapeHtml(contact.sourceStatus)}</span>` : "";
      const code = contact.code ? `<span class="contact-code">${escapeHtml(contact.code)}</span>` : "";
      const phone = contact.phone ? `<a href="${phoneHref}" target="_blank" rel="noopener noreferrer">${icon("phone")}<span>${escapeHtml(contact.phone)}</span></a>` : "";
      const email = contact.email ? `<a href="mailto:${escapeHtml(contact.email)}">${icon("mail")}<span>${escapeHtml(contact.email)}</span></a>` : "";
      const area = contact.area ? `<p>${icon("pin")}<span>${escapeHtml(contact.area)}</span></p>` : "";
      const notes = contact.notes ? `<p class="contact-note" title="${escapeHtml(contact.notes)}">${escapeHtml(contact.notes)}</p>` : "";
      const missing = !contact.phone && !contact.email && !contact.area && !contact.notes ? '<p class="missing-contact">Belum ada detail kontak.</p>' : "";
      return `<article class="contact-card contact-card-${escapeHtml(category)}">
        <div class="contact-card-top">
          <div class="contact-identity"><div class="contact-avatar avatar-${escapeHtml(category)}">${escapeHtml(initials(contact.name))}</div>
            <div class="contact-name-wrap"><h2 title="${escapeHtml(contact.name)}">${escapeHtml(contact.name)}</h2><div class="contact-tags"><span class="category-pill pill-${escapeHtml(category)}">${escapeHtml(contact.category || "Korwil")}</span>${code}${status}</div></div>
          </div>
          <div class="contact-card-actions"><button type="button" class="contact-icon-button" data-edit-contact="${id}" title="Edit kontak" aria-label="Edit ${escapeHtml(contact.name)}">${icon("edit")}</button><button type="button" class="contact-icon-button danger" data-delete-contact="${id}" title="Hapus kontak" aria-label="Hapus ${escapeHtml(contact.name)}">${icon("delete")}</button></div>
        </div>
        <div class="contact-details">${phone}${email}${area}${notes}${missing}</div>
        <footer class="contact-card-footer"><span>${icon("people")} ${escapeHtml(contact.category || "Korwil")}</span>${phoneHref ? `<a class="contact-action" href="${phoneHref}" target="_blank" rel="noopener noreferrer">Chat WhatsApp ${icon("arrow")}</a>` : '<span class="contact-action disabled" aria-disabled="true">Nomor belum tersedia</span>'}</footer>
      </article>`;
    }
    function render() {
      renderCategoryTabs();
      const filtered = filteredContacts();
      $("contactTotal").textContent = `(${state.contacts.length})`;
      $("contactGrid").innerHTML = filtered.map(renderContactCard).join("");
      $("contactGrid").hidden = filtered.length === 0;
      $("contactEmpty").hidden = filtered.length > 0;
      if (!filtered.length) {
        $("contactEmptyTitle").textContent = state.search
          ? "Kontak tidak ditemukan"
          : state.contacts.length === 0
            ? "Daftar kontak belum tersedia"
            : state.category === "all"
              ? "Belum ada kontak"
              : `Belum ada Contact ${state.category}`;
        $("contactEmptyMessage").textContent = state.search
          ? "Coba kata kunci lain atau pilih kategori berbeda."
          : state.loadError || "Tambahkan kontak Korwil, cabang, atau agen agar tim mudah menemukannya.";
        $("contactEmptyAddButton").hidden = Boolean(state.loadError);
      }
      $("contactListStatus").hidden = !state.loadError;
      if (state.loadError) $("contactListStatus").textContent = state.loadError;
    }
    function blankForm(category = "Korwil") {
      return { id: "", name: "", category, phone: "", email: "", area: "", notes: "", code: "", sourceStatus: "" };
    }
    function setForm(contact) {
      $("contactName").value = contact.name || "";
      $("contactCategory").value = contact.category || "Korwil";
      $("contactArea").value = contact.area || "";
      $("contactPhone").value = contact.phone || "";
      $("contactEmail").value = contact.email || "";
      $("contactNotes").value = contact.notes || "";
      $("contactCode").value = contact.code || "";
      $("contactSourceStatus").value = contact.sourceStatus || "";
    }
    function openCreate() {
      state.editingId = null;
      const category = state.category === "all" ? "Korwil" : state.category;
      setForm(blankForm(category));
      $("contactModalTitle").textContent = "Tambah kontak baru";
      $("saveContactButton").textContent = "Simpan kontak";
      $("contactModal").showModal();
      requestAnimationFrame(() => $("contactName").focus());
    }
    function openEdit(id) {
      const contact = state.contacts.find((item) => String(item.id) === String(id));
      if (!contact) return;
      state.editingId = contact.id;
      setForm(contact);
      $("contactModalTitle").textContent = "Edit kontak";
      $("saveContactButton").textContent = "Simpan perubahan";
      $("contactModal").showModal();
      requestAnimationFrame(() => $("contactName").focus());
    }
    function closeContactModal() {
      $("contactModal").close();
      state.editingId = null;
    }
    function saveContact(event) {
      event.preventDefault();
      const form = $("contactForm");
      if (!form.checkValidity()) {
        window.showAppNotice("Periksa nama dan format email kontak.", "Data kontak belum lengkap");
        return;
      }
      const payload = {
        ...blankForm($("contactCategory").value),
        id: state.editingId || `directory-${crypto.randomUUID?.() || Date.now()}`,
        name: $("contactName").value.trim(),
        category: $("contactCategory").value,
        area: $("contactArea").value.trim(),
        phone: $("contactPhone").value.trim(),
        email: $("contactEmail").value.trim(),
        notes: $("contactNotes").value.trim(),
        code: $("contactCode").value.trim(),
        sourceStatus: $("contactSourceStatus").value,
      };
      const index = state.contacts.findIndex((item) => String(item.id) === String(state.editingId));
      if (index >= 0) state.contacts[index] = { ...state.contacts[index], ...payload };
      else state.contacts.push(payload);
      closeContactModal();
      persist();
    }
    function askDelete(id) {
      const contact = state.contacts.find((item) => String(item.id) === String(id));
      if (!contact) return;
      state.deleteId = contact.id;
      $("deleteContactName").textContent = contact.name;
      $("deleteContactModal").showModal();
    }
    function removeContact() {
      if (state.deleteId === null) return;
      state.contacts = state.contacts.filter((contact) => String(contact.id) !== String(state.deleteId));
      state.deleteId = null;
      $("deleteContactModal").close();
      persist();
    }

    $("addContactButton").onclick = openCreate;
    $("contactEmptyAddButton").onclick = openCreate;
    $("closeContactModal").onclick = closeContactModal;
    $("cancelContactModal").onclick = closeContactModal;
    $("contactForm").addEventListener("submit", saveContact);
    $("contactSearch").addEventListener("input", (event) => {
      state.search = event.target.value;
      render();
      const input = $("contactSearch");
      input.focus();
      input.setSelectionRange(input.value.length, input.value.length);
    });
    $("contactCategoryTabs").addEventListener("click", (event) => {
      const button = event.target.closest("[data-contact-category]");
      if (!button) return;
      state.category = button.dataset.contactCategory;
      render();
    });
    $("contactGrid").addEventListener("click", (event) => {
      const edit = event.target.closest("[data-edit-contact]");
      const remove = event.target.closest("[data-delete-contact]");
      if (edit) openEdit(edit.dataset.editContact);
      else if (remove) askDelete(remove.dataset.deleteContact);
    });
    $("cancelDeleteContact").onclick = () => {
      state.deleteId = null;
      $("deleteContactModal").close();
    };
    $("confirmDeleteContact").onclick = removeContact;
    $("contactModal").addEventListener("click", (event) => {
      if (event.target === $("contactModal")) closeContactModal();
    });
    $("deleteContactModal").addEventListener("click", (event) => {
      if (event.target === $("deleteContactModal")) {
        state.deleteId = null;
        $("deleteContactModal").close();
      }
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== KEY) return;
      try {
        state.contacts = JSON.parse(event.newValue || "[]");
        if (!Array.isArray(state.contacts)) state.contacts = [];
        render();
      } catch {
        state.contacts = [];
        render();
      }
    });

    await loadInitialContacts();
    render();
    return { render };
  },
};
