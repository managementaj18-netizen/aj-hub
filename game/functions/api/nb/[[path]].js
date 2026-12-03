// S&A Notebook sync API (optional account). Cloudflare Pages Function, D1 database bound as DB (tables prefixed nb_).
// The app works without an account; with one, books (PDF + notes) are copied to the user's other devices.
// PDFs are stored in chunks (D1 rows are small). Limit: 20 MB per PDF, 300 MB per user.
const SCHEMA = [
  "CREATE TABLE IF NOT EXISTS nb_users(id TEXT PRIMARY KEY,ident TEXT UNIQUE,name TEXT,salt TEXT,hash TEXT,created INTEGER)",
  "CREATE TABLE IF NOT EXISTS nb_sessions(token TEXT PRIMARY KEY,user_id TEXT,created INTEGER)",
  "CREATE TABLE IF NOT EXISTS nb_fails(k TEXT PRIMARY KEY,n INTEGER,ts INTEGER)",
  "CREATE TABLE IF NOT EXISTS nb_books(id TEXT,user_id TEXT,meta TEXT,updated INTEGER,pdf_ver INTEGER DEFAULT 0,pdf_size INTEGER DEFAULT 0,pdf_chunks INTEGER DEFAULT 0,del INTEGER DEFAULT 0,PRIMARY KEY(user_id,id))",
  "CREATE TABLE IF NOT EXISTS nb_chunks(user_id TEXT,book_id TEXT,ver INTEGER,idx INTEGER,data TEXT,PRIMARY KEY(user_id,book_id,ver,idx))",
];
const MAX_PDF = 20 * 1024 * 1024, MAX_USER = 300 * 1024 * 1024, MAX_CHUNK = 900000; // chunk = base64 text length
let ready = false;
const J = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" } });
const hex = b => Array.from(new Uint8Array(b)).map(x => ("0" + x.toString(16)).slice(-2)).join("");
const rid = n => { const a = new Uint8Array(n); crypto.getRandomValues(a); return hex(a); };
const now = () => Date.now();
const clip = (s, n) => String(s == null ? "" : s).slice(0, n);
async function hashPw(pw, salt) { const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256" }, k, 256)); }
const normIdent = s => clip(s, 100).trim().toLowerCase().replace(/\s+/g, "");
async function init(db) { if (ready) return; await db.batch(SCHEMA.map(s => db.prepare(s))); ready = true; }
async function auth(db, req) { const h = req.headers.get("authorization") || ""; const t = h.startsWith("Bearer ") ? h.slice(7) : ""; if (!t) return null;
  return await db.prepare("SELECT u.* FROM nb_sessions s JOIN nb_users u ON u.id=s.user_id WHERE s.token=?").bind(t).first() || null; }
async function newSession(db, uid) { const t = rid(32); await db.prepare("INSERT INTO nb_sessions(token,user_id,created) VALUES(?,?,?)").bind(t, uid, now()).run();
  await db.prepare("DELETE FROM nb_sessions WHERE user_id=? AND token NOT IN (SELECT token FROM nb_sessions WHERE user_id=? ORDER BY created DESC LIMIT 10)").bind(uid, uid).run(); return t; }
const bookRow = r => ({ id: r.id, updated: r.updated, pdfVer: r.pdf_ver, pdfSize: r.pdf_size, chunks: r.pdf_chunks, del: !!r.del });

export async function onRequest(ctx) {
  const { request: req, env } = ctx, db = env.DB;
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS", "access-control-allow-headers": "content-type,authorization", "access-control-max-age": "86400" } });
  if (!db) return J({ error: "no_db" }, 503);
  const url = new URL(req.url), parts = url.pathname.replace(/^\/api\/nb\/?/, "").split("/").filter(Boolean), m = req.method, route = parts[0] || "";
  try {
    await init(db);
    if (route === "ping") return J({ ok: true });
    let body = {}; if (m === "POST" || m === "PUT") { try { body = await req.json(); } catch (e) { body = {}; } }

    if (route === "signup" && m === "POST") {
      const ident = normIdent(body.ident), pw = String(body.pw || ""), name = clip(body.name || body.ident, 60).trim();
      if (ident.length < 3 || ident.length > 100) return J({ error: "bad_ident" }, 400);
      if (pw.length < 6 || pw.length > 100) return J({ error: "bad_pw" }, 400);
      const recent = await db.prepare("SELECT COUNT(*) c FROM nb_users WHERE created>?").bind(now() - 3600000).first(); if (recent.c >= 30) return J({ error: "too_many" }, 429);
      if (await db.prepare("SELECT 1 x FROM nb_users WHERE ident=?").bind(ident).first()) return J({ error: "ident_dup" }, 409);
      const id = rid(8), salt = rid(12);
      await db.prepare("INSERT INTO nb_users(id,ident,name,salt,hash,created) VALUES(?,?,?,?,?,?)").bind(id, ident, name, salt, await hashPw(pw, salt), now()).run();
      return J({ token: await newSession(db, id), user: { name, ident } });
    }
    if (route === "login" && m === "POST") {
      const ident = normIdent(body.ident), pw = String(body.pw || "");
      const f = await db.prepare("SELECT * FROM nb_fails WHERE k=?").bind(ident).first();
      if (f && f.n >= 8 && now() - f.ts < 600000) return J({ error: "too_many" }, 429);
      const u = await db.prepare("SELECT * FROM nb_users WHERE ident=?").bind(ident).first();
      if (!u || u.hash !== await hashPw(pw, u.salt)) { const n = f && now() - f.ts < 600000 ? f.n + 1 : 1;
        await db.prepare("INSERT INTO nb_fails(k,n,ts) VALUES(?,?,?) ON CONFLICT(k) DO UPDATE SET n=excluded.n,ts=excluded.ts").bind(ident, n, now()).run(); return J({ error: "bad_login" }, 401); }
      await db.prepare("DELETE FROM nb_fails WHERE k=?").bind(ident).run();
      return J({ token: await newSession(db, u.id), user: { name: u.name, ident: u.ident } });
    }

    const me = await auth(db, req); if (!me) return J({ error: "auth" }, 401);

    if (route === "logout" && m === "POST") { await db.prepare("DELETE FROM nb_sessions WHERE token=?").bind((req.headers.get("authorization") || "").slice(7)).run(); return J({ ok: true }); }
    if (route === "me" && m === "GET") return J({ user: { name: me.name, ident: me.ident } });
    if (route === "account" && m === "DELETE") { // Apple requires in-app account deletion: everything is removed
      for (const t of ["nb_chunks", "nb_books", "nb_sessions"]) await db.prepare("DELETE FROM " + t + " WHERE user_id=?").bind(me.id).run();
      await db.prepare("DELETE FROM nb_users WHERE id=?").bind(me.id).run(); return J({ ok: true });
    }
    if (route === "password" && m === "POST") {
      const pw = String(body.pw || ""), old = String(body.old || ""); if (pw.length < 6 || pw.length > 100) return J({ error: "bad_pw" }, 400);
      if (me.hash !== await hashPw(old, me.salt)) return J({ error: "bad_login" }, 401);
      const salt = rid(12); await db.prepare("UPDATE nb_users SET salt=?,hash=? WHERE id=?").bind(salt, await hashPw(pw, salt), me.id).run(); return J({ ok: true });
    }

    if (route === "books" && !parts[1] && m === "GET") {
      const r = await db.prepare("SELECT id,updated,pdf_ver,pdf_size,pdf_chunks,del FROM nb_books WHERE user_id=?").bind(me.id).all(); return J({ books: (r.results || []).map(bookRow) });
    }
    if (route === "books" && parts[1]) {
      const id = clip(parts[1], 40).replace(/[^\w-]/g, ""); if (!id) return J({ error: "bad_id" }, 400);
      const sub = parts[2];
      if (!sub && m === "GET") { const r = await db.prepare("SELECT * FROM nb_books WHERE user_id=? AND id=?").bind(me.id, id).first(); if (!r) return J({ error: "nf" }, 404);
        let meta = {}; try { meta = JSON.parse(r.meta || "{}"); } catch (e) {} return J({ ...bookRow(r), meta }); }
      if (!sub && m === "PUT") { // notes + details; the newest edit wins
        const upd = Math.min(Math.max(+body.updated || now(), 1), now() + 86400000), meta = JSON.stringify(body.meta || {});
        if (meta.length > 600000) return J({ error: "too_big" }, 413);
        const old = await db.prepare("SELECT updated,del FROM nb_books WHERE user_id=? AND id=?").bind(me.id, id).first();
        if (old && old.updated > upd) return J({ ok: false, newer: true, updated: old.updated });
        if (!old) { const c = await db.prepare("SELECT COUNT(*) c FROM nb_books WHERE user_id=?").bind(me.id).first(); if (c.c >= 500) return J({ error: "too_many_books" }, 429);
          await db.prepare("INSERT INTO nb_books(id,user_id,meta,updated) VALUES(?,?,?,?)").bind(id, me.id, meta, upd).run(); }
        else await db.prepare("UPDATE nb_books SET meta=?,updated=?,del=0 WHERE user_id=? AND id=?").bind(meta, upd, me.id, id).run();
        return J({ ok: true });
      }
      if (!sub && m === "DELETE") { await db.prepare("DELETE FROM nb_chunks WHERE user_id=? AND book_id=?").bind(me.id, id).run();
        await db.prepare("INSERT INTO nb_books(id,user_id,meta,updated,del) VALUES(?,?,?,?,1) ON CONFLICT(user_id,id) DO UPDATE SET meta='{}',updated=excluded.updated,del=1,pdf_ver=0,pdf_size=0,pdf_chunks=0").bind(id, me.id, "{}", now()).run(); return J({ ok: true }); }
      if (sub === "pdf") {
        const ver = Math.floor(+parts[3]), idx = Math.floor(+parts[4]);
        if (m === "PUT" && parts[3] === "commit") { // finish an upload: {ver,size,chunks}
          const v = Math.floor(+body.ver), size = Math.floor(+body.size), n = Math.floor(+body.chunks); if (!(v > 0) || !(size > 0) || size > MAX_PDF || !(n > 0)) return J({ error: "bad_input" }, 400);
          const c = await db.prepare("SELECT COUNT(*) c FROM nb_chunks WHERE user_id=? AND book_id=? AND ver=?").bind(me.id, id, v).first(); if (c.c !== n) return J({ error: "missing_chunks" }, 409);
          await db.prepare("DELETE FROM nb_chunks WHERE user_id=? AND book_id=? AND ver<>?").bind(me.id, id, v).run();
          await db.prepare("UPDATE nb_books SET pdf_ver=?,pdf_size=?,pdf_chunks=? WHERE user_id=? AND id=?").bind(v, size, n, me.id, id).run(); return J({ ok: true });
        }
        if (!(ver > 0) || !(idx >= 0) || idx > 100) return J({ error: "bad_input" }, 400);
        if (m === "PUT") { const d = String(body.data || ""); if (!d || d.length > MAX_CHUNK) return J({ error: "bad_chunk" }, 400);
          if (!await db.prepare("SELECT 1 x FROM nb_books WHERE user_id=? AND id=?").bind(me.id, id).first()) return J({ error: "nf" }, 404);
          const used = await db.prepare("SELECT COALESCE(SUM(LENGTH(data)),0) s FROM nb_chunks WHERE user_id=?").bind(me.id).first(); if (used.s * 0.75 > MAX_USER) return J({ error: "quota" }, 413);
          await db.prepare("INSERT INTO nb_chunks(user_id,book_id,ver,idx,data) VALUES(?,?,?,?,?) ON CONFLICT(user_id,book_id,ver,idx) DO UPDATE SET data=excluded.data").bind(me.id, id, ver, idx, d).run(); return J({ ok: true }); }
        if (m === "GET") { const r = await db.prepare("SELECT data FROM nb_chunks WHERE user_id=? AND book_id=? AND ver=? AND idx=?").bind(me.id, id, ver, idx).first(); if (!r) return J({ error: "nf" }, 404); return J({ data: r.data }); }
      }
    }
    return J({ error: "not_found" }, 404);
  } catch (e) { return J({ error: "server", detail: clip(e && e.message, 200) }, 500); }
}
