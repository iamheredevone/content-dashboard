# Studio Plan Dashboard

Dashboard statis untuk content plan, task Kanban, laporan, dan chat tim. Data disimpan di localStorage browser; akun hanya pemilih profil lokal, bukan autentikasi server.

## Struktur folder

- `index.html`: shell halaman dan titik mount view.
- `html/`: partial halaman, dialog, dan sidebar.
- `js/`: loader, bootstrap, skema, dashboard, chat, dan notifikasi.
- `css/`: entry point `styles.css` serta stylesheet komponen di `css/styles/`.

## Penyimpanan browser

- `studio-content-plan-v1`: Instagram.
- `studio-content-tiktok-v1`, `studio-content-youtube-v1`, `studio-content-threads-v1`: content plan per platform.
- `studio-manual-tasks-v1`: task tambahan.
- `studio-chat-messages-v1`: pesan dan lampiran chat.
- `content-plan-notifications-<akun>`: notifikasi per akun.
- `content-plan-user` di sessionStorage: akun pada tab browser saat ini.

## Menjalankan

Buka folder melalui web server lokal, misalnya Live Server, karena partial HTML dimuat menggunakan fetch. Setelah mengubah JavaScript, jalankan `node --check` pada berkas yang diubah.
