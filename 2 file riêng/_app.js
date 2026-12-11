// file: _app.js
const MUC_THAN_KY_REALMS = [
  { level: 1,  name: 'Phàm Nhân Nhập Đạo', minExp: 0,     icon: 'fa-seedling',     color: '#64748b', glow: 'rgba(100,116,139,0.2)' },
  { level: 2,  name: 'Linh Thai Cảnh',     minExp: 4000,  icon: 'fa-spa',          color: '#0284c7', glow: 'rgba(2,132,199,0.2)' },
  { level: 3,  name: 'Ngũ Diệu Cảnh',      minExp: 8000,  icon: 'fa-star-of-life', color: '#059669', glow: 'rgba(5,150,105,0.2)' },
  { level: 4,  name: 'Lục Hợp Cảnh',       minExp: 12000, icon: 'fa-compass',      color: '#10b981', glow: 'rgba(16,185,129,0.25)' },
  { level: 5,  name: 'Thất Tinh Cảnh',     minExp: 16000, icon: 'fa-moon',         color: '#7c3aed', glow: 'rgba(124,58,237,0.25)' },
  { level: 6,  name: 'Thiên Nhân Cảnh',    minExp: 20000, icon: 'fa-cloud-sun',    color: '#9333ea', glow: 'rgba(147,51,234,0.25)' },
  { level: 7,  name: 'Sinh Tử Cảnh',       minExp: 24000, icon: 'fa-yin-yang',     color: '#db2777', glow: 'rgba(219,39,119,0.25)' },
  { level: 8,  name: 'Thần Kiều Cảnh',     minExp: 28000, icon: 'fa-archway',      color: '#ea580c', glow: 'rgba(234,88,12,0.25)' },
  { level: 9,  name: 'Chân Thần Thiên Cung',minExp: 32000, icon: 'fa-gopuram',      color: '#d97706', glow: 'rgba(217,119,6,0.25)' },
  { level: 10, name: 'Dao Đài Cảnh',       minExp: 36000, icon: 'fa-gem',          color: '#b45309', glow: 'rgba(180,83,9,0.25)' },
  { level: 11, name: 'Trảm Thần Đài',      minExp: 40000, icon: 'fa-khanda',       color: '#dc2626', glow: 'rgba(220,38,38,0.25)' },
  { level: 12, name: 'Ngọc Kinh Cảnh',     minExp: 44000, icon: 'fa-crown',        color: '#b91c1c', glow: 'rgba(185,28,28,0.3)' },
  { level: 13, name: 'Lăng Tiêu Cảnh',     minExp: 48000, icon: 'fa-dragon',       color: '#991b1b', glow: 'rgba(153,27,27,0.3)' },
  { level: 14, name: 'Đế Tọa Cảnh',        minExp: 52000, icon: 'fa-chess-king',   color: '#7f1d1d', glow: 'rgba(127,29,29,0.35)' },
  { level: 15, name: 'Đại Đạo Chi Thượng', minExp: 56000, icon: 'fa-sun',          color: '#b91c1c', glow: 'rgba(185,28,28,0.4)' }
];

window.currentUser = null;

function getRealmInfo(exp = 0) {
  const numExp = Math.max(0, Number(exp) || 0);
  let current = MUC_THAN_KY_REALMS[0];
  let next = MUC_THAN_KY_REALMS[1] || null;
  let currentIdx = 0;
  for (let i = 0; i < MUC_THAN_KY_REALMS.length; i++) {
    if (numExp >= MUC_THAN_KY_REALMS[i].minExp) {
      current = MUC_THAN_KY_REALMS[i];
      currentIdx = i;
      next = MUC_THAN_KY_REALMS[i + 1] || null;
    } else break;
  }
  let progress = 100, expInCurrent = numExp - current.minExp, expNeededForNext = 0;
  if (next) {
    expNeededForNext = next.minExp - current.minExp;
    progress = Math.min(100, Math.max(0, Math.round((expInCurrent / expNeededForNext) * 100)));
  }
  return {
    ...current, index: currentIdx, exp: numExp, nextRealm: next ? next.name : 'Đỉnh Phong Chí Tôn',
    nextMinExp: next ? next.minExp : numExp, remainExp: next ? Math.max(0, next.minExp - numExp) : 0, progress
  };
}

const _AUTO_REALM_NAMES = new Set([...MUC_THAN_KY_REALMS.map(r => r.name), 'Luyện Khí Kỳ']);

function getUserDisplayRealm(user) {
  if (!user) return MUC_THAN_KY_REALMS[0].name;
  if (typeof user.custom_realm === 'string') {
    const cr = user.custom_realm.trim();
    if (cr && cr !== 'true' && cr !== 'false') return cr;
  }
  const rn = typeof user.realm_name === 'string' ? user.realm_name.trim() : '';
  const isValidCustomStr = rn && rn !== 'true' && rn !== 'false';
  if (user.custom_realm === true && isValidCustomStr) {
    return rn;
  }
  if (user.role === 'super_admin' && user.custom_realm !== false && isValidCustomStr && !_AUTO_REALM_NAMES.has(rn)) {
    return rn;
  }
  return getRealmInfo(user.qi_exp ?? user.exp ?? 0).name;
}

function renderRealmTrack(exp = 0, opts = {}) {
  const { compact = false } = opts;
  const info = getRealmInfo(exp);
  const nodes = MUC_THAN_KY_REALMS.map((r, i) => {
    const state = i < info.index ? 'reached' : i === info.index ? 'current' : 'locked';
    const connector = i > 0 ? `<div class="dao-connector ${i <= info.index ? 'reached' : ''}"></div>` : '';
    return `${connector}<div class="dao-node ${state}" title="${r.name}"><i class="fa-solid ${r.icon}"></i></div>`;
  }).join('');
  return `<div class="dao-track ${compact ? 'dao-track-mini' : ''}">${nodes}</div>`;
}

// FIX: Thêm timeout + signal cho fetch
async function api(endpoint, payload = {}, options = {}) {
  let url = endpoint;
  const method = (options.method || 'POST').toUpperCase();
  const timeoutMs = options.timeout || 15000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const fetchOpts = { 
    method, 
    credentials: 'include', 
    headers: { ...(options.headers || {}) },
    signal: controller.signal
  };

  if (method !== 'GET' && method !== 'HEAD') {
    fetchOpts.headers['Content-Type'] = 'application/json';
    fetchOpts.body = JSON.stringify(payload);
    if (options.keepalive && fetchOpts.body.length < 60000) {
      fetchOpts.keepalive = true;
    }
  } else {
    const params = new URLSearchParams();
    Object.entries(payload).forEach(([k, v]) => { if (v !== undefined && v !== null) params.append(k, v); });
    const qs = params.toString();
    if (qs) url += (url.includes('?') ? '&' : '?') + qs;
  }

  let res;
  try {
    res = await fetch(url, fetchOpts);
  } catch (err) {
    clearTimeout(timer);
    if (err.name === 'AbortError') {
      const e = new Error('timeout');
      e.isTimeout = true;
      throw e;
    }
    throw err;
  }
  clearTimeout(timer);

  const ct = res.headers.get('content-type') || '';
  let data = null;
  if (ct.includes('application/json')) data = await res.json();
  else { const text = await res.text(); try { data = JSON.parse(text); } catch { data = { ok: res.ok, message: text }; } }

  if (!res.ok && data && (data.error || data.reason)) {
    throw new Error(data.error || data.reason || `Lỗi HTTP ${res.status}`);
  }
  return data;
}

function toast(message, type = 'info', title = '') {
  let container = document.getElementById('dao-toast-container');
  if (!container) { container = document.createElement('div'); container.id = 'dao-toast-container'; document.body.appendChild(container); }
  const meta = {
    success: { icon: 'fa-circle-check text-emerald-600', defaultTitle: 'Đạo Âm Báo Hỷ', cls: 'toast-success' },
    error:   { icon: 'fa-triangle-exclamation text-red-600', defaultTitle: 'Tâm Ma Quấy Nhiễu', cls: 'toast-error' },
    warning: { icon: 'fa-bolt text-amber-600', defaultTitle: 'Thiên Cơ Cảnh Báo', cls: 'toast-warning' },
    info:    { icon: 'fa-scroll text-[var(--primary)]', defaultTitle: 'Pháp Chỉ Truyền Âm', cls: 'toast-info' }
  }[type] || { icon: 'fa-scroll text-[var(--primary)]', defaultTitle: 'Thông Báo', cls: 'toast-info' };

  const el = document.createElement('div');
  el.className = `dao-toast ${meta.cls}`;
  el.innerHTML = `<i class="fa-solid ${meta.icon} text-lg mt-0.5"></i><div class="flex-1 min-w-0"><div class="font-bold text-sm text-[var(--text-main)]">${escapeHtml(title || meta.defaultTitle)}</div><div class="text-xs text-[var(--text-muted)] mt-0.5 break-words">${escapeHtml(message)}</div></div><button class="text-gray-400 hover:text-gray-700 ml-2" onclick="this.parentElement.remove()"><i class="fa-solid fa-xmark"></i></button>`;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateX(30px)'; el.style.transition = 'all 0.25s ease'; setTimeout(() => el.remove(), 260); }, 4000);
}

// FIX: Phân biệt lỗi auth vs lỗi mạng — không đá ra login khi mất mạng
async function checkAuth(requireAdmin = false) {
  let res;
  try {
    res = await api('/api/auth', { action: 'me' });
  } catch (err) {
    const msg = String(err?.message || '');
    const isAuthError = ['expired', 'no-session', 'blocked', 'not-approved', 'user-gone'].some(k => msg.includes(k));
    if (isAuthError) {
      window.location.href = '/';
      return null;
    }
    if (err.isTimeout) {
      toast('Máy chủ phản hồi chậm. Vui lòng tải lại trang.', 'warning');
    } else {
      toast('Không kết nối được máy chủ. Vui lòng tải lại trang.', 'error');
    }
    return null;
  }

  const user = res?.user || res?.data || (res?.email ? res : null);
  if (!user || !user.email) { window.location.href = '/'; return null; }

  const expVal = Number(user.qi_exp ?? user.exp ?? 0);
  user.exp = expVal;
  user.qi_exp = expVal;
  user.name = user.name || user.username || user.email.split('@')[0];
  user.spiritStones = Number(user.spirit_stones ?? user.spiritStones ?? 0);
  if (res?.fang_yuan) user.fang_yuan = res.fang_yuan;
  if (res?.fang_yuan_config) user.fang_yuan_config = res.fang_yuan_config;
  if (Array.isArray(res?.fang_yuan_custom_quotes)) user.fang_yuan_custom_quotes = res.fang_yuan_custom_quotes;
  if (res?.theme_prefs) user.theme_prefs = res.theme_prefs;

  window.currentUser = user;
  if (typeof window._syncDaoThemeFromUser === 'function') window._syncDaoThemeFromUser(user);
  if (typeof window._syncFangYuanFromAuth === 'function') window._syncFangYuanFromAuth(user);
  if (typeof window._checkPendingRealmBreakthrough === 'function') window._checkPendingRealmBreakthrough(user);

  if (requireAdmin && user.role !== 'admin' && user.role !== 'super_admin' && user.role !== 'superadmin') {
    toast('Cấm Địa Tông Môn! Chỉ Chưởng Môn mới được bước vào.', 'error');
    setTimeout(() => { window.location.href = '/'; }, 1200);
    return null;
  }
  return user;
}

async function logoutDao() {
  try { await api('/api/auth', { action: 'logout' }); } catch (e) {}
  document.cookie = 'tsa_session=; Max-Age=0; path=/';
  window.location.href = '/';
}

function getFrameClass(frameStr) {
  if (!frameStr) return '';
  return `frame-${frameStr}`;
}

const VALID_NAME_FX = new Set(['neon', 'jade', 'frost', 'fire', 'void', 'blood', 'prism', 'gold']);
function getNameFxClass(fxStr) {
  const k = String(fxStr || '').trim().toLowerCase();
  return VALID_NAME_FX.has(k) ? `dao-name-fx-${k}` : '';
}

function renderStyledUserName(nameStr, fxStr, extraCls = '') {
  const safe = escapeHtml(nameStr || 'Đạo Hữu');
  const cls = getNameFxClass(fxStr);
  const combined = [cls, extraCls].filter(Boolean).join(' ');
  return combined ? `<span class="${combined}">${safe}</span>` : safe;
}

let _cachedShellNotices = null;
let _shellNoticesLoading = false;

function getReadNoticeIds() {
  try {
    const raw = localStorage.getItem('daidao_read_notices');
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch {
    return new Set();
  }
}

function markAllShellNoticesRead() {
  if (!Array.isArray(_cachedShellNotices)) return;
  try {
    const ids = _cachedShellNotices.map(n => String(n.id));
    localStorage.setItem('daidao_read_notices', JSON.stringify(ids.slice(0, 100)));
  } catch {}
  const dot = document.getElementById('dao-bell-unread-dot');
  if (dot) dot.classList.add('hidden');
}

function toggleDaoBellDropdown(ev) {
  if (ev && typeof ev.stopPropagation === 'function') ev.stopPropagation();
  const dd = document.getElementById('dao-bell-dropdown');
  if (!dd) return;
  const opening = dd.classList.contains('hidden');
  dd.classList.toggle('hidden', !opening);
  if (opening) {
    markAllShellNoticesRead();
    renderDaoBellList();
  }
}

function renderDaoBellList() {
  const listEl = document.getElementById('dao-bell-list');
  if (!listEl) return;
  const items = Array.isArray(_cachedShellNotices) ? _cachedShellNotices : [];
  if (!items.length) {
    listEl.innerHTML = '<div class="py-6 text-center text-xs text-[var(--text-muted)]">Hiện chưa có Pháp Chỉ mới từ Tông Môn.</div>';
    return;
  }
  listEl.innerHTML = items.slice(0, 10).map(n => `
    <div class="p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] space-y-1">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-extrabold text-[var(--primary)] truncate">${escapeHtml(n.title || 'Chưởng Môn')}</span>
        <span class="text-[10px] text-[var(--text-muted)] shrink-0">${formatDate(n.created_at)}</span>
      </div>
      <p class="text-xs text-[var(--text-main)] leading-relaxed break-words">${escapeHtml(n.content || n.text || '')}</p>
    </div>
  `).join('');
}

function mountEventBannerUI(banner) {
  const existing = document.getElementById('dao-event-banner');
  if (!banner || !banner.enabled || !banner.title) {
    if (existing) existing.remove();
    return;
  }
  const dismissKey = `daidao_evt_dismiss_${banner.updated_at || 0}`;
  try {
    if (sessionStorage.getItem(dismissKey) === '1') {
      if (existing) existing.remove();
      return;
    }
  } catch {}

  const mainEl = document.querySelector('.dao-main');
  if (!mainEl) return;
  let bar = existing;
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'dao-event-banner';
    bar.className = 'dao-event-banner';
    mainEl.prepend(bar);
  }
  const ctaHtml = banner.cta_label
    ? `<a href="${escapeHtml(banner.cta_url || '/van-tinh-cac.html')}" class="px-3 py-1 rounded-full bg-white text-orange-800 text-xs font-extrabold shadow-sm hover:scale-105 transition inline-flex items-center gap-1"><i class="fa-solid fa-gift"></i><span>${escapeHtml(banner.cta_label)}</span></a>`
    : '';
  const dateHtml = banner.date_tag
    ? `<span class="px-2 py-0.5 rounded bg-white/20 text-[11px] font-bold">${escapeHtml(banner.date_tag)}</span>`
    : '';
  bar.innerHTML = `
    <span class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/25 border border-white/25 text-amber-200 text-[11px] font-extrabold">
      <i class="fa-solid fa-crown text-amber-300"></i><span>${escapeHtml(banner.badge || 'SỰ KIỆN')}</span>
    </span>
    <span>${escapeHtml(banner.title)}</span>
    ${dateHtml}
    ${ctaHtml}
    <button type="button" title="Đóng tạm" onclick="dismissDaoEventBanner('${escapeHtml(dismissKey)}')" style="position:absolute;right:0.65rem;top:50%;transform:translateY(-50%);width:24px;height:24px;border-radius:50%;background:rgba(0,0,0,0.22);color:#fff;border:0;cursor:pointer;display:flex;align-items:center;justify-content:center;">
      <i class="fa-solid fa-xmark text-xs"></i>
    </button>
  `;
}

function dismissDaoEventBanner(key) {
  try { sessionStorage.setItem(key, '1'); } catch {}
  document.getElementById('dao-event-banner')?.remove();
}

async function bootShellNoticesAndBanner() {
  if (_shellNoticesLoading) return;
  _shellNoticesLoading = true;
  try {
    const res = await api('/api/notices', { action: 'list' }, { method: 'GET' });
    _cachedShellNotices = Array.isArray(res?.notices) ? res.notices : [];
    const readSet = getReadNoticeIds();
    const unread = _cachedShellNotices.filter(n => n && n.id && !readSet.has(String(n.id))).length;
    const dot = document.getElementById('dao-bell-unread-dot');
    if (dot) {
      dot.textContent = unread > 9 ? '9+' : String(unread);
      dot.classList.toggle('hidden', unread === 0);
    }
    if (res?.event_banner) mountEventBannerUI(res.event_banner);
  } catch (_) {
  } finally {
    _shellNoticesLoading = false;
  }
}

let _tribCleanupFn = null;

function _playTribulationChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Âm sấm rền trầm + tiếng chuông ngọc Đại Đạo ngân vang
    const notes = [261.63, 392.00, 523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(idx === 0 ? 0.14 : 0.08, now + idx * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.09 + 1.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 1.5);
    });
    setTimeout(() => { try { ctx.close(); } catch {} }, 2600);
  } catch (_) {}
}

function _recordCelebratedRealm(email, level, name) {
  if (!email || !level) return;
  try {
    localStorage.setItem('daidao_celebrated_realm_' + String(email).toLowerCase(), JSON.stringify({
      level: Number(level),
      name: String(name || ''),
      at: Date.now()
    }));
  } catch (_) {}
}

window._checkPendingRealmBreakthrough = function _checkPendingRealmBreakthrough(user) {
  if (!user || !user.email || user.custom_realm === true) return;
  if (typeof document !== 'undefined' && document.body?.classList?.contains('in-exam-room')) return;
  const info = getRealmInfo(user.qi_exp ?? user.exp ?? 0);
  const key = 'daidao_celebrated_realm_' + String(user.email).toLowerCase();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      _recordCelebratedRealm(user.email, info.level, info.name);
      return;
    }
    const prev = JSON.parse(raw);
    const prevLvl = Number(prev?.level) || 0;
    if (prevLvl > 0 && info.level > prevLvl) {
      const oldName = prev?.name || (MUC_THAN_KY_REALMS[prevLvl - 1]?.name || '');
      _recordCelebratedRealm(user.email, info.level, info.name);
      try { _loadRealmFx(); } catch (_) {}
      setTimeout(() => {
        if (!document.getElementById('dao-tribulation-stage') && !document.body?.classList?.contains('in-exam-room')) {
          window.triggerTribulationBreakthrough(info.name, oldName);
        }
      }, 420);
    } else if (info.level !== prevLvl) {
      _recordCelebratedRealm(user.email, info.level, info.name);
    }
  } catch (_) {}
};

window.closeTribulationBreakthrough = function closeTribulationBreakthrough() {
  const stage = document.getElementById('dao-tribulation-stage');
  if (_tribCleanupFn) {
    try { _tribCleanupFn(); } catch (_) {}
    _tribCleanupFn = null;
  }
  if (!stage) return;
  stage.classList.add('is-closing');
  setTimeout(() => stage.remove(), 310);
};

// ===== Hiệu ứng đột phá RIÊNG TỪNG CẢNH GIỚI (theo Mục Thần Ký) =====
// Mã hiệu ứng nằm ở /_realm-fx.js, chỉ nạp khi thật sự có đột phá (hiếm) để không làm nặng trang.
// Nếu nạp lỗi / cảnh giới tùy biến chưa có hiệu ứng riêng -> tự dùng hiệu ứng Thiên Lôi cũ bên dưới.
let _realmFxPromise = null;
function _loadRealmFx() {
  if (window.DaoRealmFX) return Promise.resolve(window.DaoRealmFX);
  if (_realmFxPromise) return _realmFxPromise;
  _realmFxPromise = new Promise((resolve) => {
    try {
      const s = document.createElement('script');
      s.src = '/_realm-fx.js?v=1';
      s.async = true;
      s.onload = () => resolve(window.DaoRealmFX || null);
      s.onerror = () => { _realmFxPromise = null; resolve(null); };
      document.head.appendChild(s);
    } catch (_) { _realmFxPromise = null; resolve(null); }
  });
  return _realmFxPromise;
}
window._preloadRealmFx = _loadRealmFx;

window.triggerTribulationBreakthrough = function triggerTribulationBreakthrough(newRealmName, oldRealmName = '') {
  const matched = MUC_THAN_KY_REALMS.find(r => r.name === newRealmName);
  const lvl = Number(matched?.level) || 0;
  const legacy = () => window._legacyTribulationBreakthrough(newRealmName, oldRealmName);
  if (!matched || lvl < 2) return legacy();

  const run = (fx) => {
    if (!fx || typeof fx.has !== 'function' || !fx.has(lvl)) return legacy();
    if (_tribCleanupFn) {
      try { _tribCleanupFn(); } catch (_) {}
      _tribCleanupFn = null;
    }
    let ok = false;
    try {
      ok = fx.play({ level: lvl, name: newRealmName, oldName: oldRealmName, icon: matched.icon });
    } catch (_) { ok = false; }
    if (!ok) return legacy();
    if (window.currentUser?.email) _recordCelebratedRealm(window.currentUser.email, lvl, newRealmName);
    _tribCleanupFn = () => { try { fx.stop(); } catch (_) {} };
  };

  if (window.DaoRealmFX) return run(window.DaoRealmFX);
  _loadRealmFx().then(run);
};

