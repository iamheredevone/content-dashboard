(async function loadAppParts() {
  const assetVersion = "20261219-youtube-size-tag";
  const includes = [...document.querySelectorAll("[data-include]")];
  await Promise.all(
    includes.map(async (mount) => {
      const includeUrl = new URL(mount.dataset.include, window.location.href);
      includeUrl.searchParams.set("v", assetVersion);
      const response = await fetch(includeUrl, { cache: "no-store" });
      if (!response.ok)
        throw new Error(`Gagal memuat ${mount.dataset.include}`);
      mount.innerHTML = await response.text();
    }),
  );

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const scriptUrl = new URL(src, window.location.href);
      scriptUrl.searchParams.set("v", assetVersion);
      script.src = scriptUrl.href;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Gagal memuat ${src}`));
      document.body.append(script);
    });
  }

  await loadScript("js/schemas.js");
  await loadScript("js/chat.js");
  await loadScript("js/dashboard.js");
  await loadScript("js/public-dashboard.js");
  await loadScript("js/notifications.js");
  await loadScript("js/sync.js");
  await loadScript("js/contact-list.js");
  await loadScript("js/app.js");
})().catch((error) => {
  console.error("Studio Plan gagal dimuat:", error);
  const message = document.createElement("p");
  message.className = "app-load-error";
  message.textContent = `${error.message}. Jalankan dashboard melalui web server lokal.`;
  document.body.append(message);
});
