// Chat feature module. Dependencies are injected from the app shell.
window.StudioChat = {
  create({
    accountProfiles,
    currentUserId,
    currentUser,
    esc,
    notifyUser,
    openChatTaskReference,
  }) {
    // CHAT: conversations, attachments, task replies, and unread state.
    const chatStorageKey = "studio-chat-messages-v1";
    let chatMessages = (() => {
      try {
        return JSON.parse(localStorage.getItem(chatStorageKey) || "[]");
      } catch {
        return [];
      }
    })();
    let activeChatTarget = "all";
    let pendingChatFiles = [];
    let pendingTaskReply = null;
    function linkifyChatText(value) {
      return String(value)
        .split(/(https?:\/\/[^\s]+)/g)
        .map((part) => {
          if (!/^https?:\/\//i.test(part)) return esc(part);
          let url = part,
            trailing = "";
          while (/[),.!?;:]$/.test(url)) {
            trailing = url.slice(-1) + trailing;
            url = url.slice(0, -1);
          }
          const safeUrl = esc(url);
          return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a>${esc(trailing)}`;
        })
        .join("");
    }
    function chatAttachmentMarkup(files = []) {
      return files
        .map((file) => {
          const data = String(file.data || "");
          const isImage =
            String(file.type || "").startsWith("image/") &&
            data.startsWith("data:image/");
          if (!/^data:[\w.+/-]+;base64,/.test(data)) return "";
          const fileName = esc(file.name || "lampiran");
          if (isImage)
            return `<div class="chat-attachment chat-image-attachment"><button class="chat-image-preview-button" type="button" data-preview-image="${esc(data)}" data-preview-name="${fileName}" title="Lihat gambar"><img src="${esc(data)}" alt="${fileName}"></button><span class="chat-attachment-info"><strong>${fileName}</strong><small>${(Number(file.size || 0) / 1024).toFixed(0)} KB</small><a class="chat-download-link" href="${esc(data)}" download="${fileName}">Unduh</a></span></div>`;
          return `<a class="chat-attachment" href="${esc(data)}" download="${fileName}"><span class="chat-attachment-icon">↧</span><span><strong>${fileName}</strong><small>${(Number(file.size || 0) / 1024).toFixed(0)} KB · Unduh</small></span></a>`;
        })
        .join("");
    }
    function renderPendingChatFiles() {
      const preview = document.getElementById("chatAttachmentPreview");
      preview.innerHTML = pendingChatFiles
        .map(
          (file, index) =>
            `<span class="chat-file-chip">${esc(file.name)}<button type="button" data-remove-chat-file="${index}" aria-label="Hapus lampiran">×</button></span>`,
        )
        .join("");
      preview.querySelectorAll("[data-remove-chat-file]").forEach(
        (button) =>
          (button.onclick = () => {
            pendingChatFiles.splice(Number(button.dataset.removeChatFile), 1);
            renderPendingChatFiles();
          }),
      );
    }
    function chatConversationId(target) {
      return target === "all"
        ? "all"
        : `dm-${[currentUserId, target].sort().join("-")}`;
    }
    function chatUnreadCount(target) {
      const conversation = chatConversationId(target);
      return chatMessages.filter(
        (message) =>
          message.conversation === conversation &&
          message.from !== currentUserId &&
          !(message.readBy || []).includes(currentUserId),
      ).length;
    }
    function renderChat() {
      const tabs = document.getElementById("chatTabs");
      const list = [
        ["all", "Chat All"],
        ...Object.entries(accountProfiles)
          .filter(([id]) => id !== currentUserId)
          .map(([id, profile]) => [id, profile.name]),
      ];
      tabs.innerHTML = list
        .map(([target, label]) => {
          const unread = chatUnreadCount(target);
          return `<button type="button" class="chat-tab ${activeChatTarget === target ? "active" : ""}" data-chat-target="${target}"><span>${esc(label)}</span>${unread ? `<small>${unread}</small>` : ""}</button>`;
        })
        .join("");
      tabs.querySelectorAll("[data-chat-target]").forEach(
        (button) =>
          (button.onclick = () => {
            activeChatTarget = button.dataset.chatTarget;
            renderChat();
          }),
      );
      const conversation = chatConversationId(activeChatTarget);
      const visibleMessages = chatMessages
        .filter((message) => message.conversation === conversation)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      const unreadBadge = document.getElementById("chatUnreadBadge");
      const totalUnread = chatMessages.filter(
        (message) =>
          (message.conversation === "all" || message.to === currentUserId) &&
          message.from !== currentUserId &&
          !(message.readBy || []).includes(currentUserId),
      ).length;
      unreadBadge.textContent = totalUnread > 99 ? "99+" : totalUnread;
      unreadBadge.hidden = totalUnread === 0;
      const title =
        activeChatTarget === "all"
          ? "Chat All"
          : accountProfiles[activeChatTarget]?.name || "Chat";
      document.getElementById("chatConversationTitle").textContent = title;
      document.getElementById("chatConversationHint").textContent =
        activeChatTarget === "all"
          ? "Pesan terlihat oleh semua akun."
          : `Percakapan langsung dengan ${title}.`;
      const messageBox = document.getElementById("chatMessages");
      messageBox.innerHTML = visibleMessages.length
        ? visibleMessages
            .map(
              (message) =>
                `<article class="chat-message ${message.from === currentUserId ? "mine" : ""}"><div class="chat-message-meta"><strong>${esc(accountProfiles[message.from]?.name || message.from)}</strong><time>${new Date(message.createdAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}</time>${currentUserId === "superadmin" ? `<button type="button" class="chat-delete-button" data-delete-chat-message="${esc(message.id)}" aria-label="Hapus pesan" title="Hapus pesan">Hapus</button>` : ""}</div>${message.taskReply ? `<button class="chat-task-reply" type="button" data-open-chat-task="${esc(JSON.stringify(message.taskReply))}"><small>Konten terkait · ${esc(message.taskReply.platform)}</small><strong>${esc(message.taskReply.title)}</strong><span>${esc(message.taskReply.pic || "")}${message.taskReply.date ? ` · ${esc(message.taskReply.date)}` : ""}</span></button>` : ""}${message.text ? `<p>${linkifyChatText(message.text).replace(/\n/g, "<br>")}</p>` : ""}${chatAttachmentMarkup(message.attachments)}</article>`,
            )
            .join("")
        : '<div class="chat-empty">Belum ada pesan. Mulai percakapan di sini.</div>';
      const replyPreview = document.getElementById("chatReplyPreview");
      if (pendingTaskReply) {
        replyPreview.hidden = false;
        replyPreview.innerHTML = `<span><small>Membalas tentang konten</small><strong>${esc(pendingTaskReply.title)}</strong><em>${esc(pendingTaskReply.platform)} · ${esc(pendingTaskReply.pic || "")}</em></span><button type="button" id="cancelTaskReply" aria-label="Batalkan reply">×</button>`;
        document.getElementById("cancelTaskReply").onclick = () => {
          pendingTaskReply = null;
          renderChat();
        };
      } else {
        replyPreview.hidden = true;
        replyPreview.innerHTML = "";
      }
      messageBox
        .querySelectorAll("[data-preview-image]")
        .forEach(
          (button) =>
            (button.onclick = () =>
              openChatImageModal(
                button.dataset.previewImage,
                button.dataset.previewName,
              )),
        );
      messageBox.querySelectorAll("[data-open-chat-task]").forEach(
        (button) =>
          (button.onclick = () => {
            try {
              openChatTaskReference(JSON.parse(button.dataset.openChatTask));
            } catch {
              /* invalid legacy reference */
            }
          }),
      );
      messageBox.querySelectorAll("[data-delete-chat-message]").forEach(
        (button) =>
          (button.onclick = () => {
            const message = chatMessages.find(
              (item) => item.id === button.dataset.deleteChatMessage,
            );
            if (!message || currentUserId !== "superadmin") return;
            openChatDeleteDialog(message.id);
          }),
      );
      messageBox.scrollTop = messageBox.scrollHeight;
      let changed = false;
      chatMessages.forEach((message) => {
        if (
          !document.getElementById("chatView").hidden &&
          message.conversation === conversation &&
          message.from !== currentUserId &&
          !(message.readBy || []).includes(currentUserId)
        ) {
          message.readBy = [...(message.readBy || []), currentUserId];
          changed = true;
        }
      });
      if (changed)
        localStorage.setItem(chatStorageKey, JSON.stringify(chatMessages));
    }
    function openChatImageModal(src, name) {
      const modal = document.getElementById("chatImageModal");
      const image = document.getElementById("chatImageModalImage");
      const download = document.getElementById("chatImageModalDownload");
      document.getElementById("chatImageModalName").textContent =
        name || "Pratinjau gambar";
      image.src = src;
      image.alt = name || "Gambar lampiran";
      download.href = src;
      download.download = name || "gambar";
      modal.hidden = false;
      document.body.classList.add("modal-open");
    }
    function openChatDeleteDialog(messageId) {
      const dialog = document.getElementById("chatDeleteDialog");
      document.getElementById("confirmChatDelete").onclick = () => {
        if (currentUserId !== "superadmin") return dialog.close();
        chatMessages = chatMessages.filter((item) => item.id !== messageId);
        localStorage.setItem(chatStorageKey, JSON.stringify(chatMessages));
        dialog.close();
        renderChat();
      };
      dialog.showModal();
    }
    document.getElementById("cancelChatDelete").onclick = () =>
      document.getElementById("chatDeleteDialog").close();
    function closeChatImageModal() {
      const modal = document.getElementById("chatImageModal");
      modal.hidden = true;
      document.getElementById("chatImageModalImage").removeAttribute("src");
      document.body.classList.remove("modal-open");
    }
    document.getElementById("chatImageModalClose").onclick =
      closeChatImageModal;
    document
      .getElementById("chatImageModal")
      .addEventListener("click", (event) => {
        if (event.target.id === "chatImageModal") closeChatImageModal();
      });
    document.addEventListener("keydown", (event) => {
      if (
        event.key === "Escape" &&
        !document.getElementById("chatImageModal").hidden
      )
        closeChatImageModal();
    });
    document.getElementById("chatAttachButton").onclick = () =>
      document.getElementById("chatFiles").click();
    document.getElementById("chatFiles").onchange = (event) => {
      const added = [...event.target.files];
      pendingChatFiles.push(...added);
      renderPendingChatFiles();
      event.target.value = "";
    };
    function readChatFile(file) {
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          resolve({
            name: file.name,
            type: file.type || "application/octet-stream",
            size: file.size,
            data: reader.result,
          });
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(file);
      });
    }
    document.getElementById("chatComposer").onsubmit = async (event) => {
      event.preventDefault();
      const input = document.getElementById("chatInput");
      const text = input.value.trim();
      if (!text && !pendingChatFiles.length) return;
      let attachments;
      try {
        attachments = await Promise.all(pendingChatFiles.map(readChatFile));
      } catch {
        window.showAppNotice(
          "Salah satu file tidak dapat dibaca. Coba pilih ulang file tersebut.",
        );
        return;
      }
      const message = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        conversation: chatConversationId(activeChatTarget),
        from: currentUserId,
        to: activeChatTarget === "all" ? "all" : activeChatTarget,
        text,
        attachments,
        taskReply: pendingTaskReply,
        createdAt: new Date().toISOString(),
        readBy: [currentUserId],
      };
      try {
        localStorage.setItem(
          chatStorageKey,
          JSON.stringify([...chatMessages, message]),
        );
      } catch {
        window.showAppNotice(
          "Penyimpanan browser penuh. Hapus beberapa pesan atau gunakan file yang lebih kecil.",
        );
        return;
      }
      chatMessages.push(message);
      const previewText =
        text ||
        (attachments.length
          ? `mengirim lampiran: ${attachments.map((file) => file.name).join(", ")}`
          : "mengirim pesan");
      const recipients =
        activeChatTarget === "all"
          ? Object.keys(accountProfiles).filter(
              (userId) => userId !== currentUserId,
            )
          : [activeChatTarget];
      recipients.forEach((userId) =>
        notifyUser(
          userId,
          "Pesan chat baru",
          `${currentUser.name}: ${previewText.slice(0, 120)}`,
          {
            chat: true,
            chatTarget: activeChatTarget === "all" ? "all" : currentUserId,
          },
          `Pesan chat baru dari ${currentUser.name}`,
        ),
      );
      input.value = "";
      pendingChatFiles = [];
      pendingTaskReply = null;
      renderPendingChatFiles();
      renderChat();
    };
    document
      .getElementById("chatInput")
      .addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          document.getElementById("chatComposer").requestSubmit();
        }
      });
    const chatEmojiList = [
      "😀",
      "😃",
      "😄",
      "😁",
      "😆",
      "🥹",
      "😂",
      "🤣",
      "😊",
      "😍",
      "🥰",
      "😘",
      "😎",
      "🤔",
      "🙌",
      "👏",
      "👍",
      "👎",
      "🙏",
      "💪",
      "🎉",
      "❤️",
      "🔥",
      "✨",
      "✅",
      "💡",
      "📌",
      "👀",
      "💬",
      "🚀",
    ];
    const chatEmojiPicker = document.getElementById("chatEmojiPicker");
    chatEmojiPicker.innerHTML = chatEmojiList
      .map(
        (emoji) =>
          `<button type="button" class="chat-emoji-option" aria-label="Emoji ${emoji}">${emoji}</button>`,
      )
      .join("");
    document.getElementById("chatEmojiButton").onclick = (event) => {
      event.stopPropagation();
      chatEmojiPicker.hidden = !chatEmojiPicker.hidden;
    };
    chatEmojiPicker.querySelectorAll(".chat-emoji-option").forEach(
      (button) =>
        (button.onclick = () => {
          const input = document.getElementById("chatInput");
          const start = input.selectionStart,
            end = input.selectionEnd;
          input.value =
            input.value.slice(0, start) +
            button.textContent +
            input.value.slice(end);
          const cursor = start + button.textContent.length;
          input.focus();
          input.setSelectionRange(cursor, cursor);
          chatEmojiPicker.hidden = true;
        }),
    );
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".chat-compose-row"))
        chatEmojiPicker.hidden = true;
    });
    window.addEventListener("storage", (event) => {
      if (event.key !== chatStorageKey) return;
      try {
        chatMessages = JSON.parse(event.newValue || "[]");
        renderChat();
      } catch {
        chatMessages = [];
      }
    });
    return {
      render: renderChat,
      setTarget(target) {
        activeChatTarget = target || "all";
      },
      startTaskReply(context) {
        pendingTaskReply = context;
        const taskPicId = String(context?.pic || "").trim().toLowerCase();
        const taskPicExists = Boolean(accountProfiles[taskPicId]);
        const fallbackTarget = currentUserId === "yoga" ? "superadmin" : "yoga";
        activeChatTarget =
          taskPicExists && taskPicId !== currentUserId
            ? taskPicId
            : fallbackTarget;
      },
    };
  },
};
