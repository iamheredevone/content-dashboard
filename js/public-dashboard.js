// Read-only public view for the dashboard summary. Other workspace views stay private.
window.StudioPublicDashboard = {
  create({ data, allPics, onLogin }) {
    const appShell = document.getElementById("appShell");
    appShell.classList.add("public-dashboard-mode");
    appShell.hidden = false;

    document.getElementById("sidebarMount").hidden = true;
    document.getElementById("contentPlanViewMount").hidden = true;
    document.getElementById("taskViewMount").hidden = true;
    document.getElementById("chatViewMount").hidden = true;
    document.getElementById("dashboardViewMount").hidden = false;
    document.getElementById("listActions").hidden = true;
    document.querySelector(".notification-wrap").hidden = true;

    const loginButton = document.getElementById("accountButton");
    loginButton.textContent = "Login";
    loginButton.classList.add("primary", "public-login-button");
    loginButton.setAttribute("aria-label", "Login ke workspace");
    loginButton.onclick = onLogin;

    document.getElementById("crumbTitle").textContent = "Dashboard";
    const overview = document.getElementById("overviewView");
    overview.hidden = false;
    overview.querySelector("h1").textContent = "Dashboard";
    overview.querySelector(".heading p").textContent =
      "Ringkasan progres konten dan aktivitas tim.";
    document.querySelectorAll(".tab").forEach((tab) => (tab.hidden = true));

    const instagramRows = [...(data.instagram || [])];
    const manualTaskRows = [...(data.manualTasks || [])];
    const platforms = ["Instagram", "TikTok", "YouTube", "Threads"];
    const taskRows = Object.fromEntries(
      platforms.map((platform) => [platform, [...(data.tasks?.[platform] || [])]]),
    );
    const kanbanDatasets = () => [
      ...platforms.map((platform) => [platform, taskRows[platform]]),
      ["Task Tambahan", manualTaskRows],
    ];
    const esc = (value) =>
      String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character]);
    const taskTitle = (row) =>
      row.title || row.headline || row.copy || row.topic || "Konten tanpa judul";

    const dashboard = window.StudioDashboard.create({
      ALL_PICS: allPics,
      rows: instagramRows,
      manualTaskRows,
      currentUser: { id: "public", name: "Pengunjung", role: "admin" },
      esc,
      taskTitle,
      kanbanDatasets,
      renderTasks() {},
      chatFeature: { render() {} },
    });
    dashboard.renderStats();

    const replace = (target, source) =>
      target.splice(0, target.length, ...(Array.isArray(source) ? source : []));
    async function refreshPublicData() {
      try {
        const response = await fetch(
          `${window.StudioConfig?.apiBaseUrl || window.location.origin}/api/public/dashboard`,
          { cache: "no-store" },
        );
        if (!response.ok) return;
        const latest = await response.json();
        replace(instagramRows, latest.instagram);
        replace(manualTaskRows, latest.manualTasks);
        platforms.forEach((platform) =>
          replace(taskRows[platform], latest.tasks?.[platform]),
        );
        dashboard.renderStats();
      } catch {
        // Keep the last successfully loaded dashboard visible while offline.
      }
    }
    window.setInterval(refreshPublicData, 15000);
    return dashboard;
  },
};
