// language: JavaScript, file: functions/_middleware.js
const SHELL_HTML = `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Đại Đạo Chi Thượng — Sơn Môn</title>
<link href="https://fonts.googleapis.com/css2?family=Be+Vietnam+Pro:wght@400;600;800&family=Cormorant+Garamond:wght@700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0} html,body{height:100%}
body{font-family:'Be Vietnam Pro',sans-serif;background:#050811;color:#e2e8f0;display:flex;align-items:center;justify-content:center;min-height:100vh;background-image:radial-gradient(circle at 20% 10%,rgba(245,158,11,.08),transparent 60%)}
.card{background:rgba(15,23,42,.9);border:1px solid rgba(245,158,11,.2);border-radius:24px;padding:40px 32px;width:100%;max-width:420px}
.title{font-family:'Cormorant Garamond',serif;font-size:26px;color:#fde68a;text-align:center;margin-bottom:20px;font-weight:800}
.tab{width:100%;padding:10px;background:transparent;color:#94a3b8;border:0;font-weight:600;cursor:pointer;border-radius:8px}
.tab.active{background:linear-gradient(135deg,#fbbf24,#d97706);color:#0a0f1a}
.field{margin-bottom:14px} label{display:block;font-size:12px;color:#94a3b8;margin-bottom:6px}
input{width:100%;padding:12px;background:#0a0f1a;border:1px solid #1e293b;border-radius:10px;color:#fff;outline:none}
input:focus{border-color:#f59e0b}
button[type=submit]{width:100%;padding:14px;background:linear-gradient(135deg,#fbbf24,#d97706);color:#0a0f1a;font-weight:800;border:0;border-radius:10px;margin-top:10px;cursor:pointer}
.err{display:none;font-size:12px;margin-top:10px;text-align:center;line-height:1.5}
</style>
</head>
<body>
<div class="card">
  <div style="text-align:center; margin-bottom:12px;">
  <img src="https://i.ibb.co/qLFHMS5Y/H-c-gi-m-t-gi-a-m-y-n-i-Photoroom.png" style="width: 70px; height: 70px; object-fit: contain; margin: 0 auto;" />
</div>
<div class="title" style="margin-top:0;">Đại Đạo Chi Thượng</div>
  <div style="display:flex;gap:4px;background:#0a0f1a;border-radius:10px;padding:4px;margin-bottom:20px">
    <button class="tab active" id="tabLogin" onclick="setMode('login')">Đăng Nhập</button>
    <button class="tab" id="tabRegister" onclick="setMode('register')">Đăng Ký</button>
  </div>
  <form id="form">
    <div class="field" id="nameField" style="display:none"><label>Đạo Hiệu</label><input id="name" type="text"></div>
    <div class="field"><label>Linh Thư</label><input id="email" type="email" required></div>
    <div class="field"><label>Mật Khẩu</label><input id="password" type="password" required minlength="6"></div>
    <button type="submit" id="submitBtn">Khai Mở Linh Mạch</button>
  </form>
  <div class="err" id="err"></div>
</div>
<script>
document.addEventListener('contextmenu', function(e) { e.preventDefault(); e.stopPropagation(); }, true);
document.addEventListener('keydown', function(e) {
  var k = e.key ? e.key.toUpperCase() : '';
  if (k === 'F12' || e.keyCode === 123 ||
      (e.ctrlKey && e.shiftKey && ['I','J','C','K','M'].indexOf(k) !== -1) ||
      (e.metaKey && e.altKey && ['I','J','C','K','U'].indexOf(k) !== -1) ||
      ((e.ctrlKey || e.metaKey) && ['U','S','P'].indexOf(k) !== -1)) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);
let mode = 'login';
const MSG = {
  'bad-credentials': 'Sai email hoặc mật khẩu!',
  'pending-approval': 'Tài khoản đang chờ Chưởng Môn phê duyệt!',
  'revoked': 'Tài khoản đã bị thu hồi quyền truy cập!',
  'rate-limit': 'Quá nhiều lần thử. Vui lòng đợi 10 phút.',
  'bad-email': 'Email không hợp lệ!',
  'bad-password': 'Mật khẩu phải có ít nhất 6 ký tự!',
  'email-exists': 'Email đã được đăng ký!',
  'bad-json': 'Dữ liệu không hợp lệ!',
  'bad-input': 'Thông tin không hợp lệ!',
  'cloak-locked': 'Hộ Sơn Đại Trận đang khai mở bế quan! Chỉ đệ tử nắm giữ Lệnh Bài Thông Hành mới được tiến vào.',
  'server-config': 'Lỗi máy chủ, vui lòng thử lại sau!'
};
function setMode(m) {
  mode = m;
  document.getElementById('tabLogin').classList.toggle('active', m === 'login');
  document.getElementById('tabRegister').classList.toggle('active', m === 'register');
  document.getElementById('nameField').style.display = m === 'login' ? 'none' : 'block';
  document.getElementById('err').style.display = 'none';
}
document.getElementById('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const name = document.getElementById('name').value.trim();
  const btn = document.getElementById('submitBtn');
  const errEl = document.getElementById('err');
  btn.disabled = true; btn.textContent = 'Đang xử lý...';
  errEl.style.display = 'none';
  try {
    const res = await fetch('/api/auth', {
      method: 'POST', headers: {'Content-Type':'application/json'},
      body: JSON.stringify({ action: mode, email, password, name })
    });
    const data = await res.json();
    if (data.ok) {
      if (mode === 'register' && data.status === 'pending') {
        errEl.style.display = 'block';
        errEl.style.color = '#86efac';
        errEl.textContent = 'Đăng ký thành công! Vui lòng chờ Chưởng Môn phê duyệt.';
        btn.disabled = false; btn.textContent = 'Đăng Ký';
        return;
      }
      location.href = '/';
    } else {
      errEl.style.display = 'block';
      errEl.style.color = '#fca5a5';
      errEl.textContent = MSG[data.reason] || data.message || data.reason || 'Lỗi không xác định';
    }
  } catch (err) {
    errEl.style.display = 'block';
    errEl.style.color = '#fca5a5';
    errEl.textContent = 'Lỗi kết nối máy chủ!';
  }
  finally { btn.disabled = false; btn.textContent = mode === 'login' ? 'Khai Mở Linh Mạch' : 'Đăng Ký'; }
});
</script>
</body>
</html>`;