window._legacyTribulationBreakthrough = function _legacyTribulationBreakthrough(newRealmName, oldRealmName = '') {
  if (_tribCleanupFn) {
    try { _tribCleanupFn(); } catch (_) {}
    _tribCleanupFn = null;
  }
  document.getElementById('dao-tribulation-stage')?.remove();

  const matchedRealm = MUC_THAN_KY_REALMS.find(r => r.name === newRealmName)
    || getRealmInfo(window.currentUser?.qi_exp ?? window.currentUser?.exp ?? 4000);
  const lvl = Number(matchedRealm?.level) || 2;
  const rIcon = matchedRealm?.icon || 'fa-bolt-lightning';

  if (window.currentUser?.email) {
    _recordCelebratedRealm(window.currentUser.email, lvl, newRealmName || matchedRealm.name);
  }

  let tribKicker = 'Thiên Lôi Quán Đỉnh • Độ Kiếp Thành Công';
  let poemLine = '“Linh khí gột rửa phàm thai, đạo cơ ngưng tụ, bước lên tiên lộ vạn dặm trường sinh!”';
  let accentHex = '#facc15';
  let glowRgba = 'rgba(250, 204, 21, 0.46)';
  let boltSubColor = '#7dd3fc';

  if (lvl >= 11) {
    tribKicker = 'Cửu Thiên Hỗn Độn Lôi • Đế Tọa Dị Tượng';
    poemLine = '“Vạn đạo quy nguyên, chư thiên chấn động — một bước đăng lâm ngạo nghễ thương khung!”';
    accentHex = '#fbbf24';
    glowRgba = 'rgba(239, 68, 68, 0.50)';
    boltSubColor = '#f87171';
  } else if (lvl >= 6) {
    tribKicker = 'Tử Tiêu Thần Lôi • Pháp Tướng Xuất Thế';
    poemLine = '“Tử khí đông lai ba vạn dặm, phá toái bình cảnh, thần thông đại thành!”';
    accentHex = '#e879f9';
    glowRgba = 'rgba(192, 132, 252, 0.48)';
    boltSubColor = '#e879f9';
  }

  const layout = document.querySelector('.app-layout');
  if (layout && layout.classList) {
    layout.classList.remove('dao-trib-shake');
    void layout.offsetWidth;
    layout.classList.add('dao-trib-shake');
    setTimeout(() => layout.classList.remove('dao-trib-shake'), 850);
  }

  _playTribulationChime();

  const baguaSvg = `
    <svg class="dao-trib-bagua" viewBox="0 0 500 500" fill="none">
      <circle cx="250" cy="250" r="236" stroke="${accentHex}" stroke-width="1.4" stroke-dasharray="10 7" opacity="0.65" />
      <circle cx="250" cy="250" r="208" stroke="#fef08a" stroke-width="1" opacity="0.42" />
      <polygon points="250,36 401,99 464,250 401,401 250,464 99,401 36,250 99,99" stroke="${accentHex}" stroke-width="1.3" opacity="0.48" />
      <polygon points="250,62 438,250 250,438 62,250" stroke="#fde047" stroke-width="1" opacity="0.35" />
      <circle cx="250" cy="250" r="146" stroke="${accentHex}" stroke-width="1.5" stroke-dasharray="3 9" opacity="0.6" />
      <text x="250" y="30" text-anchor="middle" fill="#fde047" font-size="18" font-family="serif" opacity="0.8">乾</text>
      <text x="472" y="256" text-anchor="middle" fill="#fde047" font-size="18" font-family="serif" opacity="0.8">離</text>
      <text x="250" y="484" text-anchor="middle" fill="#fde047" font-size="18" font-family="serif" opacity="0.8">坤</text>
      <text x="28" y="256" text-anchor="middle" fill="#fde047" font-size="18" font-family="serif" opacity="0.8">坎</text>
      <text x="406" y="96" text-anchor="middle" fill="#fde047" font-size="16" font-family="serif" opacity="0.7">巽</text>
      <text x="406" y="416" text-anchor="middle" fill="#fde047" font-size="16" font-family="serif" opacity="0.7">兌</text>
      <text x="94" y="416" text-anchor="middle" fill="#fde047" font-size="16" font-family="serif" opacity="0.7">艮</text>
      <text x="94" y="96" text-anchor="middle" fill="#fde047" font-size="16" font-family="serif" opacity="0.7">震</text>
    </svg>
  `;

  const stage = document.createElement('div');
  stage.id = 'dao-tribulation-stage';
  stage.style.setProperty('--trib-accent', accentHex);
  stage.style.setProperty('--trib-glow', glowRgba);
  stage.innerHTML = `
    <div class="dao-trib-pillar"></div>
    <canvas id="dao-trib-vfx-canvas" class="dao-trib-canvas"></canvas>
    ${baguaSvg}
    <div class="dao-trib-flash"></div>
    <svg class="dao-trib-bolt-svg" viewBox="0 0 300 500" fill="none">
      <polyline points="155,0 118,135 168,155 102,315 154,328 96,500" stroke="#fef08a" stroke-width="11" stroke-linecap="round" stroke-linejoin="round" opacity="0.48"></polyline>
      <polyline points="155,0 118,135 168,155 102,315 154,328 96,500" stroke="#ffffff" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round"></polyline>
      <polyline points="118,135 64,230 88,242 42,360" stroke="${boltSubColor}" stroke-width="2.4" stroke-linecap="round" opacity="0.88"></polyline>
      <polyline points="168,155 224,255 198,270 245,390" stroke="#fde047" stroke-width="2.4" stroke-linecap="round" opacity="0.88"></polyline>
    </svg>
    <svg class="dao-trib-bolt-svg bolt-side-l" viewBox="0 0 240 460" fill="none">
      <polyline points="140,0 98,140 132,162 76,320 105,450" stroke="${boltSubColor}" stroke-width="6" stroke-linecap="round" opacity="0.36"></polyline>
      <polyline points="140,0 98,140 132,162 76,320 105,450" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"></polyline>
    </svg>
    <svg class="dao-trib-bolt-svg bolt-side-r" viewBox="0 0 240 460" fill="none">
      <polyline points="95,0 134,130 102,155 160,310 132,450" stroke="#fde047" stroke-width="6" stroke-linecap="round" opacity="0.36"></polyline>
      <polyline points="95,0 134,130 102,155 160,310 132,450" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"></polyline>
    </svg>
    <div class="dao-trib-ring"></div>
    <div class="dao-trib-ring-2"></div>

    <div class="dao-trib-decree" role="dialog" aria-modal="true" aria-label="Đột Phá Cảnh Giới">
      <div class="dao-trib-kicker">
        <i class="fa-solid fa-bolt-lightning"></i>
        <span>${escapeHtml(tribKicker)}</span>
      </div>

      <div class="dao-trib-seal-wrap">
        <i class="fa-solid ${escapeHtml(rIcon)}"></i>
      </div>

      <h3 class="dao-trib-heading">Đột Phá Cảnh Giới!</h3>

      ${oldRealmName ? `
        <div class="dao-trib-step-flow">
          <span class="dao-trib-old-pill">${escapeHtml(oldRealmName)}</span>
          <i class="fa-solid fa-angles-right" style="color:#facc15;"></i>
          <strong style="color:#fde047;">${escapeHtml(newRealmName || matchedRealm.name)}</strong>
        </div>
      ` : ''}

      <div class="dao-trib-new-box">
        <div class="dao-trib-realm-title">${escapeHtml(newRealmName || matchedRealm.name || 'Cảnh Giới Mới')}</div>
        <div class="dao-trib-tier-sub">✦ Cảnh Giới Tầng ${lvl} / 15 • Đạo Cơ Thăng Hoa ✦</div>
      </div>

      <p class="dao-trib-poem">${escapeHtml(poemLine)}</p>

      <button type="button" onclick="window.closeTribulationBreakthrough()" class="dao-trib-accept-btn">
        <i class="fa-solid fa-hand-sparkles"></i>
        <span>Thu Liễm Linh Khí • Củng Cố Cảnh Giới</span>
      </button>
    </div>
  `;
  document.body.appendChild(stage);

  // Tầng Canvas 60fps: Mưa Linh Vũ Hoàng Kim & Cổ Phù Văn Đại Đạo bay lên trời
  let raf = null;
  const openedAt = Date.now();
  const cvs = document.getElementById('dao-trib-vfx-canvas');
  const runes = ['道', '仙', '破', '劫', '聖', '尊', '靈'];
  if (cvs && typeof cvs.getContext === 'function' && typeof requestAnimationFrame === 'function') {
    const ctx = cvs.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      cvs.width = Math.max(320, window.innerWidth) * dpr;
      cvs.height = Math.max(480, window.innerHeight) * dpr;
    };
    resize();
    const particles = Array.from({ length: 52 }, (_, i) => ({
      x: Math.random(),
      y: Math.random() * 1.15,
      vy: 0.0022 + Math.random() * 0.0042,
      vx: (Math.random() - 0.5) * 0.0014,
      r: 1.6 + Math.random() * 3.4,
      alpha: 0.35 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      rune: i % 8 === 0 ? runes[i % runes.length] : null
    }));

    const draw = (nowMs) => {
      if (!cvs.isConnected) return;
      const W = cvs.width;
      const H = cvs.height;
      ctx.clearRect(0, 0, W, H);
      const t = nowMs * 0.001;
      for (const p of particles) {
        p.y -= p.vy;
        p.x += p.vx + Math.sin(t * 1.8 + p.phase) * 0.00045;
        if (p.y < -0.06) {
          p.y = 1.06;
          p.x = Math.random();
        }
        const px = p.x * W;
        const py = p.y * H;
        const twinkle = p.alpha * (0.65 + 0.35 * Math.sin(t * 3.4 + p.phase));
        if (p.rune) {
          ctx.save();
          ctx.globalAlpha = twinkle * 0.58;
          ctx.fillStyle = '#fde047';
          ctx.font = `700 ${Math.round(16 * dpr)}px serif`;
          ctx.textAlign = 'center';
          ctx.fillText(p.rune, px, py);
          ctx.restore();
        } else {
          const g = ctx.createRadialGradient(px, py, 0, px, py, p.r * 3.2 * dpr);
          g.addColorStop(0, `rgba(255, 255, 255, ${twinkle.toFixed(3)})`);
          g.addColorStop(0.4, `rgba(250, 204, 21, ${(twinkle * 0.85).toFixed(3)})`);
          g.addColorStop(1, 'rgba(250, 204, 21, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(px, py, p.r * 3.2 * dpr, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', resize);

    const onKey = (ev) => {
      if (ev.key === 'Escape' || ev.key === 'Enter') window.closeTribulationBreakthrough();
    };
    window.addEventListener('keydown', onKey);
    stage.addEventListener('click', (ev) => {
      if (ev.target === stage && Date.now() - openedAt > 900) {
        window.closeTribulationBreakthrough();
      }
    });

    _tribCleanupFn = () => {
      if (raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
    };
  }
};

function renderAppShell(activePage = 'index', pageTitle = 'Tàng Kinh Các', pageSubtitle = 'Đại Đạo Chi Thượng') {
  const user = window.currentUser || { name: 'Đạo Hữu', email: 'daohuu@tsa.edu.vn', exp: 0, qi_exp: 0, role: 'student' };
  const userExp = Number(user.qi_exp ?? user.exp ?? 0);
  const realm = getRealmInfo(userExp);
  const isAdmin = user.role === 'admin' || user.role === 'super_admin';
  
  const avatarUrl = user.avatar || `https://api.dicebear.com/7.x/bottts-neutral/svg?seed=${encodeURIComponent(user.email || 'dao')}`;
  const frameClass = getFrameClass(user.active_frame);

  if (!document.getElementById('app-sidebar-backdrop')) {
    const bd = document.createElement('div');
    bd.id = 'app-sidebar-backdrop';
    bd.className = 'dao-sidebar-backdrop';
    bd.onclick = () => toggleMobileSidebar(false);
    document.querySelector('.app-layout')?.prepend(bd);
  }

  const navLinks = [
    { id: 'index', href: '/index.html', icon: 'fa-book-journal-whills', label: 'Tàng Kinh Các' },
    { id: 'bang-xep-hang', href: '/bang-xep-hang.html', icon: 'fa-trophy', label: 'Phong Thần Bảng' },
    { id: 'so-tay-tam-ma', href: '/so-tay-tam-ma.html', icon: 'fa-skull-crossbones', label: 'Sổ Tay Tâm Ma' },
    { id: 'van-tinh-cac', href: '/van-tinh-cac.html', icon: 'fa-gem', label: 'Vạn Tinh Các' },
    { id: 'ho-so', href: '/ho-so.html', icon: 'fa-id-card-clip', label: 'Hồ Sơ Bản Mệnh' }
  ];
  if (isAdmin) navLinks.push({ id: 'cung-dien', href: '/cung-dien.html', icon: 'fa-dragon', label: 'Cung Điện Chưởng Môn' });

  const sidebarEl = document.getElementById('app-sidebar');
  if (sidebarEl) {
    sidebarEl.innerHTML = `
      <div class="dao-sb-head">
        <a href="/index.html" class="dao-sb-brand">
          <div class="dao-sb-logo-box">
            <img src="https://i.ibb.co/qLFHMS5Y/H-c-gi-m-t-gi-a-m-y-n-i-Photoroom.png" alt="Logo" />
          </div>
          <div class="dao-sb-brand-text">
            <div class="dao-sb-brand-title">ĐẠI ĐẠO CHI THƯỢNG</div>
            <div class="dao-sb-brand-sub">Thánh Địa Luyện Đề</div>
          </div>
        </a>
        <button type="button" class="dao-sb-close-btn" onclick="toggleMobileSidebar(false)" aria-label="Đóng menu">
          <i class="fa-solid fa-xmark"></i>
        </button>
      </div>

      <div class="dao-sb-card ${frameClass}">
        <div class="dao-sb-user-row">
          <div class="dao-sb-avatar-slot">
            <div class="avatar-frame-wrap dao-sb-avatar-wrap">
              <img src="${escapeHtml(avatarUrl)}" alt="Avatar" />
            </div>
          </div>
          <div class="dao-sb-user-info">
            <div class="dao-sb-user-name num-font">${renderStyledUserName(user.name || user.email.split('@')[0], user.active_name_fx)}</div>
            <div class="dao-sb-realm-line" style="color: ${(user.custom_realm || realm.level >= 12) ? 'var(--primary)' : realm.color}">
              <i class="fa-solid ${realm.icon}"></i>
              <span>${escapeHtml(getUserDisplayRealm(user))}</span>
            </div>
            <div class="dao-sb-streak-line">
              <i class="fa-solid fa-fire"></i><span>Chuỗi: ${user.streak || 0} ngày</span>
            </div>
          </div>
        </div>
        <div class="dao-sb-exp-box">
          <div class="dao-sb-exp-row">
            <span>Tu vi</span>
            <span class="dao-sb-exp-val num-font">${realm.exp.toLocaleString('vi-VN')} EXP</span>
          </div>
          <div class="exp-bar-track"><div class="exp-bar-fill" style="width: ${realm.progress}%"></div></div>
        </div>
      </div>

      <div class="dao-sb-sec-label">La Bàn Tiên Giới</div>
      <nav class="dao-sb-nav">
        ${navLinks.map(item => `<a href="${item.href}" class="nav-item ${activePage === item.id ? 'active' : ''}"><i class="fa-solid ${item.icon}"></i><span>${item.label}</span></a>`).join('')}
      </nav>
      <div class="dao-sb-foot">
        <button type="button" onclick="logoutDao()" class="btn-dao btn-ghost dao-sb-logout-btn">
          <i class="fa-solid fa-right-from-bracket"></i><span>Xuất Quan</span>
        </button>
      </div>
    `;
  }

  const topbarEl = document.getElementById('app-topbar');
  if (topbarEl) {
    topbarEl.innerHTML = `
      <div class="dao-tb-left">
        <button type="button" onclick="toggleMobileSidebar(true)" class="btn-dao btn-ghost dao-tb-menu-btn" aria-label="Mở menu">
          <i class="fa-solid fa-bars"></i>
        </button>
        <div class="dao-tb-titles">
          <h1 class="dao-tb-title">${escapeHtml(pageTitle)}</h1>
          <p class="dao-tb-sub">${escapeHtml(pageSubtitle)}</p>
        </div>
      </div>
      <div class="dao-tb-right">
        <div class="realm-badge dao-tb-realm">
          <i class="fa-solid ${realm.icon}"></i>
          <span>${escapeHtml(getUserDisplayRealm(user))}</span>
          <span class="dao-tb-realm-exp num-font">• ${realm.exp.toLocaleString('vi-VN')} EXP</span>
        </div>
        <div class="dao-bell-wrap">
          <button type="button" id="dao-topbar-bell-btn" onclick="toggleDaoBellDropdown(event)" class="dao-bell-btn" title="Pháp Chỉ & Thông Báo">
            <i class="fa-regular fa-bell"></i>
            <span id="dao-bell-unread-dot" class="dao-bell-dot hidden">0</span>
          </button>
          <div id="dao-bell-dropdown" class="dao-bell-dropdown hidden" onclick="event.stopPropagation()">
            <div class="dao-bell-dd-head">
              <span class="dao-bell-dd-title"><i class="fa-solid fa-scroll"></i><span>Pháp Chỉ Tông Môn</span></span>
              <button type="button" onclick="document.getElementById('dao-bell-dropdown')?.classList.add('hidden')" class="dao-bell-dd-close"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div id="dao-bell-list" class="dao-bell-dd-list"></div>
          </div>
        </div>
        <a href="/ho-so.html" class="dao-tb-profile-pill">
          <div class="avatar-frame-wrap dao-tb-avatar-wrap ${frameClass}">
            <img src="${escapeHtml(avatarUrl)}" alt="Avatar" />
          </div>
          <span class="dao-tb-profile-name">${renderStyledUserName(user.name || 'Đạo Hữu', user.active_name_fx)}</span>
        </a>
      </div>
    `;
  }

  bootShellNoticesAndBanner();
}

function toggleMobileSidebar(open) {
  const sb = document.getElementById('app-sidebar');
  const bd = document.getElementById('app-sidebar-backdrop');
  if (!sb) return;
  if (open) {
    sb.classList.add('open');
    if (bd) bd.classList.add('active');
    document.body?.classList?.add('dao-sidebar-open');
  } else {
    sb.classList.remove('open');
    if (bd) bd.classList.remove('active');
    document.body?.classList?.remove('dao-sidebar-open');
  }
}

// FIX: Thêm delimiter \(...\) và \[...\]
function renderMath(container = document.body) {
  if (!container) return;
  if (typeof window.renderMathInElement !== 'function') return;
  try {
    window.renderMathInElement(container, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '\\[', right: '\\]', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false }
      ],
      throwOnError: false
    });
  } catch (e) {}
}

function formatDate(dateInput) {
  if (!dateInput) return 'Vừa xong';
  const d = new Date(dateInput);
  if (isNaN(d.getTime())) return String(dateInput);
  return d.toLocaleString('vi-VN');
}

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
}

function isAutoGeneratedExamId(code) {
  return /^tsa-(?:full-)?\d{10,}(?:-[a-z0-9]+)?$/i.test(String(code || '').trim());
}

function formatExamTitleWithCode(title, code) {
  let t = String(title || '').trim();
  const c = String(code || '').trim();
  // Làm sạch đuôi ID tự sinh kiểu (tsa-full-179567...) nếu có
  t = t.replace(/\s*\(\s*tsa-(?:full-)?\d{10,}(?:-[a-z0-9]+)?\s*\)$/i, '').trim();
  if (!t) return (c && !isAutoGeneratedExamId(c)) ? `(${c})` : 'Đề Luyện Tư Duy TSA';
  if (!c || isAutoGeneratedExamId(c)) return t;
  const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`\\(\\s*${escaped}\\s*\\)$`, 'i').test(t)) return t;
  return `${t} (${c})`;
}

function normalizeMathAndRichText(str) {
  if (str === null || str === undefined) return '';
  let out = String(str)
    .replace(/\\\\\(/g, () => '$').replace(/\\\\\)/g, () => '$')
    .replace(/\\\\\[/g, () => '$$').replace(/\\\\\]/g, () => '$$')
    .replace(/\\\(/g, () => '$').replace(/\\\)/g, () => '$')
    .replace(/\\\[/g, () => '$$').replace(/\\\]/g, () => '$$')
    .replace(/\*\*([^*\n]+?)\*\*/g, '<strong>$1</strong>');
  if (!/<(?:p|div|br|table|ul|ol|li|h[1-6]|figure)\b/i.test(out)) {
    out = out.replace(/\n/g, '<br>');
  }
  out = out.replace(/<table\b[\s\S]*?<\/table>/gi, m => `<div class="passage-table-wrap">${m}</div>`);
  return out;
}

function renderPassageRichHtml(passage) {
  if (!passage) return '';
  let html = normalizeMathAndRichText(passage.content || '');
  const passageId = passage.id ?? passage.passage_id ?? '';
  const imgMap = {};
  const imgs = passage.images;

  if (Array.isArray(imgs)) {
    imgs.forEach((item, idx) => {
      const key = String(idx + 1);
      if (typeof item === 'string') imgMap[key] = item;
      else if (item && item.url) imgMap[String(item.id || (idx + 1))] = item.url;
    });
  } else if (imgs && typeof imgs === 'object') {
    Object.keys(imgs).forEach(k => {
      const v = imgs[k];
      if (typeof v === 'string') imgMap[k] = v;
      else if (v && v.url) imgMap[k] = v.url;
    });
  }

  const usedIds = new Set();
  html = html.replace(
    /\[{1,2}\s*IMG[_\s-]?(\d+)\s*(?:[:|]\s*([^\]]+?))?\s*\]{1,2}|\{\{\s*img[_\s-]?(\d+)\s*(?:[:|]\s*([^}]+?))?\s*\}\}/gi,
    (match, g1, cap1, g2, cap2) => {
      const id = String(g1 || g2);
      const caption = (cap1 || cap2 || '').trim();
      const url = imgMap[id];
      if (url) {
        usedIds.add(id);
        const capHtml = caption ? `<figcaption class="text-xs text-[var(--text-muted)] mt-1">${escapeHtml(caption)}</figcaption>` : '';
        return `<figure class="passage-figure my-3 text-center"><img src="${escapeHtml(url)}" alt="${escapeHtml(caption || ('Hình ' + id))}" loading="lazy" style="max-width:100%;height:auto;max-height:380px;" class="mx-auto rounded-lg border border-[var(--border)] max-h-96" />${capHtml}</figure>`;
      }
      return `<div class="dao-missing-img-box my-2 text-xs font-semibold">Hình ${escapeHtml(id)}${caption ? ': ' + escapeHtml(caption) : ''} (ngữ liệu ${escapeHtml(passageId)})</div>`;
    }
  );

  Object.keys(imgMap).forEach(id => {
    if (!usedIds.has(id)) {
      html += `<figure class="passage-figure my-3 text-center"><img src="${escapeHtml(imgMap[id])}" alt="Hình ${escapeHtml(id)}" loading="lazy" class="mx-auto rounded-lg border border-slate-200 max-h-96" /></figure>`;
    }
  });

  return html;
}

function parseQuestionOptions(item) {
  let optsJson = item?.options_json;
  if (typeof optsJson === 'string') {
    try { optsJson = JSON.parse(optsJson); } catch { optsJson = {}; }
  }
  if (!optsJson || typeof optsJson !== 'object') optsJson = {};

  const toArr = (v) => {
    if (Array.isArray(v)) return v;
    if (typeof v === 'string' && v.trim().startsWith('[')) {
      try { const p = JSON.parse(v); return Array.isArray(p) ? p : [v]; } catch { return [v]; }
    }
    if (v === undefined || v === null || v === '') return [];
    return [String(v)];
  };

  return {
    choices: toArr(optsJson.choices ?? item?.choices ?? item?.options),
    statements: toArr(optsJson.statements ?? item?.statements),
    draggables: toArr(optsJson.draggables ?? item?.draggables)
  };
}

