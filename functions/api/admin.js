// language: JavaScript, file: functions/api/admin.js
const SESSION_TTL = 60 * 60 * 24 * 7;
const ITERATIONS = 100000;
function json(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }); }
function toHex(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function randomHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return toHex(a); }
async function hashPw(pw, saltHex) { const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); const salt = new Uint8Array(saltHex.match(/.{2}/g).map(h => parseInt(h, 16))); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, km, 256); return toHex(bits); }
function validPw(p) { return typeof p === 'string' && p.length >= 6 && p.length <= 128; }
function getCookie(req) { const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)tsa_session=([^;]+)/); return m ? m[1] : null; }

async function listAllKeys(kv, prefix) {
  const keys = [];
  let cursor = null;
  do {
    const opts = { prefix };
    if (cursor) opts.cursor = cursor;
    const res = await kv.list(opts);
    if (Array.isArray(res.keys)) keys.push(...res.keys);
    cursor = res.list_complete ? null : res.cursor;
  } while (cursor);
  return keys;
}
async function authOf(req, env) {
  const token = getCookie(req); if (!token) return null;
  const raw = await env.TSA_KV.get('auth:session:' + token); if (!raw) return null;
  const sess = JSON.parse(raw); if (sess.exp < Date.now()) return null;
  const ur = await env.TSA_KV.get('auth:user:' + sess.email); if (!ur) return null;
  const u = JSON.parse(ur);
  const sessCreated = sess.created_at || (sess.exp - SESSION_TTL * 1000);
  if (u.status === 'pending' || u.status === 'revoked') return null;
  if (u.password_changed_at && sessCreated < u.password_changed_at) return null;
  return { session: sess, user: u };
}
function isAdmin(u) { return u && (u.role === 'admin' || u.role === 'super_admin' || u.role === 'superadmin'); }
function isSuper(u) { return u && (u.role === 'super_admin' || u.role === 'superadmin'); }
function extractCompletedExamIds(u) {
  const set = new Set(Array.isArray(u?.completed_exam_ids) ? u.completed_exam_ids.map(String).filter(Boolean) : []);
  if (Array.isArray(u?.exam_history)) {
    for (const h of u.exam_history) {
      if (!h) continue;
      if (h.exam_id !== undefined && h.exam_id !== null && String(h.exam_id)) set.add(String(h.exam_id));
      if (Array.isArray(h.section_exam_ids)) {
        for (const sid of h.section_exam_ids) {
          if (sid !== undefined && sid !== null && String(sid)) set.add(String(sid));
        }
      }
    }
  }
  return [...set];
}
function isValidAvatarInput(val) {
  if (val === '') return true;
  if (val.startsWith('https://') && val.length <= 2048) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i.test(val) && val.length <= 250000) return true;
  return false;
}

const VALID_FY_CATEGORIES = new Set([
  'no_exam',
  'lazy_days',
  'heavy_mistakes',
  'no_today',
  'need_breakthrough',
  'strong_mind',
  'universal'
]);

