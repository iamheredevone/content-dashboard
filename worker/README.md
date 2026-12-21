# Studio Plan API

Cloudflare Worker untuk login akun asli dan menyimpan hash password di PostgreSQL CASA OS melalui Hyperdrive dan Workers VPC. Database hanya dijangkau melalui Tunnel privat; jangan buat Public Hostname atau membuka port PostgreSQL ke internet.

## Kondisi saat ini

- Worker memakai binding Hyperdrive `HYPERDRIVE`.
- Endpoint tersedia: `/api/health`, `/api/setup`, `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`, `/api/sync`, dan `/api/discord/notify`.
- Ringkasan Dashboard tersedia untuk umum melalui `/api/public/dashboard`; endpoint hanya mengirim kolom yang dipakai dashboard, tanpa chat, script, caption, atau referensi konten.
- Content plan, task, chat, dan notifikasi disimpan bersama di tabel `studio_plan.app_data`. Saat pertama kali akun masuk dari browser yang sudah berisi data lama, data lokal yang belum ada di server akan disalin ke PostgreSQL.
- Perubahan tersinkron saat disimpan; halaman lain memeriksa perubahan baru setiap 5 detik. Data chat digabung di server supaya pesan baru dan status dibaca tetap terjaga saat dipakai beberapa akun. Penghapusan pesan dibatasi untuk Super Admin.
- Gunakan role database `studio_app` yang dibatasi ke schema `studio_plan`; jangan gunakan superuser `casaos` untuk Worker.

## Notifikasi Discord

Notifikasi Discord hanya dikirim setelah task dinyatakan lolos QC. PIC memilih satu channel dari modal saat mengirim task ke QC; pilihan dan detail hasil disimpan sampai reviewer menyetujui task. Simpan URL webhook sebagai Worker secret `DISCORD_WEBHOOKS`, bukan di HTML atau JavaScript. Buat satu webhook untuk tiap channel tujuan, lalu dari folder `worker` jalankan `npx wrangler secret put DISCORD_WEBHOOKS` dan masukkan JSON satu baris berisi pemetaan berikut saat diminta:

```json
{"instagram":"https://discord.com/api/webhooks/ID/TOKEN","tiktok":"https://discord.com/api/webhooks/ID/TOKEN","youtube":"https://discord.com/api/webhooks/ID/TOKEN","design_request":"https://discord.com/api/webhooks/ID/TOKEN","company_banner":"https://discord.com/api/webhooks/ID/TOKEN","independent_banner":"https://discord.com/api/webhooks/ID/TOKEN"}
```

Nama key sesuai dengan pilihan channel di modal QC. Jangan simpan token webhook di repo atau kirim melalui chat.

Untuk channel Instagram, YouTube, dan TikTok, pesan yang dikirim setelah lolos QC memakai format teks: judul channel, mention Yoga dan Junin, judul task di blok `diff`, lalu emoji link dan link hasil. Mention dibatasi ke dua ID yang didefinisikan dalam `DISCORD_SOCIAL_MENTION_IDS`.

### Link pesan Discord untuk banner

Untuk pilihan `Banner perusahaan` atau `Banner independent`, modal QC meminta link pesan Discord. Setelah task lolos QC, webhook mengirim pesan baru ke channel banner yang dipilih dengan urutan link pesan Discord, judul task (nama cabang/agen), lalu link hasil. Ini bukan reply Discord. `DISCORD_BOT_TOKEN` tidak diperlukan untuk pengiriman ini; secret yang sudah dibuat boleh dibiarkan tersimpan.

## Persiapan database di CASA OS

Di terminal PostgreSQL, masuk sebagai admin:

```bash
psql -U casaos -d casaos
```

Jalankan satu per satu di prompt `casaos=#`:

```sql
CREATE ROLE studio_app LOGIN;
GRANT CONNECT ON DATABASE casaos TO studio_app;
CREATE SCHEMA studio_plan AUTHORIZATION studio_app;
\password studio_app
\q
```

`\password` meminta password baru dua kali tanpa menampilkannya. Simpan password di password manager, jangan di chat.

Lalu buat konfigurasi Hyperdrive kedua atau ubah konfigurasi yang ada agar menggunakan database `casaos`, user `studio_app`, dan password baru tersebut. Pertahankan service VPC `casaos-postgres`. Jika membuat konfigurasi baru, perbarui ID di `wrangler.jsonc`.

## Deploy

Jalankan PowerShell dari folder ini:

```powershell
npm install
npx wrangler login
 npx wrangler deploy
 npx wrangler secret put SETUP_TOKEN
 npx wrangler secret put SESSION_SECRET
```

Gunakan dua secret acak berbeda dan simpan di password manager. Jalankan deploy awal sebelum menambahkan secret. Setiap `secret put` akan menerbitkan versi Worker baru; jangan simpan nilainya di file proyek atau kirim melalui chat.

Setelah deploy, catat URL Worker, misalnya `https://studio-plan-api.<akun>.workers.dev`, lalu cek:

```powershell
Invoke-RestMethod "https://URL-WORKER-ANDA/api/health"
```

## Membuat akun awal

Jalankan skrip berikut. PowerShell meminta URL Worker, `SETUP_TOKEN`, lalu password berbeda untuk Ilham, Adha, Deby, Junin, Yoga, Head, dan Super Admin:

```powershell
.\scripts\setup-accounts.ps1
```

Password minimal 12 karakter. Setup hanya dapat dilakukan sekali pada schema yang masih kosong.

## Data aplikasi

Saat akun masuk, data lama dari browser yang digunakan pertama kali akan disalin jika kunci tersebut belum ada di PostgreSQL. Sesudah itu, perubahan disimpan ke `studio_plan.app_data` dan dibagikan ke sesi akun lain. Refresh dashboard untuk memulai sinkronisasi pada versi Worker terbaru.