function renderFullQuestionReviewHtml(item, opts = {}) {
  if (!item) return '';
  const qType = String(item.question_type || item.type || 'mcq').toLowerCase();
  const rawStem = item.stem_latex || item.content || item.question || '';
  let stemHtml = normalizeMathAndRichText(rawStem);

  if (qType === 'drag_drop') {
    let blankIdx = 0;
    stemHtml = stemHtml.split(/(<[^>]+>)/g).map(part => {
      if (part.startsWith('<')) return part;
      return part.replace(/\[BLANK(?:_(\d+))?\]|\[___+\]|_{3,}/gi, (m, g1) => {
        blankIdx++;
        const n = g1 || blankIdx;
        return `<span class="dao-blank-pill inline-block px-2 py-0.5 mx-0.5 rounded font-bold text-xs">[Ô ${escapeHtml(n)}]</span>`;
      });
    }).join('');
  }

  const imgSrc = item.figure_url || item.image || item.imageUrl || null;
  const imgHtml = imgSrc
    ? `<div class="my-3"><img src="${escapeHtml(imgSrc)}" loading="lazy" class="max-h-72 rounded-xl border border-[var(--border)] shadow-sm" /></div>`
    : '';

  const { choices, statements, draggables } = parseQuestionOptions(item);
  const userAns = opts.userAns;
  let correctAns = opts.correctAns !== undefined ? opts.correctAns : (item.correct_answer_json ?? item.correct_answer ?? item.answer);

  let detailHtml = '';
  const isMultiType = qType === 'multi_select' || qType === 'multiple_choice' || qType === 'checkbox' ||
    (qType === 'mcq' && Array.isArray(correctAns) && correctAns.length >= 2);

  if (isMultiType && choices.length) {
    const toLetterSet = (val) => {
      if (!val) return new Set();
      const arr = Array.isArray(val) ? val : String(val).replace(/^\[|\]$/g, '').split(/[,;|]+/);
      return new Set(arr.map(x => String(x).replace(/['"]/g, '').trim().toUpperCase()).filter(Boolean));
    };
    const uSet = toLetterSet(userAns);
    const gSet = toLetterSet(correctAns);
    detailHtml = `<div class="mt-3 space-y-2">${choices.map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const cleanOpt = normalizeMathAndRichText(String(opt).replace(/^[A-Z][\.\:\)]\s*/i, ''));
      const inG = gSet.has(letter);
      const inU = uSet.has(letter);
      const rowCls = inG ? 'is-right' : (inU ? 'is-wrong' : '');
      const tag = inG && inU
        ? '<span class="opt-tag-right ml-auto text-xs font-bold shrink-0"><i class="fa-solid fa-check-double mr-1"></i>Chọn đúng</span>'
        : inG
          ? '<span class="opt-tag-missed ml-auto text-xs font-bold shrink-0"><i class="fa-solid fa-check mr-1"></i>Đáp án đúng</span>'
          : inU
            ? '<span class="opt-tag-wrong ml-auto text-xs font-bold shrink-0"><i class="fa-solid fa-xmark mr-1"></i>Chọn thừa</span>'
            : '';
      return `<div class="dao-review-opt flex items-start gap-2.5 p-2.5 rounded-xl text-sm ${rowCls}"><strong class="shrink-0">[${letter}]</strong><div class="flex-1 min-w-0">${cleanOpt}</div>${tag}</div>`;
    }).join('')}</div>`;
  } else if (qType === 'mcq' && choices.length) {
    const uVal = String(userAns ?? '').trim().toUpperCase();
    const gVal = String(correctAns ?? '').trim().toUpperCase();
    detailHtml = `<div class="mt-3 space-y-2">${choices.map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const cleanOpt = normalizeMathAndRichText(String(opt).replace(/^[A-Z][\.\:\)]\s*/i, ''));
      const isRightOpt = gVal === letter;
      const isWrongSelected = uVal === letter && uVal !== gVal;
      const rowCls = isRightOpt ? 'is-right' : (isWrongSelected ? 'is-wrong' : '');
      const tag = isRightOpt
        ? '<span class="opt-tag-right ml-auto text-xs font-bold shrink-0"><i class="fa-solid fa-check mr-1"></i>Đáp án đúng</span>'
        : isWrongSelected
          ? '<span class="opt-tag-wrong ml-auto text-xs font-bold shrink-0"><i class="fa-solid fa-xmark mr-1"></i>Bạn chọn</span>'
          : '';
      return `<div class="dao-review-opt flex items-start gap-2.5 p-2.5 rounded-xl text-sm ${rowCls}"><strong class="shrink-0">${letter}.</strong><div class="flex-1 min-w-0">${cleanOpt}</div>${tag}</div>`;
    }).join('')}</div>`;
  } else if (qType === 'true_false' || qType === 'tf') {
    const stmts = statements.length ? statements : choices;
    if (stmts.length) {
      if (typeof correctAns === 'string' && correctAns.trim().startsWith('[')) {
        try { correctAns = JSON.parse(correctAns); } catch {}
      }
      const uArr = Array.isArray(userAns) ? userAns : [];
      const gArr = Array.isArray(correctAns) ? correctAns : [];
      const tfLabel = (v) => {
        if (v === null || v === undefined || v === '') return null;
        if (typeof v === 'boolean') return v ? 'Đúng' : 'Sai';
        const s = String(v).trim().toUpperCase();
        if (['Đ', 'ĐÚNG', 'TRUE', 'T', '1'].includes(s)) return 'Đúng';
        if (['S', 'SAI', 'FALSE', 'F', '0'].includes(s)) return 'Sai';
        return String(v);
      };
      const rowsHtml = stmts.map((stmt, sIdx) => {
        const uT = tfLabel(uArr[sIdx]);
        const gT = tfLabel(gArr[sIdx]);
        const ok = uT && gT && uT === gT;
        const uBadge = uT
          ? `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${ok ? 'bg-emerald-500/20 text-emerald-500 border border-emerald-500/35' : 'bg-red-500/20 text-red-500 border border-red-500/35'}"><i class="fa-solid ${ok ? 'fa-check' : 'fa-xmark'}"></i>${escapeHtml(uT)}</span>`
          : '<span class="text-xs text-[var(--text-muted)]">—</span>';
        const gBadge = gT
          ? `<span class="inline-block px-2 py-0.5 rounded-full text-xs font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/35">${escapeHtml(gT)}</span>`
          : '<span class="text-xs text-[var(--text-muted)]">—</span>';
        return `<tr class="dao-review-tf-row"><td class="p-2.5 leading-relaxed">${normalizeMathAndRichText(stmt)}</td><td class="p-2.5 text-center align-middle whitespace-nowrap">${uBadge}</td><td class="p-2.5 text-center align-middle whitespace-nowrap">${gBadge}</td></tr>`;
      }).join('');
      detailHtml = `<div class="dao-review-tf-wrap mt-3"><table class="w-full text-left text-sm border-collapse"><thead class="dao-review-tf-head text-xs uppercase"><tr><th class="p-2.5">Mệnh đề</th><th class="p-2.5 w-24 text-center">Bạn chọn</th><th class="p-2.5 w-24 text-center">Đáp án</th></tr></thead><tbody>${rowsHtml}</tbody></table></div>`;
    }
  } else if (qType === 'drag_drop' && draggables.length) {
    detailHtml = `<div class="dao-review-chip-bank mt-3 p-3 rounded-xl"><div class="text-xs font-bold text-[var(--text-muted)] mb-2">Các thẻ lựa chọn:</div><div class="flex flex-wrap gap-2">${draggables.map(d => `<span class="dao-review-chip inline-block px-2.5 py-1 rounded-lg text-xs font-medium">${normalizeMathAndRichText(d)}</span>`).join('')}</div></div>`;
  }

  return `<div class="dao-review-stem text-sm md:text-base leading-relaxed">${stemHtml}</div>${imgHtml}${detailHtml}`;
}

/* =====================================================================
   PHÒNG XEM LẠI BÀI LÀM & CHÂN GIẢI TOÀN MÀN HÌNH (CHUẨN GIAO DIỆN PHÒNG THI)
   - Dùng đúng bố cục Phòng Thi:
     + Toán / câu rời: 1 câu mỗi bước (Câu trước / Câu tiếp), KHÔNG có cột Ngữ Liệu rỗng bên trái, cột Menu hiển thị bên phải.
     + Đọc hiểu / Khoa học có Ngữ Liệu: tự động chuyển sang giao diện chia đôi màn hình (Ngữ liệu trái + Câu hỏi phải) kèm nút Menu.
     + Đề Gộp (ví dụ 100 câu): đánh số tuần tự liên tục 1 -> 100 từ Toán -> Đọc hiểu -> Khoa học, chuyển phần tự đổi giao diện phần đó, Menu hiển thị đầy đủ 1..100 câu.
   ===================================================================== */
let _ervState = null;
let _ervKeyHandler = null;

const _ERV_SLOT_LABELS = {
  math: 'Phần 1: Tư duy Toán học',
  reading: 'Phần 2: Tư duy Đọc hiểu',
  science: 'Phần 3: Tư duy Khoa học / GQVĐ'
};

function _inferQuestionSectionSlot(q, exam) {
  if (q.section_slot) return q.section_slot;
  const idMatch = String(q.id || '').match(/^(math|reading|science)_/i);
  if (idMatch) return idMatch[1].toLowerCase();
  const t = String(exam?.type || '').toLowerCase();
  if (t === 'reading' || t.includes('đọc')) return 'reading';
  if (t === 'science' || t.includes('khoa')) return 'science';
  return 'math';
}

function _gradeQuestionForFullReview(q, ansMap, qIdx, exam) {
  const objectToString = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    const keys = Object.keys(obj).sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0));
    return keys.map(k => obj[k]).join('; ');
  };
  const norm = (s) => String(s ?? '').trim().replace(/,/g, '.').toUpperCase();
  const isCombo = !!(exam?.is_combo || exam?.type === 'full');
  const seqNum = qIdx + 1;
  const rawQNum = q.question_number ?? q.id ?? seqNum;
  const origNum = q.orig_question_number ?? String(rawQNum).replace(/\s*\(.+\)$/, '');
  const slot = _inferQuestionSectionSlot(q, exam);

  const safeMap = ansMap || {};
  const isZeroBased = Array.isArray(safeMap) || Object.prototype.hasOwnProperty.call(safeMap, '0');
  const slotKey = `${slot}_${origNum}`;
  const uAns = (q.id !== undefined && safeMap[q.id] !== undefined) ? safeMap[q.id]
             : (safeMap[slotKey] !== undefined) ? safeMap[slotKey]
             : (safeMap[rawQNum] !== undefined) ? safeMap[rawQNum]
             : (!isCombo && safeMap[origNum] !== undefined) ? safeMap[origNum]
             : (isZeroBased ? safeMap[qIdx] : undefined);

  const gAns = q.correct_answer_json !== undefined ? q.correct_answer_json
             : q.correct_answer !== undefined ? q.correct_answer
             : q.answer;

  const rawType = String(q.question_type || q.type || 'mcq').toLowerCase();
  const normMulti = (v) => {
    if (!v) return [];
    const arr = Array.isArray(v) ? v : String(v).replace(/^\[|\]$/g, '').split(/[,;|]+/);
    return arr.map(x => String(x).replace(/['"]/g, '').trim().toUpperCase()).filter(Boolean).sort();
  };
  const qType = (rawType === 'multi_select' || rawType === 'multiple_choice' || rawType === 'checkbox' || (rawType === 'mcq' && Array.isArray(gAns) && gAns.length >= 2))
    ? 'multi_select'
    : (rawType === 'tf' ? 'true_false' : (rawType === 'short' || rawType === 'fill' ? 'short_answer' : rawType));

  const isBlank = uAns === undefined || uAns === null || uAns === '' ||
    (Array.isArray(uAns) && uAns.every(x => x === null || x === undefined || x === '')) ||
    (typeof uAns === 'object' && !Array.isArray(uAns) && Object.keys(uAns).length === 0);

  let isRight = false;
  if (!isBlank && gAns !== undefined && gAns !== null) {
    if (qType === 'multi_select') {
      const uSet = normMulti(uAns), gSet = normMulti(gAns);
      isRight = gSet.length > 0 && uSet.length === gSet.length && uSet.every((x, i) => x === gSet[i]);
    } else if (qType === 'mcq' || qType === 'short_answer') {
      const uStr = objectToString(uAns);
      const gStr = objectToString(gAns);
      if (String(gStr).includes(';')) {
        const uArr = String(uStr).split(';').map(s => s.trim().replace(/,/g, '.').toLowerCase());
        const gArr = String(gStr).split(';').map(s => s.trim().replace(/,/g, '.').toLowerCase());
        isRight = uArr.length === gArr.length && uArr.every((v, i) => v === gArr[i]);
      } else {
        isRight = norm(uStr) === norm(gStr);
      }
    } else if (qType === 'true_false') {
      let parsedG = gAns;
      if (typeof parsedG === 'string' && parsedG.trim().startsWith('[')) {
        try { parsedG = JSON.parse(parsedG); } catch {}
      }
      const uArr = Array.isArray(uAns) ? uAns : [];
      const gArr = Array.isArray(parsedG) ? parsedG : [];
      if (gArr.length > 0 && uArr.length === gArr.length) {
        const tfBool = (val) => ['TRUE', 'Đ', 'ĐÚNG', 'T', '1'].includes(String(val ?? '').trim().toUpperCase()) ? 'T'
          : (['FALSE', 'S', 'SAI', 'F', '0'].includes(String(val ?? '').trim().toUpperCase()) ? 'F' : '');
        isRight = uArr.every((v, i) => {
          const uv = tfBool(v), gv = tfBool(gArr[i]);
          return uv !== '' && uv === gv;
        });
      }
    } else if (qType === 'drag_drop') {
      let parsedG = gAns;
      if (typeof parsedG === 'string' && parsedG.trim().startsWith('{')) {
        try { parsedG = JSON.parse(parsedG); } catch {}
      }
      if (uAns && typeof uAns === 'object' && !Array.isArray(uAns) && parsedG && typeof parsedG === 'object' && !Array.isArray(parsedG)) {
        const gK = Object.keys(parsedG), uK = Object.keys(uAns);
        isRight = gK.length > 0 && gK.length === uK.length && gK.every(k => String(uAns[k] ?? '').trim() === String(parsedG[k] ?? '').trim());
      }
    }
  }

  let diff = Number(q.difficulty || q.level || 0);
  if (![1, 2, 3].includes(diff)) {
    if (qType === 'drag_drop' || qType === 'short_answer') diff = 3;
    else if (qType === 'true_false' || qType === 'multi_select') diff = 2;
    else diff = 1;
  }

  // Đánh số tuần tự 1..N (ví dụ 1..100 cho đề gộp, hoặc số câu chuẩn phòng thi)
  const displayNum = isCombo ? seqNum : (Number.isFinite(Number(origNum)) ? seqNum : origNum);

  return {
    qIdx,
    seqNum,
    displayNum,
    slot,
    sectionLabel: q.section_label || _ERV_SLOT_LABELS[slot] || 'Phần thi TSA',
    qType,
    uAns,
    gAns,
    diff,
    status: isBlank ? 'skipped' : (isRight ? 'right' : 'wrong')
  };
}

/* Gom nhóm y hệt buildQuestionGroups của Phòng Thi:
   - Câu có Ngữ liệu: gom các câu cùng passage_id vào 1 bước chia đôi màn hình (Ngữ liệu trái + Câu hỏi phải)
   - Câu KHÔNG có Ngữ liệu (Toán học / câu độc lập): mỗi câu là 1 bước riêng biệt ở giao diện 1 cột (KHÔNG có khung Ngữ liệu trống!) */
function _buildExamReviewGroups(exam, gradedList) {
  const passages = Array.isArray(exam.passages) ? exam.passages : [];
  const pMap = new Map();
  passages.forEach(p => pMap.set(String(p.id ?? p.passage_id), p));

  const qs = Array.isArray(exam.questions) ? exam.questions : [];
  const groups = [];
  const passageGroupMap = new Map();

  qs.forEach((q, i) => {
    const meta = gradedList[i];
    const rawPid = q.passage_id ?? q.passageId;
    const hasP = rawPid !== null && rawPid !== undefined && rawPid !== '' && pMap.has(String(rawPid));
    if (hasP) {
      const pKey = `${meta.slot}::${rawPid}`;
      let g = passageGroupMap.get(pKey);
      if (!g) {
        const pObj = pMap.get(String(rawPid));
        g = {
          passage: pObj,
          slot: meta.slot,
          sectionLabel: meta.sectionLabel,
          items: []
        };
        groups.push(g);
        passageGroupMap.set(pKey, g);
      }
      g.items.push({ q, meta });
    } else {
      groups.push({
        passage: null,
        slot: meta.slot,
        sectionLabel: meta.sectionLabel,
        items: [{ q, meta }]
      });
    }
  });

  return groups.length ? groups : [{ passage: null, slot: 'math', sectionLabel: 'Phần thi', items: [] }];
}

function _renderReviewQuestionCard(q, meta, defaultOpenSol = true) {
  const { qIdx, displayNum, qType, uAns, gAns, diff, status } = meta;
  const { choices, statements, draggables } = parseQuestionOptions(q);
  const rawStem = q.stem_latex || q.content || q.question || '';
  let stemHtml = normalizeMathAndRichText(rawStem);
  const imgSrc = q.figure_url || q.image || q.imageUrl || null;
  const imgHtml = imgSrc
    ? `<div class="my-3.5 text-center"><img src="${escapeHtml(imgSrc)}" loading="lazy" style="max-width:100%;height:auto;max-height:320px;" class="mx-auto rounded-xl border border-slate-500/25" /></div>`
    : '';

  let interactionHtml = '';

  if (qType === 'short_answer') {
    const isMultiObj = uAns && typeof uAns === 'object' && !Array.isArray(uAns);
    let parsedG = gAns;
    if (typeof parsedG === 'string' && parsedG.trim().startsWith('{')) {
      try { parsedG = JSON.parse(parsedG); } catch {}
    }
    const gIsObj = parsedG && typeof parsedG === 'object' && !Array.isArray(parsedG);
    const gParts = gIsObj
      ? Object.keys(parsedG).sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0)).map(k => String(parsedG[k] ?? '').trim())
      : String(parsedG ?? '').split(';').map(s => s.trim());
    const uParts = isMultiObj
      ? Object.keys(uAns).sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0)).map(k => String(uAns[k] ?? '').trim())
      : (uAns !== undefined && uAns !== null && String(uAns).trim() !== '' ? String(uAns).split(';').map(s => s.trim()) : []);

    const blankRe = /\[___+\]|\[BLANK(?:_(\d+))?\]|_{3,}|\.{4,}|…{2,}/gi;
    let blankCounter = 0;

    stemHtml = stemHtml.split(/(<[^>]+>)/g).map(part => {
      if (part.startsWith('<')) return part;
      return part.replace(blankRe, (m, g1) => {
        blankCounter++;
        const bIdx = (g1 ? Math.max(1, parseInt(g1, 10)) : blankCounter) - 1;
        const uVal = isMultiObj ? String(uAns[`BLANK_${bIdx + 1}`] ?? '').trim() : (uParts[bIdx] ?? '');
        const gVal = gIsObj ? String(parsedG[`BLANK_${bIdx + 1}`] ?? '').trim() : (gParts[bIdx] ?? gParts[0] ?? '');
        const ok = uVal !== '' && gVal !== '' && uVal.replace(/,/g, '.').toUpperCase() === gVal.replace(/,/g, '.').toUpperCase();
        const inpCls = uVal === '' ? 'inp-skip' : (ok ? 'inp-right' : 'inp-wrong');
        const showVal = uVal !== '' ? escapeHtml(uVal) : 'Bỏ trống';
        return `<span class="erv-ctq-input ${inpCls}">${showVal}</span>${gVal ? `<span class="erv-dd-slot dd-right"><i class="fa-solid fa-check text-[11px]"></i>Đúng: ${escapeHtml(gVal)}</span>` : ''}`;
      });
    }).join('');

    if (blankCounter === 0) {
      const uDisplay = uParts.filter(Boolean).join('; ');
      const gDisplay = gParts.filter(Boolean).join('; ');
      const inpCls = !uDisplay ? 'inp-skip' : (status === 'right' ? 'inp-right' : 'inp-wrong');
      interactionHtml = `
        <div class="mt-4 pt-3 border-t border-slate-500/15 flex flex-wrap items-center gap-2.5 text-sm">
          <strong class="opacity-80">Đáp án của bạn:</strong>
          <span class="erv-ctq-input ${inpCls}">${uDisplay ? escapeHtml(uDisplay) : 'Bỏ trống'}</span>
          <span class="erv-dd-slot dd-right"><i class="fa-solid fa-check text-xs"></i> Đáp án đúng: ${escapeHtml(gDisplay || 'Đang cập nhật')}</span>
        </div>
      `;
    }
  } else if (qType === 'drag_drop') {
    let parsedG = gAns;
    if (typeof parsedG === 'string' && parsedG.trim().startsWith('{')) {
      try { parsedG = JSON.parse(parsedG); } catch {}
    }
    const gMap = (parsedG && typeof parsedG === 'object' && !Array.isArray(parsedG)) ? parsedG : {};
    const uMap = (uAns && typeof uAns === 'object' && !Array.isArray(uAns)) ? uAns : {};
    let blankCounter = 0;

    stemHtml = stemHtml.split(/(<[^>]+>)/g).map(part => {
      if (part.startsWith('<')) return part;
      return part.replace(/\[BLANK(?:_(\d+))?\]|\[___+\]|_{3,}/gi, (m, g1) => {
        blankCounter++;
        const num = g1 || blankCounter;
        const bKey = `BLANK_${num}`;
        const gVal = String(gMap[bKey] ?? '').trim();
        const uVal = String(uMap[bKey] ?? '').trim();
        const slotOk = uVal !== '' && gVal !== '' && uVal === gVal;
        const cls = uVal === '' ? 'dd-skip' : (slotOk ? 'dd-right' : 'dd-wrong');
        const label = uVal === ''
          ? `Bỏ trống${gVal ? ` (Đúng: ${escapeHtml(gVal)})` : ''}`
          : `${escapeHtml(uVal)}${gVal ? ` (Đúng: ${escapeHtml(gVal)})` : ''}`;
        return `<span class="opacity-75 font-mono text-xs mx-0.5">[ ${escapeHtml(num)} ]</span><span class="erv-dd-slot ${cls}">${label}</span>`;
      });
    }).join('');

    if (blankCounter === 0 && Object.keys(gMap).length > 0) {
      interactionHtml += `<div class="mt-3 flex flex-wrap gap-2.5">${Object.keys(gMap).map((bKey, idx) => {
        const gVal = String(gMap[bKey] ?? '').trim();
        const uVal = String(uMap[bKey] ?? '').trim();
        const slotOk = uVal !== '' && uVal === gVal;
        const cls = uVal === '' ? 'dd-skip' : (slotOk ? 'dd-right' : 'dd-wrong');
        const label = uVal === '' ? `Bỏ trống (Đúng: ${escapeHtml(gVal)})` : `${escapeHtml(uVal)} (Đúng: ${escapeHtml(gVal)})`;
        return `<div><span class="text-xs opacity-75 mr-1">[ ${idx + 1} ]</span><span class="erv-dd-slot ${cls}">${label}</span></div>`;
      }).join('')}</div>`;
    }

    if (draggables.length) {
      interactionHtml += `
        <div class="erv-dd-bank">
          <div class="text-[11px] font-extrabold uppercase tracking-wider opacity-65 mb-2">Danh sách lựa chọn kéo thả:</div>
          <div class="flex flex-wrap gap-2">
            ${draggables.map(d => `<span class="erv-dd-chip">${normalizeMathAndRichText(d)}</span>`).join('')}
          </div>
        </div>
      `;
    }
  } else if (qType === 'true_false') {
    const stmts = statements.length ? statements : choices;
    let parsedG = gAns;
    if (typeof parsedG === 'string' && parsedG.trim().startsWith('[')) {
      try { parsedG = JSON.parse(parsedG); } catch {}
    }
    const uArr = Array.isArray(uAns) ? uAns : [];
    const gArr = Array.isArray(parsedG) ? parsedG : [];
    const tfNorm = (v) => {
      if (v === null || v === undefined || v === '') return '';
      if (typeof v === 'boolean') return v ? 'T' : 'F';
      const s = String(v).trim().toUpperCase();
      if (['Đ', 'ĐÚNG', 'TRUE', 'T', '1'].includes(s)) return 'T';
      if (['S', 'SAI', 'FALSE', 'F', '0'].includes(s)) return 'F';
      return '';
    };

    interactionHtml = `<div class="mt-3">${stmts.map((stmt, sIdx) => {
      const letter = String.fromCharCode(97 + sIdx);
      const cleanStmt = normalizeMathAndRichText(String(stmt).replace(/^[a-d][\)\.\:]\s*/i, ''));
      const uVal = tfNorm(uArr[sIdx]);
      const gVal = tfNorm(gArr[sIdx]);
      const rowCls = uVal === '' ? '' : (uVal === gVal ? 'tf-row-right' : 'tf-row-wrong');
      const truePillCls = gVal === 'T' ? 'pill-true-ans' : (uVal === 'T' && gVal !== 'T' ? 'pill-user-wrong' : '');
      const falsePillCls = gVal === 'F' ? 'pill-true-ans' : (uVal === 'F' && gVal !== 'F' ? 'pill-user-wrong' : '');
      return `
        <div class="erv-tf-item ${rowCls}">
          <div class="flex items-start gap-2.5 flex-1 min-w-0">
            <strong class="shrink-0 opacity-85">${letter})</strong>
            <div class="flex-1 min-w-0 leading-relaxed">${cleanStmt}</div>
          </div>
          <div class="erv-tf-pills flex items-center gap-2 shrink-0">
            <span class="erv-tf-pill ${truePillCls}">${uVal === 'T' && gVal !== 'T' ? '<i class="fa-solid fa-xmark text-[10px]"></i>' : ''}Đúng</span>
            <span class="erv-tf-pill ${falsePillCls}">${uVal === 'F' && gVal !== 'F' ? '<i class="fa-solid fa-xmark text-[10px]"></i>' : ''}Sai</span>
          </div>
        </div>
      `;
    }).join('')}</div>`;
  } else if (qType === 'multi_select') {
    const toSet = (val) => {
      if (!val) return new Set();
      const arr = Array.isArray(val) ? val : String(val).replace(/^\[|\]$/g, '').split(/[,;|]+/);
      return new Set(arr.map(x => String(x).replace(/['"]/g, '').trim().toUpperCase()).filter(Boolean));
    };
    const uSet = toSet(uAns);
    const gSet = toSet(gAns);
    interactionHtml = `<div class="mt-3">${choices.map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const cleanOpt = normalizeMathAndRichText(String(opt).replace(/^[A-Z][\.\:\)]\s*/i, ''));
      const inG = gSet.has(letter), inU = uSet.has(letter);
      const rowCls = inG ? 'opt-right' : (inU ? 'opt-wrong' : '');
      const icon = inG ? '<i class="fa-solid fa-check"></i>' : (inU ? '<i class="fa-solid fa-xmark"></i>' : '');
      const note = inG && inU
        ? '<span class="erv-opt-note ml-auto text-xs font-extrabold text-emerald-500 shrink-0">✓ Chọn đúng</span>'
        : inG
          ? '<span class="erv-opt-note ml-auto text-xs font-extrabold text-amber-500 shrink-0">Đáp án đúng (bỏ sót)</span>'
          : inU
            ? '<span class="erv-opt-note ml-auto text-xs font-extrabold text-red-500 shrink-0">✕ Chọn thừa</span>'
            : '';
      return `<div class="erv-opt-row ${rowCls}"><span class="erv-opt-ind sq">${icon}</span><div class="flex-1 min-w-0"><strong class="mr-1.5">${letter}.</strong>${cleanOpt}</div>${note}</div>`;
    }).join('')}</div>`;
  } else {
    const uVal = String(uAns ?? '').trim().toUpperCase();
    const gVal = String(gAns ?? '').trim().toUpperCase();
    interactionHtml = `<div class="mt-3">${choices.map((opt, idx) => {
      const letter = String.fromCharCode(65 + idx);
      const cleanOpt = normalizeMathAndRichText(String(opt).replace(/^[A-Z][\.\:\)]\s*/i, ''));
      const isRightOpt = gVal === letter;
      const isUserWrong = uVal === letter && uVal !== gVal;
      const rowCls = isRightOpt ? 'opt-right' : (isUserWrong ? 'opt-wrong' : '');
      const icon = isRightOpt ? '<i class="fa-solid fa-check"></i>' : (isUserWrong ? '<i class="fa-solid fa-xmark"></i>' : '');
      const note = isRightOpt && uVal === letter
        ? '<span class="erv-opt-note ml-auto text-xs font-extrabold text-emerald-500 shrink-0">✓ Bạn chọn đúng</span>'
        : isRightOpt
          ? '<span class="erv-opt-note ml-auto text-xs font-extrabold text-emerald-500 shrink-0">✓ Đáp án đúng</span>'
          : isUserWrong
            ? '<span class="erv-opt-note ml-auto text-xs font-extrabold text-red-500 shrink-0">✕ Bạn chọn</span>'
            : '';
      return `<div class="erv-opt-row ${rowCls}"><span class="erv-opt-ind">${icon}</span><div class="flex-1 min-w-0"><strong class="mr-1.5">${letter}.</strong>${cleanOpt}</div>${note}</div>`;
    }).join('')}</div>`;
  }

  const numStr = String(displayNum);
  const statusBarHtml = status === 'right'
    ? `<div class="erv-status-bar st-right">Câu ${escapeHtml(numStr)}: ✓ Đúng</div>`
    : status === 'wrong'
      ? `<div class="erv-status-bar st-wrong">Câu ${escapeHtml(numStr)}: ✕ Sai</div>`
      : `<div class="erv-status-bar st-skip">Câu ${escapeHtml(numStr)}: Bỏ qua</div>`;

  const rawSol = q.solution_latex || q.explanation || '';
  const solHtml = rawSol
    ? normalizeMathAndRichText(rawSol)
    : '<span class="opacity-70 italic">Chưa có lời giải chi tiết cho câu hỏi này.</span>';

  return `
    <article id="erv-q-card-${qIdx}" class="erv-q-card">
      <div class="flex items-start gap-2.5 sm:gap-3.5">
        <span class="erv-q-num">${escapeHtml(numStr)}</span>
        <div class="flex-1 min-w-0 leading-relaxed break-words">${stemHtml}</div>
      </div>

      <div class="sm:pl-[44px] min-w-0">
        ${imgHtml}
        ${interactionHtml}
      </div>

      <div class="mt-4 flex justify-end">
        <span class="erv-diff-pill">Độ khó ${diff}</span>
      </div>

      ${statusBarHtml}

      <div class="erv-sol-card">
        <button type="button" class="erv-sol-toggle" onclick="window._toggleErvSolution(${qIdx})">
          <span class="inline-flex items-center gap-2"><i class="fa-solid fa-lightbulb text-xs"></i><span>Lời giải chi tiết</span></span>
          <span id="erv-sol-arrow-${qIdx}" class="text-xs font-mono">${defaultOpenSol ? '▼' : '▸'}</span>
        </button>
        <div id="erv-sol-body-${qIdx}" class="erv-sol-body ${defaultOpenSol ? '' : 'hidden'}">
          <div>${solHtml}</div>
          <div class="mt-3 pt-2 border-t border-slate-500/15 flex justify-end sm:hidden">
            <button type="button" onclick="window._toggleErvSolution(${qIdx})" class="text-xs font-bold opacity-75 hover:opacity-100 inline-flex items-center gap-1 py-1 px-2 rounded">
              <i class="fa-solid fa-chevron-up text-[10px]"></i><span>Thu gọn lời giải</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  `;
}

window._toggleErvSolution = function(qIdx) {
  const body = document.getElementById('erv-sol-body-' + qIdx);
  const arrow = document.getElementById('erv-sol-arrow-' + qIdx);
  if (!body) return;
  const willOpen = body.classList.contains('hidden');
  body.classList.toggle('hidden', !willOpen);
  if (arrow) arrow.textContent = willOpen ? '▼' : '▸';
  if (willOpen && !body.dataset.mathDone) {
    renderMath(body);
    body.dataset.mathDone = '1';
  }
};

window._toggleAllErvSolutions = function() {
  if (!_ervState) return;
  _ervState.openAllSolutions = !_ervState.openAllSolutions;
  const open = _ervState.openAllSolutions;
  const btn = document.getElementById('erv-btn-toggle-all-sol');
  if (btn) btn.innerHTML = open ? '<i class="fa-solid fa-eye-slash"></i><span class="hidden sm:inline">Thu gọn giải</span>' : '<i class="fa-solid fa-book-open"></i><span class="hidden sm:inline">Mở hết giải</span>';
  const root = document.getElementById('dao-exam-review-room');
  if (!root) return;
  root.querySelectorAll('[id^="erv-sol-body-"]').forEach(el => {
    const idNum = el.id.replace('erv-sol-body-', '');
    el.classList.toggle('hidden', !open);
    const arr = document.getElementById('erv-sol-arrow-' + idNum);
    if (arr) arr.textContent = open ? '▼' : '▸';
    if (open && !el.dataset.mathDone) {
      renderMath(el);
      el.dataset.mathDone = '1';
    }
  });
};

window._changeErvFontSize = function(delta) {
  if (!_ervState) return;
  _ervState.fontSize = Math.min(22, Math.max(13, (_ervState.fontSize || 16) + delta));
  const root = document.getElementById('dao-exam-review-room');
  if (root) root.style.setProperty('--erv-font-size', _ervState.fontSize + 'px');
  const lbl = document.getElementById('erv-font-size-val');
  if (lbl) lbl.textContent = _ervState.fontSize + 'px';
};

window._toggleErvDark = function() {
  const root = document.getElementById('dao-exam-review-room');
  if (!root) return;
  const next = !root.classList.contains('erv-dark');
  root.classList.toggle('erv-dark', next);
  ['erv-dark-icon', 'erv-dark-icon-mob'].forEach(id => {
    const ic = document.getElementById(id);
    if (ic) ic.className = next ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon';
  });
};

window._toggleErvDrawer = function(force) {
  const sider = document.getElementById('erv-sider-panel');
  const bd = document.getElementById('erv-drawer-backdrop');
  if (!sider) return;
  const open = force === undefined ? !sider.classList.contains('drawer-open') : !!force;
  sider.classList.toggle('drawer-open', open);
  if (bd) bd.classList.toggle('open', open);
};

window._navErvGroup = function(delta) {
  if (!_ervState) return;
  const next = _ervState.groupIdx + delta;
  if (next < 0 || next >= _ervState.groups.length) return;
  _ervState.groupIdx = next;
  _renderActiveErvGroup();
};

function _scrollErvCardIntoPane(card) {
  if (!card) return;
  const isMobileStack = typeof window.innerWidth === 'number' && window.innerWidth < 1024;
  const scroller = isMobileStack
    ? document.getElementById('erv-center-stage')
    : document.getElementById('erv-questions-pane');
  if (scroller && typeof scroller.getBoundingClientRect === 'function' && typeof card.getBoundingClientRect === 'function') {
    const sRect = scroller.getBoundingClientRect();
    const cRect = card.getBoundingClientRect();
    const nextTop = Math.max(0, scroller.scrollTop + (cRect.top - sRect.top) - 14);
    if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top: nextTop, behavior: 'smooth' });
    else scroller.scrollTop = nextTop;
  }
  const root = document.getElementById('dao-exam-review-room');
  if (root) root.scrollTop = 0;
}

window._toggleErvMobilePassage = function() {
  const pPane = document.getElementById('erv-passage-pane');
  const btn = document.getElementById('erv-mob-pass-toggle');
  if (!pPane) return;
  const collapsed = pPane.classList.toggle('erv-mob-collapsed');
  if (btn) btn.innerHTML = collapsed
    ? '<i class="fa-solid fa-chevron-down"></i><span>Mở ngữ liệu</span>'
    : '<i class="fa-solid fa-chevron-up"></i><span>Thu gọn</span>';
};

window._scrollErvToQuestions = function() {
  const qPane = document.getElementById('erv-questions-pane');
  const firstCard = qPane?.querySelector('.erv-q-card') || qPane;
  if (firstCard) _scrollErvCardIntoPane(firstCard);
};

window._jumpToErvQuestion = function(qIdx) {
  if (!_ervState) return;
  window._toggleErvDrawer(false);
  const gIdx = _ervState.groups.findIndex(g => g.items.some(it => it.meta.qIdx === qIdx));
  if (gIdx >= 0 && gIdx !== _ervState.groupIdx) {
    _ervState.groupIdx = gIdx;
    _renderActiveErvGroup();
  }
  const targetGroup = _ervState.groups[gIdx >= 0 ? gIdx : _ervState.groupIdx];
  const isMob = typeof window.innerWidth === 'number' && window.innerWidth < 1024;
  if (targetGroup && (targetGroup.items.length > 1 || (targetGroup.passage && isMob))) {
    setTimeout(() => {
      const card = document.getElementById('erv-q-card-' + qIdx);
      if (card) {
        _scrollErvCardIntoPane(card);
        card.classList.add('flash-focus');
        setTimeout(() => card.classList.remove('flash-focus'), 1100);
      }
    }, 45);
  }
};

function _renderActiveErvGroup() {
  if (!_ervState) return;
  const root = document.getElementById('dao-exam-review-room');
  if (!root) return;
  const group = _ervState.groups[_ervState.groupIdx];
  if (!group) return;

  const hasPassage = !!group.passage;
  root.classList.toggle('has-passage', hasPassage);

  const pPane = document.getElementById('erv-passage-pane');
  const pResizer = document.getElementById('erv-passage-resizer');
  const pHead = document.getElementById('erv-passage-head');
  const pBody = document.getElementById('erv-passage-scroll');
  const qPane = document.getElementById('erv-questions-pane');
  const centerStage = document.getElementById('erv-center-stage');
  const mapBtn = document.getElementById('erv-btn-open-map');
  const secBadge = document.getElementById('erv-section-badge');

  if (secBadge) {
    secBadge.textContent = group.sectionLabel || '';
    secBadge.classList.toggle('hidden', !group.sectionLabel);
  }

  // Nút Menu trên thanh đầu: hiện ở giao diện chia đôi Ngữ liệu (như phòng thi Đọc hiểu/Khoa học) hoặc trên màn nhỏ
  if (mapBtn) {
    mapBtn.className = hasPassage
      ? 'px-2.5 sm:px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 text-red-400 hover:bg-red-500/25 text-xs font-bold inline-flex items-center gap-1.5'
      : 'lg:hidden px-2.5 sm:px-3 py-1.5 rounded-lg bg-red-500/15 border border-red-500/35 text-red-400 text-xs font-bold inline-flex items-center gap-1.5';
  }

  if (hasPassage) {
    pPane.classList.remove('hidden', 'erv-mob-collapsed');
    pResizer.classList.remove('hidden');
    const qCnt = group.items.length;
    pHead.innerHTML = `
      <div class="flex items-center min-w-0 flex-1">
        <i class="fa-solid fa-book-open mr-2 shrink-0"></i>
        <span class="truncate">${escapeHtml(group.passage.title || 'Ngữ Liệu')}</span>
      </div>
      <div class="lg:hidden flex items-center gap-1.5 shrink-0">
        <button type="button" id="erv-mob-pass-toggle" onclick="window._toggleErvMobilePassage()" class="px-2 py-1 rounded-md border border-slate-500/30 text-[11px] font-bold inline-flex items-center gap-1">
          <i class="fa-solid fa-chevron-up"></i><span>Thu gọn</span>
        </button>
        <button type="button" onclick="window._scrollErvToQuestions()" class="px-2.5 py-1 rounded-md bg-[var(--primary)] text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-sm">
          <i class="fa-solid fa-arrow-down"></i><span>Câu hỏi (${qCnt})</span>
        </button>
      </div>
    `;
    pBody.innerHTML = renderPassageRichHtml(group.passage);
    pBody.scrollTop = 0;
    renderMath(pBody);
  } else {
    pPane.classList.add('hidden');
    pPane.classList.remove('erv-mob-collapsed');
    pResizer.classList.add('hidden');
  }

  // Ở màn 1 câu (Toán), mở sẵn lời giải để đọc ngay; ở màn Ngữ liệu nhiều câu, giữ gọn theo _ervState.openAllSolutions
  const defaultOpen = group.items.length === 1 ? true : !!_ervState.openAllSolutions;
  qPane.innerHTML = group.items.map(({ q, meta }) => _renderReviewQuestionCard(q, meta, defaultOpen)).join('');
  qPane.scrollTop = 0;
  if (centerStage) centerStage.scrollTop = 0;
  root.scrollTop = 0;
  renderMath(qPane);
  if (centerStage && typeof window.enhanceExamZoomImages === 'function') {
    window.enhanceExamZoomImages(centerStage);
  }

  // Nhãn thanh điều hướng đáy (giống hệt chân Phòng Thi)
  const totalQ = _ervState.gradedList.length;
  const firstSeq = group.items[0]?.meta?.seqNum || 1;
  const lastSeq = group.items[group.items.length - 1]?.meta?.seqNum || firstSeq;
  const prevLabelEl = document.getElementById('erv-prev-btn-label');
  const nextLabelEl = document.getElementById('erv-next-btn-label');
  const footInfoEl = document.getElementById('erv-footer-indicator');

  if (prevLabelEl) prevLabelEl.textContent = hasPassage ? 'Ngữ liệu trước' : 'Câu trước';
  if (nextLabelEl) nextLabelEl.textContent = hasPassage ? 'Ngữ liệu tiếp' : 'Câu tiếp';
  if (footInfoEl) {
    footInfoEl.textContent = firstSeq === lastSeq
      ? `Câu ${firstSeq} / ${totalQ}`
      : `Câu ${firstSeq}–${lastSeq} / ${totalQ}`;
  }

  const prevBtns = root.querySelectorAll('.erv-prev-grp-btn');
  const nextBtns = root.querySelectorAll('.erv-next-grp-btn');
  prevBtns.forEach(b => { b.disabled = _ervState.groupIdx <= 0; });
  nextBtns.forEach(b => { b.disabled = _ervState.groupIdx >= _ervState.groups.length - 1; });

  // Đánh dấu ĐÚNG câu / cụm câu hiện tại trong Menu (không khoanh 40 câu cùng lúc!)
  const activeSet = new Set(group.items.map(it => it.meta.qIdx));
  root.querySelectorAll('.erv-q-dot').forEach(dot => {
    dot.classList.toggle('dot-active', activeSet.has(Number(dot.dataset.qidx)));
  });
  root.querySelectorAll('.erv-sec-label').forEach(lbl => {
    lbl.classList.toggle('sec-active', lbl.dataset.slot === group.slot);
  });
}

window.closeExamReviewRoom = function() {
  if (_ervKeyHandler) {
    if (typeof window.removeEventListener === 'function') window.removeEventListener('keydown', _ervKeyHandler);
    _ervKeyHandler = null;
  }
  const el = document.getElementById('dao-exam-review-room');
  if (el) el.remove();
  _ervState = null;
  if (!document.querySelector('.dao-modal-backdrop.active') && !document.getElementById('exam-room-overlay')?.classList.contains('active')) {
    document.body.style.overflow = '';
  }
};

window.openExamReviewRoom = async function({ examId, examTitle = 'Đề Thi TSA', examCode = '', userAnswers = {}, preloadedExam = null, zIndex = 10040 } = {}) {
  if (!examId && !preloadedExam) return;
  window.closeExamReviewRoom();

  const isDark = document.documentElement?.classList?.contains('dao-dark') !== false;
  const root = document.createElement('div');
  root.id = 'dao-exam-review-room';
  if (isDark) root.classList.add('erv-dark');
  root.style.zIndex = String(zIndex);
  root.innerHTML = `
    <div class="flex-1 flex flex-col items-center justify-center gap-3">
      <i class="fa-solid fa-spinner fa-spin text-3xl text-[var(--primary)]"></i>
      <div class="text-sm font-semibold opacity-80">Đang mở giao diện bài làm & Chân Giải...</div>
    </div>
  `;
  document.body.appendChild(root);
  document.body.style.overflow = 'hidden';

  try {
    let exam = preloadedExam;
    if (!exam) {
      const res = await api(`/api/exams?action=review&id=${encodeURIComponent(examId)}`, {}, { method: 'GET' });
      if (!res?.ok || !res.exam) throw new Error('Không tải được dữ liệu đề thi gốc (đề có thể đã bị xóa).');
      exam = res.exam;
    }

    const qs = Array.isArray(exam.questions) ? exam.questions : [];
    const isCombo = !!(exam.is_combo || exam.type === 'full');
    const gradedList = qs.map((q, idx) => _gradeQuestionForFullReview(q, userAnswers, idx, exam));
    const rightCnt = gradedList.filter(g => g.status === 'right').length;
    const wrongCnt = gradedList.filter(g => g.status === 'wrong').length;
    const skipCnt = gradedList.filter(g => g.status === 'skipped').length;
    const groups = _buildExamReviewGroups(exam, gradedList);

    _ervState = {
      exam,
      isCombo,
      gradedList,
      groups,
      groupIdx: 0,
      openAllSolutions: false,
      fontSize: 16
    };

    const uName = window.currentUser?.name || (window.currentUser?.email ? window.currentUser.email.split('@')[0] : 'Đạo Hữu');
    const cleanCode = (examCode || exam.code || '') && !isAutoGeneratedExamId(examCode || exam.code || '') ? (examCode || exam.code) : '';
    const displayTitle = examTitle || exam.title || 'Chi Tiết Bài Làm';

    // Xây dựng lưới Menu full câu (ví dụ 1 -> 100 liên tục, có chia nhãn phần nếu là Đề Gộp)
    let gridDotsHtml = '';
    let lastSlot = null;
    gradedList.forEach(g => {
      if (isCombo && g.slot !== lastSlot) {
        lastSlot = g.slot;
        gridDotsHtml += `<div class="erv-sec-label" data-slot="${escapeHtml(g.slot)}">${escapeHtml(g.sectionLabel)}</div>`;
      }
      const cls = g.status === 'right' ? 'dot-right' : (g.status === 'wrong' ? 'dot-wrong' : '');
      gridDotsHtml += `<button type="button" class="erv-q-dot ${cls}" data-qidx="${g.qIdx}" onclick="window._jumpToErvQuestion(${g.qIdx})" title="Câu ${escapeHtml(g.displayNum)}">${escapeHtml(g.displayNum)}</button>`;
    });

    root.innerHTML = `
      <header class="erv-topbar">
        <div class="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1">
          <img src="https://i.ibb.co/qLFHMS5Y/H-c-gi-m-t-gi-a-m-y-n-i-Photoroom.png" alt="Logo" style="width:32px;height:32px;min-width:32px;" class="rounded-lg object-contain shrink-0" />
          <div class="min-w-0 flex-1">
            <h2 class="erv-title-text font-bold text-sm sm:text-base truncate leading-tight" title="${escapeHtml(displayTitle)}">${escapeHtml(displayTitle)}</h2>
            <div class="flex items-center gap-2 text-[11px] opacity-75">
              <span id="erv-section-badge" class="font-semibold text-[var(--primary)] truncate"></span>
              ${cleanCode ? `<span class="hidden sm:inline shrink-0">• Mã: ${escapeHtml(cleanCode)}</span>` : ''}
            </div>
          </div>
        </div>

        <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button type="button" id="erv-btn-toggle-all-sol" onclick="window._toggleAllErvSolutions()" class="h-8 px-2.5 rounded-lg border border-slate-500/25 hover:border-[var(--primary)] text-xs font-bold inline-flex items-center justify-center gap-1.5" title="Mở hoặc đóng toàn bộ lời giải">
            <i class="fa-solid fa-book-open text-[var(--primary)]"></i><span class="hidden sm:inline">Mở hết giải</span>
          </button>
          <div class="hidden sm:flex items-center rounded-lg border border-slate-500/25 overflow-hidden text-xs font-bold h-8">
            <button type="button" onclick="window._changeErvFontSize(-1)" class="px-2 h-full hover:bg-slate-500/15">A-</button>
            <button type="button" onclick="window._changeErvFontSize(1)" class="px-2 h-full border-l border-slate-500/25 hover:bg-slate-500/15">A+</button>
          </div>
          <button type="button" onclick="window._toggleErvDark()" class="hidden sm:inline-flex w-8 h-8 rounded-lg border border-slate-500/25 items-center justify-center text-xs hover:border-[var(--primary)]" title="Đổi giao diện Sáng / Tối">
            <i id="erv-dark-icon" class="${isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon'}"></i>
          </button>
          <button type="button" id="erv-btn-open-map" onclick="window._toggleErvDrawer()" class="lg:hidden h-8 px-2.5 sm:px-3 rounded-lg bg-red-500/15 border border-red-500/35 text-red-400 text-xs font-bold inline-flex items-center gap-1.5">
            <i class="fa-solid fa-table-cells"></i><span>Menu</span>
          </button>
          <button type="button" onclick="window.closeExamReviewRoom()" class="h-8 px-2.5 sm:px-3 rounded-lg bg-[#ce1628] hover:bg-[#b91c1c] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm" title="Thoát xem lại">
            <i class="fa-solid fa-right-from-bracket"></i><span class="hidden sm:inline">Thoát xem lại</span>
          </button>
        </div>
      </header>

      <div class="erv-workspace">
        <div id="erv-center-stage" class="erv-center">
          <div id="erv-passage-pane" class="erv-passage-pane hidden">
            <div id="erv-passage-head" class="erv-passage-head">Ngữ Liệu</div>
            <div id="erv-passage-scroll" class="erv-passage-scroll"></div>
          </div>
          <div id="erv-passage-resizer" class="erv-resizer hidden"></div>

          <div class="erv-main-col">
            <div id="erv-questions-pane" class="erv-questions-pane"></div>
            <footer class="erv-footer">
              <div class="flex items-center gap-1.5 sm:gap-2">
                <button type="button" onclick="window._navErvGroup(-1)" class="erv-prev-grp-btn erv-nav-btn">
                  <i class="fa-solid fa-chevron-left text-xs"></i><span id="erv-prev-btn-label">Câu trước</span>
                </button>
                <button type="button" onclick="window._navErvGroup(1)" class="erv-next-grp-btn erv-nav-btn">
                  <span id="erv-next-btn-label">Câu tiếp</span><i class="fa-solid fa-chevron-right text-xs"></i>
                </button>
              </div>
              <div class="flex items-center gap-1.5 text-xs sm:text-sm font-bold opacity-85 num-font whitespace-nowrap">
                <i class="fa-solid fa-list-ol text-[var(--primary)]"></i>
                <span id="erv-footer-indicator">Câu 1 / ${qs.length}</span>
              </div>
            </footer>
          </div>
        </div>

        <div id="erv-drawer-backdrop" class="erv-drawer-backdrop" onclick="window._toggleErvDrawer(false)"></div>
        <aside id="erv-sider-panel" class="erv-sider">
          <div class="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between">
            <span class="text-xs font-extrabold uppercase tracking-wider">Thông tin & Bản đồ câu</span>
            <button type="button" onclick="window._toggleErvDrawer(false)" class="w-8 h-8 rounded-full hover:bg-slate-500/15 flex items-center justify-center opacity-80 hover:opacity-100"><i class="fa-solid fa-xmark"></i></button>
          </div>

          <div class="p-4 space-y-3 border-b border-slate-500/15">
            <div class="flex items-center justify-between text-xs gap-2">
              <span class="opacity-65 shrink-0">Họ tên</span>
              <strong class="text-[var(--primary)] truncate">${escapeHtml(uName)}</strong>
            </div>
            ${cleanCode ? `<div class="flex items-center justify-between text-xs gap-2 sm:hidden"><span class="opacity-65 shrink-0">Mã đề</span><strong class="font-mono truncate">${escapeHtml(cleanCode)}</strong></div>` : ''}
            <div class="sm:hidden flex items-center justify-between gap-2 pt-1 pb-1 border-y border-slate-500/15 text-xs">
              <div class="inline-flex items-center gap-1.5">
                <span class="opacity-75 font-semibold">Cỡ chữ:</span>
                <button type="button" onclick="window._changeErvFontSize(-1)" class="px-2.5 py-1 rounded border border-slate-500/30 font-extrabold">A-</button>
                <span id="erv-font-size-val" class="font-mono text-[11px] w-8 text-center">16px</span>
                <button type="button" onclick="window._changeErvFontSize(1)" class="px-2.5 py-1 rounded border border-slate-500/30 font-extrabold">A+</button>
              </div>
              <button type="button" onclick="window._toggleErvDark()" class="px-2.5 py-1 rounded border border-slate-500/30 font-bold inline-flex items-center gap-1.5">
                <i id="erv-dark-icon-mob" class="${isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon'}"></i>
                <span>Sáng/Tối</span>
              </button>
            </div>
            <div class="flex flex-wrap items-center gap-1.5 text-[11px] font-extrabold">
              <span class="px-2 py-0.5 rounded bg-slate-500/15 border border-slate-500/25">Tổng: ${qs.length}</span>
              <span class="px-2 py-0.5 rounded bg-emerald-600 text-white">Đúng: ${rightCnt}</span>
              <span class="px-2 py-0.5 rounded bg-red-600 text-white">Sai: ${wrongCnt}</span>
              <span class="px-2 py-0.5 rounded bg-slate-200 text-slate-800">Bỏ qua: ${skipCnt}</span>
            </div>
            <button type="button" onclick="window.closeExamReviewRoom()" class="w-full py-2.5 rounded-lg bg-[#ce1628] hover:bg-[#b91c1c] text-white text-xs font-extrabold transition">
              Thoát xem lại
            </button>
          </div>

          <div class="p-4 flex-1 overflow-y-auto">
            <div class="erv-q-grid">${gridDotsHtml}</div>
          </div>

          <div class="p-4 border-t border-slate-500/15 text-xs flex items-center justify-between">
            <span class="opacity-70">Kết quả đạt được</span>
            <strong class="text-[var(--primary)] font-mono text-sm">${rightCnt}/${qs.length} câu (${Math.round((rightCnt / Math.max(1, qs.length)) * 100)}%)</strong>
          </div>
        </aside>
      </div>
    `;

    // Phím tắt mũi tên Trái / Phải để lướt nhanh câu trong chế độ Xem lại
    _ervKeyHandler = (ev) => {
      if (!_ervState) return;
      if (ev.key === 'ArrowRight') window._navErvGroup(1);
      else if (ev.key === 'ArrowLeft') window._navErvGroup(-1);
      else if (ev.key === 'Escape') window.closeExamReviewRoom();
    };
    window.addEventListener('keydown', _ervKeyHandler);

    const resizer = document.getElementById('erv-passage-resizer');
    const center = document.getElementById('erv-center-stage');
    if (resizer && center) {
      resizer.onmousedown = (ev) => {
        ev.preventDefault();
        const move = (me) => {
          const rect = center.getBoundingClientRect();
          const pct = Math.min(80, Math.max(24, ((me.clientX - rect.left) / Math.max(1, rect.width)) * 100));
          center.style.setProperty('--erv-passage-w', pct.toFixed(1) + '%');
        };
        const up = () => {
          window.removeEventListener('mousemove', move);
          window.removeEventListener('mouseup', up);
        };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
      };
    }

    _renderActiveErvGroup();
    const rvStage = document.getElementById('erv-center-stage');
    if (rvStage && typeof window.enhanceExamZoomImages === 'function') window.enhanceExamZoomImages(rvStage);
  } catch (err) {
    root.innerHTML = `
      <div class="flex-1 flex flex-col items-center justify-center gap-4 p-6 text-center">
        <i class="fa-solid fa-triangle-exclamation text-4xl text-red-500"></i>
        <div class="font-bold text-base">${escapeHtml(err.message || 'Không thể mở bài làm')}</div>
        <button type="button" onclick="window.closeExamReviewRoom()" class="btn-dao btn-gold text-xs">Đóng lại</button>
      </div>
    `;
  }
};

function isSecurityBypassed() {
  return !!(
    window.currentUser &&
    window.currentUser.role === 'super_admin' &&
    localStorage.getItem('daidao_allow_f12') === 'true'
  );
}

function showDaoSecurityLock() {
  let lock = document.getElementById('dao-security-lock');
  if (!lock) {
    lock = document.createElement('div');
    lock.id = 'dao-security-lock';
    lock.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:#050811;color:#fde68a;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:24px;text-align:center;font-family:sans-serif;user-select:none;';
    lock.innerHTML = '<div style="max-width:460px;padding:32px;border-radius:20px;border:1px solid rgba(245,158,11,0.35);background:rgba(15,23,42,0.95);box-shadow:0 20px 60px rgba(0,0,0,0.7);"><div style="font-size:42px;margin-bottom:12px;">🛡️</div><div style="font-size:20px;font-weight:800;margin-bottom:10px;color:#fbbf24;">Hộ Sơn Đại Trận Đã Kích Hoạt</div><div style="font-size:14px;line-height:1.6;color:#e2e8f0;">Phát hiện Công cụ nhà phát triển (DevTools) đang mở. Vui lòng đóng DevTools để tiếp tục sử dụng hoặc làm bài thi.</div></div>';
    document.body.appendChild(lock);
  }
}

function hideDaoSecurityLock() {
  const lock = document.getElementById('dao-security-lock');
  if (lock) lock.remove();
}

function initSecurityGuard() {
  let lastWarnAt = 0;
  const warnBlocked = () => {
    const now = Date.now();
    if (now - lastWarnAt < 2000) return;
    lastWarnAt = now;
    if (typeof toast === 'function') toast('Hộ Sơn Đại Trận đã phong ấn thao tác này!', 'warning', 'Cấm Chế');
  };

  const isEditableTarget = (el) => {
    if (!el || !el.tagName) return false;
    const tag = el.tagName.toUpperCase();
    return tag === 'INPUT' || tag === 'TEXTAREA' || el.isContentEditable || !!(el.closest && el.closest('#gemini-prompt-text'));
  };

  // Lớp 1: Chặn phím tắt (capture phase)
  document.addEventListener('keydown', e => {
    if (isSecurityBypassed()) return;
    const key = e.key ? e.key.toUpperCase() : '';
    const isF12 = key === 'F12' || e.keyCode === 123;
    const isWinDevtools = e.ctrlKey && e.shiftKey && ['I', 'J', 'C', 'K', 'M'].includes(key);
    const isMacDevtools = e.metaKey && e.altKey && ['I', 'J', 'C', 'K', 'U'].includes(key);
    const isSourceOrSave = (e.ctrlKey || e.metaKey) && ['U', 'S', 'P'].includes(key);

    if (isF12 || isWinDevtools || isMacDevtools || isSourceOrSave) {
      e.preventDefault();
      e.stopPropagation();
      warnBlocked();
    }
  }, true);

  // Lớp 2: Chặn chuột phải, bôi đen, sao chép (trừ input/textarea/prompt, không chặn dragstart)
  document.addEventListener('contextmenu', e => {
    if (isSecurityBypassed()) return;
    e.preventDefault();
    e.stopPropagation();
    warnBlocked();
  }, true);

  ['copy', 'cut'].forEach(evtName => {
    document.addEventListener(evtName, e => {
      if (isSecurityBypassed() || isEditableTarget(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      warnBlocked();
    }, true);
  });

  document.addEventListener('selectstart', e => {
    if (isSecurityBypassed() || isEditableTarget(e.target)) return;
    e.preventDefault();
  }, true);
}

document.addEventListener('DOMContentLoaded', () => {
  initSecurityGuard();
  if (typeof window._mountDaoThemeWidget === 'function') window._mountDaoThemeWidget();
  document.addEventListener('click', () => {
    document.getElementById('dao-bell-dropdown')?.classList.add('hidden');
  });
});

/* ============================================================================
   PHÓNG TO & XEM ẢNH TRONG ĐỀ THI (LIGHTBOX + NÚT PHÓNG TO GÓC ẢNH)
   ============================================================================ */
(function initExamImageLightboxSystem() {
  let _lbScale = 1;
  let _lbKeyHandler = null;

  window.closeExamImageLightbox = function closeExamImageLightbox() {
    document.getElementById('dao-img-lightbox')?.remove();
    if (_lbKeyHandler) {
      window.removeEventListener('keydown', _lbKeyHandler);
      _lbKeyHandler = null;
    }
  };

  window.openExamImageLightbox = function openExamImageLightbox(src, caption = '') {
    if (!src || !document.body) return;
    window.closeExamImageLightbox();
    _lbScale = 1;

    const lb = document.createElement('div');
    lb.id = 'dao-img-lightbox';
    lb.innerHTML = `
      <div class="dao-lb-bar">
        <div class="dao-lb-caption">${escapeHtml(caption || 'Xem chi tiết hình ảnh đề thi')}</div>
        <div class="dao-lb-controls">
          <button type="button" id="dao-lb-out" class="dao-lb-btn" title="Thu nhỏ"><i class="fa-solid fa-magnifying-glass-minus"></i></button>
          <button type="button" id="dao-lb-reset" class="dao-lb-btn" title="Kích thước chuẩn"><span id="dao-lb-pct">100%</span></button>
          <button type="button" id="dao-lb-in" class="dao-lb-btn" title="Phóng to"><i class="fa-solid fa-magnifying-glass-plus"></i></button>
          <button type="button" id="dao-lb-close" class="dao-lb-btn close-btn" title="Đóng (ESC)"><i class="fa-solid fa-xmark"></i><span>Đóng</span></button>
        </div>
      </div>
      <div id="dao-lb-stage" class="dao-lb-stage">
        <img id="dao-lb-img" class="dao-lb-img" src="${escapeHtml(src)}" alt="Hình đề thi" />
      </div>
    `;
    document.body.appendChild(lb);

    const imgEl = document.getElementById('dao-lb-img');
    const pctEl = document.getElementById('dao-lb-pct');
    const applyScale = (next) => {
      _lbScale = Math.max(0.5, Math.min(3.0, Math.round(next * 100) / 100));
      if (imgEl) imgEl.style.transform = `scale(${_lbScale})`;
      if (pctEl) pctEl.textContent = `${Math.round(_lbScale * 100)}%`;
    };

    document.getElementById('dao-lb-in')?.addEventListener('click', () => applyScale(_lbScale + 0.25));
    document.getElementById('dao-lb-out')?.addEventListener('click', () => applyScale(_lbScale - 0.25));
    document.getElementById('dao-lb-reset')?.addEventListener('click', () => applyScale(1));
    document.getElementById('dao-lb-close')?.addEventListener('click', window.closeExamImageLightbox);
    document.getElementById('dao-lb-stage')?.addEventListener('click', (e) => {
      if (e.target.id === 'dao-lb-stage') window.closeExamImageLightbox();
    });
    document.getElementById('dao-lb-stage')?.addEventListener('wheel', (e) => {
      e.preventDefault();
      applyScale(_lbScale + (e.deltaY < 0 ? 0.15 : -0.15));
    }, { passive: false });

    _lbKeyHandler = (ev) => {
      if (ev.key === 'Escape') window.closeExamImageLightbox();
      else if (ev.key === '+' || ev.key === '=') applyScale(_lbScale + 0.25);
      else if (ev.key === '-') applyScale(_lbScale - 0.25);
      else if (ev.key === '0') applyScale(1);
    };
    window.addEventListener('keydown', _lbKeyHandler);
  };

  const syncZoomBoxSize = (boxEl, imgEl) => {
    if (!boxEl || !imgEl || !imgEl.naturalWidth || !imgEl.naturalHeight) return;
    const isQuestionImg = !!(imgEl.closest('.er-question-card') || imgEl.closest('.erv-q-card'));
    const capW = isQuestionImg ? 500 : 540;
    const capH = isQuestionImg ? 280 : 310;
    const ratio = imgEl.naturalWidth / imgEl.naturalHeight;
    const fittedW = Math.floor(Math.min(imgEl.naturalWidth, capW, (capH - 2) * ratio + 2));
    if (fittedW > 0) {
      boxEl.style.maxWidth = `min(100%, ${fittedW}px)`;
      boxEl.style.width = '100%';
      boxEl.classList.add('is-sized');
    }
  };

  window.enhanceExamZoomImages = function enhanceExamZoomImages(rootEl) {
    if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
    rootEl.querySelectorAll('img').forEach(img => {
      if (!img || !img.src) return;
      if (img.classList.contains('dao-apng-frame') || img.closest('.er-header') || img.closest('.erv-topbar')) return;

      if (img.dataset.daoZoomReady === '1') {
        const existingBox = img.closest('.dao-zoomable-img-box');
        if (existingBox && !existingBox.classList.contains('is-sized') && img.complete && img.naturalWidth > 0) {
          syncZoomBoxSize(existingBox, img);
        }
        return;
      }
      img.dataset.daoZoomReady = '1';

      const figCap = img.closest('figure')?.querySelector('figcaption')?.textContent?.trim() || img.alt || '';
      const parent = img.parentElement;
      if (parent && !parent.classList.contains('dao-zoomable-img-box')) {
        const box = document.createElement('div');
        box.className = 'dao-zoomable-img-box';
        parent.insertBefore(box, img);
        box.appendChild(img);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'dao-img-zoom-btn';
        btn.title = 'Phóng to hình ảnh';
        btn.setAttribute('aria-label', 'Phóng to hình ảnh');
        btn.innerHTML = '<i class="fa-solid fa-magnifying-glass-plus"></i>';
        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          window.openExamImageLightbox(img.src, figCap);
        });
        box.appendChild(btn);

        if (img.complete && img.naturalWidth > 0) {
          syncZoomBoxSize(box, img);
        } else {
          img.addEventListener('load', () => syncZoomBoxSize(box, img), { once: true });
        }
      }

      img.addEventListener('click', (ev) => {
        ev.stopPropagation();
        window.openExamImageLightbox(img.src, figCap);
      });
    });
  };
})();

/* ============================================================================
   TÍNH NĂNG 1: TÙY CHỈNH MÀU GIAO DIỆN (BẢNG MÀU TU TIÊN, SÁNG/TỐI, HIỆU ỨNG NỀN)
   ============================================================================ */
(function initDaoThemeSystem() {
  const STORAGE_KEY = 'daidao_theme_prefs';
  const DEFAULT_PREFS = { color: '#b91c1c', lightMode: true, bgEffects: true, fyHidden: false, updated_at: 0 };
  const PRESET_SWATCHES = [
    { hex: '#b91c1c', name: 'Huyết Viêm (Mặc định)' },
    { hex: '#7c3aed', name: 'Tử Lôi Huyền Công' },
    { hex: '#2563eb', name: 'Thanh Thiên Kiếm Ý' },
    { hex: '#10b981', name: 'Thanh Mộc Trường Sinh' },
    { hex: '#f59e0b', name: 'Hoàng Kim Đế Đạo' },
    { hex: '#ec4899', name: 'Hồng Liên Nghiệp Hỏa' },
    { hex: '#0891b2', name: 'Hàn Băng Cực Cảnh' },
    { hex: '#475569', name: 'Huyền Thiết Cổ Thạch' }
  ];

  let currentPrefs = loadLocalPrefs();
  let syncTimer = null;

  function normalizeHex(hex) {
    const s = String(hex || '').trim().toLowerCase();
    return /^#[0-9a-f]{6}$/.test(s) ? s : DEFAULT_PREFS.color;
  }

  function loadLocalPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_PREFS };
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return { ...DEFAULT_PREFS };
      return {
        color: normalizeHex(parsed.color),
        lightMode: parsed.lightMode !== false,
        bgEffects: parsed.bgEffects !== false,
        fyHidden: parsed.fyHidden === true,
        updated_at: Number(parsed.updated_at) || 0
      };
    } catch {
      return { ...DEFAULT_PREFS };
    }
  }

  function saveLocalPrefs(prefs) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {}
  }

  function hexToRgbHsl(hex) {
    const clean = normalizeHex(hex).slice(1);
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);

    const rn = r / 255, gn = g / 255, bn = b / 255;
    const max = Math.max(rn, gn, bn), min = Math.min(rn, gn, bn);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case rn: h = ((gn - bn) / d + (gn < bn ? 6 : 0)); break;
        case gn: h = ((bn - rn) / d + 2); break;
        case bn: h = ((rn - gn) / d + 4); break;
      }
      h /= 6;
    }
    return {
      r, g, b,
      h: Math.round(h * 360),
      s: Math.round(s * 100),
      l: Math.round(l * 100)
    };
  }

  function applyThemeToDom(prefs) {
    const root = document.documentElement;
    if (!root || !root.style) return;
    const { r, g, b, h, s, l } = hexToRgbHsl(prefs.color);
    const mainL = prefs.lightMode ? Math.min(48, Math.max(32, l)) : Math.min(62, Math.max(50, l + 6));
    const hoverL = Math.max(22, mainL - 7);
    const accentL = Math.min(70, mainL + 12);

    root.style.setProperty('--primary', `hsl(${h}, ${s}%, ${mainL}%)`);
    root.style.setProperty('--primary-color', `hsl(${h}, ${s}%, ${mainL}%)`);
    root.style.setProperty('--primary-hover', `hsl(${h}, ${Math.min(95, s + 5)}%, ${hoverL}%)`);
    root.style.setProperty('--primary-accent', `hsl(${h}, ${Math.min(96, s + 8)}%, ${accentL}%)`);
    root.style.setProperty('--primary-rgb', `${r}, ${g}, ${b}`);
    root.style.setProperty('--border-hover', `hsl(${h}, ${s}%, ${mainL}%)`);
    root.style.setProperty('--theme-glow', `rgba(${r}, ${g}, ${b}, ${prefs.lightMode ? 0.28 : 0.42})`);
    root.style.setProperty('--card-shadow-hover', `0 12px 28px -6px rgba(${r}, ${g}, ${b}, ${prefs.lightMode ? 0.18 : 0.32})`);

    if (prefs.lightMode) {
      root.classList?.remove('dao-dark');
      root.style.setProperty('--primary-light', `hsl(${h}, ${Math.min(65, Math.max(22, s))}%, 95%)`);
      root.style.setProperty('--bg-color', `hsl(${h}, ${Math.min(22, Math.max(8, Math.round(s * 0.22)))}%, 96.5%)`);
      root.style.setProperty('--bg-body', `hsl(${h}, ${Math.min(22, Math.max(8, Math.round(s * 0.22)))}%, 96.5%)`);
      root.style.setProperty('--border', `hsl(${h}, ${Math.min(52, Math.max(18, Math.round(s * 0.55)))}%, 83%)`);
      root.style.setProperty('--surface', 'rgba(255, 253, 249, 0.86)');
      root.style.setProperty('--surface-solid', '#fffdf9');
      root.style.setProperty('--text-main', '#1e1b18');
      root.style.setProperty('--text-muted', `hsl(${h}, 10%, 44%)`);
    } else {
      root.classList?.add('dao-dark');
      root.style.setProperty('--primary-light', `rgba(${r}, ${g}, ${b}, 0.16)`);
      root.style.setProperty('--bg-color', '#07070a');
      root.style.setProperty('--bg-body', '#07070a');
      root.style.setProperty('--border', `rgba(${r}, ${g}, ${b}, 0.28)`);
      root.style.setProperty('--surface', 'rgba(17, 17, 23, 0.86)');
      root.style.setProperty('--surface-solid', '#131319');
      root.style.setProperty('--text-main', '#f5f3ef');
      root.style.setProperty('--text-muted', '#a6a39d');
    }

    if (prefs.bgEffects) {
      root.classList?.remove('dao-no-bg-fx');
      ensureBgFxLayer();
    } else {
      root.classList?.add('dao-no-bg-fx');
    }
  }

  /* ---------------------------------------------------------------------------
     HIỆU ỨNG NỀN TOÀN MÀN HÌNH SIÊU MƯỢT (ZERO-LAG GPU TEXTURE ARCHITECTURE):
     - Toàn bộ các tầng Đại Trận Bát Quái & Cổ Trùng được đóng gói thành ảnh SVG tĩnh
       (data:image/svg+xml trên thẻ <img>), trình duyệt chỉ rasterize ĐÚNG 1 LẦN lên VRAM
       và xoay bằng phần cứng GPU (0% CPU, 0 SVG DOM node thừa, 0 filter blur/drop-shadow).
     - Đã xóa sạch toàn bộ họa tiết cánh hoa / chiếc lá rườm rà.
     --------------------------------------------------------------------------- */
  function fxPolar(deg, r, c = 500) {
    const a = ((deg - 90) * Math.PI) / 180;
    return [(c + r * Math.cos(a)).toFixed(1), (c + r * Math.sin(a)).toFixed(1)];
  }

  function svgToDataUri(svgString) {
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgString.replace(/\s+/g, ' ').trim());
  }

  function getFxPalette(prefs) {
    const { r, g, b, h, s, l } = hexToRgbHsl(prefs.color);
    const mainL = prefs.lightMode ? Math.min(48, Math.max(32, l)) : Math.min(62, Math.max(50, l + 6));
    return {
      ink: `hsl(${h}, ${s}%, ${mainL}%)`,
      inkSoft: `rgba(${r}, ${g}, ${b}, ${prefs.lightMode ? 0.14 : 0.20})`,
      gold: prefs.lightMode ? '#c89432' : '#e6b85c',
      goldSoft: prefs.lightMode ? 'rgba(200, 148, 50, 0.16)' : 'rgba(230, 184, 92, 0.22)',
      bg: prefs.lightMode ? '#fcf9f2' : '#07070a'
    };
  }

  function buildArrayOuterSvg(pal) {
    const C = 500;
    let ticks = '';
    for (let d = 0; d < 360; d += 3) {
      const major30 = d % 30 === 0;
      const major15 = d % 15 === 0;
      const rIn = major30 ? 463 : major15 ? 471 : 478;
      const [x1, y1] = fxPolar(d, rIn, C);
      const [x2, y2] = fxPolar(d, 488, C);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${major30 ? 1.8 : major15 ? 1.1 : 0.6}" stroke-opacity="${major30 ? 0.88 : major15 ? 0.58 : 0.34}" />`;
    }
    const mansions = '角亢氐房心尾箕斗牛女虛危室壁奎婁胃昴畢觜參井鬼柳星張翼軫'.split('');
    let glyphs = '';
    mansions.forEach((ch, i) => {
      const d = (i * 360) / mansions.length;
      glyphs += `<text x="${C}" y="${C - 433}" transform="rotate(${d.toFixed(2)} ${C} ${C})" text-anchor="middle" fill="${pal.ink}" fill-opacity="0.76" font-family="serif" font-weight="700" font-size="21">${ch}</text>`;
      const [dx, dy] = fxPolar(d + 180 / mansions.length, 440, C);
      glyphs += `<circle cx="${dx}" cy="${dy}" r="2.6" fill="${pal.gold}" />`;
    });
    const branches = '子丑寅卯辰巳午未申酉戌亥'.split('');
    let branchMarks = '';
    branches.forEach((b, i) => {
      const d = i * 30;
      const [sx, sy] = fxPolar(d, 404, C);
      branchMarks += `<circle cx="${sx}" cy="${sy}" r="12" fill="${pal.bg}" stroke="${pal.ink}" stroke-width="1.2" stroke-opacity="0.72" /><circle cx="${sx}" cy="${sy}" r="8.5" fill="none" stroke="${pal.gold}" stroke-width="0.75" /><text x="${sx}" y="${(+sy + 4).toFixed(1)}" text-anchor="middle" fill="${pal.gold}" font-family="serif" font-weight="700" font-size="11">${b}</text>`;
    });
    return `<svg viewBox="0 0 1000 1000" width="1000" height="1000" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke="${pal.ink}">
        <circle cx="500" cy="500" r="496" stroke-width="1.2" stroke-opacity="0.58" />
        <circle cx="500" cy="500" r="490" stroke-width="0.6" stroke-opacity="0.36" />
        ${ticks}
        <circle cx="500" cy="500" r="460" stroke-width="1.5" stroke-opacity="0.8" />
        <circle cx="500" cy="500" r="421" stroke-width="1" stroke-opacity="0.5" />
        <circle cx="500" cy="500" r="404" stroke="${pal.gold}" stroke-width="1.6" stroke-dasharray="2 8" stroke-linecap="round" stroke-opacity="0.75" />
      </g>
      ${glyphs}
      ${branchMarks}
    </svg>`;
  }

  function buildArrayMiddleSvg(pal) {
    const C = 500;
    const poly = (n, r, off) => Array.from({ length: n }, (_, i) => fxPolar(off + (i * 360) / n, r, C).join(',')).join(' ');
    const trigrams = [
      { n: '乾', sub: '天', b: [1, 1, 1] },
      { n: '巽', sub: '風', b: [0, 1, 1] },
      { n: '坎', sub: '水', b: [0, 1, 0] },
      { n: '艮', sub: '山', b: [0, 0, 1] },
      { n: '坤', sub: '地', b: [0, 0, 0] },
      { n: '震', sub: '雷', b: [1, 0, 0] },
      { n: '離', sub: '火', b: [1, 0, 1] },
      { n: '兌', sub: '澤', b: [1, 1, 0] }
    ];
    let tri = '';
    trigrams.forEach((t, i) => {
      let bars = '';
      t.b.forEach((bit, k) => {
        const y = (C - (318 + k * 14) - 3).toFixed(1);
        bars += bit
          ? `<rect x="${C - 35}" y="${y}" width="70" height="6" rx="1.4" />`
          : `<rect x="${C - 35}" y="${y}" width="29" height="6" rx="1.4" /><rect x="${C + 6}" y="${y}" width="29" height="6" rx="1.4" />`;
      });
      tri += `<g transform="rotate(${i * 45} ${C} ${C})">${bars}<text x="${C}" y="${C - 284}" text-anchor="middle" fill="${pal.gold}" font-family="serif" font-weight="700" font-size="22">${t.n}</text><text x="${C}" y="${C - 364}" text-anchor="middle" fill="${pal.ink}" fill-opacity="0.7" font-family="serif" font-weight="700" font-size="12.5">${t.sub}</text></g>`;
    });
    let spokes = '';
    for (let i = 0; i < 16; i++) {
      const d = i * 22.5;
      const isDiag = i % 2 === 1;
      const [x1, y1] = fxPolar(d, isDiag ? 260 : 356, C);
      const [x2, y2] = fxPolar(d, 385, C);
      spokes += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${isDiag ? 0.85 : 0.55}" stroke-opacity="${isDiag ? 0.42 : 0.25}" />`;
      if (isDiag) {
        const [nx, ny] = fxPolar(d, 302, C);
        spokes += `<circle cx="${nx}" cy="${ny}" r="3.4" fill="${pal.gold}" stroke="none" />`;
      }
    }
    return `<svg viewBox="90 90 820 820" width="820" height="820" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke="${pal.ink}">
        <polygon points="${poly(8, 392, 22.5)}" stroke-width="1.5" stroke-opacity="0.76" />
        <polygon points="${poly(8, 383, 22.5)}" stroke-width="0.6" stroke-opacity="0.4" />
        <circle cx="500" cy="500" r="358" stroke-width="0.9" stroke-opacity="0.46" />
        ${spokes}
        <circle cx="500" cy="500" r="302" stroke-width="1.2" stroke-opacity="0.62" />
        <circle cx="500" cy="500" r="270" stroke-width="1" stroke-dasharray="2 6" stroke-opacity="0.5" />
        <polygon points="${poly(4, 260, 0)}" stroke-width="1" stroke-opacity="0.44" />
        <polygon points="${poly(4, 260, 45)}" stroke-width="1" stroke-opacity="0.44" />
      </g>
      <g fill="${pal.ink}" fill-opacity="0.82">${tri}</g>
    </svg>`;
  }

  // Tầng trong thuần hình học Tinh Đồ Bát Môn (KHÔNG có bất kỳ cánh lá/cánh hoa nào)
  function buildArrayInnerSvg(pal) {
    const C = 500;
    const poly = (n, r, off) => Array.from({ length: n }, (_, i) => fxPolar(off + (i * 360) / n, r, C).join(',')).join(' ');
    let radials = '';
    let nodes = '';
    for (let i = 0; i < 24; i++) {
      const d = i * 15;
      const major = i % 3 === 0;
      const [x1, y1] = fxPolar(d, 152, C);
      const [x2, y2] = fxPolar(d, major ? 236 : 196, C);
      radials += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${major ? 1.1 : 0.6}" stroke-opacity="${major ? 0.58 : 0.28}" />`;
      const [gx, gy] = fxPolar(d, 236, C);
      nodes += `<circle cx="${gx}" cy="${gy}" r="${major ? 3.2 : 1.7}" fill="${major ? pal.gold : pal.ink}" fill-opacity="${major ? 0.88 : 0.5}" />`;
    }
    return `<svg viewBox="240 240 520 520" width="520" height="520" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke="${pal.ink}">
        <circle cx="500" cy="500" r="246" stroke-width="1.3" stroke-dasharray="14 6 3 6" stroke-opacity="0.66" />
        <circle cx="500" cy="500" r="236" stroke-width="0.7" stroke-opacity="0.38" />
        <polygon points="${poly(3, 236, 0)}" stroke-width="1.15" stroke-opacity="0.54" />
        <polygon points="${poly(3, 236, 180)}" stroke-width="1.15" stroke-opacity="0.54" />
        <polygon points="${poly(8, 196, 0)}" stroke="${pal.gold}" stroke-width="0.95" stroke-opacity="0.62" />
        ${radials}
        <circle cx="500" cy="500" r="152" stroke-width="1.5" stroke-opacity="0.8" />
        <circle cx="500" cy="500" r="144" stroke-width="0.65" stroke-opacity="0.4" />
      </g>
      ${nodes}
    </svg>`;
  }

  function buildArrayCoreSvg(pal) {
    return `<svg viewBox="345 345 310 310" width="310" height="310" xmlns="http://www.w3.org/2000/svg">
      <circle cx="500" cy="500" r="136" fill="none" stroke="${pal.ink}" stroke-width="0.9" stroke-dasharray="1.5 5" stroke-opacity="0.62" />
      <circle cx="500" cy="500" r="126" fill="none" stroke="${pal.gold}" stroke-width="1.7" stroke-opacity="0.82" />
      <circle cx="500" cy="500" r="115" fill="${pal.inkSoft}" stroke="${pal.ink}" stroke-width="2" stroke-opacity="0.88" />
      <path d="M500 385 A115 115 0 0 1 500 615 A57.5 57.5 0 0 1 500 500 A57.5 57.5 0 0 0 500 385 Z" fill="${pal.gold}" fill-opacity="0.58" />
      <circle cx="500" cy="442.5" r="16" fill="${pal.gold}" />
      <circle cx="500" cy="442.5" r="5.5" fill="${pal.bg}" />
      <circle cx="500" cy="557.5" r="16" fill="none" stroke="${pal.ink}" stroke-width="2.3" stroke-opacity="0.86" />
      <circle cx="500" cy="557.5" r="5.5" fill="${pal.ink}" fill-opacity="0.65" />
    </svg>`;
  }

  function buildCornerArraySvg(pal) {
    const C = 200;
    let ticks = '';
    for (let i = 0; i < 72; i++) {
      const d = i * 5;
      const major = i % 9 === 0;
      const [x1, y1] = fxPolar(d, major ? 166 : 174, C);
      const [x2, y2] = fxPolar(d, 184, C);
      ticks += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke-width="${major ? 1.3 : 0.55}" stroke-opacity="${major ? 0.78 : 0.36}" />`;
    }
    const oct1 = Array.from({ length: 8 }, (_, i) => fxPolar(i * 45, 148, C).join(',')).join(' ');
    const oct2 = Array.from({ length: 8 }, (_, i) => fxPolar(i * 45 + 22.5, 148, C).join(',')).join(' ');
    return `<svg viewBox="0 0 400 400" width="400" height="400" xmlns="http://www.w3.org/2000/svg">
      <g fill="none" stroke="${pal.ink}">
        <circle cx="200" cy="200" r="195" stroke-width="1" stroke-opacity="0.68" />
        <circle cx="200" cy="200" r="188" stroke="${pal.gold}" stroke-width="1.1" stroke-dasharray="2 6" stroke-opacity="0.72" />
        ${ticks}
        <circle cx="200" cy="200" r="162" stroke-width="1.15" stroke-opacity="0.72" />
        <polygon points="${oct1}" stroke-width="0.9" stroke-opacity="0.55" />
        <polygon points="${oct2}" stroke="${pal.gold}" stroke-width="0.9" stroke-opacity="0.55" />
        <circle cx="200" cy="200" r="96" stroke-width="0.85" stroke-opacity="0.52" />
        <circle cx="200" cy="200" r="40" stroke="${pal.gold}" stroke-width="1.3" stroke-opacity="0.75" />
      </g>
      <circle cx="200" cy="200" r="10" fill="${pal.gold}" fill-opacity="0.65" />
    </svg>`;
  }

  /* ----- 4 CỔ TRÙNG KHẮC ẤN GỌN GÀNG (KHÔNG CÁNH XÒE NHƯ CHIẾC LÁ) ----- */
  function buildGuSvg(kind, pal) {
    const open = `<svg viewBox="0 0 120 120" width="120" height="120" xmlns="http://www.w3.org/2000/svg"><g fill="none" stroke="${pal.ink}" stroke-linecap="round" stroke-linejoin="round">`;
    const close = '</g></svg>';

    // 1. Xuân Thu Thiền (春秋蟬) — dáng ve ngọc khép cánh thon gọn như ngọc bội cổ, KHÔNG xòe cánh lá
    if (kind === 'cicada') {
      return `${open}
        <circle cx="60" cy="60" r="52" stroke="${pal.gold}" stroke-width="0.85" stroke-dasharray="3 6" stroke-opacity="0.55" />
        <path d="M53 26 C48 19 45 15 46 11 M67 26 C72 19 75 15 74 11" stroke-width="0.95" />
        <path d="M47 42 L36 37 M73 42 L84 37 M46 58 L34 60 M74 58 L86 60 M48 76 L37 83 M72 76 L83 83" stroke-width="1.05" stroke-opacity="0.75" />
        <path d="M48 31 C49 23 71 23 72 31 C73 37 47 37 48 31 Z" fill="${pal.inkSoft}" stroke-width="1.4" />
        <path d="M46 36 C44 45 47 52 60 53 C73 52 76 45 74 36 Z" fill="${pal.goldSoft}" stroke-width="1.35" />
        <path d="M46 46 C44 68 49 90 60 102 C71 90 76 68 74 46 C68 51 52 51 46 46 Z" fill="${pal.inkSoft}" stroke-width="1.4" />
        <path d="M60 49 L60 100 M51 62 Q60 66 69 62 M52 73 Q60 77 68 73 M54 84 Q60 87 66 84" stroke="${pal.gold}" stroke-width="0.85" stroke-opacity="0.78" />
        <circle cx="51" cy="30" r="2.5" fill="${pal.gold}" stroke="none" />
        <circle cx="69" cy="30" r="2.5" fill="${pal.gold}" stroke="none" />
      ${close}`;
    }

    // 2. Nguyệt Quang Cổ (月光蠱) — ấn trăng lưỡi liềm Thanh Mao Sơn
    if (kind === 'moon') {
      return `${open}
        <circle cx="60" cy="60" r="48" stroke="${pal.gold}" stroke-width="0.75" stroke-dasharray="2 7" stroke-opacity="0.48" />
        <path d="M78 22 A39 39 0 1 0 78 98 A33 33 0 1 1 78 22 Z" fill="${pal.goldSoft}" stroke="${pal.gold}" stroke-width="1.5" />
        <circle cx="72" cy="60" r="5" fill="${pal.gold}" stroke="none" fill-opacity="0.75" />
        <circle cx="84" cy="44" r="2" fill="${pal.ink}" stroke="none" />
        <circle cx="84" cy="76" r="2" fill="${pal.ink}" stroke="none" />
      ${close}`;
    }

    // 3. Tửu Trùng (酒蟲) — linh tằm bạch ngọc cuộn tròn quanh giọt linh tửu
    if (kind === 'worm') {
      return `${open}
        <circle cx="60" cy="60" r="48" stroke="${pal.ink}" stroke-width="0.75" stroke-dasharray="2 7" stroke-opacity="0.4" />
        <path d="M36 74 C28 56 38 34 58 32 C78 30 90 45 86 64 C83 78 69 86 55 83" stroke-width="13" stroke="${pal.inkSoft}" />
        <path d="M36 74 C28 56 38 34 58 32 C78 30 90 45 86 64 C83 78 69 86 55 83" stroke-width="1.4" />
        <path d="M40 52 Q47 55 49 48 M54 35 Q58 42 63 36 M76 42 Q74 49 81 51 M80 68 Q74 66 73 73" stroke-width="0.85" stroke-opacity="0.65" />
        <circle cx="58" cy="58" r="7.5" fill="${pal.goldSoft}" stroke="${pal.gold}" stroke-width="1.2" />
        <circle cx="58" cy="58" r="2.6" fill="${pal.gold}" stroke="none" />
      ${close}`;
    }

    // 4. Bạch Ngọc Cổ (白玉蠱) — giáp trùng bạch ngọc khắc ấn lục giác
    return `${open}
      <circle cx="60" cy="60" r="48" stroke="${pal.gold}" stroke-width="0.75" stroke-dasharray="2 7" stroke-opacity="0.48" />
      <path d="M46 42 L34 36 M74 42 L86 36 M44 60 L31 60 M76 60 L89 60 M46 78 L35 85 M74 78 L85 85" stroke-width="1.15" />
      <path d="M51 31 C52 23 68 23 69 31 L67 37 L53 37 Z" fill="${pal.inkSoft}" stroke-width="1.35" />
      <path d="M45 37 L75 37 L80 56 L73 91 L60 99 L47 91 L40 56 Z" fill="${pal.goldSoft}" stroke-width="1.4" />
      <path d="M60 37 L60 99 M40 56 L80 56" stroke="${pal.gold}" stroke-width="0.9" stroke-opacity="0.75" />
      <circle cx="55" cy="30" r="1.8" fill="${pal.gold}" stroke="none" />
      <circle cx="65" cy="30" r="1.8" fill="${pal.gold}" stroke="none" />
    ${close}`;
  }

  const GU_SPECIES = [
    { kind: 'cicada', name: '春秋蟬 • Xuân Thu Thiền',  x: '8%',  y: '15%', size: 84, dur: 46, delay: -8 },
    { kind: 'moon',   name: '月光蠱 • Nguyệt Quang Cổ', x: '87%', y: '14%', size: 78, dur: 52, delay: -22 },
    { kind: 'worm',   name: '酒蟲 • Tửu Trùng',         x: '9%',  y: '78%', size: 78, dur: 48, delay: -16 },
    { kind: 'jade',   name: '白玉蠱 • Bạch Ngọc Cổ',    x: '87%', y: '76%', size: 78, dur: 56, delay: -31 }
  ];

  let _bgTexturePaintTimer = null;

  function renderBgFxTextures(prefs) {
    const wrap = document.getElementById('dao-bg-fx');
    if (!wrap) return;
    const pal = getFxPalette(prefs || currentPrefs);
    const setImg = (id, svgStr) => {
      const el = document.getElementById(id);
      if (el) el.src = svgToDataUri(svgStr);
    };
    setImg('dao-fx-img-outer', buildArrayOuterSvg(pal));
    setImg('dao-fx-img-mid', buildArrayMiddleSvg(pal));
    setImg('dao-fx-img-inner', buildArrayInnerSvg(pal));
    setImg('dao-fx-img-core', buildArrayCoreSvg(pal));

    const cornerUri = svgToDataUri(buildCornerArraySvg(pal));
    ['tl', 'tr', 'bl', 'br'].forEach(pos => {
      const cEl = document.getElementById('dao-fx-img-c-' + pos);
      if (cEl) cEl.src = cornerUri;
    });

    GU_SPECIES.forEach(g => {
      setImg('dao-fx-img-gu-' + g.kind, buildGuSvg(g.kind, pal));
    });
  }

  function scheduleBgFxTextureRefresh(prefs) {
    clearTimeout(_bgTexturePaintTimer);
    _bgTexturePaintTimer = setTimeout(() => renderBgFxTextures(prefs), 60);
  }

  function buildDaoBgFxMarkup(prefs) {
    const pal = getFxPalette(prefs || currentPrefs);
    const outerUri = svgToDataUri(buildArrayOuterSvg(pal));
    const midUri = svgToDataUri(buildArrayMiddleSvg(pal));
    const innerUri = svgToDataUri(buildArrayInnerSvg(pal));
    const coreUri = svgToDataUri(buildArrayCoreSvg(pal));
    const cornerUri = svgToDataUri(buildCornerArraySvg(pal));

    const guHtml = GU_SPECIES.map((g, i) => `
      <div class="dao-gu gu-${g.kind} gu-float-${i % 2}" style="left:${g.x};top:${g.y};width:${g.size}px;animation-duration:${g.dur}s;animation-delay:${g.delay}s">
        <img id="dao-fx-img-gu-${g.kind}" class="fx-bitmap" decoding="async" alt="" src="${svgToDataUri(buildGuSvg(g.kind, pal))}" />
        <span class="gu-name">${g.name}</span>
      </div>`).join('');

    return `
      <div class="dao-fx-sky"></div>
      <div class="dao-fx-corner tl"><img id="dao-fx-img-c-tl" class="fx-bitmap" decoding="async" alt="" src="${cornerUri}" /></div>
      <div class="dao-fx-corner tr"><img id="dao-fx-img-c-tr" class="fx-bitmap" decoding="async" alt="" src="${cornerUri}" /></div>
      <div class="dao-fx-corner bl"><img id="dao-fx-img-c-bl" class="fx-bitmap" decoding="async" alt="" src="${cornerUri}" /></div>
      <div class="dao-fx-corner br"><img id="dao-fx-img-c-br" class="fx-bitmap" decoding="async" alt="" src="${cornerUri}" /></div>
      <div class="dao-array-stage">
        <div class="fx-layer fx-l-outer"><img id="dao-fx-img-outer" class="fx-bitmap" decoding="async" alt="" src="${outerUri}" /></div>
        <div class="fx-layer fx-l-mid"><img id="dao-fx-img-mid" class="fx-bitmap" decoding="async" alt="" src="${midUri}" /></div>
        <div class="fx-layer fx-l-inner"><img id="dao-fx-img-inner" class="fx-bitmap" decoding="async" alt="" src="${innerUri}" /></div>
        <div class="fx-core-aura"></div>
        <div class="fx-layer fx-l-core"><img id="dao-fx-img-core" class="fx-bitmap" decoding="async" alt="" src="${coreUri}" /></div>
      </div>
      <div class="dao-fx-gu-layer">${guHtml}</div>
      <div class="dao-fx-vignette"></div>
    `;
  }

  function ensureBgFxLayer() {
    if (!document.body || typeof document.createElement !== 'function') return;
    if (document.getElementById('dao-bg-fx')) {
      scheduleBgFxTextureRefresh(currentPrefs);
      return;
    }
    const wrap = document.createElement('div');
    wrap.id = 'dao-bg-fx';
    if (typeof wrap.setAttribute === 'function') wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = buildDaoBgFxMarkup(currentPrefs);
    document.body.appendChild(wrap);
  }

  function scheduleServerSync() {
    if (!window.currentUser) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      api('/api/auth', { action: 'save_preferences', theme_prefs: currentPrefs }, { keepalive: true }).catch(() => {});
    }, 350);
  }

  function updateThemeWidgetUI() {
    const panel = document.getElementById('dao-theme-panel');
    if (!panel) return;
    const normColor = normalizeHex(currentPrefs.color);
    const isPreset = PRESET_SWATCHES.some(s => s.hex === normColor);

    panel.querySelectorAll('[data-swatch-hex]').forEach(btn => {
      const hex = btn.getAttribute('data-swatch-hex');
      const active = hex === normColor;
      btn.classList.toggle('active', active);
      btn.innerHTML = active ? '<i class="fa-solid fa-check"></i>' : '';
    });

    const customWrap = document.getElementById('dao-swatch-custom-wrap');
    const customIcon = document.getElementById('dao-swatch-custom-icon');
    const customInput = document.getElementById('dao-swatch-custom-input');
    if (customWrap) customWrap.classList.toggle('active', !isPreset);
    if (customIcon) customIcon.className = !isPreset ? 'fa-solid fa-check text-xs drop-shadow' : 'fa-solid fa-plus text-xs drop-shadow';
    if (customInput && customInput.value !== normColor) customInput.value = normColor;

    const isDark = !currentPrefs.lightMode;
    const modeBtn = document.getElementById('dao-toggle-light');
    if (modeBtn) modeBtn.classList.toggle('on', isDark);
    const modeIcon = document.getElementById('dao-mode-icon');
    if (modeIcon) modeIcon.className = isDark ? 'fa-solid fa-moon text-amber-400' : 'fa-solid fa-sun text-amber-500';
    const modeText = document.getElementById('dao-mode-text');
    if (modeText) modeText.textContent = isDark ? 'Chế Độ Tối' : 'Chế Độ Sáng';

    const fxBtn = document.getElementById('dao-toggle-bgfx');
    if (fxBtn) fxBtn.classList.toggle('on', !!currentPrefs.bgEffects);
  }

  function setPrefs(patch, syncServer = true) {
    currentPrefs = {
      ...currentPrefs,
      ...patch,
      color: normalizeHex(patch.color !== undefined ? patch.color : currentPrefs.color),
      updated_at: Date.now()
    };
    saveLocalPrefs(currentPrefs);
    applyThemeToDom(currentPrefs);
    updateThemeWidgetUI();
    if (syncServer) scheduleServerSync();
  }

  // Áp dụng ngay lập tức khi nạp _app.js để tránh nháy màu
  applyThemeToDom(currentPrefs);

  window._getDaoFyHidden = function() {
    return !!currentPrefs.fyHidden;
  };

  window._setDaoFyHidden = function(hiddenVal, syncServer = true) {
    setPrefs({ fyHidden: !!hiddenVal }, syncServer);
    if (syncServer && window.currentUser) {
      clearTimeout(syncTimer);
      api('/api/auth', { action: 'save_preferences', theme_prefs: currentPrefs }, { keepalive: true }).catch(() => {});
    }
  };

  window._refreshDaoThemeWidgetUI = updateThemeWidgetUI;

  window._syncDaoThemeFromUser = function(user) {
    const srv = user && user.theme_prefs;
    if (srv && typeof srv === 'object' && srv.color) {
      const srvTime = Number(srv.updated_at) || 0;
      if (!currentPrefs.updated_at || srvTime > currentPrefs.updated_at) {
        currentPrefs = {
          color: normalizeHex(srv.color),
          lightMode: srv.lightMode !== false,
          bgEffects: srv.bgEffects !== false,
          fyHidden: srv.fyHidden === true,
          updated_at: srvTime || Date.now()
        };
        saveLocalPrefs(currentPrefs);
        applyThemeToDom(currentPrefs);
      }
    }
    updateThemeWidgetUI();
  };

  window._mountDaoThemeWidget = function() {
    if (!document.body || typeof document.createElement !== 'function') return;
    if (currentPrefs.bgEffects) ensureBgFxLayer();
    if (document.getElementById('dao-theme-widget')) {
      updateThemeWidgetUI();
      return;
    }

    const widget = document.createElement('div');
    widget.id = 'dao-theme-widget';
    widget.innerHTML = `
      <div id="dao-theme-panel" class="dao-theme-panel" role="dialog" aria-label="Tùy Chỉnh Giao Diện">
        <div class="flex items-center justify-between pb-2.5 mb-3 border-b border-[var(--border)]">
          <div class="flex items-center gap-2 font-bold text-sm text-[var(--text-main)]">
            <i class="fa-solid fa-palette text-[var(--primary)]"></i>
            <span>Tùy Chỉnh Giao Diện</span>
          </div>
          <button type="button" id="dao-theme-close" class="w-6 h-6 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--primary)] transition" title="Đóng">
            <i class="fa-solid fa-xmark text-sm"></i>
          </button>
        </div>

        <div>
          <div class="text-[11px] font-extrabold uppercase tracking-wider text-[var(--text-muted)]">Bảng Màu Tu Tiên</div>
          <div class="dao-swatch-grid">
            ${PRESET_SWATCHES.map(s => `
              <button type="button" class="dao-swatch-btn" data-swatch-hex="${s.hex}" style="background:${s.hex};" title="${escapeHtml(s.name)}"></button>
            `).join('')}
            <label id="dao-swatch-custom-wrap" class="dao-swatch-btn dao-swatch-custom" title="Tự chọn màu sắc riêng">
              <i id="dao-swatch-custom-icon" class="fa-solid fa-plus text-xs drop-shadow"></i>
              <input id="dao-swatch-custom-input" type="color" value="${escapeHtml(currentPrefs.color)}" />
            </label>
          </div>
        </div>

        <div class="mt-4 pt-3 border-t border-[var(--border)] space-y-3">
          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold uppercase tracking-wide flex items-center gap-2 text-[var(--text-main)]">
              <i id="dao-mode-icon" class="fa-solid fa-sun text-amber-500"></i>
              <span id="dao-mode-text">Chế Độ Sáng</span>
            </span>
            <button type="button" id="dao-toggle-light" class="dao-switch" aria-label="Đổi chế độ sáng tối">
              <span class="dao-switch-knob"></span>
            </button>
          </div>

          <div class="flex items-center justify-between gap-2">
            <span class="text-xs font-bold uppercase tracking-wide flex items-center gap-2 text-[var(--text-main)]">
              <i class="fa-solid fa-wand-magic-sparkles text-[var(--primary)]"></i>
              <span>Hiệu Ứng Nền</span>
            </span>
            <button type="button" id="dao-toggle-bgfx" class="dao-switch" aria-label="Bật tắt hiệu ứng nền">
              <span class="dao-switch-knob"></span>
            </button>
          </div>
        </div>

        <button type="button" id="dao-theme-reset" class="mt-4 w-full py-2 px-3 rounded-xl border border-[var(--border)] hover:border-[var(--primary)] text-xs font-bold text-[var(--text-main)] hover:text-[var(--primary)] transition">
          Đặt Lại Mặc Định
        </button>
      </div>

      <button type="button" id="dao-theme-fab" class="dao-theme-fab" title="Tùy Chỉnh Giao Diện">
        <i class="fa-solid fa-palette"></i>
      </button>
    `;

    document.body.appendChild(widget);
    updateThemeWidgetUI();

    const panel = document.getElementById('dao-theme-panel');
    const fab = document.getElementById('dao-theme-fab');
    const closeBtn = document.getElementById('dao-theme-close');

    fab?.addEventListener('click', (e) => {
      e.stopPropagation();
      panel?.classList.toggle('open');
    });
    closeBtn?.addEventListener('click', () => panel?.classList.remove('open'));
    widget.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', () => panel?.classList.remove('open'));

    widget.querySelectorAll('[data-swatch-hex]').forEach(btn => {
      btn.addEventListener('click', () => {
        setPrefs({ color: btn.getAttribute('data-swatch-hex') });
      });
    });

    const customInput = document.getElementById('dao-swatch-custom-input');
    customInput?.addEventListener('input', (e) => {
      setPrefs({ color: e.target.value });
    });

    document.getElementById('dao-toggle-light')?.addEventListener('click', () => {
      setPrefs({ lightMode: !currentPrefs.lightMode });
    });

    document.getElementById('dao-toggle-bgfx')?.addEventListener('click', () => {
      setPrefs({ bgEffects: !currentPrefs.bgEffects });
    });

    document.getElementById('dao-theme-reset')?.addEventListener('click', () => {
      setPrefs({ color: DEFAULT_PREFS.color, lightMode: true, bgEffects: true });
      if (typeof toast === 'function') toast('Đã khôi phục giao diện mặc định!', 'info');
    });
  };
})();

/* ============================================================================
   TÍNH NĂNG 2: POPUP & MODAL PHƯƠNG NGUYÊN (CỔ CHÂN NHÂN) — PHÂN QUYỀN CHẶT CHẼ
   ============================================================================ */
(function initFangYuanSystem() {
  // Chân dung nét vẽ phác thảo đen trắng chuẩn của Cổ Nguyệt Phương Nguyên
  const DEFAULT_FY_AVATAR = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCABeAF4DASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD33wXY+K/ja7XkUy+HPB6xmCfUZIstO3fyFPJY4x7c98A+u6Bofh34XaO8Hhu1i0uBE/0i/k+a6nx1LSY4z/dXABJxgVf1TxRpdpBDaRzW9pbQR7IbS3ACQoBwqoP69fpiuOvtZ0zxhdNby3ix6bAVlkVGyXJG4Bjg4HXjtXzmXZVQy6Nqa97udlfEzrPV6GFrFp4p+IWo2wgmt7Lwu0hacOGW4lQDjBzyCepPTj1rR13xHovwo0IyuUU4xFbRdXcAf48t9O5FVPHXxq0TwpZtDYq15dbfLjSJWCJxxliOR7Y7dq+b/Euu6t8QLBIFj+1XN3ISswjYsynopblQp5bAyeele4cZV8V+Lrvx94gOo3C/upZAERG7AjA+gyeDwOc5Jyd7UJLyG2tkgjjnEriOa4yyCJef9UvcD1PJ/KskeA28P2ls87xveoAszw7kjZfQZJJP1PbgCtLTtJ3uVE0itne5EhOweuT0I4yfemkO5o2twiWrRW0fl2kalmmILFuCN3PVjz8varEGkW9rbjVDDHalAAihsExY6t7nPJ68AVQuw1goiYyzyyHK2iIrMD2BA/D5Tx1PasBNX1SK5SBnTUZS5aQsMxuw+XC+oXGM9Dg0WF1ueq+HfG0vhu5j1PRruS0jXEYkRjiUjkKVHVQf4T65NaPjj4WeEPj1b2+ratHF4L8ZKQ0Wr2q7befk5W6jH3SST+8XBGRk4BB4zwxoup6QZNQu7XzjPk4j58sewHA/D8atXvjGXUBKpd7dAwyhX5pFyPXjtn8DUTpQqK00mXGbi7pnh/xB+HviL4YeJJNF1+xNpcAb45V+aKdT0eJ+jKc9uQSQQDW5f6YdNisCG3rJbK273PWve7HXdL1/wtZ+GfHUPm+Hbh8WWoqN82kyn7siE8lGIGU/wxVbxN8C7nSZbbSWuIJJ4YVeO4R9yzRcgOv+yePxB+p+CzqlPCOMoq8D1aFdT0YeIfhDc6DYSTaz4zu7V5mLJFHIzSZ4OEIKgY9cADPOATXnOjxXWn6pDp9prmoXsPLKzuoeZskkDCMxUZByCuedvAyfUbDw7f8Axe8YXN74guGgsYP+XO1OAoz8q8/j79TwSQPWtK8MaB4Jtnls7eGwbq9xwXIHGGZgSenQ+vFfe2PHPCtE+CXiPxpdx6hrnm2cTfL5t+zyyqnYJGzEgcZy57j5TWX8TtZ0fwLHb+H9Egl1DVrpiq7H2ttGA7uVA+QZGRwOQACxUH2rxL8V7WDw5fSxrsKhlWZgACAOTgkn6n0z614N+zp4ef4o6jBrl9n7drTC5LbTmC0A/cxKOwCkMR/eZqrcDX+EnwDn8f6+uo+KLm51DTlwq6VEWhs0HoY1OZD6liewr6tm+BngK70uOyk8I6RHHFwjQ2aROnA5V0wyn3BzWX4t+IPh34O6PZRpA0znUYNJS0tInaQzPH5hACKzHEW6ThT0xxkEVPFH7SOiaNo9lPpelan4j1G8BK2FhAQ8Y5yXJGRnnG0MSMHGBkUtCW7HJ+PP2Uo2srmfwRqc+m3hX/jw1CZriC4/2PNctJGx/vbmA7qcV4z4F0hNQtJJVhe31CzuHs7iznA3W88Z2yRyH2PQjhgQRkEV9qL4pXV/Af8AwkejRtdLLZ/bYIJAUdht3GMg/dbqp9GGDzmvnL42WNp4W+L2g+ItM/48vHNn5U8eMRtdwxl4pyPUxfIx77I6Q07nJzS2wWe0+1SI2SZgTgFuwAPbr0+vasOfS/8AhIdVS3eQfuVDSSMBhR26enP8+9a/jqW1ntF061QSyqcz3jjG3oCzH2wAKxdH0m4dBDF+4sWH7zaMyTnuintxyW7AnuRSbGYvjrxVPpaJpdi323cf3eFydw/jJ7Bevv06kV33w0Gk/Erwbb+H/irdXCw6fK1zpOq28pS5RD8rwEgElCSGH+7joFrl9W0owRm58u0jiPLIVKs4/hC49R0+nrml8PaNqPiCaRpbUWRRPkSa6Kxhc9Of4qznBVYOEldFRdndH0NoOlW9h4k8Qw26qjNLFII+6r5exfw+Q/Xr3qHxdpcOnaZJeajdGVM4WNUDMzHooB4I9f8A61T+ILmHwt4jm1q4k8m1mjAmkY9SMLg+4wuPYvXhvxQ+JsnjNpFtGcaZHmPIbbv55H0Kjn3zVknCfEDV59Y0bxBIJNkf2ed8RsGA2qcJkcHkDP4V6v8Asq3cOm+KLTSoIxsj3WhyM7UhWRWI/GNR+NeX3mkm/wDCep2uVg8yzkViE4VdjEL+QFd1+zU7W3xe0NCAIryPWWTPRilyy/ptz+FWk7AdZ4L8eaBrP7Qd62saxZ2U+n3OqTwR3c4QSXEl0bBCN3BZYrA47/vTjvX05qWp6T4R0m51TUJ7bSrJP3k9zJhRk4Az6sTtGOpr88vhx+2L4Q+Fnxq8U+EvEWlXMd/q2qqRNPD5kRjkZpQxKFjy07sPl43V+gnjTxJZeFvCV9rV4V+y2kXm4ETSknPyhVQbmYsVAUDOeOCaBHN/Cvx5pes3viPTdPFxJbw6iLiATWstuRFcoZPMKyIrbTKJxnGDXjP7VegTWfw08DPIHtrzwz4hsnhljGSLd7k2YGO6lJIj+VeVeHf+CiHh3x98YEu/Cmg621rIlrpF5qV1ZxQwpm9j8ksfNJPEl0AuN53ZCkZx7N+2hrV9Y2ml2VuitZ3yRGUFeVEN3DOGB9igH/AqQWPKBG11eCFUJiVh8hPVv9s+vt2q7p9xe+ZeQNBE9w58oBnAUDtye3qO+BVlLZ5764MY8krndIOVjGfm57emf8ai1PE0Pl2sYiSIllaQ85x/rCOwHIA/xosMqx6Hca7f/aLqFzFESYxIwwzHG6RgPboPauiXwrJBtEclvZ2aLtMl3N5aPJ1yD6kdvasvw5rl1Ym1sJQZIkO7LnlRjgyepyfu9+PSl8ZWNzqogeNrm5tYyVTaMgH+IkEEbs9Tj096gC9rNn4v+NkyhUXTdLL/ACo7ExRjBB3H+Nsdh09Rmuc1Xw3pHg7VItMtwupXkIDvdXJysagYBCjgDrx3wOTivVfFvxLghs2sNKG4spCuo2LgAjKj+4DyWry/TdGF7fyCVJZ3nYNPLc8PI2M4/wBlF9PWmBUvoWvPDutX0Kl4lsLhgXGCTsOSff27cVY+C2u2umeKPhHO6kXV/qmuWiyKRgKWumIOfdErsdS0iA6HeWaR7klgeARnqxKk4x9Ms3tivCvCXiH+y9K+DupNIkf2HW5JXdiAMz39xCxz2+UOfwarTdgPqv8AZ5+DHw/1XQbbxVdeHbS88S2l9fWxvrpnmkjeO5kQ7S7HaP3Y4GBgHtXvcL/2jJcWtzpskUKEoHm2mOUZYZGGOOmeezDvmvgj4B/tj6T8L/ir41+HPiqGX7FN4n1Oey1G3TcLYSXMjmGRc7iOrhkBOG6V9ew+L9C0q2XxEfF97rVjPkw2dq0dws5Yfdjjji3lgT0ycYySMGlYVzzj9o34H+CvC/w2OqaTo0enXUGvaVdiSCVwiM9/DHI4QuE3FJHU+zGs/wCM+sr4r8G6Fqd80a3l94CvdQ3LwDJvsZTtH549s183/tXftca5u+I48HQNbaV4b0m1OsPb2V0lzdTXUW+SJbhgSqbTFu8pSfmKknNd7478SGb4OfC65DCSRvhveREA9Sps4ic/nTWgzrrRVzM0iBYQ7bUAwXPOPwHb6msqacx4kIDSsPlU8hCP4iO+M5qS7vHVQLfJAHyMwxkfT0GagWeS2kiby/OmYgorDIZuf0HNNsCCxf7N5wSMRjmSR265Pf3PYDtz61atPF9xocj20EceUC7jI2BHnJC49epP4VnXurJ5ixRESzFvkDcgt3dv9kdhVSbwcutQ5a98mJX3PJPxvkP+13PB47DHrWYHSaN4a85wRJIAypGo3ZJRVBAPoTlCR9K2dWks7bWYrW2dVFtEBMYzz5jYOwe+AB+PrUOqQXVvY+TYgrIExGqnDBM8kn1Jxx3JrmphcJPZ2WnAPPKfLhQDc0kjffkZuw4YAe1AHUxXtvNYahLKoa2hgkLsTwWGcL9ScE/QdsV8ZxQ3l54Qaw81tkHnSRD7ux1uJ8HPtLOor6s8e3Nj4G+H3ie41K8hs7K0024QXEsuA0hjbc4Pu+FH4jPNfL/AIcuJfiHYRRaNHcx6JdtNHDrA/dtO82pwMzxA/NtUZwTjJOAOOaQzivHXhbTf+GpvE1rrKR6jYX+pnVHNxFm3VbmB3iiLf3issZH+71Ga94+G9zrl/Pqfw3OrTr4I0+FNTMaMUu7mOZnRbSWccmJTFIf7xDIpbAwe3+HPwA0b4/2Gp2uqTSabrlpY6XLaXqIshQizSzlSZGysiGSxcMpHVexwa3/AAd+w7rmj+JXTUJbFtHe3RHvodRupY5kVmKx/YZAckbmwHmaMf3DwKZD3Pk/47J4dl+JWh3GlxQ2/hlLWLSbq6toxFbKXuchVYcHKCcEjOCrc8YHqfi3xW9l8NPgrGYzKT4antJIh12zXoRif+/WfbBFfUHjH4R6FBLd6HaWC3FnpGh3c05uBvN1fXkZtLVWOAGwqTLgAKodNoCkCvjr9pj4aeNdH1z4faJ4CT+1bjS45NFj0yRVDTstxqEpO5sBTthbvnO3FKw0e76VfmbRtIvN25JLaJyW5yzKDjHf1q/cRzLcRzvme4JwEA+Z89IwOwPU1x/wI8Y2vjvwfFbXaHTvEuj5tLzw/cqY7ixdSeHQ4JGAMNjBAGK9AtbJZbl8yMCR802fujvj0H+euKBmYmmXU964iMRuACbm4I+Vf9lPYcAH3NP1Dwuup20B1CB78LnybKH+Ed5D754zV5QltaS374hgU+XbRsMMwHoPVvXvg9qjh8Q3dvEsUVmZ7t/nkKxeaFUdAF9Oev19aTA07zUI7TSwqtsubo7pJZOQqAkAfj/MOOgq7o8cNi894CBMYdsKKP3kcfdue5GB68nvVOXTVvPD63dw2SWLuF77cZx6feA+m71qzZRxx6Vc6qUBuZgVYfwqFO0Ae2R+VID5S1yxX416j/wlnivUHl0ewup0tvD6NizgEEjRkvn77ZjYk9MkY4r3/wDY2+DH9vfArwnrLxrbxTLDc21u67cRmVZCSegzz09q+SYdWuYvgF4jeFlS4l1HULCN/wC6Zb54tx+hkJ/Cv1q+G3ha08GeC9E0PT0CWmmWMNpEvbZGqqP5VSE9Dzr4S/Dt/CXxG8TSwXCxiC6uUmhcYaa2uJje27g9hHJPdR4759q9xMf7sqRk8jkdfb29PY49ax7rwzDPr9rrEE0lreRqLaRo+BcxEkhJB7EnDDlcnHU10MYwduehxn1pN2JWp57YeGp5vFTW86+aZLz+1tRn+bYGRdlrApPXaFVyPVc/x181fEPxNa+Dta8ZeONRVmtfBvinT7y4CjlYXur2KT6DZdk19u7QOvIzz/n64/Kvi39pLwnA2o/HrwmWJg8UeCJfEYYnIjltdkZB9MsqsMZ6tUqdyz0n4+fsteG/jCLfxfpN+3g7x1ZW/mWXiiwQAtHjcI7lBxLCRnIPTJwa8Z+GXjJfGnw/07Up4YoXaSeCaezYtFcGOVk82HPOyQqWUNyB26Z9G0X4i32vf8E9bfxXgLqX/CGfvGYfedIdjH6HB/OvGPgvImkfBTSojGreTeX1soUcHy7ydcn6hf1NXdLcEm9j0a9s7ctFcZaVFX92D8wTpyF9Bxx3JqmjRMJSl7JZKkmyWSBt0jSf3c9wByT3JrNn8Sy/Y3d1CvHySg9uPyzX0R8FvCmn+HPCFnq8tslxe6ghLMecAnJ5Prxx7UlqxpM//9k=';

  const UI_STATE_KEY = 'daidao_fy_ui_v1';
  let _authorizedUser = null;
  let _fyServerData = null;
  let _quoteIdx = 0;
  let _analysis = null;

  // Kho triết lý Cổ Chân Nhân chung (bổ sung chiều sâu tư tưởng Phương Nguyên khi bấm Đổi câu)
  const UNIVERSAL_FY_QUOTES = [
    {
      quote: 'Hôm nay ta dẫm trên cỏ dại, ngày sau ta đạp trên núi sông! Xuất phát điểm thấp không phải cái cớ để ngươi cam chịu làm phàm nhân — chỉ có kẻ tự dừng bước mới vĩnh viễn nằm dưới chân kẻ khác.',
      sub: 'Gian khổ chỉ là đá mài đao. Cầm bút lên và nghiền nát thêm một trận pháp ngay lúc này.'
    },
    {
      quote: 'Trong thế giới khảo thí tàn khốc này, điểm số và thực lực mới là chân lý duy nhất. Mọi lời tự an ủi "ta đã cố gắng rồi" đều chỉ là lớp mặt nạ che đậy sự yếu đuối mà thôi.',
      sub: 'Đừng nhìn vào cảm xúc, hãy nhìn vào số câu đúng thực tế trong tay ngươi.'
    },
    {
      quote: 'Cảm hứng ư? Động lực nhất thời ư? Toàn là thứ rác rưởi dành cho đám người tầm thường. Kẻ mang đại nghị lực giữ lòng tĩnh như mặt nước cổ giếng — dù mệt mỏi hay chán ghét vẫn lạnh lùng hoàn thành mục tiêu.',
      sub: 'Kỷ luật sắt đá luôn nghiền nát cảm hứng phù phiếm.'
    },
    {
      quote: 'Thất bại một vạn lần cũng chẳng đáng bận tâm, đáng khinh nhất là vừa vấp ngã đã ngồi than thân trách phận. Sai ở câu nào thì mổ xẻ tận gốc câu đó, đứng dậy làm lại cho tới khi không thể sai được nữa!',
      sub: 'Mỗi câu sai trong Sổ Tay Tâm Ma là một bậc thang nếu ngươi dám đối diện với nó.'
    },
    {
      quote: 'Ngươi trì hoãn một khắc để đổi lấy chút an nhàn rẻ mạt, đối thủ của ngươi lại dùng đúng một khắc đó để tước đoạt vị trí trên bảng vàng. Thiên địa bất nhân, kỳ thi này tuyệt đối không có chỗ cho sự thương hại.',
      sub: 'Lợi ích thực tế nằm ở từng điểm số ngươi giành giật được hôm nay.'
    },
    {
      quote: 'Đừng bao giờ tự lừa dối bản thân bằng việc mở sách ra ngồi nhìn mà đầu óc rỗng tuếch. Thứ tu luyện giả tạo đó còn độc hại hơn cả việc ngươi đi ngủ — đã ngồi vào bàn là phải ra kết quả thực chất!',
      sub: 'Tập trung tuyệt đối, giải quyết dứt điểm từng dạng toán và ngữ liệu.'
    }
  ];

  function isUserAuthorizedForFangYuan(user) {
    if (!user || !user.fang_yuan || user.fang_yuan.allowed !== true) return false;
    const isSuper = user.role === 'super_admin' || user.role === 'superadmin';
    if (isSuper) return user.fang_yuan.enabled_for_super !== false;
    return user.fang_yuan.allow_all_users === true;
  }

  function loadUiPrefs() {
    const defaultMin = typeof window !== 'undefined' && typeof window.innerWidth === 'number' && window.innerWidth < 768;
    try {
      const raw = localStorage.getItem(UI_STATE_KEY);
      if (!raw) return { minimized: defaultMin, qIdx: 0 };
      const parsed = JSON.parse(raw);
      return { minimized: !!parsed?.minimized, qIdx: Number(parsed?.qIdx) || 0 };
    } catch {
      return { minimized: false, qIdx: 0 };
    }
  }

  function saveUiPrefs(patch) {
    try {
      const prev = loadUiPrefs();
      localStorage.setItem(UI_STATE_KEY, JSON.stringify({ ...prev, ...patch }));
    } catch {}
  }

  function inferSubjectSlot(titleStr) {
    const t = String(titleStr || '').toLowerCase();
    if (t.includes('đọc hiểu') || t.includes('ngữ văn') || t.includes('doc')) return 'reading';
    if (t.includes('khoa học') || t.includes('lý') || t.includes('hóa') || t.includes('sinh') || t.includes('sci')) return 'science';
    if (t.includes('toán') || t.includes('math')) return 'math';
    return 'math';
  }

  function interpolateFyText(rawStr, vars) {
    return String(rawStr || '')
      .replace(/\{daysToExam\}/g, String(vars.daysToExam ?? 0))
      .replace(/\{daysSinceLast\}/g, String(vars.daysSinceLast ?? 0))
      .replace(/\{mistakes\}/g, String(vars.mistakesCount ?? 0))
      .replace(/\{avgPct\}/g, String(vars.avgPct ?? 0))
      .replace(/\{latestPct\}/g, String(vars.latestPct ?? 0))
      .replace(/\{streak\}/g, String(vars.streak ?? 0))
      .replace(/\{examCount\}/g, String(vars.examCount ?? 0));
  }

  function analyzeStudentState(user, rawCustomQuotes = []) {
    const history = Array.isArray(user.exam_history) ? user.exam_history : [];
    const mistakes = Array.isArray(user.mistakes) ? user.mistakes : [];
    const streak = Math.max(0, Number(user.streak) || 0);
    const didExamToday = !!(user.daily_quests && user.daily_quests.do_exam);
    const daysToExam = Math.max(0, Math.ceil((new Date('2027-01-16T00:00:00').getTime() - Date.now()) / 86400000));

    const examCount = history.length;
    let lastExamAt = 0;
    history.forEach(h => {
      const ts = Number(h.submitted_at) || 0;
      if (ts > lastExamAt) lastExamAt = ts;
    });

    let daysSinceLast = null;
    let lastExamText = 'Ngươi chưa có dữ liệu bài thi nào trên hệ thống.';
    if (lastExamAt > 0) {
      const diffMs = Math.max(0, Date.now() - lastExamAt);
      const diffMins = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMs / 3600000);
      daysSinceLast = Math.floor(diffMs / 86400000);
      if (diffMins < 60) lastExamText = `Vừa hoàn thành bài thi cách đây ${Math.max(1, diffMins)} phút.`;
      else if (diffHours < 24) lastExamText = `Bài thi gần nhất cách đây ${diffHours} giờ.`;
      else lastExamText = `Đã ${daysSinceLast} ngày ${diffHours % 24} giờ kể từ lần phá trận gần nhất.`;
    }

    let latestPct = null;
    let avgPct = null;
    if (examCount > 0) {
      const latest = history[0];
      latestPct = Math.round(((Number(latest.correct_count) || 0) / Math.max(1, Number(latest.total_count) || 1)) * 100);
      const recentSlice = history.slice(0, 10);
      const sumPct = recentSlice.reduce((acc, h) => acc + ((Number(h.correct_count) || 0) / Math.max(1, Number(h.total_count) || 1)) * 100, 0);
      avgPct = Math.round(sumPct / recentSlice.length);
    }

    // Thống kê độ chính xác theo 3 mảng TSA
    const subjStats = {
      math: { label: 'Tư duy Toán học', correct: 0, total: 0, mistakes: 0 },
      reading: { label: 'Tư duy Đọc hiểu', correct: 0, total: 0, mistakes: 0 },
      science: { label: 'Tư duy Khoa học / GQVĐ', correct: 0, total: 0, mistakes: 0 }
    };

    history.forEach(h => {
      if (Array.isArray(h.section_results) && h.section_results.length) {
        h.section_results.forEach(sr => {
          if (subjStats[sr.slot]) {
            subjStats[sr.slot].correct += Number(sr.correct_count) || 0;
            subjStats[sr.slot].total += Number(sr.total_count) || 0;
          }
        });
      } else {
        const sl = inferSubjectSlot(h.exam_title);
        subjStats[sl].correct += Number(h.correct_count) || 0;
        subjStats[sl].total += Number(h.total_count) || 0;
      }
    });

    mistakes.forEach(m => {
      const sl = inferSubjectSlot(m.exam_title);
      subjStats[sl].mistakes++;
    });

    const weakList = Object.entries(subjStats).map(([slot, st]) => ({
      slot,
      label: st.label,
      total: st.total,
      mistakes: st.mistakes,
      pct: st.total > 0 ? Math.round((st.correct / st.total) * 100) : null
    })).sort((a, b) => {
      if (a.pct === null && b.pct === null) return b.mistakes - a.mistakes;
      if (a.pct === null) return -1;
      if (b.pct === null) return 1;
      return a.pct - b.pct || b.mistakes - a.mistakes;
    });

    // Phân loại trạng thái & xây dựng lời thoại đúng khí chất Phương Nguyên
    let activeCategory = 'no_exam';
    let badgeText = 'CHƯA CÓ BÀI THI';
    let badgeCls = 'bg-amber-100 text-amber-800 border-amber-300';
    let attitudeText = 'Chưa bắt đầu làm bài thi khảo sát năng lực ban đầu.';
    let contextQuotes = [];

    if (examCount === 0) {
      activeCategory = 'no_exam';
      badgeText = 'CHƯA CÓ BÀI THI';
      badgeCls = 'bg-amber-100 text-amber-800 border-amber-300';
      attitudeText = 'Đứng ngoài sơn môn quan sát, chưa dám hạ bút đo lường thực lực thật.';
      contextQuotes = [
        {
          quote: 'Ta thấy ngươi chưa làm bài khảo thí nào trên hệ thống. Không dám nhìn thẳng vào xuất phát điểm trần trụi của mình chính là sự hèn nhát đầu tiên của kẻ phàm phu. Thử sức ngay một đề để ta đo lường thực lực thật của ngươi!',
          sub: 'Vạn dặm trường sinh bắt đầu từ nhát kiếm phá trận đầu tiên — đừng chần chừ nữa.'
        },
        {
          quote: `Kỳ thi TSA chỉ còn ${daysToExam} ngày, vậy mà lịch sử phá trận của ngươi vẫn là con số không tròn trĩnh. Ngươi định dùng ảo tưởng và lời hứa suông để tranh đoạt với hàng vạn đối thủ ngoài kia sao?`,
          sub: 'Vào Tàng Kinh Các chọn ngay một trận pháp Toán hoặc Đọc hiểu để khai mở tu vi.'
        },
        {
          quote: 'Kẻ sợ lộ ra cái dốt của mình thì cả đời chỉ có thể ôm lấy cái dốt đó mà sống. Làm sai ở đây chẳng mất một miếng thịt, nhưng vào phòng thi thật mà sai chính là tự đoạn tuyệt đường lui của ngươi!',
          sub: 'Thực lực không tự sinh ra từ suy nghĩ — hãy bắt đầu làm đề đầu tiên ngay.'
        }
      ];
    } else if (daysSinceLast !== null && daysSinceLast >= 3) {
      activeCategory = 'lazy_days';
      badgeText = `BỎ BÊ ${daysSinceLast} NGÀY`;
      badgeCls = 'bg-red-100 text-red-700 border-red-300';
      attitudeText = `Trì trệ và buông thả — đã ${daysSinceLast} ngày không động vào bất kỳ bài thi nào.`;
      contextQuotes = [
        {
          quote: `Đã ${daysSinceLast} ngày trôi qua ngươi không chạm vào lấy một đề khảo thí. Chút tu vi ít ỏi vừa tích lũy đang bị sự lười nhác ăn mòn từng khắc, vậy mà ngươi vẫn còn tâm trí thảnh thơi tự ru ngủ bản thân sao?`,
          sub: 'Dẹp bỏ mọi lý do ngụy biện, lập tức nối lại nhịp độ luyện đề hôm nay!'
        },
        {
          quote: 'Ba ngày đánh cá, hai ngày phơi lưới — hạng người làm việc theo hứng thú nhất thời như ngươi, đến lúc đại kiếp khảo thí giáng xuống chỉ xứng làm đá lót đường cho kẻ có nghị lực!',
          sub: `Chỉ còn ${daysToExam} ngày trước kỳ thi — mỗi ngày bỏ phí là tự chặt đi một phần cơ hội.`
        },
        {
          quote: 'Sự thoải mái của sự lười biếng hôm nay chính là cái bẫy ngọt ngào nhất kéo ngươi xuống vực thẳm thất bại. Tỉnh táo lại đi — đối thủ của ngươi chưa từng dừng tay nửa bước!',
          sub: 'Lấy lại kỷ luật ngay bằng việc hoàn thành trọn vẹn một đề khảo thí.'
        }
      ];
    } else if (mistakes.length >= 8 && (avgPct !== null && avgPct < 65)) {
      activeCategory = 'heavy_mistakes';
      badgeText = `TÂM MA NẶNG (${mistakes.length} CÂU)`;
      badgeCls = 'bg-red-100 text-red-700 border-red-300';
      attitudeText = `Làm bài nhưng hời hợt khâu sửa sai — độ chính xác TB mới đạt ${avgPct}%, tồn đọng ${mistakes.length} câu sai.`;
      contextQuotes = [
        {
          quote: `Trong Sổ Tay đang chất chứa ${mistakes.length} Tâm Ma chưa tiêu trừ, tỷ lệ đúng trung bình chỉ vẻn vẹn ${avgPct}%. Cứ cắm đầu làm đề mới mà không chịu mổ xẻ lỗi cũ chẳng khác nào xây tháp trên cát — nhìn thì bận rộn nhưng thực chất là tự lừa dối chính mình!`,
          sub: 'Mở ngay Sổ Tay Tâm Ma, nghiền ngẫm Chân Giải và quét sạch lỗ hổng kiến thức.'
        },
        {
          quote: `Điểm số ${latestPct}% gần đây là lời cảnh cáo lạnh lùng nhất về lỗ hổng căn cơ của ngươi. Đừng đổ lỗi đề khó hay thiếu may mắn — kẻ mạnh chỉ hỏi bản thân vì sao chưa đủ trình độ nghiền nát nó!`,
          sub: 'Tập trung củng cố phần yếu nhất trước khi lao vào đề tiếp theo.'
        }
      ];
    } else if (!didExamToday) {
      activeCategory = 'no_today';
      badgeText = streak === 0 ? 'ĐỨT CHUỖI TU LUYỆN' : 'HÔM NAY CHƯA LUYỆN';
      badgeCls = 'bg-amber-100 text-amber-800 border-amber-300';
      attitudeText = streak === 0
        ? 'Chuỗi ngày liên tục đã bị đứt đoạn, cần lập tức khôi phục lại đạo tâm.'
        : `Đang giữ chuỗi ${streak} ngày nhưng hôm nay vẫn chưa hoàn thành bài khảo thí nào.`;
      contextQuotes = [
        {
          quote: `Hôm nay ngươi vẫn chưa phá giải một trận pháp nào. Kỳ thi chỉ còn ${daysToExam} ngày — "để tối học", "để mai làm" chính là câu cửa miệng quen thuộc nhất của những kẻ thất bại!`,
          sub: 'Hoàn thành ít nhất 1 đề ngay hôm nay để giữ vững nhịp độ thực chiến.'
        },
        {
          quote: streak > 0
            ? `Chuỗi ${streak} ngày tu luyện là thành quả thực tế, nhưng chỉ cần hôm nay ngươi sinh tâm lười biếng buông lơi, mọi đà tiến trước đó sẽ lập tức sụp đổ. Đừng tự tay hủy đi thế trận của mình!`
            : 'Chuỗi ngày tu luyện của ngươi đã về con số 0. Đừng tốn một giây tiếc nuối quá khứ — bắt đầu lại ngay từ hôm nay bằng hành động lạnh lùng và dứt khoát nhất!',
          sub: 'Mỗi ngày tiến một bước thực chất, đến ngày thi tự khắc thành đại thế.'
        }
      ];
    } else if (avgPct !== null && avgPct < 78) {
      activeCategory = 'need_breakthrough';
      badgeText = `CẦN BỨT PHÁ (${avgPct}%)`;
      badgeCls = 'bg-blue-100 text-blue-800 border-blue-300';
      attitudeText = `Đã luyện đề hôm nay (${examCount} đề tích lũy), nhưng độ chính xác ${avgPct}% vẫn cần mài sắc thêm.`;
      contextQuotes = [
        {
          quote: `Hôm nay ngươi đã hoàn thành khảo thí, thái độ hành động tạm coi là đạt yêu cầu. Nhưng độ chính xác trung bình ${avgPct}% vẫn chưa đủ để ngươi ngạo nghễ đứng trên đỉnh bảng. Đừng vội hài lòng với mức trung bình tầm thường!`,
          sub: `Ngươi đang còn ${mistakes.length} câu sai cần rà soát lại để bứt phá mốc 80%+.`
        },
        {
          quote: 'Nỗ lực mà không đi kèm sự tinh chuẩn thì chỉ là lao lực của kẻ phàm phu. Xem lại ngay từng câu vừa mất điểm trong Hồ Sơ — hiểu thấu một lỗi sai giá trị hơn làm bừa mười câu dễ!',
          sub: 'Biến mọi sơ hở hôm nay thành điểm số chắc chắn trong phòng thi thật.'
        }
      ];
    } else {
      activeCategory = 'strong_mind';
      badgeText = 'ĐẠO TÂM VỮNG CHÃI';
      badgeCls = 'bg-emerald-100 text-emerald-800 border-emerald-300';
      attitudeText = `Phong độ sắc bén — chuỗi ${streak} ngày liên tục, độ chính xác trung bình đạt ${avgPct}%.`;
      contextQuotes = [
        {
          quote: `Chuỗi ${streak} ngày liên tục, độ chính xác trung bình ${avgPct}% qua ${examCount} trận pháp. Khá lắm — nhưng nhớ kỹ: tự mãn trước khi đại cuộc ngã ngũ là con đường chết nhanh nhất. Giữ tâm tĩnh lặng như băng, tiếp tục tiến bước không lùi!`,
          sub: 'Duy trì sự lạnh lùng và chuẩn xác này cho tới tận giây cuối cùng của kỳ thi.'
        },
        {
          quote: 'Kẻ tầm thường thắng một trận đã vội mở tiệc ăn mừng; bậc chân nhân thắng vạn trận ánh mắt vẫn không gợn sóng, lặng lẽ mài sắc lưỡi đao cho trận chiến tiếp theo.',
          sub: `Còn ${daysToExam} ngày nữa tới kỳ thi TSA — tuyệt đối không cho phép bản thân chủ quan.`
        }
      ];
    }

    const interpVars = {
      examCount,
      streak,
      mistakesCount: mistakes.length,
      daysToExam,
      daysSinceLast: daysSinceLast ?? 0,
      latestPct: latestPct ?? 0,
      avgPct: avgPct ?? 0
    };

    const customArr = Array.isArray(rawCustomQuotes) ? rawCustomQuotes : [];
    const matchedCustom = [];
    const universalCustom = [];
    customArr.forEach(cq => {
      if (!cq || !cq.quote) return;
      const formatted = {
        id: cq.id,
        quote: interpolateFyText(cq.quote, interpVars),
        sub: interpolateFyText(cq.sub || 'Thực lực là chân lý duy nhất — cầm bút lên và hành động ngay.', interpVars)
      };
      if (cq.category === activeCategory) matchedCustom.push(formatted);
      else if (!cq.category || cq.category === 'universal') universalCustom.push(formatted);
    });

    const allQuotes = [
      ...matchedCustom,
      ...(matchedCustom.length === 0 && universalCustom.length > 0
        ? [contextQuotes[0], ...universalCustom, ...contextQuotes.slice(1)]
        : [...contextQuotes, ...universalCustom]),
      ...UNIVERSAL_FY_QUOTES
    ].filter(Boolean);

    return {
      activeCategory,
      examCount,
      streak,
      mistakesCount: mistakes.length,
      daysToExam,
      lastExamText,
      attitudeText,
      latestPct,
      avgPct,
      badgeText,
      badgeCls,
      weakList,
      quotes: allQuotes
    };
  }

  function destroyFangYuanDom() {
    document.getElementById('fang-yuan-widget')?.remove();
    document.getElementById('fy-detail-modal')?.remove();
  }

  const FALLBACK_FY_SVG = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#18181b"/><stop offset="100%" stop-color="#09090b"/></linearGradient></defs><rect width="120" height="120" fill="url(#bg)"/><circle cx="88" cy="30" r="18" fill="#dc2626" opacity="0.28"/><path d="M22 118 C28 84 44 74 60 74 C76 74 92 84 98 118 Z" fill="#27272a"/><path d="M44 76 L60 96 L76 76" fill="none" stroke="#b91c1c" stroke-width="3"/><path d="M34 52 C34 26 86 26 86 52 C88 76 80 104 74 114 C72 90 68 78 60 78 C52 78 48 90 46 114 C40 104 32 76 34 52 Z" fill="#0f0f12"/><ellipse cx="60" cy="54" rx="17" ry="20" fill="#f5efe6"/><path d="M40 46 C44 30 76 30 80 46 C72 38 48 38 40 46 Z" fill="#0f0f12"/><path d="M48 51 L56 53 M72 51 L64 53" stroke="#18181b" stroke-width="2" stroke-linecap="round"/><circle cx="52" cy="55" r="1.8" fill="#7f1d1d"/><circle cx="68" cy="55" r="1.8" fill="#7f1d1d"/><path d="M56 65 Q60 66.5 64 65" fill="none" stroke="#44403c" stroke-width="1.6" stroke-linecap="round"/></svg>');

  function getAvatarSrc() {
    const custom = _fyServerData && typeof _fyServerData.avatar_url === 'string' ? _fyServerData.avatar_url.trim() : '';
    return custom || DEFAULT_FY_AVATAR;
  }

  function renderFangYuanContent() {
    if (!_authorizedUser || !_analysis) return;
    const quotes = _analysis.quotes;
    const cur = quotes[((_quoteIdx % quotes.length) + quotes.length) % quotes.length];
    const avatarSrc = getAvatarSrc();

    const badgeEl = document.getElementById('fy-card-badge');
    if (badgeEl) {
      badgeEl.className = `px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wide ${  _analysis.badgeCls}`;
      badgeEl.textContent = _analysis.badgeText;
    }
    const quoteEl = document.getElementById('fy-card-quote');
    if (quoteEl) quoteEl.textContent = `“${cur.quote}”`;
    const avImg = document.getElementById('fy-trigger-img');
    if (avImg && avImg.src !== avatarSrc) avImg.src = avatarSrc;

    // Cập nhật nội dung trong Modal Chi Tiết nếu đang có
    const mImg = document.getElementById('fy-modal-img');
    if (mImg && mImg.src !== avatarSrc) mImg.src = avatarSrc;
    const mBadge = document.getElementById('fy-modal-badge');
    if (mBadge) {
      mBadge.className = `px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold uppercase tracking-wide ${_analysis.badgeCls}`;
      mBadge.textContent = _analysis.badgeText;
    }
    const mQuote = document.getElementById('fy-modal-quote');
    if (mQuote) mQuote.textContent = `“${cur.quote}”`;
    const mSub = document.getElementById('fy-modal-sub');
    if (mSub) mSub.textContent = cur.sub;

    const mLast = document.getElementById('fy-stat-last');
    if (mLast) mLast.textContent = _analysis.lastExamText;
    const mAtt = document.getElementById('fy-stat-attitude');
    if (mAtt) mAtt.textContent = _analysis.attitudeText;

    const mStreak = document.getElementById('fy-stat-streak');
    if (mStreak) mStreak.textContent = `${_analysis.streak} ngày`;
    const mLatest = document.getElementById('fy-stat-latest');
    if (mLatest) mLatest.textContent = _analysis.latestPct !== null ? `${_analysis.latestPct}%` : '—';
    const mAvg = document.getElementById('fy-stat-avg');
    if (mAvg) mAvg.textContent = _analysis.avgPct !== null ? `${_analysis.avgPct}%` : '—';
    const mDone = document.getElementById('fy-stat-done');
    if (mDone) mDone.textContent = `${_analysis.examCount} đề`;

    const weakWrap = document.getElementById('fy-weak-list');
    if (weakWrap) {
      if (_analysis.examCount === 0) {
        weakWrap.innerHTML = `
          <div class="p-3.5 rounded-xl bg-white border border-gray-200 space-y-2">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-gray-800">Chưa có dữ liệu khảo sát thực lực</span>
              <span class="text-amber-600">Độ chính xác: 0%</span>
            </div>
            <div class="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
              <div class="h-full rounded-full bg-amber-500" style="width: 6%"></div>
            </div>
          </div>
        `;
      } else {
        weakWrap.innerHTML = _analysis.weakList.map(w => {
          const pct = w.pct !== null ? w.pct : 0;
          const barColor = w.pct === null ? 'bg-gray-400' : (pct < 60 ? 'bg-red-500' : pct < 80 ? 'bg-amber-500' : 'bg-emerald-500');
          const rightLabel = w.pct !== null
            ? `Độ chính xác: ${pct}%${w.mistakes > 0 ? ` • ${w.mistakes} Tâm Ma` : ''}`
            : `Chưa làm đề phần này${w.mistakes > 0 ? ` • ${w.mistakes} Tâm Ma` : ''}`;
          return `
            <div class="p-3.5 rounded-xl bg-white border border-gray-200 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-1 text-xs font-bold">
                <span class="text-gray-800">${escapeHtml(w.label)}</span>
                <span class="${pct < 60 || w.pct === null ? 'text-red-600' : pct < 80 ? 'text-amber-600' : 'text-emerald-600'}">${escapeHtml(rightLabel)}</span>
              </div>
              <div class="w-full h-2 rounded-full bg-gray-100 overflow-hidden">
                <div class="h-full rounded-full ${barColor} transition-all duration-500" style="width: ${w.pct !== null ? Math.max(5, pct) : 4}%"></div>
              </div>
            </div>
          `;
        }).join('');
      }
    }
  }

  function mountFangYuanDom() {
    if (!document.body || typeof document.createElement !== 'function') return;
    const uiPrefs = loadUiPrefs();
    _quoteIdx = uiPrefs.qIdx || 0;

    if (!document.getElementById('fang-yuan-widget')) {
      const widget = document.createElement('div');
      widget.id = 'fang-yuan-widget';
      widget.innerHTML = `
        <div id="fy-bubble-card" class="fy-bubble-card ${uiPrefs.minimized ? 'minimized' : ''}">
          <div class="flex items-center justify-between gap-2 mb-2">
            <div class="flex items-center gap-2 flex-wrap min-w-0">
              <span class="font-extrabold text-xs sm:text-sm text-[var(--primary)]">Phương Nguyên</span>
              <span id="fy-card-badge" class="px-2 py-0.5 rounded-md border text-[10px] font-extrabold uppercase tracking-wide">CHƯA CÓ BÀI THI</span>
            </div>
            <button type="button" id="fy-btn-minimize" class="w-6 h-6 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--primary)] transition shrink-0" title="Thu gọn lời thoại">
              <i class="fa-solid fa-xmark text-xs"></i>
            </button>
          </div>

          <p id="fy-card-quote" class="text-xs leading-relaxed text-[var(--text-main)] line-clamp-4 mb-3"></p>

          <div class="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs">
            <button type="button" id="fy-btn-next-quote" class="inline-flex items-center gap-1.5 font-semibold text-[var(--text-muted)] hover:text-[var(--primary)] transition">
              <i class="fa-solid fa-arrows-rotate text-[11px]"></i>
              <span>Đổi câu</span>
            </button>
            <button type="button" id="fy-btn-open-detail" class="inline-flex items-center gap-1 font-extrabold text-[var(--primary)] hover:underline">
              <span>Chi tiết học tập</span>
              <i class="fa-solid fa-chevron-right text-[10px]"></i>
            </button>
          </div>
        </div>

        <button type="button" id="fy-avatar-trigger" class="fy-avatar-trigger" title="Phương Nguyên • Nhấn để đóng/mở lời răn">
          <img id="fy-trigger-img" src="${getAvatarSrc()}" alt="PN" />
          <span class="fy-avatar-dot"></span>
        </button>
      `;
      document.body.appendChild(widget);
      const trigImg = document.getElementById('fy-trigger-img');
      if (trigImg) trigImg.onerror = () => { if (trigImg.src !== FALLBACK_FY_SVG) trigImg.src = FALLBACK_FY_SVG; };

      document.getElementById('fy-btn-minimize')?.addEventListener('click', (e) => {
        e.stopPropagation();
        document.getElementById('fy-bubble-card')?.classList.add('minimized');
        saveUiPrefs({ minimized: true });
      });

      document.getElementById('fy-avatar-trigger')?.addEventListener('click', () => {
        const card = document.getElementById('fy-bubble-card');
        if (!card) return;
        const willMin = !card.classList.contains('minimized');
        card.classList.toggle('minimized', willMin);
        saveUiPrefs({ minimized: willMin });
      });

      document.getElementById('fy-btn-next-quote')?.addEventListener('click', () => {
        _quoteIdx++;
        saveUiPrefs({ qIdx: _quoteIdx });
        renderFangYuanContent();
      });

      document.getElementById('fy-btn-open-detail')?.addEventListener('click', () => {
        document.getElementById('fy-detail-modal')?.classList.add('active');
      });
    } else {
      document.getElementById('fy-bubble-card')?.classList.toggle('minimized', !!uiPrefs.minimized);
    }

    if (!document.getElementById('fy-detail-modal')) {
      const isSuperViewer = _authorizedUser && (_authorizedUser.role === 'super_admin' || _authorizedUser.role === 'superadmin');
      const modal = document.createElement('div');
      modal.id = 'fy-detail-modal';
      modal.className = 'dao-modal-backdrop';
      modal.style.zIndex = '10020';
      modal.innerHTML = `
        <div class="dao-modal w-full p-5 sm:p-7 space-y-5">
          <div class="flex items-start justify-between gap-3.5 pb-4 border-b border-[var(--border)]">
            <div class="flex items-center gap-3.5 min-w-0">
              <div class="relative shrink-0 group ${isSuperViewer ? 'cursor-pointer' : ''}" ${isSuperViewer ? 'id="fy-modal-avatar-box" title="Super Admin: Bấm để đổi ảnh Phương Nguyên"' : ''}>
                <img id="fy-modal-img" src="${getAvatarSrc()}" alt="Phương Nguyên" style="width:56px;height:56px;min-width:56px;object-fit:cover;border-radius:9999px;" class="w-14 h-14 rounded-full object-cover border-2 border-[var(--primary)] shadow-md bg-slate-100" />
                ${isSuperViewer ? `
                  <span class="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[var(--primary)] text-white text-[11px] flex items-center justify-center border-2 border-white shadow" title="Đổi ảnh chân dung">
                    <i class="fa-solid fa-camera"></i>
                  </span>
                  <input type="file" id="fy-quick-avatar-file" accept="image/*" class="hidden" />
                ` : ''}
              </div>
              <div class="min-w-0">
                <div class="flex items-center gap-2 flex-wrap">
                  <h3 class="font-serif-dao text-xl font-extrabold text-[var(--text-main)]">Phương Nguyên</h3>
                  <span id="fy-modal-badge" class="px-2.5 py-0.5 rounded-md border text-[11px] font-extrabold uppercase tracking-wide"></span>
                </div>
                <p class="text-xs text-[var(--text-muted)] mt-1">Quan sát đạo tâm, nhìn thấu sự trì hoãn và chỉ thẳng lỗ hổng thực lực hiện tại của ngươi.</p>
              </div>
            </div>
            <button type="button" id="fy-modal-close" class="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center shrink-0 transition" title="Đóng">
              <i class="fa-solid fa-xmark"></i>
            </button>
          </div>

          ${isSuperViewer ? `
            <div class="p-3 rounded-xl bg-[var(--primary-light)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-3 text-xs">
              <div class="flex items-center gap-2 flex-wrap font-bold text-[var(--primary)]">
                <i class="fa-solid fa-crown"></i>
                <span>Super Admin:</span>
                <button type="button" id="fy-quick-btn-upload" class="px-2.5 py-1 rounded-lg bg-white border border-[var(--border)] text-[var(--text-main)] hover:border-[var(--primary)] font-bold">
                  <i class="fa-solid fa-camera mr-1"></i>Đổi ảnh từ máy
                </button>
                <button type="button" id="fy-quick-btn-reset-av" class="px-2.5 py-1 rounded-lg bg-white border border-[var(--border)] text-[var(--text-main)] hover:border-[var(--primary)] font-semibold">
                  Ảnh gốc
                </button>
              </div>
              <a href="/cung-dien.html" class="inline-flex items-center gap-1.5 font-bold text-[var(--primary)] hover:underline">
                <i class="fa-solid fa-sliders"></i>
                <span>Bật/Tắt & Cấu hình ở Cung Điện</span>
              </a>
            </div>
          ` : ''}

          <div class="fy-quote-banner p-4 sm:p-5 rounded-2xl bg-amber-50/85 border border-amber-200/90 space-y-2.5">
            <p id="fy-modal-quote" class="font-bold italic text-sm sm:text-base text-slate-900 leading-relaxed"></p>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p id="fy-modal-sub" class="text-xs text-amber-900/80 font-medium"></p>
              <button type="button" id="fy-modal-next-quote" class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-amber-300 text-amber-800 hover:bg-amber-100 text-xs font-bold transition shrink-0">
                <i class="fa-solid fa-arrows-rotate text-[11px]"></i>
                <span>Đổi câu</span>
              </button>
            </div>
          </div>

          <div class="p-4 rounded-2xl bg-gray-50 border border-gray-200 space-y-3">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div class="p-3.5 rounded-xl bg-white border border-gray-200 space-y-1">
                <div class="text-xs text-gray-500 font-semibold flex items-center gap-1.5">
                  <i class="fa-regular fa-clock text-[var(--primary)]"></i>
                  <span>Thời gian từ bài thi gần nhất</span>
                </div>
                <div id="fy-stat-last" class="text-xs sm:text-sm font-semibold text-gray-800 leading-snug"></div>
              </div>
              <div class="p-3.5 rounded-xl bg-white border border-gray-200 space-y-1">
                <div class="text-xs text-gray-500 font-semibold flex items-center gap-1.5">
                  <i class="fa-solid fa-crosshairs text-[var(--primary)]"></i>
                  <span>Thái độ tu luyện hiện nay</span>
                </div>
                <div id="fy-stat-attitude" class="text-xs sm:text-sm font-semibold text-gray-800 leading-snug"></div>
              </div>
            </div>

            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[11px] text-gray-500 font-semibold"><i class="fa-solid fa-fire text-orange-500 mr-1"></i>Chuỗi ngày</div>
                <div id="fy-stat-streak" class="text-base font-extrabold text-gray-800 mt-1 num-font">0 ngày</div>
              </div>
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[11px] text-gray-500 font-semibold"><i class="fa-solid fa-chart-line text-amber-500 mr-1"></i>Điểm gần đây</div>
                <div id="fy-stat-latest" class="text-base font-extrabold text-gray-800 mt-1 num-font">—</div>
              </div>
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[11px] text-gray-500 font-semibold"><i class="fa-solid fa-bullseye text-emerald-600 mr-1"></i>Độ chính xác TB</div>
                <div id="fy-stat-avg" class="text-base font-extrabold text-gray-800 mt-1 num-font">—</div>
              </div>
              <div class="p-3 rounded-xl bg-white border border-gray-200">
                <div class="text-[11px] text-gray-500 font-semibold"><i class="fa-solid fa-book-open text-blue-600 mr-1"></i>Đề đã làm</div>
                <div id="fy-stat-done" class="text-base font-extrabold text-gray-800 mt-1 num-font">0 đề</div>
              </div>
            </div>
          </div>

          <div class="space-y-2.5">
            <div class="text-xs font-extrabold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
              <i class="fa-solid fa-triangle-exclamation"></i>
              <span>Các Phần Cần Củng Cố Thêm</span>
            </div>
            <div id="fy-weak-list" class="space-y-2.5"></div>
          </div>

          <div class="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)]">
            <a href="/so-tay-tam-ma.html" class="btn-dao btn-ghost text-xs !py-2 !px-3.5">
              <i class="fa-solid fa-skull-crossbones text-red-600"></i>
              <span>Tiêu Trừ Tâm Ma</span>
            </a>
            <a href="/index.html" class="btn-dao btn-gold text-xs !py-2 !px-4">
              <i class="fa-solid fa-khanda"></i>
              <span>Vào Tàng Kinh Các Phá Trận</span>
            </a>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
      const modImg = document.getElementById('fy-modal-img');
      if (modImg) modImg.onerror = () => { if (modImg.src !== FALLBACK_FY_SVG) modImg.src = FALLBACK_FY_SVG; };

      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.classList.remove('active');
      });
      document.getElementById('fy-modal-close')?.addEventListener('click', () => modal.classList.remove('active'));
      document.getElementById('fy-modal-next-quote')?.addEventListener('click', () => {
        _quoteIdx++;
        saveUiPrefs({ qIdx: _quoteIdx });
        renderFangYuanContent();
      });

      if (isSuperViewer) {
        const quickFile = document.getElementById('fy-quick-avatar-file');
        const saveQuickCfg = async (patch, msg) => {
          const curCfg = _authorizedUser?.fang_yuan_config || {
            enabled_for_super: true,
            allow_all_users: !!_fyServerData?.allow_all_users,
            avatar_url: _fyServerData?.avatar_url || ''
          };
          const nextPayload = { ...curCfg, ...patch, action: 'set_fang_yuan_config' };
          try {
            const res = await api('/api/admin', nextPayload, { keepalive: true });
            if (res && res.ok && res.config) {
              window.applySuperAdminFangYuanPreview(res.config, false);
              if (typeof window._syncCungDienFyDraft === 'function') window._syncCungDienFyDraft(res.config);
              if (typeof toast === 'function') toast(msg || 'Đã cập nhật Phương Nguyên!', 'success');
            }
          } catch (err) {
            if (typeof toast === 'function') toast('Lỗi cập nhật: ' + (err.message || ''), 'error');
          }
        };

        document.getElementById('fy-modal-avatar-box')?.addEventListener('click', () => quickFile?.click());
        document.getElementById('fy-quick-btn-upload')?.addEventListener('click', () => quickFile?.click());
        document.getElementById('fy-quick-btn-reset-av')?.addEventListener('click', () => {
          saveQuickCfg({ avatar_url: '' }, 'Đã khôi phục ảnh Phương Nguyên gốc!');
        });
        quickFile?.addEventListener('change', (e) => {
          const file = e.target?.files?.[0];
          if (!file) return;
          const reader = new FileReader();
          reader.onload = (ev) => {
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              const MAX = 260;
              let w = img.width, h = img.height;
              if (w > h && w > MAX) { h = Math.round((h * MAX) / w); w = MAX; }
              else if (h >= w && h > MAX) { w = Math.round((w * MAX) / h); h = MAX; }
              canvas.width = w;
              canvas.height = h;
              canvas.getContext('2d').drawImage(img, 0, 0, w, h);
              let out = canvas.toDataURL('image/webp', 0.85);
              if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.85);
              saveQuickCfg({ avatar_url: out }, 'Đã đổi ảnh chân dung Phương Nguyên!');
            };
            img.src = ev.target.result;
          };
          reader.readAsDataURL(file);
          quickFile.value = '';
        });
      }
    }

    renderFangYuanContent();
  }

  window._syncFangYuanFromAuth = function(user) {
    if (!isUserAuthorizedForFangYuan(user)) {
      _authorizedUser = null;
      _fyServerData = null;
      _analysis = null;
      destroyFangYuanDom();
      if (typeof window._refreshDaoThemeWidgetUI === 'function') window._refreshDaoThemeWidgetUI();
      return;
    }
    _authorizedUser = user;
    _fyServerData = user.fang_yuan;
    const customQuotes = Array.isArray(user.fang_yuan?.custom_quotes)
      ? user.fang_yuan.custom_quotes
      : (Array.isArray(user.fang_yuan_custom_quotes) ? user.fang_yuan_custom_quotes : []);
    _analysis = analyzeStudentState(user, customQuotes);
    mountFangYuanDom();
    if (typeof window._refreshDaoThemeWidgetUI === 'function') window._refreshDaoThemeWidgetUI();
  };

  // Chỉ Super Admin mới gọi được hàm đồng bộ tức thì sau khi lưu cấu hình / câu thoại ở Cung Điện
  window.applySuperAdminFangYuanPreview = function(newConfig, forceOpenBubble = false, newCustomQuotes = null, previewQuoteObj = null) {
    const u = window.currentUser;
    if (!u || (u.role !== 'super_admin' && u.role !== 'superadmin')) return;
    if (newConfig && typeof newConfig === 'object') {
      u.fang_yuan_config = { ...newConfig };
    }
    if (Array.isArray(newCustomQuotes)) {
      u.fang_yuan_custom_quotes = newCustomQuotes;
    }
    const cfg = u.fang_yuan_config || { enabled_for_super: true, allow_all_users: false, avatar_url: '' };
    const quotesList = Array.isArray(u.fang_yuan_custom_quotes)
      ? u.fang_yuan_custom_quotes
      : (Array.isArray(u.fang_yuan?.custom_quotes) ? u.fang_yuan.custom_quotes : []);

    u.fang_yuan = cfg.enabled_for_super !== false
      ? { allowed: true, avatar_url: cfg.avatar_url || '', allow_all_users: !!cfg.allow_all_users, enabled_for_super: true, custom_quotes: quotesList }
      : { allowed: false };
    window._syncFangYuanFromAuth(u);
    if (forceOpenBubble && u.fang_yuan.allowed) {
      saveUiPrefs({ minimized: false });
      document.getElementById('fy-bubble-card')?.classList.remove('minimized');
    }
    if (previewQuoteObj && u.fang_yuan.allowed && _analysis) {
      const qEl = document.getElementById('fy-card-quote');
      if (qEl) qEl.textContent = `“${previewQuoteObj.quote}”`;
      const mQ = document.getElementById('fy-modal-quote');
      if (mQ) mQ.textContent = `“${previewQuoteObj.quote}”`;
      const mS = document.getElementById('fy-modal-sub');
      if (mS) mS.textContent = previewQuoteObj.sub || '';
    }
    if (typeof window._refreshDaoThemeWidgetUI === 'function') window._refreshDaoThemeWidgetUI();
  };
})();