async function resolveValidUser(request, env) {
  const cookie = request.headers.get('Cookie') || '';
  const m = cookie.match(/(?:^|;\s*)tsa_session=([^;]+)/);
  const token = m ? m[1] : null;
  if (!token || !env.TSA_KV) return null;
  try {
    const raw = await env.TSA_KV.get('auth:session:' + token);
    if (!raw) return null;
    const sess = JSON.parse(raw);
    if (!sess || sess.exp <= Date.now()) return null;
    const u = await env.TSA_KV.get('auth:user:' + sess.email);
    if (!u) return null;
    const validUser = JSON.parse(u);
    const sessCreated = sess.created_at || (sess.exp - 60 * 60 * 24 * 7 * 1000);
    const stale = validUser.password_changed_at && sessCreated < validUser.password_changed_at;
    if (validUser.status === 'pending' || validUser.status === 'revoked' || stale) return null;
    return validUser;
  } catch (e) {
    return null;
  }
}

function isCloakImmuneUser(u) {
  if (!u) return false;
  if (u.role === 'super_admin' || u.role === 'superadmin') return true;
  return u.status === 'approved' && u.cloak_immune === true;
}

export async function onRequest(context) {
  const { request, env, next } = context;
  const url = new URL(request.url);
  const path = url.pathname;

  const isApi = path.startsWith('/api/');
  const isStaticAsset = path.startsWith('/static/') ||
    /\.(?:js|css|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|map)$/i.test(path);

  let cloakActive = false;
  if (env.TSA_KV) {
    try {
      cloakActive = (await env.TSA_KV.get('cloak_mode')) === 'clock';
    } catch (e) {}
  }

  // 1. Khi Cloak Mode BẬT: Khóa toàn bộ HTML, tài nguyên tĩnh (.js/.css) và API đối với người không miễn nhiễm
  if (cloakActive) {
    const validUser = await resolveValidUser(request, env);
    if (!isCloakImmuneUser(validUser)) {
      if (path === '/api/auth' && (request.method === 'POST' || request.method === 'OPTIONS')) {
        return next();
      }
      if (path === '/') {
        const secret = (env.CLOAK_SECRET || '').trim();
        const keyParam = url.searchParams.get('key');
        if (secret && keyParam && keyParam === secret) {
          return new Response(SHELL_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
        }
        const gateParam = (url.searchParams.get('gate') || '').trim();
        if (gateParam && env.TSA_KV) {
          try {
            const rawGate = await env.TSA_KV.get('config:cloak_gate');
            if (rawGate) {
              const gateCfg = JSON.parse(rawGate);
              if (gateCfg && gateCfg.enabled === true && gateCfg.token && gateParam === gateCfg.token) {
                return new Response(SHELL_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
              }
            }
          } catch (e) {}
        }
      }
      return new Response('Not Found', { status: 404 });
    }

    if (isApi || isStaticAsset) return next();

    let decodedPath = path;
    try { decodedPath = decodeURIComponent(path); } catch {}
    if (decodedPath.toLowerCase().includes('cung-dien') && validUser.role !== 'admin' && validUser.role !== 'super_admin' && validUser.role !== 'superadmin') {
      return Response.redirect(url.origin, 302);
    }
    return next();
  }

  // 2. Chế độ bình thường (Cloak TẮT)
  if (isApi || isStaticAsset) return next();

  const isHtmlPage = path === '/' || path.endsWith('.html') || !path.includes('.');
  if (isHtmlPage) {
    if (!env.TSA_KV) return next();

    const validUser = await resolveValidUser(request, env);
    if (!validUser) {
      if (path === '/' || path === '/index.html') {
        return new Response(SHELL_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      } else {
        return Response.redirect(url.origin, 302);
      }
    }

    let decodedPath = path;
    try { decodedPath = decodeURIComponent(path); } catch {}
    if (decodedPath.toLowerCase().includes('cung-dien') && validUser.role !== 'admin' && validUser.role !== 'super_admin' && validUser.role !== 'superadmin') {
      return Response.redirect(url.origin, 302);
    }
  }

  return next();
}
