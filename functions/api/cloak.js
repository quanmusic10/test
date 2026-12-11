// language: JavaScript, file: functions/api/cloak.js
const SESSION_TTL = 60 * 60 * 24 * 7;
function json(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }); }
function toHex(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function randomHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return toHex(a); }
function getCookie(req) { const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)tsa_session=([^;]+)/); return m ? m[1] : null; }
function isSuper(u) { return !!(u && (u.role === 'super_admin' || u.role === 'superadmin')); }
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

async function loadGateConfig(env) {
  let gate = { enabled: false, token: '', updated_at: 0 };
  try {
    const raw = await env.TSA_KV.get('config:cloak_gate');
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        gate = {
          enabled: parsed.enabled === true,
          token: typeof parsed.token === 'string' ? parsed.token.trim() : '',
          updated_at: Number(parsed.updated_at) || 0
        };
      }
    }
  } catch {}
  return gate;
}

export async function onRequestGet({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env);
  if (!auth) return json({ ok: false, reason: 'no-session' }, 401);
  if (!isSuper(auth.user)) return json({ ok: false, reason: 'Chỉ Chưởng Môn mới có quyền xem trạng thái Hộ Sơn Đại Trận!' }, 403);

  const [rawMode, gate] = await Promise.all([
    env.TSA_KV.get('cloak_mode'),
    loadGateConfig(env)
  ]);
  const mode = rawMode === 'clock' ? 'clock' : 'normal';
  const hasSecret = !!(env.CLOAK_SECRET || '').trim();
  return json({ ok: true, mode, has_secret: hasSecret, gate });
}

export async function onRequestPost({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  
  const auth = await authOf(request, env);
  if (!auth) return json({ ok: false, reason: 'no-session' }, 401);
  if (!isSuper(auth.user)) return json({ ok: false, reason: 'Chỉ Chưởng Môn mới có quyền điều khiển Hộ Sơn Đại Trận!' }, 403);

  try {
    const body = await request.json();
    const action = body.action || 'set_mode';

    if (action === 'rotate_gate') {
      const nextGate = {
        enabled: true,
        token: randomHex(12),
        updated_at: Date.now()
      };
      await env.TSA_KV.put('config:cloak_gate', JSON.stringify(nextGate));
      return json({ ok: true, gate: nextGate, message: 'Đã khắc Phù Lục Mật Đạo mới (đường dẫn cũ đã vô hiệu hóa)!' });
    }

    if (action === 'toggle_gate') {
      const current = await loadGateConfig(env);
      const wantEnable = body.enabled === true || body.enabled === 'true';
      const nextGate = {
        enabled: wantEnable,
        token: (wantEnable && !current.token) ? randomHex(12) : current.token,
        updated_at: Date.now()
      };
      await env.TSA_KV.put('config:cloak_gate', JSON.stringify(nextGate));
      return json({
        ok: true,
        gate: nextGate,
        message: wantEnable ? 'Đã khai mở Mật Đạo Sơn Môn cho đệ tử giữ Lệnh Bài!' : 'Đã phong ấn Mật Đạo Sơn Môn!'
      });
    }

    const secret = (env.CLOAK_SECRET || '').trim();
    if (!secret) return json({ ok: false, reason: 'Mật Ấn Đại Trận (CLOAK_SECRET) chưa được cấu hình!' }, 500);
    if (body.key !== secret) return json({ ok: false, reason: 'Sai Mật Ấn Hộ Sơn Đại Trận!' }, 403); 
    
    const nextMode = body.mode === 'clock' ? 'clock' : 'normal';
    if (nextMode === 'clock') await env.TSA_KV.put('cloak_mode', 'clock'); 
    else await env.TSA_KV.delete('cloak_mode');
    
    return json({ ok: true, mode: nextMode });
  } catch (e) { return json({ ok: false, reason: 'bad-json' }, 400); }
}

export async function onRequestOptions() { 
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } }); 
}