/* ============================================================================
   HỆ THỐNG LINH KHUNG AVATAR DISCORD APNG GỐC × DIGITAL PAINTING (10 MẪU ĐỒNG BỘ)
   1. Tầng chính (Zero-Lag Native APNG 60fps - 288×288 từ bản gốc SingleFile):
      - Mẫu `jade` (Thanh Phong Hoa Vũ) giữ nguyên 1:1 ảnh động APNG gốc + viền cam-vàng.
      - 9 mẫu còn lại dùng kỹ thuật nhị phân vá trực tiếp bảng màu 253 sắc độ `PLTE` + `CRC32`
        ngay trên bộ nhớ trình duyệt (< 0.3ms, xuất `blob:` APNG phần cứng, KHÔNG dùng CSS filter
        gây tụt FPS), tách biệt độc lập dải màu Tường Vân/Sương Khí và dải màu Cánh Hoa/Hạt 3D!
   2. Tầng Canvas Digital-Painting mềm mại (hiệu ứng tia Lôi Điện & Fallback ngoại tuyến):
      - Bỏ hoàn toàn mọi đường viền tối cứng (dark stroke / contour).
      - Dùng cọ chuyển sắc mềm (radial/linear gradient + 'screen'/'lighter') hòa quyện như vẽ tay.
      - Ngọn mây đỉnh (10h & 2h) vươn thoát tự do ra ngoài và tan mờ dần vào không trung.
      - Hạt tiền cảnh 3D lớn gấp 2.4 lần, tương phản rực rỡ kèm vệt mờ chuyển động & luồng sương
        linh khí uốn lượn rõ nét bốc dọc bên trong khung tròn.
   ============================================================================ */
