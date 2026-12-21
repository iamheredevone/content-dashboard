// Notification center module. Navigation and account state are injected by the app shell.
window.StudioNotifications = {
  create({
    currentUserId,
    currentUser,
    loggedInThisLoad,
    esc,
    openNotificationTask,
    openChatTarget,
    resolveTaskRecipient,
  }) {
    // NOTIFICATIONS: per-account alerts and spoken announcements.
    const notificationStorageKey = `content-plan-notifications-${currentUserId}`;
    let notifications = JSON.parse(
      localStorage.getItem(notificationStorageKey) || "[]",
    );
    function renderNotifications() {
      const badge = document.getElementById("notificationBadge");
      const panel = document.getElementById("notificationPanel");
      const unread = notifications.filter((item) => !item.read).length;
      badge.textContent = unread;
      badge.hidden = unread === 0;
      panel.innerHTML = `<div class="notification-panel-head"><strong>Notifikasi</strong><button type="button" id="markAllRead">Tandai dibaca</button></div>${
        notifications.length
          ? notifications
              .slice(0, 30)
              .map(
                (item) =>
                  `<div class="notification-item ${item.read ? "" : "unread"}" data-notification-id="${esc(item.id)}"><button type="button" class="notification-open" data-open-notification="${esc(item.id)}"><strong>${esc(item.title)}</strong><span>${esc(item.message)}</span><small>${new Date(item.createdAt).toLocaleString("id-ID")}</small></button><button type="button" class="notification-delete" data-delete-notification="${esc(item.id)}" aria-label="Hapus notifikasi" title="Hapus notifikasi">Hapus</button></div>`,
              )
              .join("")
          : '<div class="notification-empty">Belum ada notifikasi.</div>'
      }`;
      panel.querySelector("#markAllRead").onclick = () => {
        notifications = notifications.map((item) => ({ ...item, read: true }));
        localStorage.setItem(
          notificationStorageKey,
          JSON.stringify(notifications),
        );
        renderNotifications();
      };
      panel.querySelectorAll("[data-open-notification]").forEach(
        (item) =>
          (item.onclick = () => {
            const selected = notifications.find(
              (note) => note.id === item.dataset.openNotification,
            );
            notifications = notifications.map((note) =>
              note.id === item.dataset.openNotification
                ? { ...note, read: true }
                : note,
            );
            localStorage.setItem(
              notificationStorageKey,
              JSON.stringify(notifications),
            );
            renderNotifications();
            panel.hidden = true;
            if (selected?.destination?.chat) {
              openChatTarget(selected.destination.chatTarget || "all");
            } else if (selected?.destination?.platform)
              openNotificationTask(selected.destination);
          }),
      );
      panel.querySelectorAll("[data-delete-notification]").forEach(
        (button) =>
          (button.onclick = (event) => {
            event.stopPropagation();
            notifications = notifications.filter(
              (note) => note.id !== button.dataset.deleteNotification,
            );
            localStorage.setItem(
              notificationStorageKey,
              JSON.stringify(notifications),
            );
            renderNotifications();
            panel.hidden = false;
          }),
      );
    }
    function playNotificationSound(message) {
      try {
        if (!("speechSynthesis" in window)) return;
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.lang = "id-ID";
        utterance.rate = 0.95;
        utterance.pitch = 1;
        utterance.volume = 1;
        window.speechSynthesis.speak(utterance);
      } catch (error) {
        /* Audio is optional if the browser blocks it. */
      }
    }
    function isNotificationForCurrentUser(item) {
      if (!item) return false;
      if (item.recipientId && item.recipientId !== currentUserId) return false;
      if (item.title === "Task menunggu QC")
        return currentUserId === "yoga" && (!item.recipientId || item.recipientId === "yoga");
      if (item.title === "Task perlu revisi" || item.title === "QC lolos") {
        const taskRecipient = resolveTaskRecipient?.(item.destination);
        return taskRecipient
          ? taskRecipient === currentUserId
          : item.recipientId === currentUserId;
      }
      return true;
    }
    function playNotificationFor(item) {
      if (!isNotificationForCurrentUser(item)) return;
      const soundText = item.soundText ||
        (item.title === "Task menunggu QC"
          ? "Konten Perlu di Review"
          : item.title === "Task perlu revisi"
            ? "Konten Perlu Revisi"
            : item.title === "QC lolos"
              ? "Konten lolos QC"
              : item.title === "Pesan chat baru"
                ? item.message
                : item.message || item.title);
      if (soundText) playNotificationSound(soundText);
    }
    function notifyUser(
      userId,
      title,
      message,
      destination = null,
      soundText = null,
    ) {
      const key = `content-plan-notifications-${userId}`;
      const list = JSON.parse(localStorage.getItem(key) || "[]");
      const item = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        recipientId: userId,
        title,
        message,
        soundText,
        createdAt: new Date().toISOString(),
        read: false,
        destination,
      };
      list.unshift(item);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 100)));
      if (userId === currentUserId) {
        notifications = [item, ...notifications];
        renderNotifications();
        playNotificationFor(item);
      }
    }
    document.getElementById("notificationButton").onclick = () => {
      const panel = document.getElementById("notificationPanel");
      panel.hidden = !panel.hidden;
    };
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".notification-wrap"))
        document.getElementById("notificationPanel").hidden = true;
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== notificationStorageKey) return;
      const incoming = JSON.parse(event.newValue || "[]");
      const known = new Set(notifications.map((item) => item.id));
      const newItems = incoming.filter((item) => !known.has(item.id));
      notifications = incoming;
      renderNotifications();
      const audibleNotification = newItems.find(isNotificationForCurrentUser);
      if (audibleNotification) playNotificationFor(audibleNotification);
    });
    renderNotifications();
    const unreadNotification = loggedInThisLoad &&
      notifications.find((item) => !item.read && isNotificationForCurrentUser(item));
    if (unreadNotification) {
      // Login click is a user gesture, so browsers allow the notification speech here.
      playNotificationFor(unreadNotification);
    }
    return { notifyUser, render: renderNotifications };
  },
};