async function loadCustomFyQuotes(env) {
  try {
    const raw = await env.TSA_KV.get('config:fang_yuan_quotes');
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function killSessionsByEmail(env, email) {
  const key = 'auth:user-sessions:' + email;
  try {
    const raw = await env.TSA_KV.get(key);
    const tokens = raw ? JSON.parse(raw) : [];
    if (Array.isArray(tokens)) {
      for (const t of tokens) {
        if (t) await env.TSA_KV.delete('auth:session:' + t);
      }
    }
    await env.TSA_KV.delete(key);
  } catch {}
}

async function handleRequest({ request, env }, isGet) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env); if (!auth) return json({ ok: false, reason: 'no-session' }, 401); if (!isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);

  let body;
  if (isGet) {
    const url = new URL(request.url);
    body = Object.fromEntries(url.searchParams.entries());
  } else {
    try { body = await request.json(); } catch { return json({ ok: false, reason: 'bad-json' }, 400); }
  }
  const action = body.action;
  if (isGet && action !== 'list' && action !== 'get_fang_yuan_config') return json({ ok: false, reason: 'method-not-allowed' }, 405);

  if (action === 'get_fang_yuan_config') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    let config = { enabled_for_super: true, allow_all_users: false, avatar_url: '', updated_at: 0 };
    let custom_quotes = [];
    try {
      const [rawCfg, quotesList] = await Promise.all([
        env.TSA_KV.get('config:fang_yuan'),
        loadCustomFyQuotes(env)
      ]);
      custom_quotes = quotesList;
      if (rawCfg) {
        const parsed = JSON.parse(rawCfg);
        if (parsed && typeof parsed === 'object') {
          config = {
            enabled_for_super: !(parsed.enabled_for_super === false || parsed.enabled_for_super === 'false'),
            allow_all_users: parsed.allow_all_users === true || parsed.allow_all_users === 'true',
            avatar_url: typeof parsed.avatar_url === 'string' ? parsed.avatar_url : '',
            updated_at: Number(parsed.updated_at) || 0
          };
        }
      }
    } catch {}
    return json({ ok: true, config, custom_quotes });
  }

  if (action === 'set_fang_yuan_config') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const avatarUrl = String(body.avatar_url || '').trim();
    if (!isValidAvatarInput(avatarUrl)) return json({ ok: false, reason: 'invalid-avatar' }, 400);
    const nextConfig = {
      enabled_for_super: !(body.enabled_for_super === false || body.enabled_for_super === 'false'),
      allow_all_users: body.allow_all_users === true || body.allow_all_users === 'true',
      avatar_url: avatarUrl,
      updated_at: Date.now()
    };
    await env.TSA_KV.put('config:fang_yuan', JSON.stringify(nextConfig));
    return json({ ok: true, config: nextConfig, message: 'Đã cập nhật pháp chỉ Phương Nguyên!' });
  }

  if (action === 'add_fang_yuan_quotes') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const incoming = Array.isArray(body.quotes) ? body.quotes : [];
    if (!incoming.length) return json({ ok: false, reason: 'empty-quotes', message: 'Danh sách câu thoại trống!' }, 400);
    if (incoming.length > 200) return json({ ok: false, reason: 'too-many', message: 'Mỗi lần thêm tối đa 200 câu thoại!' }, 400);

    const replaceAll = body.mode === 'replace';
    const existing = replaceAll ? [] : await loadCustomFyQuotes(env);
    const seenTexts = new Set(existing.map(q => String(q.quote || '').trim().toLowerCase()));
    const now = Date.now();
    const sanitizedNew = [];

    for (let i = 0; i < incoming.length; i++) {
      const item = incoming[i];
      if (!item || typeof item !== 'object') continue;
      const quoteText = String(item.quote || item.text || item.content || '').trim().slice(0, 900);
      if (quoteText.length < 6) continue;
      const normKey = quoteText.toLowerCase();
      if (seenTexts.has(normKey)) continue;
      seenTexts.add(normKey);

      const rawCat = String(item.category || item.state || item.type || 'universal').trim().toLowerCase();
      const category = VALID_FY_CATEGORIES.has(rawCat) ? rawCat : 'universal';
      const subText = String(item.sub || item.subtext || item.action || item.note || 'Thực lực là chân lý duy nhất — cầm bút lên và hành động ngay.')
        .trim()
        .slice(0, 300);

      sanitizedNew.push({
        id: `fyq-${now}-${i}-${randomHex(3)}`,
        category,
        quote: quoteText,
        sub: subText || 'Thực lực là chân lý duy nhất — cầm bút lên và hành động ngay.',
        created_at: now + i
      });
    }

    if (!sanitizedNew.length) {
      return json({ ok: false, reason: 'no-valid-new-quotes', message: 'Không có câu thoại hợp lệ mới (hoặc tất cả đã trùng với kho hiện tại)!' }, 400);
    }

    const merged = [...sanitizedNew, ...existing].slice(0, 500);
    await env.TSA_KV.put('config:fang_yuan_quotes', JSON.stringify(merged));
    return json({
      ok: true,
      added_count: sanitizedNew.length,
      total_count: merged.length,
      custom_quotes: merged,
      message: `Đã khắc thêm ${sanitizedNew.length} câu thoại Phương Nguyên vào kho!`
    });
  }

  if (action === 'delete_fang_yuan_quote') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const targetId = String(body.id || '').trim();
    if (!targetId) return json({ ok: false, reason: 'bad-input' }, 400);
    const existing = await loadCustomFyQuotes(env);
    const filtered = existing.filter(q => q && q.id !== targetId);
    await env.TSA_KV.put('config:fang_yuan_quotes', JSON.stringify(filtered));
    return json({ ok: true, custom_quotes: filtered, total_count: filtered.length });
  }

  if (action === 'clear_fang_yuan_quotes') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    await env.TSA_KV.put('config:fang_yuan_quotes', JSON.stringify([]));
    return json({ ok: true, custom_quotes: [], total_count: 0 });
  }

  if (action === 'list') {
    const keys = await listAllKeys(env.TSA_KV, 'auth:user:');
    const raws = await Promise.all(keys.map(k => env.TSA_KV.get(k.name)));
    const callerIsSuper = isSuper(auth.user);
    const users = [];
    for (const raw of raws) {
      if (!raw) continue;
      const u = JSON.parse(raw);
      users.push({
        email: u.email,
        name: u.name,
        role: u.role,
        status: u.status,
        realm_name: u.realm_name,
        custom_realm: u.custom_realm || false,
        qi_exp: u.qi_exp || 0,
        spirit_stones: u.spirit_stones || 0,
        exam_limit: u.exam_limit,
        unlocked_count: (u.unlocked_exams || []).length,
        mistakes_count: (u.mistakes || []).length,
        cloak_immune: isSuper(u) ? true : (u.cloak_immune === true),
        ...(callerIsSuper ? { completed_exam_ids: extractCompletedExamIds(u) } : {}),
        created_at: u.created_at
      });
    }
    users.sort((a, b) => (b.created_at || 0) - (a.created_at || 0));
    return json({ ok: true, users });
  }

  if (action === 'set_cloak_immune') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const email = String(body.email || '').trim().toLowerCase();
    if (!email) return json({ ok: false, reason: 'bad-input' }, 400);
    const key = 'auth:user:' + email;
    const raw = await env.TSA_KV.get(key);
    if (!raw) return json({ ok: false, reason: 'not-found' }, 404);
    const u = JSON.parse(raw);
    if (isSuper(u)) return json({ ok: false, reason: 'cannot-modify-super', message: 'Chưởng Môn mặc định luôn nắm giữ Lệnh Bài Tối Cao!' }, 400);
    const immune = body.cloak_immune === true || body.cloak_immune === 'true';
    u.cloak_immune = immune;
    await env.TSA_KV.put(key, JSON.stringify(u));
    return json({
      ok: true,
      email,
      cloak_immune: immune,
      message: immune
        ? `Đã ban Lệnh Bài Thông Hành cho ${u.name || email}!`
        : `Đã thu hồi Lệnh Bài Thông Hành của ${u.name || email}!`
    });
  }

  if (action === 'revoke_all_cloak_immune') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const keys = await listAllKeys(env.TSA_KV, 'auth:user:');
    let revokedCount = 0;
    for (let i = 0; i < keys.length; i += 20) {
      const chunk = keys.slice(i, i + 20);
      const raws = await Promise.all(chunk.map(k => env.TSA_KV.get(k.name)));
      const updates = [];
      for (let j = 0; j < chunk.length; j++) {
        if (!raws[j]) continue;
        let u;
        try { u = JSON.parse(raws[j]); } catch { continue; }
        if (!isSuper(u) && u.cloak_immune === true) {
          u.cloak_immune = false;
          revokedCount++;
          updates.push(env.TSA_KV.put(chunk[j].name, JSON.stringify(u)));
        }
      }
      if (updates.length) await Promise.all(updates);
    }
    return json({
      ok: true,
      revoked_count: revokedCount,
      message: revokedCount > 0
        ? `Đã thu hồi Lệnh Bài Thông Hành của toàn bộ ${revokedCount} đệ tử!`
        : 'Hiện không có đệ tử nào đang giữ Lệnh Bài!'
    });
  }

  if (action === 'set_status') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const email = String(body.email || '').trim().toLowerCase(); const status = String(body.status || '');
    if (!email || !['pending', 'approved', 'revoked'].includes(status)) return json({ ok: false, reason: 'bad-input' }, 400);
    const key = 'auth:user:' + email; const raw = await env.TSA_KV.get(key); if (!raw) return json({ ok: false, reason: 'not-found' }, 404);
    const u = JSON.parse(raw); if (u.role === 'super_admin') return json({ ok: false, reason: 'cannot-modify-super' }, 403);
    u.status = status; await env.TSA_KV.put(key, JSON.stringify(u));
    if (status === 'revoked' || status === 'pending') await killSessionsByEmail(env, email);
    return json({ ok: true, status });
  }

  if (action === 'set_role') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const email = String(body.email || '').trim().toLowerCase(); const role = String(body.role || '');
    if (!email || !['user', 'admin'].includes(role)) return json({ ok: false, reason: 'bad-input' }, 400);
    const key = 'auth:user:' + email; const raw = await env.TSA_KV.get(key); if (!raw) return json({ ok: false, reason: 'not-found' }, 404);
    const u = JSON.parse(raw); if (u.role === 'super_admin') return json({ ok: false, reason: 'cannot-demote-super' }, 400);
    u.role = role; if (role === 'admin' && u.status !== 'approved') u.status = 'approved'; await env.TSA_KV.put(key, JSON.stringify(u)); return json({ ok: true });
  }

  if (action === 'reset_password') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const email = String(body.email || '').trim().toLowerCase();
    const newPass = String(body.new_password || '');
    if (!email) return json({ ok: false, reason: 'bad-input' }, 400);
    if (!validPw(newPass)) return json({ ok: false, reason: 'bad-password' }, 400);
    const key = 'auth:user:' + email;
    const raw = await env.TSA_KV.get(key);
    if (!raw) return json({ ok: false, reason: 'not-found' }, 404);
    const u = JSON.parse(raw);
    if (u.role === 'super_admin') return json({ ok: false, reason: 'cannot-modify-super' }, 403);
    const newSalt = randomHex(16);
    u.salt = newSalt;
    u.hash = await hashPw(newPass, newSalt);
    u.password_changed_at = Date.now();
    await env.TSA_KV.put(key, JSON.stringify(u));
    await killSessionsByEmail(env, email);
    return json({ ok: true, message: 'Đã đặt lại mật khẩu cho đệ tử!' });
  }

  if (action === 'delete') {
    if (!isSuper(auth.user)) return json({ ok: false, reason: 'super-only' }, 403);
    const email = String(body.email || '').trim().toLowerCase(); if (!email) return json({ ok: false, reason: 'bad-input' }, 400);
    const superEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
    if (superEmail && email === superEmail) return json({ ok: false, reason: 'cannot-delete-super' }, 400);
    const raw = await env.TSA_KV.get('auth:user:' + email);
    let targetUser = null;
    if (raw) {
      targetUser = JSON.parse(raw);
      if (targetUser.role === 'super_admin') return json({ ok: false, reason: 'cannot-delete-super' }, 400);
    }
    await env.TSA_KV.delete('auth:user:' + email);
    await killSessionsByEmail(env, email);
    try {
      const subs = await env.TSA_KV.get('submissions', { type: 'json' });
      if (Array.isArray(subs)) {
        const filtered = subs.filter(s => !(s.email === email || (!s.email && targetUser && (s.username === targetUser.name || s.username === email))));
        if (filtered.length !== subs.length) await env.TSA_KV.put('submissions', JSON.stringify(filtered));
      }
    } catch {}
    return json({ ok: true });
  }

  return json({ ok: false, reason: 'unknown-action' }, 400);
}

export async function onRequestGet(ctx) { return handleRequest(ctx, true); }
export async function onRequestPost(ctx) { return handleRequest(ctx, false); }
export async function onRequestOptions() { return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } }); }
