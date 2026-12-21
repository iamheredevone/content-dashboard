import { Client } from "pg";
import { CONTACT_SEED } from "./contact-seed.js";

const SESSION_COOKIE = "studio_session";
const SESSION_SECONDS = 60 * 60 * 12;
const REMEMBERED_SESSION_SECONDS = 60 * 60 * 24 * 30;
const PASSWORD_ITERATIONS = 100000;
let appDataTableReady = false;
const ACCOUNTS = {
  ilham: { name: "Ilham", role: "pic" },
  adha: { name: "Adha", role: "pic" },
  deby: { name: "Deby", role: "pic" },
  junin: { name: "Junin", role: "pic" },
  yoga: { name: "Yoga", role: "admin" },
  head: { name: "Head", role: "admin" },
  superadmin: { name: "Super Admin", role: "admin" },
};
const DISCORD_CHANNELS = new Map([
  ["instagram", "Instagram"],
  ["tiktok", "TikTok"],
  ["youtube", "YouTube"],
  ["design_request", "Permintaan design"],
  ["company_banner", "Banner perusahaan"],
  ["independent_banner", "Banner independent"],
]);
const DISCORD_BANNER_CHANNELS = new Set([
  "company_banner",
  "independent_banner",
]);
const DISCORD_SOCIAL_MENTION_IDS = [
  "1022910488268513430", // Yoga
  "1508298099972378656", // Junin
];

export default {
  async fetch(request, env) {
    const cors = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { headers: cors });
    try {
      const url = new URL(request.url);
      let response;
      if (url.pathname === "/api/health" && request.method === "GET") {
        response = await withDatabase(env, async (client) => {
          await client.query("SELECT 1");
          return json({ ok: true, service: "studio-plan-api", database: "connected" });
        });
      } else if (url.pathname === "/api/setup" && request.method === "POST") {
        response = await setup(request, env);
      } else if (url.pathname === "/api/auth/login" && request.method === "POST") {
        response = await login(request, env);
      } else if (url.pathname === "/api/auth/me" && request.method === "GET") {
        response = await me(request, env);
      } else if (url.pathname === "/api/auth/logout" && request.method === "POST") {
        response = json({ ok: true }, 200, { "Set-Cookie": clearCookie() });
      } else if (url.pathname === "/api/public/dashboard" && request.method === "GET") {
        response = await publicDashboard(env);
      } else if (url.pathname === "/api/contact-seed" && request.method === "GET") {
        response = await contactSeed(request, env);
      } else if (url.pathname === "/api/discord/notify" && request.method === "POST") {
        response = await notifyDiscord(request, env);
      } else if (url.pathname === "/api/sync" && request.method === "GET") {
        response = await readSync(request, env);
      } else if (url.pathname === "/api/sync" && request.method === "PUT") {
        response = await writeSync(request, env);
      } else if (url.pathname.startsWith("/api/")) {
        response = json({ error: "Endpoint tidak ditemukan." }, 404);
      } else {
        response = await env.ASSETS.fetch(request);
      }
      return withHeaders(response, cors);
    } catch (error) {
      console.error("Worker request failed:", error instanceof Error ? error.message : "unknown error");
      return withHeaders(json({ error: "Terjadi kesalahan pada server." }, 500), cors);
    }
  },
};

