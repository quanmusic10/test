// language: JavaScript, file: functions/api/auth.js
const SESSION_TTL = 60 * 60 * 24 * 7;
const ITERATIONS = 100000;
const REALMS = [
  { name: 'Phàm Nhân Nhập Đạo', min: 0 },
  { name: 'Linh Thai Cảnh', min: 4000 },
  { name: 'Ngũ Diệu Cảnh', min: 8000 },
  { name: 'Lục Hợp Cảnh', min: 12000 },
  { name: 'Thất Tinh Cảnh', min: 16000 },
  { name: 'Thiên Nhân Cảnh', min: 20000 },
  { name: 'Sinh Tử Cảnh', min: 24000 },
  { name: 'Thần Kiều Cảnh', min: 28000 },
  { name: 'Chân Thần Thiên Cung', min: 32000 },
  { name: 'Dao Đài Cảnh', min: 36000 },
  { name: 'Trảm Thần Đài', min: 40000 },
  { name: 'Ngọc Kinh Cảnh', min: 44000 },
  { name: 'Lăng Tiêu Cảnh', min: 48000 },
  { name: 'Đế Tọa Cảnh', min: 52000 },
  { name: 'Đại Đạo Chi Thượng', min: 56000 }
];
const STANDARD_REALMS = new Set([...REALMS.map(r => r.name), 'Luyện Khí Kỳ']);
function getRealmNameByExp(exp = 0) {
  const val = Math.max(0, Number(exp) || 0);
  for (let i = REALMS.length - 1; i >= 0; i--) {
    if (val >= REALMS[i].min) return REALMS[i].name;
  }
  return REALMS[0].name;
}
function hasCustomRealm(u) {
  if (!u) return false;
  if (u.custom_realm === true) return true;
  if (typeof u.custom_realm === 'string') {
    const cr = u.custom_realm.trim();
    if (cr && cr !== 'true' && cr !== 'false') return true;
  }
  const rn = typeof u.realm_name === 'string' ? u.realm_name.trim() : '';
  if ((u.role === 'super_admin' || u.role === 'superadmin') && u.custom_realm !== false && rn && rn !== 'true' && rn !== 'false' && !STANDARD_REALMS.has(rn)) {
    return true;
  }
  return false;
}
function json(obj, status = 200, extra = {}) { return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', ...extra } }); }
function toHex(buf) { return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join(''); }
function randomHex(n) { const a = new Uint8Array(n); crypto.getRandomValues(a); return toHex(a); }
async function hashPw(pw, saltHex) { const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); const salt = new Uint8Array(saltHex.match(/.{2}/g).map(h => parseInt(h, 16))); const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' }, km, 256); return toHex(bits); }
function tsEq(a, b) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
function getCookie(req) { const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)tsa_session=([^;]+)/); return m ? m[1] : null; }
function setCookie(t, age) { return `tsa_session=${t}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`; }
function validEmail(e) { return typeof e === 'string' && /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/.test(e) && e.length <= 128; }
function validPw(p) { return typeof p === 'string' && p.length >= 6 && p.length <= 128; }
function isUserBlocked(u) { return !u || u.status === 'pending' || u.status === 'revoked'; }
function canBypassCloak(u) {
  if (!u) return false;
  if (u.role === 'super_admin' || u.role === 'superadmin') return true;
  return u.status === 'approved' && u.cloak_immune === true;
}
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
function isSessionStale(sess, user) {
  if (!user || !user.password_changed_at) return false;
  const created = sess.created_at || (sess.exp - SESSION_TTL * 1000);
  return created < user.password_changed_at;
}
function isValidImageInput(val) {
  if (val === '') return true;
  if (val.startsWith('https://')) return true;
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(val)) return true;
  return false;
}

async function addUserSession(env, email, token) {
  const key = 'auth:user-sessions:' + email;
  let list = [];
  try {
    const raw = await env.TSA_KV.get(key);
    if (raw) list = JSON.parse(raw);
    if (!Array.isArray(list)) list = [];
  } catch { list = []; }
  list = [token, ...list.filter(t => t !== token)].slice(0, 20);
  await env.TSA_KV.put(key, JSON.stringify(list), { expirationTtl: SESSION_TTL });
}

