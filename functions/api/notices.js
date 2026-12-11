// language: JavaScript, file: functions/api/notices.js
const SESSION_TTL = 60 * 60 * 24 * 7;
function json(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }); }
function getCookie(req) { const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)tsa_session=([^;]+)/); return m ? m[1] : null; }
async function authOf(req, env) {
  const token = getCookie(req); if (!token) return null;
  const raw = await env.TSA_KV.get('auth:session:' + token); if (!raw) return null;
  const sess = JSON.parse(raw); if (sess.exp < Date.now()) return null;
  const ur = await env.TSA_KV.get('auth:user:' + sess.email); if (!ur) return null;
  const user = JSON.parse(ur);
  const sessCreated = sess.created_at || (sess.exp - SESSION_TTL * 1000);
  if (user.status === 'pending' || user.status === 'revoked') return null;
  if (user.password_changed_at && sessCreated < user.password_changed_at) return null;
  return { session: sess, user };
}
function isAdmin(u) { return u && (u.role === 'admin' || u.role === 'super_admin'); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }

const DEFAULT_EVENT_BANNER = {
  enabled: false,
  badge: 'ĐẶC QUYỀN TÔNG MÔN',
  title: 'Giữ chuỗi 30 ngày tu luyện liên tiếp nhận thưởng Linh Thạch!',
  date_tag: 'Sự kiện mùa thi',
  cta_label: 'Vạn Tinh Các',
  cta_url: '/van-tinh-cac.html',
  updated_at: 0
};

async function loadEventBanner(env) {
  try {
    const raw = await env.TSA_KV.get('config:event_banner');
    if (!raw) return { ...DEFAULT_EVENT_BANNER };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_EVENT_BANNER };
    return {
      enabled: parsed.enabled === true || parsed.enabled === 'true',
      badge: String(parsed.badge || DEFAULT_EVENT_BANNER.badge).trim().slice(0, 48),
      title: String(parsed.title || DEFAULT_EVENT_BANNER.title).trim().slice(0, 200),
      date_tag: String(parsed.date_tag ?? '').trim().slice(0, 48),
      cta_label: String(parsed.cta_label ?? '').trim().slice(0, 40),
      cta_url: String(parsed.cta_url ?? '').trim().slice(0, 200),
      updated_at: Number(parsed.updated_at) || 0
    };
  } catch {
    return { ...DEFAULT_EVENT_BANNER };
  }
}

export async function onRequestGet({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, notices: [], event_banner: DEFAULT_EVENT_BANNER });
  const auth = await authOf(request, env); if (!auth) return json({ ok: false, reason: 'no-session' }, 401);

  const [idxRaw, event_banner] = await Promise.all([
    env.TSA_KV.get('index:notices'),
    loadEventBanner(env)
  ]);

  if (idxRaw) {
    try {
      const parsed = JSON.parse(idxRaw);
      return json({ ...parsed, ok: true, event_banner });
    } catch {}
  }

  const list = await env.TSA_KV.list({ prefix: 'notice:' });
  const raws = await Promise.all(list.keys.map(k => env.TSA_KV.get(k.name)));
  const notices = [];
  for (const r of raws) if (r) notices.push(JSON.parse(r));
  notices.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.created_at || 0) - (a.created_at || 0));
  const payload = { ok: true, notices };
  await env.TSA_KV.put('index:notices', JSON.stringify(payload));
  return json({ ...payload, event_banner });
}

export async function onRequestPost({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env); if (!auth || !isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);
  let body; try { body = await request.json(); } catch { return json({ ok: false, reason: 'bad-json' }, 400); }
  const action = body.action;

  if (action === 'set_event_banner') {
    const ctaRaw = String(body.cta_url ?? '').trim().slice(0, 200);
    const safeUrl = (!ctaRaw || ctaRaw.startsWith('/') || ctaRaw.startsWith('https://')) ? ctaRaw : '/van-tinh-cac.html';
    const nextBanner = {
      enabled: body.enabled === true || body.enabled === 'true',
      badge: String(body.badge || DEFAULT_EVENT_BANNER.badge).trim().slice(0, 48),
      title: String(body.title || DEFAULT_EVENT_BANNER.title).trim().slice(0, 200),
      date_tag: String(body.date_tag ?? '').trim().slice(0, 48),
      cta_label: String(body.cta_label ?? '').trim().slice(0, 40),
      cta_url: safeUrl,
      updated_at: Date.now()
    };
    await env.TSA_KV.put('config:event_banner', JSON.stringify(nextBanner));
    return json({ ok: true, event_banner: nextBanner, message: 'Đã cập nhật Banner Sự Kiện!' });
  }

  if (action === 'create') {
    const title = String(body.title || '').trim().slice(0, 128);
    const content = String(body.content || '').trim().slice(0, 4000);
    const pinned = !!body.pinned;
    if (!title || !content) return json({ ok: false, reason: 'bad-input' }, 400);
    const id = uid();
    const notice = { id, title, content, pinned, created_at: Date.now(), author: auth.user.email };
    await env.TSA_KV.put('notice:' + id, JSON.stringify(notice));
    await rebuildIndex(env);
    return json({ ok: true, id });
  }

  if (action === 'update') {
    const id = String(body.id || ''); if (!id) return json({ ok: false, reason: 'bad-id' }, 400);
    const key = 'notice:' + id;
    const raw = await env.TSA_KV.get(key); if (!raw) return json({ ok: false, reason: 'not-found' }, 404);
    const n = JSON.parse(raw);
    if (body.title !== undefined) n.title = String(body.title).trim().slice(0, 128);
    if (body.content !== undefined) n.content = String(body.content).trim().slice(0, 4000);
    if (body.pinned !== undefined) n.pinned = !!body.pinned;
    n.updated_at = Date.now();
    await env.TSA_KV.put(key, JSON.stringify(n));
    await rebuildIndex(env);
    return json({ ok: true });
  }

  if (action === 'delete') {
    const id = String(body.id || ''); if (!id) return json({ ok: false, reason: 'bad-id' }, 400);
    await env.TSA_KV.delete('notice:' + id);
    await rebuildIndex(env);
    return json({ ok: true });
  }

  return json({ ok: false, reason: 'unknown-action' }, 400);
}

async function rebuildIndex(env) {
  const list = await env.TSA_KV.list({ prefix: 'notice:' });
  const raws = await Promise.all(list.keys.map(k => env.TSA_KV.get(k.name)));
  const notices = [];
  for (const r of raws) if (r) notices.push(JSON.parse(r));
  notices.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || (b.created_at || 0) - (a.created_at || 0));
  await env.TSA_KV.put('index:notices', JSON.stringify({ ok: true, notices }));
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
}