(function initDiscordApngAndPainterlyAvatarVfx() {
  const VALID_FRAMES = new Set([
    'fire', 'jade', 'ice', 'void', 'thunder',
    'dragon', 'sakura', 'abyss', 'bloodmoon', 'celestial'
  ]);

  const root = document.documentElement;
  if (root && root.style) {
    VALID_FRAMES.forEach(k => root.style.setProperty(`--frame-vfx-${k}`, '1'));
  }

  const APNG_ASSET_URLS = ['/static/avatar-wind-apng.png', 'static/avatar-wind-apng.png'];

  /* -------------------- BẢNG PHỐI MÀU STUDIO CHO 10 LINH KHUNG -------------------- */
  const FRAME_THEMES = {
    // 1. Thanh Phong Hoa Vũ — Giữ nguyên 100% APNG gốc từ SingleFile + viền cam kim!
    jade: {
      preserveOriginalApng: true,
      rim: { top: '#fbbf24', mid: '#f97316', bot: '#b91c1c', glow: 'rgba(251, 191, 36, 0.36)' },
      apng: { cDark: '#2c7a6e', cMid: '#7de0cb', cLight: '#e6fff9', pDark: '#db2777', pMid: '#f472b6', pLight: '#fce7f3', nTint: '#d1fae5' },
      pal: { core: '125, 224, 203', deep: '45, 122, 110', glow: '210, 255, 244', mist: '167, 243, 208' },
      particle: { kind: 'petal', dark: '#be185d', main: '#f43f5e', light: '#fbcfe8', core: '#ffffff', dirUp: true },
      speed: 2.0
    },

    // 2. Chu Tước Niết Bàn — Hỏa vân chu sa cam vàng & tàn lửa rực cháy
    fire: {
      rim: { top: '#fef08a', mid: '#f97316', bot: '#991b1b', glow: 'rgba(249, 115, 22, 0.40)' },
      apng: { cDark: '#7f1d1d', cMid: '#f97316', cLight: '#fef08a', pDark: '#dc2626', pMid: '#fb923c', pLight: '#fef9c3', nTint: '#fed7aa' },
      pal: { core: '251, 146, 60', deep: '153, 27, 27', glow: '254, 240, 138', mist: '253, 186, 116' },
      particle: { kind: 'ember', dark: '#dc2626', main: '#f97316', light: '#fde047', core: '#ffffff', dirUp: true },
      speed: 2.7
    },

    // 3. Huyền Băng Tuyết Vũ — Hàn vân lam ngọc & hoa tuyết pha lê
    ice: {
      rim: { top: '#ffffff', mid: '#38bdf8', bot: '#0369a1', glow: 'rgba(56, 189, 248, 0.38)' },
      apng: { cDark: '#0369a1', cMid: '#38bdf8', cLight: '#e0f2fe', pDark: '#0284c7', pMid: '#7dd3fc', pLight: '#ffffff', nTint: '#bae6fd' },
      pal: { core: '56, 189, 248', deep: '3, 105, 161', glow: '224, 242, 254', mist: '186, 230, 253' },
      particle: { kind: 'snow', dark: '#0284c7', main: '#38bdf8', light: '#e0f2fe', core: '#ffffff', dirUp: false },
      speed: 1.85
    },

    // 4. Đào Hoa Tiên Cảnh — Vân phấn hồng & mưa cánh hoa anh đào thắm
    sakura: {
      rim: { top: '#fde68a', mid: '#fb7185', bot: '#be123c', glow: 'rgba(244, 63, 94, 0.36)' },
      apng: { cDark: '#9d174d', cMid: '#f472b6', cLight: '#ffe4e6', pDark: '#be123c', pMid: '#fb7185', pLight: '#fff1f2', nTint: '#fecdd3' },
      pal: { core: '244, 114, 182', deep: '157, 23, 77', glow: '255, 228, 230', mist: '253, 164, 175' },
      particle: { kind: 'petal', dark: '#be123c', main: '#fb7185', light: '#ffe4e6', core: '#ffffff', dirUp: false },
      speed: 1.95
    },

    // 5. Tinh Hà Mộng Ảnh — Tinh vân tử tinh & cánh sao hoàng kim tương phản cao
    void: {
      rim: { top: '#fde68a', mid: '#c084fc', bot: '#581c87', glow: 'rgba(168, 85, 247, 0.40)' },
      apng: { cDark: '#4c1d95', cMid: '#a855f7', cLight: '#f3e8ff', pDark: '#d97706', pMid: '#facc15', pLight: '#fef9c3', nTint: '#e9d5ff' },
      pal: { core: '168, 85, 247', deep: '76, 29, 149', glow: '243, 232, 255', mist: '216, 180, 254' },
      particle: { kind: 'petal', dark: '#b45309', main: '#facc15', light: '#fef08a', core: '#ffffff', dirUp: true },
      speed: 1.9
    },

    // 6. Lôi Vân Thiên Phạt — Lôi vân lam điện + tia thiên lôi sáng rực
    thunder: {
      rim: { top: '#fef08a', mid: '#38bdf8', bot: '#1d4ed8', glow: 'rgba(56, 189, 248, 0.44)' },
      apng: { cDark: '#1e3a8a', cMid: '#3b82f6', cLight: '#bae6fd', pDark: '#ca8a04', pMid: '#fde047', pLight: '#ffffff', nTint: '#bae6fd' },
      pal: { core: '59, 130, 246', deep: '30, 58, 138', glow: '224, 242, 254', mist: '125, 211, 252' },
      particle: { kind: 'ember', dark: '#0284c7', main: '#fde047', light: '#fef9c3', core: '#ffffff', dirUp: true },
      speed: 2.5,
      hasLightning: true
    },

    // 7. U Minh Linh Diễm — Quỷ hỏa lục bảo U Minh & linh điệp tím phát quang
    abyss: {
      rim: { top: '#fde68a', mid: '#2dd4bf', bot: '#581c87', glow: 'rgba(45, 212, 191, 0.38)' },
      apng: { cDark: '#065f46', cMid: '#10b981', cLight: '#a7f3d0', pDark: '#7e22ce', pMid: '#c084fc', pLight: '#f3e8ff', nTint: '#99f6e4' },
      pal: { core: '45, 212, 191', deep: '6, 95, 70', glow: '204, 251, 241', mist: '94, 234, 212' },
      particle: { kind: 'butterfly', dark: '#6b21a8', main: '#c084fc', light: '#e9d5ff', core: '#ffffff', dirUp: true },
      speed: 2.2
    },

    // 8. Bỉ Ngạn Huyết Vụ — Huyết vân u tối & cánh Bỉ Ngạn đỏ rực viền kim
    bloodmoon: {
      rim: { top: '#fbbf24', mid: '#ef4444', bot: '#450a0a', glow: 'rgba(220, 38, 38, 0.44)' },
      apng: { cDark: '#450a0a', cMid: '#dc2626', cLight: '#fca5a5', pDark: '#991b1b', pMid: '#ef4444', pLight: '#fde68a', nTint: '#fecaca' },
      pal: { core: '220, 38, 38', deep: '69, 10, 10', glow: '254, 202, 202', mist: '248, 113, 113' },
      particle: { kind: 'petal', dark: '#7f1d1d', main: '#ef4444', light: '#fde047', core: '#fffbeb', dirUp: true },
      speed: 2.15
    },

    // 9. Cửu Tiêu Tiên Vân — Tiên vân bạch ngọc thánh khiết & hoa sen kim quang
    celestial: {
      rim: { top: '#ffffff', mid: '#fde047', bot: '#b45309', glow: 'rgba(250, 204, 21, 0.40)' },
      apng: { cDark: '#a16207', cMid: '#fde68a', cLight: '#ffffff', pDark: '#d97706', pMid: '#fbbf24', pLight: '#ffffff', nTint: '#fef9c3' },
      pal: { core: '253, 224, 71', deep: '161, 98, 7', glow: '255, 255, 255', mist: '254, 249, 195' },
      particle: { kind: 'petal', dark: '#b45309', main: '#fbbf24', light: '#fef9c3', core: '#ffffff', dirUp: true },
      speed: 1.85
    },

    // 10. Thương Long Xuất Hải — Long vân hoàng kim 24K & vảy chu sa đế vương
    dragon: {
      rim: { top: '#fef9c3', mid: '#eab308', bot: '#b91c1c', glow: 'rgba(234, 179, 8, 0.46)' },
      apng: { cDark: '#78350f', cMid: '#eab308', cLight: '#fef08a', pDark: '#991b1b', pMid: '#ef4444', pLight: '#fde047', nTint: '#fef08a' },
      pal: { core: '234, 179, 8', deep: '120, 53, 15', glow: '254, 249, 195', mist: '253, 224, 71' },
      particle: { kind: 'petal', dark: '#991b1b', main: '#ef4444', light: '#fde047', core: '#ffffff', dirUp: true },
      speed: 2.4
    }
  };

  /* -------------------- ENGINE NHỊ PHÂN VÁ BẢNG MÀU APNG PLTE + CRC32 -------------------- */
  const CRC_TABLE = (() => {
    const tbl = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      }
      tbl[n] = c >>> 0;
    }
    return tbl;
  })();

  function computeCrc32(bytes, start, end) {
    let c = 0xffffffff;
    for (let i = start; i < end; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function hexToRgbArr(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function ramp3Stops(cDark, cMid, cLight, t) {
    const u = Math.max(0, Math.min(1, t));
    if (u < 0.50) {
      const k = u / 0.50;
      return [
        cDark[0] + (cMid[0] - cDark[0]) * k,
        cDark[1] + (cMid[1] - cDark[1]) * k,
        cDark[2] + (cMid[2] - cDark[2]) * k
      ];
    }
    const k = (u - 0.50) / 0.50;
    return [
      cMid[0] + (cLight[0] - cMid[0]) * k,
      cMid[1] + (cLight[1] - cMid[1]) * k,
      cMid[2] + (cLight[2] - cMid[2]) * k
    ];
  }

  function buildRecoloredApngBytes(sourceBytes, frameKey) {
    const cfg = FRAME_THEMES[frameKey];
    if (!cfg || cfg.preserveOriginalApng) {
      return new Uint8Array(sourceBytes);
    }
    const out = new Uint8Array(sourceBytes.length);
    out.set(sourceBytes);

    const th = cfg.apng;
    const cDark = hexToRgbArr(th.cDark);
    const cMid = hexToRgbArr(th.cMid);
    const cLight = hexToRgbArr(th.cLight);
    const pDark = hexToRgbArr(th.pDark);
    const pMid = hexToRgbArr(th.pMid);
    const pLight = hexToRgbArr(th.pLight);
    const nTint = hexToRgbArr(th.nTint);

    let off = 8;
    while (off + 8 <= out.length) {
      const len = (
        (out[off] << 24) |
        (out[off + 1] << 16) |
        (out[off + 2] << 8) |
        out[off + 3]
      ) >>> 0;
      // 'PLTE' = 0x50 0x4C 0x54 0x45
      if (
        out[off + 4] === 0x50 &&
        out[off + 5] === 0x4c &&
        out[off + 6] === 0x54 &&
        out[off + 7] === 0x45
      ) {
        const dataStart = off + 8;
        for (let i = 0; i < len; i += 3) {
          const p = dataStart + i;
          const r = out[p] / 255;
          const g = out[p + 1] / 255;
          const b = out[p + 2] / 255;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const d = max - min;
          const sat = max === 0 ? 0 : d / max;
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;

          let h = 0;
          if (d > 0) {
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
            else if (max === g) h = ((b - r) / d + 2) * 60;
            else h = ((r - g) / d + 4) * 60;
          }

          let nr, ng, nb;
          if (sat < 0.08) {
            // Sương khói & viền sáng trung tính: giữ độ mềm mại, nhuộm nhẹ 18% sắc độ chủ đề
            const base = lum * 255;
            nr = base * 0.82 + nTint[0] * lum * 0.18;
            ng = base * 0.82 + nTint[1] * lum * 0.18;
            nb = base * 0.82 + nTint[2] * lum * 0.18;
          } else if (h >= 280 || h <= 30) {
            // Nhóm cánh hoa 3D tiền cảnh: tăng độ rực rỡ và tương phản nổi bật trên mặt avatar
            const tLum = Math.pow(Math.max(0, Math.min(1, (lum - 0.36) / 0.60)), 0.88);
            const mapped = ramp3Stops(pDark, pMid, pLight, tLum);
            const hiMix = Math.max(0, (1 - sat * 1.65)) * 0.28;
            nr = mapped[0] * (1 - hiMix) + 255 * hiMix;
            ng = mapped[1] * (1 - hiMix) + 255 * hiMix;
            nb = mapped[2] * (1 - hiMix) + 255 * hiMix;
          } else {
            // Nhóm tường vân & sương linh khí: chuyển sắc digital painting mượt mà, không viền gắt
            const tLum = Math.pow(Math.max(0, Math.min(1, (lum - 0.38) / 0.60)), 0.94);
            const mapped = ramp3Stops(cDark, cMid, cLight, tLum);
            const mistBlend = Math.pow(Math.max(0, 1 - Math.min(1, sat / 0.42)), 1.35) * 0.58;
            const mistBase = lum * 255;
            const mistR = mistBase * 0.84 + nTint[0] * lum * 0.16;
            const mistG = mistBase * 0.84 + nTint[1] * lum * 0.16;
            const mistB = mistBase * 0.84 + nTint[2] * lum * 0.16;
            nr = mapped[0] * (1 - mistBlend) + mistR * mistBlend;
            ng = mapped[1] * (1 - mistBlend) + mistG * mistBlend;
            nb = mapped[2] * (1 - mistBlend) + mistB * mistBlend;
          }

          out[p]     = Math.max(0, Math.min(255, Math.round(nr)));
          out[p + 1] = Math.max(0, Math.min(255, Math.round(ng)));
          out[p + 2] = Math.max(0, Math.min(255, Math.round(nb)));
        }

        const crc = computeCrc32(out, off + 4, dataStart + len);
        const crcPos = dataStart + len;
        out[crcPos]     = (crc >>> 24) & 0xff;
        out[crcPos + 1] = (crc >>> 16) & 0xff;
        out[crcPos + 2] = (crc >>> 8) & 0xff;
        out[crcPos + 3] = crc & 0xff;
        break;
      }
      off += 12 + len;
    }
    return out;
  }

  // Expose helper for automated verification tests
  window._recolorAvatarApngBytes = buildRecoloredApngBytes;

  let baseApngBytes = null;
  let baseApngLoadPromise = null;
  let baseApngFailed = false;
  const apngBlobUrlCache = new Map();

  async function ensureBaseApngLoaded() {
    if (baseApngBytes) return baseApngBytes;
    if (baseApngFailed || typeof fetch !== 'function') return null;
    if (!baseApngLoadPromise) {
      baseApngLoadPromise = (async () => {
        for (const url of APNG_ASSET_URLS) {
          try {
            const res = await fetch(url, { cache: 'force-cache' });
            if (res && res.ok) {
              const ab = await res.arrayBuffer();
              if (ab && ab.byteLength > 1024) {
                baseApngBytes = new Uint8Array(ab);
                return baseApngBytes;
              }
            }
          } catch (_) {}
        }
        baseApngFailed = true;
        return null;
      })();
    }
    return baseApngLoadPromise;
  }

  function getThemedApngUrlSync(frameKey) {
    if (apngBlobUrlCache.has(frameKey)) return apngBlobUrlCache.get(frameKey);
    if (!baseApngBytes || typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      return frameKey === 'jade' ? APNG_ASSET_URLS[0] : null;
    }
    const patched = buildRecoloredApngBytes(baseApngBytes, frameKey);
    const blobUrl = URL.createObjectURL(new Blob([patched], { type: 'image/png' }));
    apngBlobUrlCache.set(frameKey, blobUrl);
    return blobUrl;
  }

  /* -------------------- TẦNG CANVAS DIGITAL PAINTING MỀM (KHÔNG VIỀN TỐI!) -------------------- */
  const trackedWraps = new Map();
  let rafId = null;
  let io = null;

  function detectFrameKey(wrapEl) {
    if (!wrapEl || !wrapEl.classList) return null;
    for (const k of VALID_FRAMES) {
      if (wrapEl.classList.contains('frame-' + k)) return k;
    }
    let p = wrapEl.parentElement;
    for (let depth = 0; depth < 3 && p; depth++, p = p.parentElement) {
      if (p.classList) {
        for (const k of VALID_FRAMES) {
          if (p.classList.contains('frame-' + k)) return k;
        }
      }
    }
    return null;
  }

  function makeForegroundSeeds(n = 18) {
    const out = [];
    for (let i = 0; i < n; i++) {
      out.push({
        seed: i * 1.6180339,
        xSpread: ((i * 37) % 100) / 100 - 0.5,
        spd: 0.23 + (i % 5) * 0.055,
        phase: (i / n) + ((i % 3) * 0.06),
        size: 0.92 + (i % 4) * 0.22,
        drift: (i % 2 === 0 ? 1 : -1) * (0.22 + (i % 3) * 0.12),
        tumble: 1.85 + (i % 4) * 0.50
      });
    }
    return out;
  }

  // Vẽ một dải khí mềm kiểu Digital Painting (KHÔNG stroke viền tối, dùng gradient mềm + hào quang 'screen')
  function drawAirbrushedWisp(ctx, pathFn, gx0, gy0, gx1, gy1, pal, auraCircle) {
    if (auraCircle) {
      const [ax, ay, ar, aAlpha] = auraCircle;
      const ag = ctx.createRadialGradient(ax, ay, 0, ax, ay, ar);
      ag.addColorStop(0, `rgba(${pal.core}, ${aAlpha})`);
      ag.addColorStop(0.55, `rgba(${pal.mist}, ${(aAlpha * 0.45).toFixed(3)})`);
      ag.addColorStop(1, `rgba(${pal.mist}, 0)`);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(ax, ay, ar, 0, Math.PI * 2);
      ctx.fill();
    }

    const gSoft = ctx.createLinearGradient(gx0, gy0, gx1, gy1);
    gSoft.addColorStop(0, `rgba(${pal.deep}, 0.72)`);
    gSoft.addColorStop(0.38, `rgba(${pal.core}, 0.86)`);
    gSoft.addColorStop(0.78, `rgba(${pal.glow}, 0.78)`);
    gSoft.addColorStop(1, `rgba(${pal.glow}, 0.0)`); // Đầu ngọn tan mờ tự nhiên vào không trung!

    ctx.fillStyle = gSoft;
    ctx.beginPath();
    pathFn(ctx);
    ctx.closePath();
    ctx.fill();
  }

  // Luồng sương linh khí uốn lượn rõ nét theo chiều dọc bên trong khung tròn
  function drawVerticalSpiritSmoke(ctx, cx, cy, R, t, mistRgb) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.99, 0, Math.PI * 2);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';

    for (let i = 0; i < 6; i++) {
      const prog = (t * (0.18 + i * 0.024) + i * 0.17) % 1;
      const alpha = Math.sin(prog * Math.PI) * 0.28;
      if (alpha < 0.015) continue;

      const xBase = cx + (i - 2.5) * (R * 0.29) + Math.sin(t * 0.95 + i * 1.6) * (R * 0.08);
      const yBot = cy + R * 1.05 - prog * (R * 0.55);
      const yTop = yBot - R * 1.32;

      const sg = ctx.createLinearGradient(xBase, yBot, xBase, yTop);
      sg.addColorStop(0, `rgba(${mistRgb}, 0)`);
      sg.addColorStop(0.30, `rgba(${mistRgb}, ${alpha.toFixed(3)})`);
      sg.addColorStop(0.68, `rgba(255, 255, 255, ${(alpha * 0.72).toFixed(3)})`);
      sg.addColorStop(1, `rgba(${mistRgb}, 0)`);

      ctx.strokeStyle = sg;
      ctx.lineWidth = R * 0.22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xBase, yBot);
      const sway = Math.sin(t * 1.5 + i * 2.0) * (R * 0.16);
      ctx.bezierCurveTo(
        xBase + sway,        yBot - R * 0.42,
        xBase - sway * 1.05, yBot - R * 0.88,
        xBase + sway * 0.35, yTop
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  // Vẽ đám mây Digital-Painting mềm mại (không viền tối, ngọn đỉnh 10h & 2h vươn thoát ra ngoài không trung)
  function drawSoftPainterlyClouds(ctx, cx, cy, R, t, pal, speed = 2.0) {
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(side, 1);
      const ph = side === 1 ? 0 : 0.85;
      const wTop = Math.sin(t * speed + ph) * (R * 0.045);
      const wMid = Math.cos(t * (speed * 0.9) + ph + 1.1) * (R * 0.038);
      const wBot = Math.sin(t * (speed * 0.8) + ph + 2.0) * (R * 0.028);

      // Ngọn mây trên (2h & 10h): VƯƠN THOÁT RA NGOÀI và tan mờ dần vào không trung (không ôm bo tròn cứng!)
      drawAirbrushedWisp(
        ctx,
        c => {
          c.moveTo(R * 0.88, -R * 0.24);
          c.bezierCurveTo(R * 1.06, -R * 0.52, R * 1.16 + wTop, -R * 0.82, R * 1.10 + wTop * 1.3, -R * 1.12);
          c.bezierCurveTo(R * 0.98 + wTop, -R * 0.86, R * 0.92, -R * 0.56, R * 0.80, -R * 0.28);
        },
        R * 0.86, -R * 0.24, R * 1.10 + wTop, -R * 1.12,
        pal,
        [R * 1.02 + wTop, -R * 0.78, R * 0.28, 0.22]
      );

      // Dải sườn giữa uốn lượn tự do bay bổng
      drawAirbrushedWisp(
        ctx,
        c => {
          c.moveTo(R * 0.86, R * 0.34);
          c.bezierCurveTo(R * 1.18 + wMid, R * 0.08, R * 1.28 + wMid, -R * 0.24, R * 1.22 + wMid * 1.2, -R * 0.56);
          c.bezierCurveTo(R * 1.06 + wMid * 0.7, -R * 0.26, R * 1.00, R * 0.04, R * 0.78, R * 0.26);
        },
        R * 0.84, R * 0.32, R * 1.22 + wMid, -R * 0.56,
        pal,
        [R * 1.08 + wMid, -R * 0.14, R * 0.30, 0.24]
      );

      // Dải vuốt góc dưới (4h–5h & 7h–8h) mềm mại, chừa hở đáy 6h
      drawAirbrushedWisp(
        ctx,
        c => {
          c.moveTo(R * 0.32, R * 0.96);
          c.bezierCurveTo(R * 0.64, R * 1.12, R * 1.02, R * 1.04, R * 1.24 + wBot, R * 0.72);
          c.bezierCurveTo(R * 0.98, R * 0.84, R * 0.70, R * 0.82, R * 0.32, R * 0.96);
        },
        R * 0.34, R * 0.96, R * 1.24 + wBot, R * 0.72,
        pal,
        [R * 0.72, R * 0.78, R * 0.38, 0.32]
      );

      // Bầu mây xoắn phồng khối 3D bằng lớp cầu sáng RadialGradient + 'screen' (tuyệt đối không viền đen)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const gPuff = ctx.createRadialGradient(R * 0.62, R * 0.72, R * 0.02, R * 0.64, R * 0.76, R * 0.38);
      gPuff.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
      gPuff.addColorStop(0.36, `rgba(${pal.glow}, 0.78)`);
      gPuff.addColorStop(0.72, `rgba(${pal.core}, 0.42)`);
      gPuff.addColorStop(1, `rgba(${pal.core}, 0)`);
      ctx.fillStyle = gPuff;
      ctx.beginPath();
      ctx.arc(R * 0.64, R * 0.75, R * 0.38, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }
  }

  // Hạt tiền cảnh 3D lớn gấp 2.4x (cánh hoa, tàn lửa, bông tuyết, linh điệp) + vệt mờ chuyển động rực rỡ
  function drawVividForegroundParticles(ctx, cx, cy, R, t, particles, pCfg) {
    const gustWave = Math.max(0.22, Math.sin(t * 1.2) * 0.55 + 0.52);

    particles.forEach((p, idx) => {
      const prog = (t * p.spd + p.phase) % 1;
      const alpha = Math.sin(prog * Math.PI) * (idx < 5 ? 0.92 : gustWave * 0.96);
      if (alpha < 0.06) return;

      let px, py;
      if (pCfg.dirUp) {
        const startX = cx + p.xSpread * R * 1.32;
        const startY = cy + R * 1.02;
        px = startX + Math.sin(prog * 4.1 + p.seed) * (R * 0.28) + p.drift * prog * R * 0.45;
        py = startY - prog * (R * 2.18);
      } else {
        const startX = cx + R * 0.95 + p.xSpread * R * 0.90;
        const startY = cy - R * 1.08;
        px = startX - prog * (R * 1.88) + Math.sin(prog * 4.5 + p.seed) * (R * 0.22);
        py = startY + prog * (R * 2.16);
      }

      const flip = Math.cos(t * p.tumble + p.seed);
      // Kích thước lớn gấp ~2.4 lần bản cũ (0.265R so với 0.11R) để nổi bật sắc nét trước mặt avatar!
      const pLen = R * 0.265 * p.size;
      const pWid = R * 0.125 * p.size * Math.max(0.28, Math.abs(flip));
      const ang = Math.sin(t * 1.6 + p.seed) * 0.78 + (pCfg.dirUp ? -0.42 : 0.58);

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(ang);

      // Vệt mờ chuyển động mềm phía sau (motion-blur streak)
      ctx.globalAlpha = alpha * 0.34;
      const gTrail = ctx.createLinearGradient(-pLen * 1.55, pLen * 0.35, pLen * 0.4, 0);
      gTrail.addColorStop(0, 'rgba(255,255,255,0)');
      gTrail.addColorStop(1, pCfg.light);
      ctx.fillStyle = gTrail;
      ctx.beginPath();
      ctx.ellipse(-pLen * 0.48, pLen * 0.18, pLen * 1.15, pWid * 0.95, -0.18, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = alpha;
      if (pCfg.kind === 'snow') {
        // Hoa tuyết 6 cánh phát sáng
        ctx.strokeStyle = pCfg.core;
        ctx.lineWidth = Math.max(1.2, pLen * 0.12);
        ctx.lineCap = 'round';
        for (let a = 0; a < 3; a++) {
          const ra = (a * Math.PI) / 3;
          const dx = Math.cos(ra) * pLen * 0.68;
          const dy = Math.sin(ra) * pLen * 0.68;
          ctx.beginPath();
          ctx.moveTo(-dx, -dy);
          ctx.lineTo(dx, dy);
          ctx.stroke();
        }
      } else if (pCfg.kind === 'butterfly') {
        // Linh điệp 3D vỗ cánh phát quang
        const flap = 0.35 + 0.65 * Math.abs(Math.sin(t * 7.5 + p.seed));
        const wg = ctx.createRadialGradient(0, 0, 0, 0, 0, pLen);
        wg.addColorStop(0, pCfg.core);
        wg.addColorStop(0.5, pCfg.light);
        wg.addColorStop(1, pCfg.main);
        ctx.fillStyle = wg;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.ellipse(s * pLen * 0.34 * flap, -pLen * 0.1, pLen * 0.46 * flap, pLen * 0.62, s * 0.32, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // Cánh hoa / tàn lửa 3D uốn cong chuyển sắc rực rỡ
        const pg = ctx.createLinearGradient(-pLen, -pWid, pLen, pWid);
        pg.addColorStop(0, pCfg.core);
        pg.addColorStop(0.38, pCfg.light);
        pg.addColorStop(0.82, pCfg.main);
        pg.addColorStop(1, pCfg.dark);
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(-pLen, 0);
        ctx.bezierCurveTo(-pLen * 0.25, -pWid * 1.45, pLen * 0.55, -pWid * 1.05, pLen, -pWid * 0.16);
        ctx.quadraticCurveTo(pLen * 0.72, 0, pLen, pWid * 0.18);
        ctx.bezierCurveTo(pLen * 0.55, pWid * 1.05, -pLen * 0.25, pWid * 1.45, -pLen, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    });
  }

  function drawLightningOverlay(ctx, cx, cy, R, t) {
    const tick = Math.floor(t * 15);
    const rnd = n => {
      const v = Math.sin(n * 91.7 + tick * 217.3) * 43758.5453;
      return v - Math.floor(v);
    };
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const side of [-1, 1]) {
      if (rnd(side + 7) < 0.34) continue;
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const u = s / 6;
        const ang = 2.35 - u * 1.85;
        const jag = (s === 0 || s === 6) ? 0 : (rnd(side * 19 + s) - 0.5) * (R * 0.13);
        const rr = R * 1.06 + jag;
        const x = cx + side * Math.sin(ang) * rr;
        const y = cy - Math.cos(ang) * rr;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
      ctx.lineWidth = Math.max(2.2, R * 0.048);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
      ctx.lineWidth = Math.max(0.9, R * 0.018);
      ctx.stroke();
    }
    ctx.restore();
  }

  /* -------------------- QUẢN LÝ DOM & ĐỒNG BỘ APNG / CANVAS -------------------- */
  function applyApngToState(st) {
    if (!st || !st.apngEl) return;
    const url = getThemedApngUrlSync(st.key);
    if (url) {
      if (st.appliedApngUrl !== url) {
        st.appliedApngUrl = url;
        st.apngReady = false;
        st.apngEl.src = url;
      }
      st.apngEl.style.display = '';
    } else {
      st.apngEl.style.display = 'none';
      ensureBaseApngLoaded().then(bytes => {
        if (bytes && trackedWraps.has(st.wrap)) {
          applyApngToState(st);
          ensureLoopRunning();
        }
      });
    }
  }

  function syncWrapElement(wrapEl) {
    if (!wrapEl || wrapEl.nodeType !== 1) return;
    const key = detectFrameKey(wrapEl);
    let st = trackedWraps.get(wrapEl);

    if (!key) {
      if (st) {
        if (io) io.unobserve(wrapEl);
        st.ringEl?.remove();
        st.apngEl?.remove();
        st.canvas?.remove();
        trackedWraps.delete(wrapEl);
      }
      return;
    }

    if (!st) {
      let ringEl = wrapEl.querySelector ? wrapEl.querySelector('.dao-frame-ring') : null;
      if (!ringEl && typeof document.createElement === 'function') {
        ringEl = document.createElement('span');
        ringEl.className = 'dao-frame-ring';
        if (typeof ringEl.setAttribute === 'function') ringEl.setAttribute('aria-hidden', 'true');
        wrapEl.appendChild(ringEl);
      }

      let apngEl = wrapEl.querySelector ? wrapEl.querySelector('img.dao-apng-frame') : null;
      if (!apngEl && typeof document.createElement === 'function') {
        apngEl = document.createElement('img');
        apngEl.className = 'dao-apng-frame';
        apngEl.alt = '';
        apngEl.decoding = 'async';
        if (typeof apngEl.setAttribute === 'function') apngEl.setAttribute('aria-hidden', 'true');
        wrapEl.appendChild(apngEl);
      }

      let cvs = wrapEl.querySelector ? wrapEl.querySelector('canvas.dao-vfx-canvas') : null;
      if (!cvs && typeof document.createElement === 'function') {
        cvs = document.createElement('canvas');
        cvs.className = 'dao-vfx-canvas';
        if (typeof cvs.setAttribute === 'function') cvs.setAttribute('aria-hidden', 'true');
        wrapEl.appendChild(cvs);
      }

      st = {
        wrap: wrapEl,
        ringEl,
        apngEl,
        canvas: cvs,
        ctx: cvs && typeof cvs.getContext === 'function' ? cvs.getContext('2d') : null,
        key,
        appliedApngUrl: '',
        apngReady: false,
        visible: true,
        particles: makeForegroundSeeds(18),
        pxSize: 0
      };

      if (apngEl && typeof apngEl.addEventListener === 'function') {
        apngEl.addEventListener('load', () => {
          st.apngReady = true;
          if (st.ctx && st.pxSize > 0 && !FRAME_THEMES[st.key]?.hasLightning) {
            st.ctx.clearRect(0, 0, st.pxSize, st.pxSize);
          }
        });
        apngEl.addEventListener('error', () => {
          st.apngReady = false;
          if (st.apngEl) st.apngEl.style.display = 'none';
          ensureLoopRunning();
        });
      }

      trackedWraps.set(wrapEl, st);
      if (io) io.observe(wrapEl);
    } else {
      st.key = key;
    }

    applyApngToState(st);
    ensureLoopRunning();
  }

  function scanAllFrames(rootNode = document) {
    if (!rootNode || typeof rootNode.querySelectorAll !== 'function') return;
    if (rootNode.classList && rootNode.classList.contains('avatar-frame-wrap')) {
      syncWrapElement(rootNode);
    }
    rootNode.querySelectorAll('.avatar-frame-wrap').forEach(syncWrapElement);
  }

  function pruneDisconnected() {
    for (const [wrapEl] of trackedWraps.entries()) {
      if (!wrapEl.isConnected) {
        if (io) io.unobserve(wrapEl);
        trackedWraps.delete(wrapEl);
      }
    }
  }

  function needsCanvasAnimation(st) {
    const cfg = FRAME_THEMES[st.key];
    if (!cfg) return false;
    if (!st.apngReady) return true;
    return !!cfg.hasLightning;
  }

  function tickFrame(nowMs) {
    rafId = null;
    if (document.hidden || document.body?.classList?.contains('in-exam-room')) {
      return;
    }

    const t = nowMs * 0.001;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let anyActiveCanvas = false;

    for (const [wrapEl, st] of trackedWraps.entries()) {
      if (!wrapEl.isConnected) {
        trackedWraps.delete(wrapEl);
        continue;
      }
      const liveKey = detectFrameKey(wrapEl);
      if (!liveKey) {
        st.ringEl?.remove();
        st.apngEl?.remove();
        st.canvas?.remove();
        trackedWraps.delete(wrapEl);
        continue;
      }
      if (st.key !== liveKey) {
        st.key = liveKey;
        applyApngToState(st);
      }
      if (!st.visible || !st.ctx) continue;

      if (!needsCanvasAnimation(st)) {
        if (st.pxSize > 0 && !st.clearedOnce) {
          st.ctx.clearRect(0, 0, st.pxSize, st.pxSize);
          st.clearedOnce = true;
        }
        continue;
      }

      st.clearedOnce = false;
      anyActiveCanvas = true;

      const rect = wrapEl.getBoundingClientRect ? wrapEl.getBoundingClientRect() : { width: 64, height: 64 };
      if (rect.width < 8) continue;

      const targetPx = Math.min(288, Math.max(96, Math.round(rect.width * 1.68 * dpr)));
      if (Math.abs(st.pxSize - targetPx) > 4) {
        st.pxSize = targetPx;
        st.canvas.width = targetPx;
        st.canvas.height = targetPx;
      }

      const S = st.pxSize;
      const cx = S * 0.5;
      const cy = S * 0.5;
      const R = S * (0.5 / 1.68);
      const ctx = st.ctx;
      const cfg = FRAME_THEMES[st.key];

      ctx.clearRect(0, 0, S, S);
      if (!cfg) continue;

      ctx.save();
      if (!st.apngReady) {
        drawVerticalSpiritSmoke(ctx, cx, cy, R, t, cfg.pal.mist);
        drawSoftPainterlyClouds(ctx, cx, cy, R, t, cfg.pal, cfg.speed);
        drawVividForegroundParticles(ctx, cx, cy, R, t, st.particles, cfg.particle);
      }
      if (cfg.hasLightning) {
        drawLightningOverlay(ctx, cx, cy, R, t);
      }
      ctx.restore();
    }

    if (anyActiveCanvas) {
      rafId = requestAnimationFrame(tickFrame);
    }
  }

  function ensureLoopRunning() {
    if (rafId !== null) return;
    if (typeof requestAnimationFrame !== 'function') return;
    if (document.hidden || document.body?.classList?.contains('in-exam-room')) return;
    let shouldRun = false;
    for (const st of trackedWraps.values()) {
      if (st.visible && needsCanvasAnimation(st)) {
        shouldRun = true;
        break;
      }
    }
    if (shouldRun) {
      rafId = requestAnimationFrame(tickFrame);
    }
  }

  function bootVfxObserver() {
    ensureBaseApngLoaded().then(bytes => {
      if (!bytes) return;
      for (const st of trackedWraps.values()) {
        applyApngToState(st);
      }
    });

    if (typeof IntersectionObserver === 'function') {
      io = new IntersectionObserver((entries) => {
        entries.forEach(ent => {
          const st = trackedWraps.get(ent.target);
          if (st) st.visible = ent.isIntersecting;
        });
        ensureLoopRunning();
      }, { rootMargin: '60px' });
    }

    let vfxScanTimer = null;
    const isInternalVfxNode = (node) => !!(
      node && node.nodeType === 1 && node.classList && (
        node.classList.contains('dao-frame-ring') ||
        node.classList.contains('dao-apng-frame') ||
        node.classList.contains('dao-vfx-canvas')
      )
    );
    const scheduleVfxScan = () => {
      if (vfxScanTimer !== null) return;
      // Hoãn sang macrotask sau khi Tailwind Play CDN hoàn tất chu kỳ await PostCSS (tránh ghi đè self[_v])
      vfxScanTimer = setTimeout(() => {
        vfxScanTimer = null;
        pruneDisconnected();
        scanAllFrames(document);
        ensureLoopRunning();
      }, 32);
    };

    scanAllFrames(document);

    let twResyncTimer = null;
    const knownTwClasses = new Set();
    const collectClassesFromSubtree = (rootEl) => {
      if (!rootEl || rootEl.nodeType !== 1 || isInternalVfxNode(rootEl)) return false;
      let addedNew = false;
      if (rootEl.classList) {
        for (const c of rootEl.classList) {
          if (!knownTwClasses.has(c)) { knownTwClasses.add(c); addedNew = true; }
        }
      }
      if (typeof rootEl.querySelectorAll === 'function') {
        for (const el of rootEl.querySelectorAll('[class]')) {
          if (isInternalVfxNode(el)) continue;
          for (const c of el.classList) {
            if (!knownTwClasses.has(c)) { knownTwClasses.add(c); addedNew = true; }
          }
        }
      }
      return addedNew;
    };
    collectClassesFromSubtree(document.documentElement);

    const scheduleTailwindFullSync = () => {
      clearTimeout(twResyncTimer);
      twResyncTimer = setTimeout(() => {
        if (typeof window !== 'undefined' && window.tailwind && typeof window.tailwind === 'object') {
          try {
            window.tailwind.config = { ...(window.tailwind.config || {}) };
          } catch (_) {}
        }
      }, 75);
    };

    if (typeof MutationObserver === 'function' && document.body) {
      const mo = new MutationObserver((mutations) => {
        let shouldScan = false;
        let hasNewTwClass = false;
        for (const m of mutations) {
          if (m.type === 'childList') {
            for (const n of m.addedNodes) {
              if (n.nodeType !== 1 || isInternalVfxNode(n)) continue;
              shouldScan = true;
              if (collectClassesFromSubtree(n)) hasNewTwClass = true;
            }
            for (const n of m.removedNodes) {
              if (n.nodeType === 1 && !isInternalVfxNode(n)) shouldScan = true;
            }
          } else if (m.type === 'attributes' && m.attributeName === 'class') {
            if (isInternalVfxNode(m.target)) continue;
            if (m.target === document.body) ensureLoopRunning();
            else shouldScan = true;
            if (collectClassesFromSubtree(m.target)) hasNewTwClass = true;
          }
        }
        if (shouldScan) scheduleVfxScan();
        if (hasNewTwClass) scheduleTailwindFullSync();
      });
      mo.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class']
      });
    }

    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) ensureLoopRunning();
    });
  }

  window._refreshAvatarVfx = () => {
    pruneDisconnected();
    scanAllFrames(document);
    ensureLoopRunning();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootVfxObserver);
  } else {
    bootVfxObserver();
  }
})();