async function removeUserSession(env, email, token) {
  if (!email || !token) return;
  const key = 'auth:user-sessions:' + email;
  try {
    const raw = await env.TSA_KV.get(key);
    if (!raw) return;
    const list = JSON.parse(raw);
    if (!Array.isArray(list)) return;
    const next = list.filter(t => t !== token);
    if (next.length) await env.TSA_KV.put(key, JSON.stringify(next), { expirationTtl: SESSION_TTL });
    else await env.TSA_KV.delete(key);
  } catch {}
}

function getTodayStrVN() {
  return new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().split('T')[0];
}

function getDailyQuests(user) {
  const today = getTodayStrVN();
  if (!user.daily_quests || user.daily_quests.date !== today) {
    return { 
      date: today, 
      check_in: false, 
      do_exam: false, 
      view_mistakes: false, 
      claimed: { check_in: false, do_exam: false, view_mistakes: false, all: false } 
    };
  }
  return {
    ...user.daily_quests,
    claimed: {
      check_in: false,
      do_exam: false,
      view_mistakes: false,
      all: false,
      ...(user.daily_quests.claimed || {})
    }
  };
}

async function getAuthUser(request, env) {
  const token = getCookie(request); if (!token) return null;
  const sessRaw = await env.TSA_KV.get('auth:session:' + token); if (!sessRaw) return null;
  const sess = JSON.parse(sessRaw); if (sess.exp < Date.now()) { await env.TSA_KV.delete('auth:session:' + token); return null; }
  const userRaw = await env.TSA_KV.get('auth:user:' + sess.email); if (!userRaw) return null;
  const user = JSON.parse(userRaw);
  if (isUserBlocked(user) || isSessionStale(sess, user)) {
    await env.TSA_KV.delete('auth:session:' + token);
    await removeUserSession(env, sess.email, token);
    return null;
  }
  return { token, sess, user, userKey: 'auth:user:' + sess.email };
}