async function setup(request, env) {
  if (!env.SETUP_TOKEN) return json({ error: "SETUP_TOKEN belum dikonfigurasi." }, 503);
  if (request.headers.get("Authorization") !== `Bearer ${env.SETUP_TOKEN}`) {
    return json({ error: "Token setup tidak valid." }, 401);
  }
  const body = await readJson(request);
  if (!body?.passwords || typeof body.passwords !== "object") {
    return json({ error: "Isi passwords untuk setiap akun." }, 400);
  }

  return withDatabase(env, async (client) => {
    await client.query(`CREATE TABLE IF NOT EXISTS studio_plan.users (
      id TEXT PRIMARY KEY,
      display_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('pic', 'admin')),
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`);
    const { rows } = await client.query("SELECT COUNT(*)::int AS count FROM studio_plan.users");
    if (rows[0].count !== 0) return json({ error: "Setup awal sudah selesai." }, 409);

    const hashes = [];
    for (const [id, profile] of Object.entries(ACCOUNTS)) {
      const password = body.passwords[id];
      if (typeof password !== "string" || password.length < 12) {
        return json({ error: `Password ${profile.name} minimal 12 karakter.` }, 400);
      }
      hashes.push({ id, ...profile, hash: await hashPassword(password) });
    }

    await client.query("BEGIN");
    try {
      for (const account of hashes) {
        await client.query(
          "INSERT INTO studio_plan.users (id, display_name, role, password_hash) VALUES ($1, $2, $3, $4)",
          [account.id, account.name, account.role, account.hash],
        );
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
    return json({ ok: true, created: hashes.map(({ id }) => id) }, 201);
  });
}

async function login(request, env) {
  const body = await readJson(request);
  if (typeof body?.username !== "string" || typeof body?.password !== "string") {
    return json({ error: "Isi username dan password." }, 400);
  }
  return withDatabase(env, async (client) => {
    const { rows } = await client.query(
      "SELECT id, display_name, role, password_hash FROM studio_plan.users WHERE id = $1",
      [body.username.trim().toLowerCase()],
    );
    const user = rows[0];
    if (!user || !(await verifyPassword(body.password, user.password_hash))) {
      return json({ error: "Username atau password salah." }, 401);
    }
    const rememberMe = body.rememberMe === true;
    const sessionSeconds = rememberMe
      ? REMEMBERED_SESSION_SECONDS
      : SESSION_SECONDS;
    const token = await signSession(
      { sub: user.id, exp: Math.floor(Date.now() / 1000) + sessionSeconds },
      env.SESSION_SECRET,
    );
    const cookieExpiry = rememberMe ? `; Max-Age=${sessionSeconds}` : "";
    return json({ user: publicUser(user) }, 200, {
      "Set-Cookie": `${SESSION_COOKIE}=${token}; HttpOnly; Secure; SameSite=None; Path=/${cookieExpiry}`,
    });
  });
}

async function me(request, env) {
  const user = await authenticate(request, env);
  if (!user) return json({ error: "Silakan login kembali." }, 401);
  return json({ user });
}

const SHARED_DATA_KEYS = new Set([
  "studio-content-plan-v1",
  "studio-content-tiktok-v1",
  "studio-content-youtube-v1",
  "studio-content-threads-v1",
  "studio-manual-tasks-v1",
  "studio-chat-messages-v1",
  "studio-contact-list-v1",
]);
const ACCOUNT_IDS = new Set(Object.keys(ACCOUNTS));
const PUBLIC_PLAN_PLATFORMS = ["Instagram", "TikTok", "YouTube", "Threads"];
const PUBLIC_DATA_KEYS = {
  Instagram: "studio-content-plan-v1",
  TikTok: "studio-content-tiktok-v1",
  YouTube: "studio-content-youtube-v1",
  Threads: "studio-content-threads-v1",
  "Task Tambahan": "studio-manual-tasks-v1",
};

async function publicDashboard(env) {
  return withDatabase(env, async (client) => {
    await ensureAppDataTable(client);
    const { rows } = await client.query(
      "SELECT data_key, json_value FROM studio_plan.app_data WHERE data_key = ANY($1::text[])",
      [Object.values(PUBLIC_DATA_KEYS)],
    );
    const saved = new Map(rows.map((row) => [row.data_key, row.json_value]));
    const platformRows = Object.fromEntries(
      Object.entries(PUBLIC_DATA_KEYS).map(([platform, key]) => [
        platform,
        Array.isArray(saved.get(key)) ? saved.get(key) : [],
      ]),
    );
    const eligibleTasks = {};
    for (const platform of PUBLIC_PLAN_PLATFORMS) {
      eligibleTasks[platform] = platformRows[platform]
        .filter((row) =>
          String(row?.pic ?? "").trim() && String(row?.topic ?? "").trim(),
        )
        .map(publicTaskRow);
    }
    const manualTasks = platformRows["Task Tambahan"]
      .filter((row) => String(row?.pic ?? "").trim() !== "")
      .map(publicManualTaskRow);
    return json({
      instagram: platformRows.Instagram.map((row) => ({
        pic: publicText(row.pic),
        type: publicText(row.type),
      })),
      tasks: eligibleTasks,
      manualTasks,
    });
  });
}

function publicTaskRow(row) {
  return {
    pic: publicText(row.pic),
    date: publicText(row.date),
    topic: publicText(row.topic),
    type: publicText(row.type),
    size: publicText(row.size),
    title: publicText(row.title || row.headline || row.copy || row.topic || "Konten tanpa judul"),
    taskStatus: publicStatus(row.taskStatus),
    taskDetails: publicTaskDetails(row.taskDetails),
  };
}

function publicManualTaskRow(row) {
  return {
    pic: publicText(row.pic),
    date: publicText(row.date),
    title: publicText(row.title || row.taskType || "Task"),
    topic: publicText(row.topic),
    taskType: publicText(row.taskType),
    taskStatus: publicStatus(row.taskStatus),
    taskDetails: publicTaskDetails(row.taskDetails),
    manualDetails: {
      "Hari & Tanggal": publicText(row.manualDetails?.["Hari & Tanggal"]),
      Tujuan: publicText(row.manualDetails?.Tujuan),
      Lokasi: publicText(row.manualDetails?.Lokasi),
      "Durasi Dinas": publicText(row.manualDetails?.["Durasi Dinas"]),
    },
  };
}

function publicTaskDetails(details) {
  return {
    deadline: publicText(details?.deadline),
    startedAt: publicText(details?.startedAt),
    firstQcAt: publicText(details?.firstQcAt),
  };
}

function publicStatus(value) {
  return ["todo", "progress", "review", "done"].includes(value) ? value : "todo";
}

function publicText(value) {
  return typeof value === "string" ? value : "";
}

function notificationOwner(key) {
  const match = /^content-plan-notifications-([a-z0-9-]+)$/.exec(key);
  return match && ACCOUNT_IDS.has(match[1]) ? match[1] : null;
}

async function contactSeed(request, env) {
  const user = await authenticate(request, env);
  if (!user) return json({ error: "Silakan login kembali." }, 401);
  return json({ contacts: CONTACT_SEED });
}

async function notifyDiscord(request, env) {
  const user = await authenticate(request, env);
  if (!user) return json({ error: "Silakan login kembali." }, 401);
  if (!env.DISCORD_WEBHOOKS) {
    return json(
      { error: "Webhook Discord belum dikonfigurasi pada secret DISCORD_WEBHOOKS." },
      503,
    );
  }

  const body = await readJson(request);
  if (!body || !Array.isArray(body.channels) || body.channels.length === 0) {
    return json({ error: "Pilih minimal satu channel Discord." }, 400);
  }
  const channels = [...new Set(body.channels.map(String))];
  if (channels.length !== 1) {
    return json({ error: "Pilih tepat satu channel Discord untuk notifikasi." }, 400);
  }
  if (channels.some((channel) => !DISCORD_CHANNELS.has(channel))) {
    return json({ error: "Pilihan channel Discord tidak valid." }, 400);
  }
  if (
    channels.some((channel) => !DISCORD_BANNER_CHANNELS.has(channel)) &&
    !env.DISCORD_WEBHOOKS
  ) {
    return json(
      { error: "Webhook Discord belum dikonfigurasi pada secret DISCORD_WEBHOOKS." },
      503,
    );
  }

  const title = String(body.title || "").replace(/\s+/g, " ").trim().slice(0, 240);
  const pic = String(body.pic || "").trim().slice(0, 80);
  const platform = String(body.platform || "").trim().slice(0, 80);
  const resultLink = String(body.resultLink || "").trim();
  let parsedLink;
  try {
    parsedLink = new URL(resultLink);
  } catch {
    return json({ error: "Link hasil task tidak valid." }, 400);
  }
  if (
    !title ||
    !pic ||
    !platform ||
    resultLink.length > 1024 ||
    !["https:", "http:"].includes(parsedLink.protocol)
  ) {
    return json({ error: "Detail task untuk notifikasi Discord belum lengkap." }, 400);
  }
  const itemCount = body.itemCount;
  if (
    itemCount !== null &&
    itemCount !== undefined &&
    (!Number.isSafeInteger(itemCount) || itemCount < 0)
  ) {
    return json({ error: "Jumlah item tidak valid." }, 400);
  }

  let webhookMap;
  try {
    webhookMap = JSON.parse(env.DISCORD_WEBHOOKS);
  } catch {
    return json({ error: "Format secret DISCORD_WEBHOOKS tidak valid." }, 503);
  }

  const bannerChannels = channels.filter((channel) =>
    DISCORD_BANNER_CHANNELS.has(channel),
  );
  let bannerMessageLink = "";
  if (bannerChannels.length) {
    if (bannerChannels.length > 1) {
      return json(
        { error: "Pilih salah satu channel banner untuk notifikasi Discord." },
        400,
      );
    }
    const sourceMessage = parseDiscordMessageLink(body.discordMessageLink);
    if (!sourceMessage || String(body.discordMessageLink).length > 1024) {
      return json({ error: "Link pesan Discord tidak valid." }, 400);
    }
    bannerMessageLink = sourceMessage.href;
  }

  const fields = [
    { name: "PIC", value: pic, inline: true },
    { name: "Platform", value: platform, inline: true },
  ];
  if (itemCount !== null && itemCount !== undefined) {
    fields.push({ name: "Jumlah item", value: String(itemCount), inline: true });
  }
  fields.push({ name: "Link hasil", value: resultLink });
  const discordPayload = {
    embeds: [
      {
        title,
        url: parsedLink.href,
        description: "Konten telah dikirim ke Review / QC.",
        color: 0x5865f2,
        fields,
        timestamp: new Date().toISOString(),
        footer: { text: "Studio Plan" },
      },
    ],
    allowed_mentions: { parse: [] },
  };

  const outcomes = await Promise.all(
    channels.map(async (channel) => {
      const label = DISCORD_CHANNELS.get(channel);
      const webhook = webhookMap?.[channel];
      if (typeof webhook !== "string") {
        return { channel: label, ok: false, reason: "Webhook belum diatur." };
      }
      let webhookUrl;
      try {
        webhookUrl = new URL(webhook);
      } catch {
        return { channel: label, ok: false, reason: "Webhook tidak valid." };
      }
      if (
        webhookUrl.protocol !== "https:" ||
        !["discord.com", "discordapp.com"].includes(webhookUrl.hostname) ||
        !webhookUrl.pathname.startsWith("/api/webhooks/")
      ) {
        return { channel: label, ok: false, reason: "Webhook tidak valid." };
      }
      const socialPostHeadings = {
        instagram: "Instagram Post",
        youtube: "YouTube Post",
        tiktok: "TikTok Post",
      };
      const payload = DISCORD_BANNER_CHANNELS.has(channel)
        ? {
            content: `${bannerMessageLink}\n**${title}**\n${parsedLink.href}`,
            allowed_mentions: { parse: [] },
          }
        : socialPostHeadings[channel]
          ? {
              content: `## ${socialPostHeadings[channel]}\n${DISCORD_SOCIAL_MENTION_IDS.map((id) => `<@${id}>`).join(" ")}\n\`\`\`diff\n+ ${title}\n\`\`\`\n🔗\n${parsedLink.href}`,
              allowed_mentions: { users: DISCORD_SOCIAL_MENTION_IDS },
            }
          : discordPayload;
      webhookUrl.searchParams.set("wait", "true");
      try {
        const response = await fetch(webhookUrl.href, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        return response.ok
          ? { channel: label, ok: true }
          : { channel: label, ok: false, reason: `Discord merespons ${response.status}.` };
      } catch {
        return { channel: label, ok: false, reason: "Gagal terhubung ke Discord." };
      }
    }),
  );
  const sent = outcomes.filter((outcome) => outcome.ok).map(({ channel }) => channel);
  const failed = outcomes
    .filter((outcome) => !outcome.ok)
    .map(({ channel, reason }) => ({ channel, reason }));
  return json({ sent, failed }, sent.length ? 200 : 502);
}

function parseDiscordMessageLink(value) {
  try {
    const url = new URL(String(value || "").trim());
    if (
      url.protocol !== "https:" ||
      !["discord.com", "discordapp.com"].includes(url.hostname)
    ) {
      return null;
    }
    const match = /^\/channels\/(\d{1,24})\/(\d{1,24})\/(\d{1,24})$/.exec(
      url.pathname,
    );
    if (!match) return null;
    return { guildId: match[1], channelId: match[2], messageId: match[3], href: url.href };
  } catch {
    return null;
  }
}

async function readSync(request, env) {
  const user = await authenticate(request, env);
  if (!user) return json({ error: "Silakan login kembali." }, 401);
  return withDatabase(env, async (client) => {
    await ensureAppDataTable(client);
    const { rows } = await client.query(
      `SELECT data_key AS key, json_value AS value, revision::text AS revision
       FROM studio_plan.app_data
       WHERE data_key = ANY($1::text[]) OR data_key = $2
       ORDER BY data_key`,
      [[...SHARED_DATA_KEYS], `content-plan-notifications-${user.id}`],
    );
    return json({ records: rows });
  });
}

async function writeSync(request, env) {
  const user = await authenticate(request, env);
  if (!user) return json({ error: "Silakan login kembali." }, 401);
  const body = await readJson(request);
  if (!body || typeof body.key !== "string" || !Object.hasOwn(body, "value")) {
    return json({ error: "Isi key dan value sinkronisasi." }, 400);
  }
  const owner = notificationOwner(body.key);
  if (!SHARED_DATA_KEYS.has(body.key) && !owner) {
    return json({ error: "Kunci data tidak diizinkan." }, 400);
  }
  if (owner && owner !== user.id) {
    const notifications = Array.isArray(body.value) ? body.value : [];
    return withDatabase(env, async (client) => {
      await ensureAppDataTable(client);
      const { rows } = await client.query(
        "SELECT json_value FROM studio_plan.app_data WHERE data_key = $1",
        [body.key],
      );
      const existingIds = new Set(
        (Array.isArray(rows[0]?.json_value) ? rows[0].json_value : []).map((item) => item.id),
      );
      const newItems = notifications.filter((item) => !existingIds.has(item?.id));
      if (user.role !== "admin" && newItems.some((item) => {
        const chatNotice = item?.title === "Pesan chat baru" &&
          item?.recipientId === owner &&
          typeof item?.message === "string" && item.message.startsWith(`${user.name}:`);
        const qcNotice = owner === "yoga" && item?.title === "Task menunggu QC" &&
          item?.recipientId === owner &&
          typeof item?.message === "string" && item.message.startsWith(`${user.name} mengirim `);
        const reviewDecisionNotice = user.id === "junin" &&
          ["ilham", "adha", "deby", "junin"].includes(owner) &&
          item?.recipientId === owner &&
          typeof item?.message === "string" &&
          ((item?.title === "QC lolos" && item.message.startsWith(`${user.name} meloloskan `)) ||
            (item?.title === "Task perlu revisi" && item.message.startsWith(`${user.name} meminta revisi untuk `)));
        return !chatNotice && !qcNotice && !reviewDecisionNotice;
      })) {
        return json({ error: "Akun ini tidak dapat membuat notifikasi tersebut." }, 403);
      }
      const existing = Array.isArray(rows[0]?.json_value) ? rows[0].json_value : [];
      return persistSyncValue(
        client,
        body.key,
        [...newItems, ...existing].slice(0, 100),
        user.id,
      );
    });
  }
  return withDatabase(env, async (client) => {
    await ensureAppDataTable(client);
    return persistSyncValue(client, body.key, body.value, user.id);
  });
}

async function persistSyncValue(client, key, value, userId) {
  if (key === "studio-chat-messages-v1") {
    if (!Array.isArray(value)) return json({ error: "Format data chat tidak valid." }, 400);
    await client.query("BEGIN");
    try {
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [key]);
      const current = await client.query(
        "SELECT json_value FROM studio_plan.app_data WHERE data_key = $1 FOR UPDATE",
        [key],
      );
      const merged = mergeChatMessages(current.rows[0]?.json_value, value, userId);
      const { rows } = await client.query(
        `INSERT INTO studio_plan.app_data (data_key, json_value, updated_by, updated_at, revision)
         VALUES ($1, $2::jsonb, $3, NOW(), 1)
         ON CONFLICT (data_key) DO UPDATE
           SET json_value = EXCLUDED.json_value,
               updated_by = EXCLUDED.updated_by,
               updated_at = NOW(),
               revision = studio_plan.app_data.revision + 1
         RETURNING data_key AS key, json_value AS value, revision::text AS revision`,
        [key, JSON.stringify(merged), userId],
      );
      await client.query("COMMIT");
      return json({ record: rows[0] });
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    }
  }
  const { rows } = await client.query(
    `INSERT INTO studio_plan.app_data (data_key, json_value, updated_by, updated_at, revision)
     VALUES ($1, $2::jsonb, $3, NOW(), 1)
     ON CONFLICT (data_key) DO UPDATE
       SET json_value = EXCLUDED.json_value,
           updated_by = EXCLUDED.updated_by,
           updated_at = NOW(),
           revision = studio_plan.app_data.revision + 1
     RETURNING data_key AS key, json_value AS value, revision::text AS revision`,
    [key, JSON.stringify(value), userId],
  );
  return json({ record: rows[0] });
}

function mergeChatMessages(existingValue, incoming, userId) {
  if (!Array.isArray(existingValue)) return incoming;
  const incomingById = new Map(
    incoming.filter((item) => item?.id).map((item) => [String(item.id), item]),
  );
  const merged = [];
  for (const previous of existingValue) {
    if (!previous?.id) continue;
    const update = incomingById.get(String(previous.id));
    if (!update) {
      if (userId !== "superadmin") merged.push(previous);
      continue;
    }
    incomingById.delete(String(previous.id));
    const readBy = new Set(Array.isArray(previous.readBy) ? previous.readBy : []);
    if (Array.isArray(update.readBy) && update.readBy.includes(userId)) readBy.add(userId);
    merged.push({ ...previous, readBy: [...readBy] });
  }
  for (const message of incomingById.values()) {
    if (message?.from === userId) merged.push(message);
  }
  return merged.sort((a, b) => String(a.createdAt || "").localeCompare(String(b.createdAt || "")));
}

async function ensureAppDataTable(client) {
  if (appDataTableReady) return;
  await client.query(`CREATE TABLE IF NOT EXISTS studio_plan.app_data (
    data_key TEXT PRIMARY KEY,
    json_value JSONB NOT NULL,
    updated_by TEXT REFERENCES studio_plan.users(id),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revision BIGINT NOT NULL DEFAULT 1
  )`);
  await client.query(
    "ALTER TABLE studio_plan.app_data ADD COLUMN IF NOT EXISTS revision BIGINT NOT NULL DEFAULT 1",
  );
  appDataTableReady = true;
}

async function authenticate(request, env) {
  const cookie = request.headers.get("Cookie") || "";
  const token = cookie
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${SESSION_COOKIE}=`))
    ?.slice(SESSION_COOKIE.length + 1);
  if (!token || !env.SESSION_SECRET) return null;
  const session = await verifySession(token, env.SESSION_SECRET);
  if (!session || session.exp < Math.floor(Date.now() / 1000)) return null;
  return withDatabase(env, async (client) => {
    const { rows } = await client.query(
      "SELECT id, display_name, role FROM studio_plan.users WHERE id = $1",
      [session.sub],
    );
    return rows[0] ? publicUser(rows[0]) : null;
  });
}

async function withDatabase(env, callback) {
  const client = new Client({ connectionString: env.HYPERDRIVE.connectionString });
  try {
    await client.connect();
    return await callback(client);
  } finally {
    await client.end().catch(() => {});
  }
}

function publicUser(user) {
  const role = ACCOUNTS[user.id]?.role || user.role;
  return { id: user.id, name: user.display_name, role };
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PASSWORD_ITERATIONS },
    key,
    256,
  );
  return `pbkdf2$${PASSWORD_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(new Uint8Array(bits))}`;
}

async function verifyPassword(password, encoded) {
  const [kind, iterations, saltText, hashText] = encoded.split("$");
  if (kind !== "pbkdf2") return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromBase64Url(saltText), iterations: Number(iterations) },
    key,
    256,
  );
  return timingSafeEqual(new Uint8Array(bits), fromBase64Url(hashText));
}

async function signSession(payload, secret) {
  const data = toBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return `${data}.${toBase64Url(new Uint8Array(sig))}`;
}

async function verifySession(token, secret) {
  const [data, signature] = token.split(".");
  if (!data || !signature) return null;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("HMAC", key, fromBase64Url(signature), new TextEncoder().encode(data));
  if (!valid) return null;
  try {
    return JSON.parse(new TextDecoder().decode(fromBase64Url(data)));
  } catch {
    return null;
  }
}

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const allowed = origin === env.APP_ORIGIN || local;
  const headers = {
    "Access-Control-Allow-Credentials": "true",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    Vary: "Origin",
  };
  if (allowed) headers["Access-Control-Allow-Origin"] = origin;
  return headers;
}

function withHeaders(response, headers) {
  const merged = new Headers(response.headers);
  for (const [key, value] of Object.entries(headers)) merged.set(key, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
}

async function readJson(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

function json(value, status = 200, headers = {}) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });
}

function clearCookie() {
  return `${SESSION_COOKIE}=; HttpOnly; Secure; SameSite=None; Path=/; Max-Age=0`;
}

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function fromBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - (normalized.length % 4)) % 4));
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function timingSafeEqual(left, right) {
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i++) diff |= left[i] ^ right[i];
  return diff === 0;
}