export async function onRequestPost({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  let body; try { body = await request.json(); } catch { return json({ ok: false, reason: 'bad-json' }, 400); }
  const action = body.action; const ip = request.headers.get('cf-connecting-ip') || '?'; const superEmail = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const isCloaked = (await env.TSA_KV.get('cloak_mode')) === 'clock';

  if (action === 'register') {
    const email = String(body.email || '').trim().toLowerCase(); const password = String(body.password || ''); const name = String(body.name || '').trim().slice(0, 64);
    if (!validEmail(email)) return json({ ok: false, reason: 'bad-email' }, 400); if (!validPw(password)) return json({ ok: false, reason: 'bad-password' }, 400);
    const isSuper = !!(superEmail && email === superEmail);
    if (isCloaked && !isSuper) {
      return json({ ok: false, reason: 'cloak-locked', message: 'Sơn môn đang đóng cửa bế quan, tạm ngừng tiếp nhận đệ tử mới!' }, 403);
    }
    const rlKey = 'auth:rl-reg:' + ip; const rl = parseInt(await env.TSA_KV.get(rlKey) || '0'); if (rl >= 10) return json({ ok: false, reason: 'rate-limit' }, 429); await env.TSA_KV.put(rlKey, String(rl + 1), { expirationTtl: 600 });
    const userKey = 'auth:user:' + email; if (await env.TSA_KV.get(userKey)) return json({ ok: false, reason: 'email-exists' }, 409);
    const salt = randomHex(16); const hash = await hashPw(password, salt);
    const record = { email, name: name || null, salt, hash, role: isSuper ? 'super_admin' : 'user', status: isSuper ? 'approved' : 'pending', cloak_immune: isSuper ? true : false, realm_name: isSuper ? 'Thái Thượng Chưởng Môn' : 'Phàm Nhân Nhập Đạo', custom_realm: isSuper ? true : false, qi_exp: isSuper ? 99999 : 50, spirit_stones: isSuper ? 50000 : 500, exam_limit: isSuper ? 999999 : 3, unlocked_exams: [], mistakes: [], inventory: [], list_type: isSuper ? 'whitelist' : 'blacklist', created_at: Date.now(), ip_created: ip, avatar: null, cover: null, exam_history: [], completed_exam_ids: [] };
    await env.TSA_KV.put(userKey, JSON.stringify(record));

    if (!isSuper) return json({ ok: true, email, name: record.name, role: record.role, status: record.status, message: 'Tài khoản đã khai báo, vui lòng chờ Chưởng Môn phê duyệt.' });

    const token = randomHex(32); const now = Date.now();
    await env.TSA_KV.put('auth:session:' + token, JSON.stringify({ email, exp: now + SESSION_TTL * 1000, created_at: now }), { expirationTtl: SESSION_TTL });
    await addUserSession(env, email, token);
    return json({ ok: true, email, name: record.name, role: record.role, status: record.status }, 200, { 'Set-Cookie': setCookie(token, SESSION_TTL) });
  }

  if (action === 'login') {
    const email = String(body.email || '').trim().toLowerCase(); const password = String(body.password || '');
    if (!validEmail(email) || !validPw(password)) return json({ ok: false, reason: 'bad-input' }, 400);
    const rlKey = 'auth:rl-login:' + ip + ':' + email; const rl = parseInt(await env.TSA_KV.get(rlKey) || '0'); if (rl >= 10) return json({ ok: false, reason: 'rate-limit' }, 429);
    const raw = await env.TSA_KV.get('auth:user:' + email);
    if (!raw) { await env.TSA_KV.put(rlKey, String(rl + 1), { expirationTtl: 600 }); return json({ ok: false, reason: 'bad-credentials' }, 401); }
    const user = JSON.parse(raw); const attempt = await hashPw(password, user.salt);
    if (!tsEq(attempt, user.hash)) { await env.TSA_KV.put(rlKey, String(rl + 1), { expirationTtl: 600 }); return json({ ok: false, reason: 'bad-credentials' }, 401); }
    if (rl > 0) await env.TSA_KV.delete(rlKey);

    if (user.status === 'pending') return json({ ok: false, reason: 'pending-approval', message: 'Tài khoản đang chờ Chưởng Môn phê duyệt.' }, 403);
    if (user.status === 'revoked') return json({ ok: false, reason: 'revoked', message: 'Tài khoản đã bị thu hồi quyền truy cập.' }, 403);

    let needsUpdate = false; if (superEmail && email === superEmail) { if (user.role !== 'super_admin') { user.role = 'super_admin'; needsUpdate = true; } if (user.status !== 'approved') { user.status = 'approved'; needsUpdate = true; } if (user.list_type !== 'whitelist') { user.list_type = 'whitelist'; needsUpdate = true; } }
    if (needsUpdate) await env.TSA_KV.put('auth:user:' + email, JSON.stringify(user));
    if (isCloaked && !canBypassCloak(user)) {
      return json({ ok: false, reason: 'cloak-locked', message: 'Hộ Sơn Đại Trận đang khai mở bế quan! Chỉ đệ tử nắm giữ Lệnh Bài Thông Hành mới được tiến vào.' }, 403);
    }
    const token = randomHex(32); const now = Date.now();
    await env.TSA_KV.put('auth:session:' + token, JSON.stringify({ email, exp: now + SESSION_TTL * 1000, created_at: now }), { expirationTtl: SESSION_TTL });
    await addUserSession(env, email, token);
    return json({ ok: true, email, name: user.name, role: user.role, status: user.status }, 200, { 'Set-Cookie': setCookie(token, SESSION_TTL) });
  }

  if (action === 'me') {
    const token = getCookie(request); if (!token) return json({ ok: false, reason: 'no-session' }, 401);
    const raw = await env.TSA_KV.get('auth:session:' + token); if (!raw) return json({ ok: false, reason: 'expired' }, 401);
    const sess = JSON.parse(raw); if (sess.exp < Date.now()) { await env.TSA_KV.delete('auth:session:' + token); return json({ ok: false, reason: 'expired' }, 401); }
    const u = await env.TSA_KV.get('auth:user:' + sess.email); if (!u) return json({ ok: false, reason: 'user-gone' }, 401);
    const user = JSON.parse(u);

    if (user.status === 'pending' || user.status === 'revoked') {
      await env.TSA_KV.delete('auth:session:' + token);
      await removeUserSession(env, sess.email, token);
      return json({ ok: false, reason: 'blocked', message: 'Tài khoản bị khóa.' }, 403);
    }
    if (isSessionStale(sess, user)) {
      await env.TSA_KV.delete('auth:session:' + token);
      await removeUserSession(env, sess.email, token);
      return json({ ok: false, reason: 'expired' }, 401);
    }
    if (isCloaked && !canBypassCloak(user)) {
      return new Response('Not Found', { status: 404 });
    }

    const quests = getDailyQuests(user);

    let fyCfg = { enabled_for_super: true, allow_all_users: false, avatar_url: '' };
    let customFyQuotes = [];
    try {
      const [rawFy, rawFyQuotes] = await Promise.all([
        env.TSA_KV.get('config:fang_yuan'),
        env.TSA_KV.get('config:fang_yuan_quotes')
      ]);
      if (rawFy) {
        const parsedFy = JSON.parse(rawFy);
        if (parsedFy && typeof parsedFy === 'object') {
          fyCfg = {
            enabled_for_super: !(parsedFy.enabled_for_super === false || parsedFy.enabled_for_super === 'false'),
            allow_all_users: parsedFy.allow_all_users === true || parsedFy.allow_all_users === 'true',
            avatar_url: typeof parsedFy.avatar_url === 'string' ? parsedFy.avatar_url : ''
          };
        }
      }
      if (rawFyQuotes) {
        const parsedQ = JSON.parse(rawFyQuotes);
        if (Array.isArray(parsedQ)) customFyQuotes = parsedQ;
      }
    } catch {}

    const isSuperRole = user.role === 'super_admin' || user.role === 'superadmin';
    const fyAllowed = isSuperRole ? fyCfg.enabled_for_super : fyCfg.allow_all_users;

    const isCustom = hasCustomRealm(user);
    let userDirty = false;
    if (!isCustom) {
      const liveRealm = getRealmNameByExp(user.qi_exp || 0);
      if (user.realm_name !== liveRealm) {
        user.realm_name = liveRealm;
        userDirty = true;
      }
    }
    const completedIds = extractCompletedExamIds(user);
    if (!Array.isArray(user.completed_exam_ids) || user.completed_exam_ids.length !== completedIds.length) {
      user.completed_exam_ids = completedIds;
      userDirty = true;
    }
    if (userDirty) {
      await env.TSA_KV.put('auth:user:' + sess.email, JSON.stringify(user));
    }

    return json({
      ok: true, email: sess.email, name: user.name, avatar: user.avatar || null, cover: user.cover || null, role: user.role, status: user.status,
      cloak_immune: isSuperRole ? true : (user.cloak_immune === true),
      realm_name: user.realm_name, custom_realm: isCustom, qi_exp: user.qi_exp || 0, spirit_stones: user.spirit_stones || 0,
      streak: user.streak || 0, exam_limit: user.exam_limit, unlocked_exams: user.unlocked_exams || [], mistakes: user.mistakes || [],
      inventory: user.inventory || [], active_frame: user.active_frame || null, active_name_fx: user.active_name_fx || null, streak_shield: user.streak_shield || false, exp_boost_until: user.exp_boost_until || 0,
      best_streak: Math.max(Number(user.best_streak) || 0, Number(user.streak) || 0),
      total_submissions: Math.max(Number(user.total_submissions) || 0, (user.exam_history || []).length),
      study_heatmap: user.study_heatmap || {},
      unlocked_achievements: user.unlocked_achievements || {},
      achievement_stats: user.achievement_stats || {},
      daily_quests: quests, exam_history: user.exam_history || [],
      completed_exam_ids: completedIds,
      theme_prefs: user.theme_prefs || null,
      fang_yuan: fyAllowed
        ? {
            allowed: true,
            avatar_url: fyCfg.avatar_url || '',
            allow_all_users: fyCfg.allow_all_users,
            enabled_for_super: fyCfg.enabled_for_super,
            custom_quotes: customFyQuotes
          }
        : { allowed: false },
      ...(isSuperRole ? { fang_yuan_config: fyCfg, fang_yuan_custom_quotes: customFyQuotes } : {})
    });
  }

  if (action !== 'logout' && isCloaked) {
    const preCtx = await getAuthUser(request, env);
    if (!preCtx || !canBypassCloak(preCtx.user)) {
      return new Response('Not Found', { status: 404 });
    }
  }

  if (action === 'mark_quest') {
    const ctx = await getAuthUser(request, env); if (!ctx) return json({ ok: false, reason: 'no-session' }, 401);
    const { user, userKey } = ctx;
    const quests = getDailyQuests(user);
    if (body.quest_id === 'view_mistakes') quests.view_mistakes = true;
    user.daily_quests = quests;
    await env.TSA_KV.put(userKey, JSON.stringify(user));
    return json({ ok: true, daily_quests: quests });
  }

  if (action === 'claim_quest') {
    const ctx = await getAuthUser(request, env); if (!ctx) return json({ ok: false, reason: 'no-session' }, 401);
    const { user, userKey } = ctx;
    const quests = getDailyQuests(user);
    const qid = body.quest_id;
    
    if (quests.claimed && quests.claimed[qid]) return json({ ok: false, reason: 'Đã nhận rồi' });

    let rewardExp = 0, rewardStones = 0;
    if (qid === 'check_in') { rewardExp = 15; rewardStones = 10; quests.check_in = true; quests.claimed.check_in = true; }
    else if (qid === 'do_exam') { if (!quests.do_exam) return json({ ok: false, reason: 'Chưa làm bài' }); rewardExp = 30; rewardStones = 20; quests.claimed.do_exam = true; }
    else if (qid === 'view_mistakes') { if (!quests.view_mistakes) return json({ ok: false, reason: 'Chưa xem lỗi sai' }); rewardExp = 20; rewardStones = 15; quests.claimed.view_mistakes = true; }
    else if (qid === 'all') {
      if (!quests.claimed.check_in || !quests.claimed.do_exam || !quests.claimed.view_mistakes) return json({ ok: false, reason: 'Chưa xong 3 nhiệm vụ' });
      rewardExp = 50; rewardStones = 50; quests.claimed.all = true;
    } else { return json({ ok: false, reason: 'invalid-quest' }, 400); }

    user.qi_exp = (user.qi_exp || 0) + rewardExp;
    user.exp = user.qi_exp;
    if (!hasCustomRealm(user)) {
      user.realm_name = getRealmNameByExp(user.qi_exp);
    }
    user.spirit_stones = (user.spirit_stones || 0) + rewardStones;
    user.daily_quests = quests;
    await env.TSA_KV.put(userKey, JSON.stringify(user));

    return json({ ok: true, message: `Đã nhận ${rewardExp} EXP và ${rewardStones} Linh Thạch!`, daily_quests: quests, qi_exp: user.qi_exp, spirit_stones: user.spirit_stones, realm_name: user.realm_name });
  }

  if (action === 'logout') {
    const token = getCookie(request);
    if (token) {
      try {
        const raw = await env.TSA_KV.get('auth:session:' + token);
        if (raw) {
          const s = JSON.parse(raw);
          await removeUserSession(env, s.email, token);
        }
      } catch {}
      await env.TSA_KV.delete('auth:session:' + token);
    }
    return json({ ok: true }, 200, { 'Set-Cookie': setCookie('', 0) });
  }

  if (action === 'update_avatar' || action === 'update_cover') {
    const ctx = await getAuthUser(request, env); if (!ctx) return json({ ok: false, reason: 'no-session' }, 401);
    const { user, userKey } = ctx;
    const rawVal = action === 'update_avatar' ? body.avatar : body.cover;
    const val = String(rawVal || '').trim();
    if (val.length > 250000) return json({ ok: false, reason: 'image-too-large' }, 400);
    if (!isValidImageInput(val)) return json({ ok: false, reason: 'invalid-image' }, 400);
    if (action === 'update_avatar') user.avatar = val;
    if (action === 'update_cover') user.cover = val;
    await env.TSA_KV.put(userKey, JSON.stringify(user)); return json({ ok: true });
  }

  if (action === 'save_preferences') {
    const ctx = await getAuthUser(request, env); if (!ctx) return json({ ok: false, reason: 'no-session' }, 401);
    const { user, userKey } = ctx;
    const rawPrefs = body.theme_prefs;
    if (!rawPrefs || typeof rawPrefs !== 'object') return json({ ok: false, reason: 'bad-input' }, 400);
    const color = String(rawPrefs.color || '#b91c1c').trim();
    if (!/^#[0-9a-fA-F]{6}$/.test(color)) return json({ ok: false, reason: 'invalid-color' }, 400);
    user.theme_prefs = {
      color: color.toLowerCase(),
      lightMode: rawPrefs.lightMode !== false,
      bgEffects: rawPrefs.bgEffects !== false,
      fyHidden: rawPrefs.fyHidden === true,
      updated_at: Date.now()
    };
    await env.TSA_KV.put(userKey, JSON.stringify(user));
    return json({ ok: true, theme_prefs: user.theme_prefs });
  }

  if (action === 'clear_mistakes') {
    const ctx = await getAuthUser(request, env); if (!ctx) return json({ ok: false, reason: 'no-session' }, 401);
    const { user, userKey } = ctx;
    const clearedCount = Array.isArray(user.mistakes) ? user.mistakes.length : 0;
    user.mistakes = [];
    if (clearedCount > 0) {
      user.achievement_stats = (user.achievement_stats && typeof user.achievement_stats === 'object') ? user.achievement_stats : {};
      user.achievement_stats.resolved_mistakes = (Number(user.achievement_stats.resolved_mistakes) || 0) + clearedCount;
    }
    await env.TSA_KV.put(userKey, JSON.stringify(user));
    return json({ ok: true, cleared_count: clearedCount });
  }

  if (action === 'change_password') {
    const oldPass = String(body.old_password || ''); const newPass = String(body.new_password || '');
    if (!validPw(oldPass) || !validPw(newPass)) return json({ ok: false, reason: 'bad-password' }, 400); if (oldPass === newPass) return json({ ok: false, reason: 'same-password' }, 400);
    const ctx = await getAuthUser(request, env); if (!ctx) return json({ ok: false, reason: 'no-session' }, 401);
    const { token, sess, user, userKey } = ctx;
    const attempt = await hashPw(oldPass, user.salt); if (!tsEq(attempt, user.hash)) return json({ ok: false, reason: 'wrong-old-password' }, 401);
    const newSalt = randomHex(16); user.salt = newSalt; user.hash = await hashPw(newPass, newSalt); user.password_changed_at = Date.now(); await env.TSA_KV.put(userKey, JSON.stringify(user));
    const listKey = 'auth:user-sessions:' + sess.email;
    try {
      const listRaw = await env.TSA_KV.get(listKey);
      const tokens = listRaw ? JSON.parse(listRaw) : [];
      if (Array.isArray(tokens)) {
        for (const t of tokens) {
          if (t && t !== token) await env.TSA_KV.delete('auth:session:' + t);
        }
      }
      await env.TSA_KV.put(listKey, JSON.stringify([token]), { expirationTtl: SESSION_TTL });
    } catch {}
    return json({ ok: true });
  }
  return json({ ok: false, reason: 'unknown-action' }, 400);
}
export async function onRequestOptions() { return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } }); }
