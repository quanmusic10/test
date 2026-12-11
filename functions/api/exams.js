// language: JavaScript, file: functions/api/exams.js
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

const SESSION_TTL = 60 * 60 * 24 * 7;

function getRealmIndexByExp(exp = 0) {
  const val = Math.max(0, Number(exp) || 0);
  let idx = 0;
  for (let i = REALMS.length - 1; i >= 0; i--) {
    if (val >= REALMS[i].min) { idx = i; break; }
  }
  return idx;
}

function getRealmNameByExp(exp = 0) {
  return REALMS[getRealmIndexByExp(exp)].name;
}

const STANDARD_REALMS = new Set([...REALMS.map(r => r.name), 'Luyện Khí Kỳ']);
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

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }
  });
}

function getCookie(req) {
  const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)tsa_session=([^;]+)/);
  return m ? m[1] : null;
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

function isAdmin(u) { return u && (u.role === 'admin' || u.role === 'super_admin'); }
function isSuperAdmin(u) { return u && u.role === 'super_admin'; }

function getVNDateParts(ts = Date.now()) {
  const d = new Date(ts + 7 * 60 * 60 * 1000);
  return {
    dateStr: d.toISOString().split('T')[0],
    hour: d.getUTCHours(),
    dayOfWeek: d.getUTCDay()
  };
}

function getTodayStrVN() {
  return getVNDateParts().dateStr;
}

function appendCodeToTitle(title, code) {
  const t = String(title || '').trim();
  const c = String(code || '').trim();
  if (!t || !c) return t;
  const escaped = c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(`\\(\\s*${escaped}\\s*\\)$`, 'i').test(t)) return t;
  return `${t} (${c})`;
}

function detectQuestionType(q) {
  const rawType = String(q.question_type || q.type || 'mcq').toLowerCase().trim();
  if (rawType === 'multi_select' || rawType === 'multiple_choice' || rawType === 'checkbox' || rawType === 'multi') {
    return 'multi_select';
  }
  if (rawType === 'mcq') {
    let gAns = q.correct_answer_json !== undefined ? q.correct_answer_json
             : q.correct_answer !== undefined ? q.correct_answer
             : q.answer;
    if (typeof gAns === 'string' && gAns.trim().startsWith('[')) {
      try { gAns = JSON.parse(gAns); } catch {}
    }
    if (Array.isArray(gAns) && gAns.length >= 2) return 'multi_select';
    if (typeof gAns === 'string' && /^[A-H](\s*[,;]\s*[A-H])+$/i.test(gAns.trim())) return 'multi_select';
  }
  return rawType;
}

function normalizeMultiSelectChoices(val) {
  if (val === undefined || val === null || val === '') return [];
  let arr = val;
  if (typeof arr === 'string') {
    const trimmed = arr.trim();
    if (trimmed.startsWith('[')) {
      try { arr = JSON.parse(trimmed); } catch { arr = trimmed.split(/[,;|]+/); }
    } else {
      arr = trimmed.split(/[,;|]+/);
    }
  }
  if (!Array.isArray(arr)) arr = [arr];
  const out = new Set();
  for (const item of arr) {
    if (item === null || item === undefined || item === '') continue;
    if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item < 26) {
      out.add(String.fromCharCode(65 + item));
      continue;
    }
    const s = String(item).trim();
    if (!s) continue;
    if (/^\d+$/.test(s)) {
      const n = parseInt(s, 10);
      if (n >= 0 && n < 26) { out.add(String.fromCharCode(65 + n)); continue; }
    }
    const mLetter = s.match(/^([A-Z])(?:[\.\:\)\s]|$)/i);
    if (mLetter) out.add(mLetter[1].toUpperCase());
    else out.add(s.toUpperCase());
  }
  return [...out].sort();
}

function sanitizeExamForTaking(exam) {
  const questions = Array.isArray(exam.questions) ? exam.questions.map(q => {
    const copy = { ...q };
    const qType = detectQuestionType(copy);
    if (qType === 'multi_select') {
      copy.question_type = 'multi_select';
      copy.type = 'multi_select';
      const normSet = normalizeMultiSelectChoices(copy.correct_answer_json ?? copy.correct_answer ?? copy.answer);
      if (normSet.length >= 2) copy.select_count = normSet.length;
    } else if (qType === 'drag_drop') {
      let gAns = copy.correct_answer_json !== undefined ? copy.correct_answer_json
               : copy.correct_answer !== undefined ? copy.correct_answer
               : copy.answer;
      if (typeof gAns === 'string' && gAns.trim().startsWith('{')) {
        try { gAns = JSON.parse(gAns); } catch {}
      }
      if (gAns && typeof gAns === 'object' && !Array.isArray(gAns)) {
        copy.blank_keys = Object.keys(gAns);
      }
    } else if (qType === 'short_answer' || qType === 'short' || qType === 'fill') {
      let gAns = copy.correct_answer_json !== undefined ? copy.correct_answer_json
               : copy.correct_answer !== undefined ? copy.correct_answer
               : copy.answer;
      if (typeof gAns === 'string' && gAns.trim().startsWith('{')) {
        try { gAns = JSON.parse(gAns); } catch {}
      }
      let blankCount = 1;
      if (gAns && typeof gAns === 'object' && !Array.isArray(gAns)) {
        blankCount = Object.keys(gAns).length;
      } else if (typeof gAns === 'string' && gAns.includes(';')) {
        blankCount = gAns.split(';').length;
      }
      copy.blank_count = Math.max(1, blankCount);
    }
    delete copy.correct_answer_json;
    delete copy.correct_answer;
    delete copy.answer;
    delete copy.solution_latex;
    delete copy.explanation;
    return copy;
  }) : [];
  return { ...exam, questions };
}

function gradeOneQuestionObj(q, uAns) {
  const objectToString = (obj) => {
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return obj;
    const keys = Object.keys(obj).sort((a, b) => (parseInt(a.replace(/\D/g, '')) || 0) - (parseInt(b.replace(/\D/g, '')) || 0));
    return keys.map(k => obj[k]).join('; ');
  };
  const norm = (s) => String(s).trim().replace(/,/g, '.').toUpperCase();

  const gAns = q.correct_answer_json !== undefined ? q.correct_answer_json
             : q.correct_answer !== undefined ? q.correct_answer
             : q.answer;
  const qType = detectQuestionType(q);
  let isRight = false;

  if (uAns !== undefined && uAns !== null && gAns !== undefined && gAns !== null) {
    if (qType === 'multi_select') {
      const uSet = normalizeMultiSelectChoices(uAns);
      const gSet = normalizeMultiSelectChoices(gAns);
      isRight = gSet.length > 0 && uSet.length === gSet.length && uSet.every((v, i) => v === gSet[i]);
    } else if (qType === 'mcq' || qType === 'short_answer' || qType === 'short' || qType === 'fill') {
      const uStr = objectToString(uAns);
      const gStr = objectToString(gAns);
      if (String(gStr).includes(';')) {
        const uArr = String(uStr).split(';').map(s => s.trim().replace(/,/g, '.').toLowerCase());
        const gArr = String(gStr).split(';').map(s => s.trim().replace(/,/g, '.').toLowerCase());
        isRight = uArr.length === gArr.length && uArr.every((v, i) => v === gArr[i]);
      } else {
        isRight = norm(uStr) === norm(gStr);
      }
    } else if (qType === 'true_false' || qType === 'tf') {
      let parsedGAns = gAns;
      if (typeof parsedGAns === 'string' && parsedGAns.trim().startsWith('[')) {
        try { parsedGAns = JSON.parse(parsedGAns); } catch {}
      }
      const uArr = Array.isArray(uAns) ? uAns : [];
      const gArr = Array.isArray(parsedGAns) ? parsedGAns : [];
      if (gArr.length > 0 && uArr.length === gArr.length) {
        isRight = uArr.every((v, i) => {
          const userVal = String(v).trim().toUpperCase();
          const correctVal = String(gArr[i]).trim().toUpperCase();
          const parseVal = (val) => {
            if (['TRUE', 'Đ', 'ĐÚNG', 'T', '1'].includes(val)) return 'TRUE';
            if (['FALSE', 'S', 'SAI', 'F', '0'].includes(val)) return 'FALSE';
            return val;
          };
          return parseVal(userVal) === parseVal(correctVal);
        });
      }
    } else if (qType === 'drag_drop') {
      let parsedGAns = gAns;
      if (typeof parsedGAns === 'string' && parsedGAns.trim().startsWith('{')) {
        try { parsedGAns = JSON.parse(parsedGAns); } catch {}
      }
      if (uAns && typeof uAns === 'object' && !Array.isArray(uAns) && parsedGAns && typeof parsedGAns === 'object' && !Array.isArray(parsedGAns)) {
        const gK = Object.keys(parsedGAns), uK = Object.keys(uAns);
        isRight = gK.length > 0 && gK.length === uK.length && gK.every(k => String(uAns[k] ?? '').trim() === String(parsedGAns[k] ?? '').trim());
      }
    }
  }
  return { isRight, qType, gAns };
}

/* ==================== HỆ THỐNG 36 THÀNH TỰU TU TIÊN (AUTO-UNLOCK + EXP) ==================== */
const ACHIEVEMENT_RULES = [
  // Tab 1: Tu Luyện (7)
  { id: 'tl_streak_1',   exp: 30,   name: 'Sơ Nhập Đạo Đồ',       check: s => s.bestStreak >= 1 },
  { id: 'tl_streak_3',   exp: 60,   name: 'Tam Nhật Liên Tu',      check: s => s.bestStreak >= 3 },
  { id: 'tl_streak_7',   exp: 120,  name: 'Thất Nhật Bất Đoạn',    check: s => s.bestStreak >= 7 },
  { id: 'tl_streak_14',  exp: 220,  name: 'Nhị Tuần Tinh Tấn',     check: s => s.bestStreak >= 14 },
  { id: 'tl_streak_30',  exp: 450,  name: 'Nguyệt Mãn Đạo Tâm',    check: s => s.bestStreak >= 30 },
  { id: 'tl_streak_60',  exp: 900,  name: 'Lục Thập Kim Thân',     check: s => s.bestStreak >= 60 },
  { id: 'tl_days_15',    exp: 200,  name: 'Thường Trú Đạo Trường', check: s => s.activeDays >= 15 },
  // Tab 2: Chiến Đấu (7)
  { id: 'cd_sub_1',      exp: 40,   name: 'Khai Chiến Phá Trận',   check: s => s.totalSubs >= 1 },
  { id: 'cd_sub_5',      exp: 80,   name: 'Ngũ Trận Liên Kích',    check: s => s.totalSubs >= 5 },
  { id: 'cd_sub_15',     exp: 160,  name: 'Thập Ngũ Trảm Tướng',   check: s => s.totalSubs >= 15 },
  { id: 'cd_sub_30',     exp: 320,  name: 'Tam Thập Bách Chiến',   check: s => s.totalSubs >= 30 },
  { id: 'cd_sub_60',     exp: 600,  name: 'Chiến Thần Khảo Thí',   check: s => s.totalSubs >= 60 },
  { id: 'cd_comeback',   exp: 250,  name: 'Tuyệt Địa Phùng Sinh',  check: s => !!s.comeback },
  { id: 'cd_zero',       exp: 50,   name: 'Tẩu Hỏa Nhập Ma',       check: s => !!s.zeroScore },
  // Tab 3: Kiến Thức (7)
  { id: 'kt_acc_80',     exp: 100,  name: 'Đạo Cơ Vững Chắc',      check: s => s.maxPct >= 80 },
  { id: 'kt_acc_90',     exp: 200,  name: 'Thông Thiên Triệt Địa', check: s => s.maxPct >= 90 },
  { id: 'kt_acc_100',    exp: 400,  name: 'Toàn Bích Vô Khuyết',   check: s => s.maxPct >= 100 },
  { id: 'kt_math_3',     exp: 150,  name: 'Toán Đạo Tinh Thông',   check: s => s.mathDone >= 3 },
  { id: 'kt_read_3',     exp: 150,  name: 'Văn Tâm Điêu Long',     check: s => s.readDone >= 3 },
  { id: 'kt_sci_3',      exp: 150,  name: 'Vạn Vật Minh Lý',       check: s => s.sciDone >= 3 },
  { id: 'kt_combo_1',    exp: 350,  name: 'Tam Tài Hợp Nhất',      check: s => s.comboDone >= 1 },
  // Tab 4: Danh Vọng (8)
  { id: 'dv_realm_2',    exp: 80,   name: 'Ngưng Tụ Linh Thai',    check: s => s.realmLevel >= 2 },
  { id: 'dv_realm_5',    exp: 180,  name: 'Thất Tinh Chiếu Mệnh',  check: s => s.realmLevel >= 5 },
  { id: 'dv_realm_8',    exp: 320,  name: 'Bước Lên Thần Kiều',    check: s => s.realmLevel >= 8 },
  { id: 'dv_realm_12',   exp: 600,  name: 'Ngọc Kinh Chí Tôn',     check: s => s.realmLevel >= 12 },
  { id: 'dv_realm_15',   exp: 1200, name: 'Vô Thượng Đại Đạo',     check: s => s.realmLevel >= 15 },
  { id: 'dv_stones_1k',  exp: 100,  name: 'Tiểu Phú Linh Thạch',   check: s => s.maxStones >= 1000 },
  { id: 'dv_stones_10k', exp: 300,  name: 'Phú Khả Địch Quốc',     check: s => s.maxStones >= 10000 },
  { id: 'dv_cosmetic_1', exp: 150,  name: 'Cẩm Y Tiên Phục',       check: s => s.cosmeticsOwned >= 1 },
  // Tab 5: Bí Cảnh (7)
  { id: 'bc_early_bird', exp: 120,  name: 'Mão Thời Khai Tâm',     check: s => !!s.earlyBird },
  { id: 'bc_night_owl',  exp: 120,  name: 'Tý Dạ Khổ Tu',          check: s => !!s.nightOwl },
  { id: 'bc_practice_1', exp: 90,   name: 'Tự Do Ngộ Đạo',         check: s => s.practiceCount >= 1 },
  { id: 'bc_clean_3',    exp: 220,  name: 'Băng Tâm Vô Trần',      check: s => s.cleanFocusCount >= 3 },
  { id: 'bc_speed_run',  exp: 200,  name: 'Điện Quang Hỏa Thạch',  check: s => !!s.speedRun },
  { id: 'bc_ weekend',   exp: 110,  name: 'Bế Quan Cuối Tuần',     check: s => !!s.weekendStudy },
  { id: 'bc_tamma_clear',exp: 180,  name: 'Trảm Diệt Tâm Ma',      check: s => s.resolvedMistakes >= 5 }
].map(r => ({ ...r, id: r.id.replace(/\s+/g, '') }));

const _FRAME_KEY_TO_ID = { fire: 5, jade: 6, ice: 7, void: 8, thunder: 9, dragon: 10, sakura: 11, abyss: 12, bloodmoon: 13, celestial: 14 };
const _NAMEFX_KEY_TO_ID = { neon: 21, jade: 22, frost: 23, fire: 24, void: 25, blood: 26, prism: 27, gold: 28 };

function countUniqueCosmeticsOwned(user) {
  const owned = new Set();
  const inv = Array.isArray(user?.inventory) ? user.inventory : [];
  for (const x of inv) {
    const id = Number(x?.item_id);
    if (id >= 5 && Number(x?.qty) > 0) owned.add(id);
  }
  if (user?.active_frame && _FRAME_KEY_TO_ID[user.active_frame]) {
    owned.add(_FRAME_KEY_TO_ID[user.active_frame]);
  }
  if (user?.active_name_fx && _NAMEFX_KEY_TO_ID[user.active_name_fx]) {
    owned.add(_NAMEFX_KEY_TO_ID[user.active_name_fx]);
  }
  return owned.size;
}

function evaluateUserAchievements(user) {
  user.unlocked_achievements = (user.unlocked_achievements && typeof user.unlocked_achievements === 'object') ? user.unlocked_achievements : {};
  const st = (user.achievement_stats && typeof user.achievement_stats === 'object') ? user.achievement_stats : {};
  const hist = Array.isArray(user.exam_history) ? user.exam_history : [];
  const heatmap = (user.study_heatmap && typeof user.study_heatmap === 'object') ? user.study_heatmap : {};

  let maxPct = Number(st.max_pct) || 0;
  let mathDone = 0, readDone = 0, sciDone = 0, comboDone = 0;
  let zeroScore = !!st.zero_score;

  for (const h of hist) {
    const tot = Math.max(1, Number(h.total_count) || 1);
    const cor = Number(h.correct_count) || 0;
    const pct = Math.round((cor / tot) * 100);
    if (pct > maxPct) maxPct = pct;
    if (cor === 0 && tot >= 3) zeroScore = true;
    const t = String(h.exam_type || '').toLowerCase();
    const title = String(h.exam_title || '').toLowerCase();
    if (h.is_combo || t === 'full' || title.includes('hoàn chỉnh') || title.includes('tổng hợp')) comboDone++;
    else if (t === 'reading' || title.includes('đọc hiểu') || title.includes('ngữ văn')) readDone++;
    else if (t === 'science' || title.includes('khoa học')) sciDone++;
    else mathDone++;
  }

  const cosmeticsOwned = countUniqueCosmeticsOwned(user);
  const realmLevel = getRealmIndexByExp(user.qi_exp || 0) + 1;
  const bestStreak = Math.max(Number(user.best_streak) || 0, Number(user.streak) || 0);
  const activeDays = Math.max(Object.keys(heatmap).length, hist.length > 0 ? 1 : 0);
  const totalSubs = Math.max(Number(user.total_submissions) || 0, hist.length);
  const maxStones = Math.max(Number(st.max_stones) || 0, Number(user.spirit_stones) || 0);

  const summary = {
    bestStreak,
    activeDays,
    totalSubs,
    comeback: !!st.comeback,
    zeroScore,
    maxPct,
    mathDone,
    readDone,
    sciDone,
    comboDone,
    realmLevel,
    maxStones,
    cosmeticsOwned,
    earlyBird: !!st.early_bird,
    nightOwl: !!st.night_owl,
    practiceCount: Number(st.practice_count) || 0,
    cleanFocusCount: Number(st.clean_focus_count) || 0,
    speedRun: !!st.speed_run,
    weekendStudy: !!st.weekend_study,
    resolvedMistakes: Number(st.resolved_mistakes) || 0
  };

  st.max_pct = maxPct;
  st.max_stones = maxStones;
  st.zero_score = zeroScore;
  user.achievement_stats = st;

  const newlyUnlocked = [];
  let bonusExp = 0;
  const now = Date.now();

  // Xét lặp tối đa 4 vòng để EXP thưởng từ thành tựu vừa mở khóa kích hoạt luôn thành tựu Cảnh Giới mới nếu đủ mốc
  for (let pass = 0; pass < 4; pass++) {
    let passBonus = 0;
    for (const rule of ACHIEVEMENT_RULES) {
      if (user.unlocked_achievements[rule.id]) continue;
      if (rule.check(summary)) {
        user.unlocked_achievements[rule.id] = now;
        passBonus += rule.exp;
        bonusExp += rule.exp;
        newlyUnlocked.push({ id: rule.id, name: rule.name, exp: rule.exp });
      }
    }
    if (passBonus <= 0) break;
    user.qi_exp = (user.qi_exp || 0) + passBonus;
    user.exp = user.qi_exp;
    summary.realmLevel = getRealmIndexByExp(user.qi_exp || 0) + 1;
  }

  return { newlyUnlocked, bonusExp };
}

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

function extractCompletedExamIds(user) {
  const set = new Set(Array.isArray(user?.completed_exam_ids) ? user.completed_exam_ids.map(String).filter(Boolean) : []);
  if (Array.isArray(user?.exam_history)) {
    for (const h of user.exam_history) {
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

function hasUserCompletedExam(user, examId) {
  const target = String(examId || '');
  if (!target) return false;
  return extractCompletedExamIds(user).includes(target);
}

export async function onRequestGet({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env);
  if (!auth) return json({ ok: false, reason: 'no-session' }, 401);

  const url = new URL(request.url);
  const action = url.searchParams.get('action');
  const examId = url.searchParams.get('id');

  if (action === 'power_ranking') {
    const keys = await listAllKeys(env.TSA_KV, 'auth:user:');
    const raws = await Promise.all(keys.map(k => env.TSA_KV.get(k.name)));
    const users = [];
    for (const raw of raws) {
      if (raw) {
        const u = JSON.parse(raw);
        if (u.status !== 'pending' && u.status !== 'revoked') users.push(u);
      }
    }
    const ranking = users.map(u => {
      const isCust = hasCustomRealm(u);
      return {
        username: u.name || (u.email ? u.email.split('@')[0] : 'Đạo Hữu'),
        avatar: (u.avatar && u.avatar.length <= 60000) ? u.avatar : null,
        realm_name: isCust ? u.realm_name : getRealmNameByExp(u.qi_exp || 0),
        custom_realm: isCust,
        qi_exp: u.qi_exp || 0,
        spirit_stones: u.spirit_stones || 0,
        is_admin: u.role === 'admin' || u.role === 'super_admin',
        active_frame: u.active_frame || null,
        active_name_fx: u.active_name_fx || null,
        is_me: u.email === auth.user.email
      };
    }).sort((a, b) => b.qi_exp - a.qi_exp).slice(0, 50);
    return json({ ok: true, leaderboard: ranking });
  }

  if (action === 'exam_leaderboard' && examId) {
    const subs = await env.TSA_KV.get('submissions', { type: 'json' }) || [];
    const list = subs.filter(s => String(s.exam_id) === String(examId))
      .sort((a, b) => {
        if (b.correct_count !== a.correct_count) return b.correct_count - a.correct_count;
        const da = Number(a.duration_sec) > 0 ? Number(a.duration_sec) : Infinity;
        const db = Number(b.duration_sec) > 0 ? Number(b.duration_sec) : Infinity;
        if (da !== db) return da - db;
        return (a.submitted_at || 0) - (b.submitted_at || 0);
      })
      .slice(0, 20)
      .map(s => {
        const rawName = String(s.username || 'Đạo Hữu');
        const safeName = rawName.includes('@') ? rawName.split('@')[0] : rawName;
        const isMe = s.email
          ? (s.email === auth.user.email)
          : (s.username === (auth.user.name || auth.user.email));
        const { email: _omitEmail, ...rest } = s;
        return { ...rest, username: safeName, is_me: isMe };
      });
    return json({ ok: true, leaderboard: list });
  }

  if (action === 'mistakes') {
    return json({ ok: true, mistakes: auth.user.mistakes || [] });
  }

  if (!examId) {
    const indexRaw = await env.TSA_KV.get('index:exams');
    let exams = [];
    if (indexRaw) { exams = JSON.parse(indexRaw); }
    return json({ ok: true, exams });
  }

  const raw = await env.TSA_KV.get('exam:' + examId);
  if (!raw) return json({ ok: false, reason: 'not-found' }, 404);
  const exam = JSON.parse(raw);

  if (action === 'review') {
    const completed = hasUserCompletedExam(auth.user, examId);
    if (!completed && !isAdmin(auth.user)) {
      return json({ ok: false, reason: 'not-completed' }, 403);
    }
    if ((exam.type === 'full' || exam.is_combo) && Array.isArray(exam.sections)) {
      const shortLabels = { math: 'Toán', reading: 'Đọc hiểu', science: 'Khoa học' };
      const mergedPassages = [];
      const mergedQuestions = [];
      for (const sec of exam.sections) {
        const subRaw = await env.TSA_KV.get('exam:' + sec.exam_id);
        if (!subRaw) continue;
        let subExam;
        try { subExam = JSON.parse(subRaw); } catch { continue; }
        const sLabel = shortLabels[sec.slot] || sec.label || sec.slot;
        (subExam.passages || []).forEach(p => {
          mergedPassages.push({ ...p, id: `${sec.slot}_${p.id ?? p.passage_id}` });
        });
        (subExam.questions || []).forEach((q, idx) => {
          const origNum = q.question_number || q.id || (idx + 1);
          const pid = q.passage_id ?? q.passageId;
          mergedQuestions.push({
            ...q,
            id: `${sec.slot}_${origNum}`,
            orig_question_number: origNum,
            seq_number: mergedQuestions.length + 1,
            section_slot: sec.slot,
            section_label: sec.label || sLabel,
            question_number: `${origNum} (${sLabel})`,
            passage_id: (pid !== null && pid !== undefined && pid !== '') ? `${sec.slot}_${pid}` : null
          });
        });
      }
      return json({ ok: true, exam: { ...exam, passages: mergedPassages, questions: mergedQuestions } });
    }
    return json({ ok: true, exam });
  }

  return json({ ok: true, exam: sanitizeExamForTaking(exam) });
}

function gradeExamQuestions(exam, answers, opts = {}) {
  const safeAnswers = answers || {};
  const questions = Array.isArray(exam.questions) ? exam.questions : [];
  const totalCount = questions.length;
  let correctCount = 0;
  const newMistakes = [];
  const resolvedIds = new Set();
  const questionOutcomes = [];
  const isZeroBasedAnswers = Array.isArray(safeAnswers) || Object.prototype.hasOwnProperty.call(safeAnswers, '0');

  questions.forEach((q, idx) => {
    const qNum = q.question_number || q.id || (idx + 1);
    const mistakeId = `${exam.id}_q${qNum}`;
    const uAns = safeAnswers[qNum] !== undefined ? safeAnswers[qNum]
               : (q.id !== undefined && safeAnswers[q.id] !== undefined) ? safeAnswers[q.id]
               : (isZeroBasedAnswers ? safeAnswers[idx] : undefined);
    const { isRight, qType, gAns } = gradeOneQuestionObj(q, uAns);

    const isBlank = uAns === undefined || uAns === null || uAns === '' ||
      (Array.isArray(uAns) && uAns.every(x => x === null || x === undefined || x === '')) ||
      (typeof uAns === 'object' && !Array.isArray(uAns) && Object.keys(uAns).length === 0);

    // Mức độ khó: lấy từ q.difficulty (1|2|3) hoặc tự ước lượng chuẩn TSA theo loại câu & vị trí
    let diff = Number(q.difficulty || q.level || 0);
    if (![1, 2, 3].includes(diff)) {
      const ratio = totalCount > 1 ? idx / (totalCount - 1) : 0.5;
      if (qType === 'drag_drop' || qType === 'short_answer' || ratio >= 0.7) diff = 3;
      else if (qType === 'true_false' || qType === 'multi_select' || ratio >= 0.3) diff = 2;
      else diff = 1;
    }

    questionOutcomes.push({
      idx,
      qNum,
      qType,
      difficulty: diff,
      isRight,
      isBlank
    });

    if (isRight) {
      correctCount++;
      resolvedIds.add(mistakeId);
    } else {
      let parsedOpts = q.options_json;
      if (typeof parsedOpts === 'string') {
        try { parsedOpts = JSON.parse(parsedOpts); } catch { parsedOpts = {}; }
      }
      if (!parsedOpts || typeof parsedOpts !== 'object') parsedOpts = {};
      const mEntry = {
        id: mistakeId,
        exam_id: exam.id,
        exam_title: opts.titleOverride || exam.title,
        passage_id: q.passage_id ?? q.passageId ?? null,
        question_number: qNum,
        question_type: qType,
        stem_latex: q.stem_latex || q.content || '',
        options_json: {
          choices: parsedOpts.choices || q.options || q.choices || [],
          statements: parsedOpts.statements || q.statements || [],
          draggables: parsedOpts.draggables || q.draggables || []
        },
        figure_url: q.figure_url || q.image || null,
        solution_latex: q.solution_latex || q.explanation,
        correct_answer_json: gAns,
        user_answer: uAns
      };
      if (opts.comboId) mEntry.combo_id = opts.comboId;
      newMistakes.push(mEntry);
    }
  });

  return { correctCount, totalCount, newMistakes, resolvedIds, questionOutcomes };
}

async function applyExamRewardsAndSave({
  env,
  auth,
  examId,
  examTitle,
  examType = 'math',
  correctCount,
  totalCount,
  answersToStore,
  newMistakes,
  resolvedIds,
  questionOutcomes = [],
  telemetry = null,
  mode = 'standard',
  extraHistoryFields = {}
}) {
  const total = Math.max(1, totalCount);
  const pctRatio = correctCount / total;
  const pctInt = Math.round(pctRatio * 100);

  let usedPracticeCheck = mode === 'practice';
  const checkKeysToClean = [`practice_check:${auth.user.email}:${examId}`];
  if (Array.isArray(extraHistoryFields?.section_exam_ids)) {
    for (const sid of extraHistoryFields.section_exam_ids) {
      if (sid) checkKeysToClean.push(`practice_check:${auth.user.email}:${sid}`);
    }
  }
  if (!usedPracticeCheck && env.TSA_KV) {
    try {
      const checkFlags = await Promise.all(checkKeysToClean.map(k => env.TSA_KV.get(k)));
      if (checkFlags.some(Boolean)) usedPracticeCheck = true;
    } catch {}
  }
  if (env.TSA_KV) {
    Promise.all(checkKeysToClean.map(k => env.TSA_KV.delete(k))).catch(() => {});
  }
  const effectiveMode = usedPracticeCheck ? 'practice' : 'standard';

  const completedSet = new Set(extractCompletedExamIds(auth.user));
  const prevHistory = (auth.user.exam_history || []).find(h => String(h.exam_id) === String(examId));
  const bestScoresMap = (auth.user.best_exam_scores && typeof auth.user.best_exam_scores === 'object')
    ? auth.user.best_exam_scores
    : {};
  const isFirstAttempt = !completedSet.has(String(examId)) && !prevHistory && bestScoresMap[String(examId)] === undefined;
  const prevBest = Math.max(
    Number(bestScoresMap[String(examId)]) || 0,
    prevHistory ? Math.max(Number(prevHistory.best_correct) || 0, Number(prevHistory.correct_count) || 0) : 0
  );

  let gainedExp = 0;
  let gainedStones = 0;
  if (effectiveMode === 'practice') {
    if (isFirstAttempt) {
      gainedExp = Math.floor(correctCount * 10 * 0.2);
      if ((auth.user.exp_boost_until || 0) > Date.now()) gainedExp *= 2;
      gainedStones = correctCount > 0 ? Math.max(1, Math.floor(correctCount * 4 * 0.2)) : 0;
    } else {
      const delta = Math.max(0, correctCount - prevBest);
      gainedExp = Math.floor(delta * 10 * 0.2);
      if ((auth.user.exp_boost_until || 0) > Date.now()) gainedExp *= 2;
      gainedStones = Math.floor(delta * 2 * 0.2);
    }
  } else if (isFirstAttempt) {
    gainedExp = correctCount * 10;
    if ((auth.user.exp_boost_until || 0) > Date.now()) gainedExp *= 2;
    gainedStones = correctCount > 0 ? Math.max(5, correctCount * 4) : 0;
  } else {
    const delta = Math.max(0, correctCount - prevBest);
    gainedExp = delta * 10;
    if ((auth.user.exp_boost_until || 0) > Date.now()) gainedExp *= 2;
    gainedStones = delta * 2;
  }

  bestScoresMap[String(examId)] = Math.max(prevBest, correctCount);
  auth.user.best_exam_scores = bestScoresMap;
  completedSet.add(String(examId));
  if (Array.isArray(extraHistoryFields?.section_exam_ids)) {
    for (const sid of extraHistoryFields.section_exam_ids) {
      if (sid !== undefined && sid !== null && String(sid)) completedSet.add(String(sid));
    }
  }
  auth.user.completed_exam_ids = [...completedSet];

  auth.user.spirit_stones = (auth.user.spirit_stones || 0) + gainedStones;

  let realmUp = false;
  const isCustRealm = hasCustomRealm(auth.user);
  const oldRealm = isCustRealm ? auth.user.realm_name : getRealmNameByExp(auth.user.qi_exp || 0);
  auth.user.qi_exp = (auth.user.qi_exp || 0) + gainedExp;
  auth.user.exp = auth.user.qi_exp;

  const nowParts = getVNDateParts();
  const todayStr = nowParts.dateStr;
  const yesterdayStr = new Date(Date.now() + 7 * 60 * 60 * 1000 - 86400000).toISOString().split('T')[0];

  // Cập nhật Heatmap 365 ngày & tổng số lần nộp bài
  auth.user.study_heatmap = (auth.user.study_heatmap && typeof auth.user.study_heatmap === 'object') ? auth.user.study_heatmap : {};
  auth.user.study_heatmap[todayStr] = (Number(auth.user.study_heatmap[todayStr]) || 0) + 1;
  const hmKeys = Object.keys(auth.user.study_heatmap).sort();
  if (hmKeys.length > 400) {
    hmKeys.slice(0, hmKeys.length - 400).forEach(k => delete auth.user.study_heatmap[k]);
  }
  auth.user.total_submissions = (Number(auth.user.total_submissions) || (auth.user.exam_history || []).length) + 1;

  // Luật giữ chuỗi thực chất: Phải thi chuẩn (không xem đáp án trước) & đạt >= 50% mới tính +1 ngày Streak!
  const streakQualified = effectiveMode !== 'practice' && totalCount > 0 && pctRatio >= 0.5;
  const lastStreakStr = auth.user.last_streak_date || (
    auth.user.last_active && (auth.user.streak || 0) > 0
      ? new Date(auth.user.last_active + 7 * 60 * 60 * 1000).toISOString().split('T')[0]
      : null
  );

  if (streakQualified) {
    if (!lastStreakStr) auth.user.streak = 1;
    else if (lastStreakStr === todayStr) { /* đã tính hôm nay */ }
    else if (lastStreakStr === yesterdayStr) auth.user.streak = (auth.user.streak || 0) + 1;
    else {
      if (auth.user.streak_shield) { auth.user.streak_shield = false; auth.user.streak = (auth.user.streak || 0) + 1; }
      else { auth.user.streak = 1; }
    }
    auth.user.last_streak_date = todayStr;
    auth.user.best_streak = Math.max(Number(auth.user.best_streak) || 0, Number(auth.user.streak) || 0);
  }
  auth.user.last_active = Date.now();

  if (!auth.user.daily_quests || auth.user.daily_quests.date !== todayStr) {
    auth.user.daily_quests = { date: todayStr, check_in: false, do_exam: true, view_mistakes: false, claimed: { check_in: false, do_exam: false, view_mistakes: false, all: false } };
  } else {
    auth.user.daily_quests.do_exam = true;
    auth.user.daily_quests.claimed = { check_in: false, do_exam: false, view_mistakes: false, all: false, ...(auth.user.daily_quests.claimed || {}) };
  }

  const prevMistakesCount = (auth.user.mistakes || []).length;
  const oldMistakes = (auth.user.mistakes || []).filter(m => !resolvedIds.has(m.id));
  const newlyResolvedCount = Math.max(0, prevMistakesCount - oldMistakes.length);
  const seenMistakes = new Set();
  const combinedMistakes = [];
  for (const m of [...newMistakes, ...oldMistakes]) {
    if (seenMistakes.has(m.id)) continue;
    seenMistakes.add(m.id);
    combinedMistakes.push(m);
  }
  auth.user.mistakes = combinedMistakes.slice(0, 100);

  // Cập nhật chỉ số hành vi cho Thành Tựu Tu Tiên
  const st = (auth.user.achievement_stats && typeof auth.user.achievement_stats === 'object') ? auth.user.achievement_stats : {};
  if (st.last_pct !== undefined && st.last_pct <= 30 && pctInt >= 80) st.comeback = true;
  st.last_pct = pctInt;
  if (correctCount === 0 && total >= 3) st.zero_score = true;
  if (nowParts.hour < 7) st.early_bird = true;
  if (nowParts.hour >= 23 || nowParts.hour < 4) st.night_owl = true;
  if (nowParts.dayOfWeek === 0 || nowParts.dayOfWeek === 6) st.weekend_study = true;
  if (effectiveMode === 'practice') st.practice_count = (Number(st.practice_count) || 0) + 1;
  const tabSwitches = Number(telemetry?.tab_switches) || 0;
  const durSec = Number(telemetry?.duration_sec) || 0;
  if (effectiveMode !== 'practice' && tabSwitches === 0 && pctInt >= 50) st.clean_focus_count = (Number(st.clean_focus_count) || 0) + 1;
  if (effectiveMode !== 'practice' && durSec > 0 && durSec <= 600 && total >= 10 && pctInt >= 80) st.speed_run = true;
  if (newlyResolvedCount > 0) st.resolved_mistakes = (Number(st.resolved_mistakes) || 0) + newlyResolvedCount;
  auth.user.achievement_stats = st;

  const cleanTelemetry = telemetry && typeof telemetry === 'object' ? {
    duration_sec: Math.max(0, Math.round(Number(telemetry.duration_sec) || 0)),
    tab_switches: Math.max(0, Math.round(Number(telemetry.tab_switches) || 0)),
    per_question_sec: (telemetry.per_question_sec && typeof telemetry.per_question_sec === 'object') ? telemetry.per_question_sec : {},
    answer_changes: (telemetry.answer_changes && typeof telemetry.answer_changes === 'object') ? telemetry.answer_changes : {}
  } : null;

  const newHistoryEntry = {
    id: Date.now(),
    exam_id: examId,
    exam_title: examTitle,
    exam_type: examType,
    mode: effectiveMode,
    correct_count: correctCount,
    best_correct: Math.max(prevBest, correctCount),
    total_count: total,
    gained_exp: gainedExp,
    gained_stones: gainedStones,
    streak_qualified: streakQualified,
    submitted_at: Date.now(),
    answers: answersToStore,
    ...(cleanTelemetry ? { telemetry: cleanTelemetry } : {}),
    ...extraHistoryFields
  };

  auth.user.exam_history = auth.user.exam_history || [];
  auth.user.exam_history = auth.user.exam_history.filter(h => String(h.exam_id) !== String(examId));
  auth.user.exam_history.unshift(newHistoryEntry);
  auth.user.exam_history = auth.user.exam_history.slice(0, 100);

  // Mở khóa Thành Tựu mới & cộng EXP thưởng riêng biệt (giữ gained_exp là điểm đề thi thuần túy)
  const { newlyUnlocked, bonusExp } = evaluateUserAchievements(auth.user);
  newHistoryEntry.achievement_bonus_exp = bonusExp;

  if (!isCustRealm) {
    auth.user.realm_name = getRealmNameByExp(auth.user.qi_exp);
    if (auth.user.realm_name !== oldRealm) realmUp = true;
  }

  await env.TSA_KV.put('auth:user:' + auth.user.email, JSON.stringify(auth.user));

  // Chỉ ghi điểm lên Bảng Xếp Hạng thi đấu khi thi chuẩn (không ghi chế độ Luyện Tập Tự Do)
  if (effectiveMode !== 'practice') {
    let submissions = await env.TSA_KV.get('submissions', { type: 'json' }) || [];
    const username = auth.user.name || (auth.user.email ? auth.user.email.split('@')[0] : 'Đạo Hữu');
    const solveDurSec = cleanTelemetry && cleanTelemetry.duration_sec > 0 ? cleanTelemetry.duration_sec : null;
    const matchUserSub = s => String(s.exam_id) === String(examId) && (s.email ? s.email === auth.user.email : s.username === username);
    const prevSub = submissions.find(matchUserSub);

    let shouldUpsertSub = !prevSub;
    if (prevSub) {
      if (correctCount > (Number(prevSub.correct_count) || 0)) {
        shouldUpsertSub = true;
      } else if (correctCount === (Number(prevSub.correct_count) || 0)) {
        const oldDur = Number(prevSub.duration_sec) > 0 ? Number(prevSub.duration_sec) : Infinity;
        const newDur = solveDurSec || Infinity;
        if (newDur <= oldDur) shouldUpsertSub = true;
      }
    }

    if (shouldUpsertSub) {
      submissions = submissions.filter(s => !matchUserSub(s));
      submissions.unshift({
        id: Date.now(),
        exam_id: examId,
        email: auth.user.email,
        username: username,
        exam_title: examTitle,
        correct_count: correctCount,
        total_count: total,
        ...(solveDurSec ? { duration_sec: solveDurSec } : {}),
        submitted_at: Date.now()
      });
      await env.TSA_KV.put('submissions', JSON.stringify(submissions.slice(0, 1000)));
    }
  }

  return {
    ok: true,
    mode: effectiveMode,
    leaderboard_recorded: effectiveMode !== 'practice',
    completed_exam_ids: auth.user.completed_exam_ids || [],
    correct_count: correctCount,
    total_count: total,
    gained_exp: gainedExp,
    achievement_bonus_exp: bonusExp,
    newly_unlocked_achievements: newlyUnlocked,
    unlocked_achievements: auth.user.unlocked_achievements || {},
    study_heatmap: auth.user.study_heatmap || {},
    gained_stones: gainedStones,
    is_first_attempt: isFirstAttempt,
    streak_qualified: streakQualified,
    realm_up: realmUp,
    old_realm: oldRealm,
    new_realm: auth.user.realm_name,
    new_exp: auth.user.qi_exp,
    new_stones: auth.user.spirit_stones,
    new_streak: auth.user.streak || 0,
    best_streak: auth.user.best_streak || auth.user.streak || 0,
    question_outcomes: questionOutcomes
  };
}

export async function onRequestPost({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env);
  if (!auth) return json({ ok: false, reason: 'no-session' }, 401);

  let body; try { body = await request.json(); } catch { return json({ ok: false, reason: 'bad-json' }, 400); }
  const action = body.action;

  if (action === 'sync_achievements') {
    const isCust = hasCustomRealm(auth.user);
    const oldRealm = isCust ? auth.user.realm_name : getRealmNameByExp(auth.user.qi_exp || 0);
    const { newlyUnlocked, bonusExp } = evaluateUserAchievements(auth.user);
    let realmUp = false;
    let shouldSave = bonusExp > 0;
    if (!isCust) {
      const liveRealm = getRealmNameByExp(auth.user.qi_exp || 0);
      if (bonusExp > 0 && liveRealm !== oldRealm) realmUp = true;
      if (auth.user.realm_name !== liveRealm) {
        auth.user.realm_name = liveRealm;
        shouldSave = true;
      }
    }
    if (shouldSave) {
      await env.TSA_KV.put('auth:user:' + auth.user.email, JSON.stringify(auth.user));
    }
    return json({
      ok: true,
      newly_unlocked: newlyUnlocked,
      bonus_exp: bonusExp,
      qi_exp: auth.user.qi_exp || 0,
      realm_name: auth.user.realm_name,
      realm_up: realmUp,
      old_realm: oldRealm,
      unlocked_achievements: auth.user.unlocked_achievements || {}
    });
  }

  // Chấm tức thì 1 câu hỏi cho chế độ Luyện Tập Tự Do (không làm lộ đáp án các câu chưa nộp!)
  if (action === 'check_question') {
    const raw = await env.TSA_KV.get('exam:' + body.exam_id);
    if (!raw) return json({ ok: false, reason: 'exam-not-found' }, 404);
    const exam = JSON.parse(raw);
    const qs = Array.isArray(exam.questions) ? exam.questions : [];
    const qIdx = Number(body.question_index);
    const q = (Number.isInteger(qIdx) && qIdx >= 0 && qIdx < qs.length)
      ? qs[qIdx]
      : qs.find(x => String(x.question_number || x.id) === String(body.question_number));
    if (!q) return json({ ok: false, reason: 'question-not-found' }, 404);

    const { isRight, qType, gAns } = gradeOneQuestionObj(q, body.answer);
    try {
      await env.TSA_KV.put(`practice_check:${auth.user.email}:${String(body.exam_id)}`, '1', { expirationTtl: 21600 });
    } catch {}
    return json({
      ok: true,
      is_correct: isRight,
      question_type: qType,
      correct_answer: gAns,
      explanation: q.solution_latex || q.explanation || ''
    });
  }

  if (action === 'delete_mistake') {
    const id = String(body.mistake_id || '');
    if (!id) return json({ ok: false, reason: 'missing-id' }, 400);
    const beforeLen = (auth.user.mistakes || []).length;
    auth.user.mistakes = (auth.user.mistakes || []).filter(m => m.id !== id);
    let newlyUnlocked = [];
    let bonusExp = 0;
    let realmUp = false;
    const isCust = hasCustomRealm(auth.user);
    const oldRealm = isCust ? auth.user.realm_name : getRealmNameByExp(auth.user.qi_exp || 0);
    if (auth.user.mistakes.length < beforeLen) {
      auth.user.achievement_stats = auth.user.achievement_stats || {};
      auth.user.achievement_stats.resolved_mistakes = (Number(auth.user.achievement_stats.resolved_mistakes) || 0) + 1;
      const achRes = evaluateUserAchievements(auth.user);
      newlyUnlocked = achRes.newlyUnlocked;
      bonusExp = achRes.bonusExp;
      if (!isCust) {
        const liveRealm = getRealmNameByExp(auth.user.qi_exp || 0);
        if (bonusExp > 0 && liveRealm !== oldRealm) realmUp = true;
        auth.user.realm_name = liveRealm;
      }
    }
    await env.TSA_KV.put('auth:user:' + auth.user.email, JSON.stringify(auth.user));
    return json({
      ok: true,
      message: 'Đã tiêu trừ Tâm Ma!',
      newly_unlocked: newlyUnlocked,
      bonus_exp: bonusExp,
      qi_exp: auth.user.qi_exp || 0,
      realm_name: auth.user.realm_name,
      realm_up: realmUp,
      old_realm: oldRealm
    });
  }

  if (action === 'rename_exam') {
    if (!isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);
    const examId = String(body.exam_id || '').trim(); const rawTitle = String(body.title || '').trim(); const newCode = body.code !== undefined ? String(body.code).trim() : undefined;
    if (!examId || !rawTitle) return json({ ok: false, reason: 'Thiếu ID đề hoặc tên đề mới!' }, 400);

    let effectiveCode = newCode;
    const rawExam = await env.TSA_KV.get('exam:' + examId);
    let examObj = null;
    if (rawExam) {
      examObj = JSON.parse(rawExam);
      if (!effectiveCode) effectiveCode = examObj.code;
    }
    const newTitle = appendCodeToTitle(rawTitle, effectiveCode);
    if (examObj) {
      examObj.title = newTitle;
      if (newCode) examObj.code = newCode;
      await env.TSA_KV.put('exam:' + examId, JSON.stringify(examObj));
    }

    const indexRaw = await env.TSA_KV.get('index:exams');
    let exams = indexRaw ? JSON.parse(indexRaw) : [];
    const comboUpdates = [];
    exams = exams.map(e => {
      if (String(e.id) === examId) {
        return { ...e, title: newTitle, ...(newCode ? { code: newCode } : {}) };
      }
      if ((e.type === 'full' || e.is_combo) && Array.isArray(e.sections) && e.sections.some(s => String(s.exam_id) === examId)) {
        const nextSections = e.sections.map(s => String(s.exam_id) === examId ? { ...s, title: newTitle } : s);
        comboUpdates.push({ id: e.id, nextTitle: newTitle });
        return { ...e, sections: nextSections };
      }
      return e;
    });
    for (const cu of comboUpdates) {
      try {
        const rawC = await env.TSA_KV.get('exam:' + cu.id);
        if (rawC) {
          const cObj = JSON.parse(rawC);
          if (Array.isArray(cObj.sections)) {
            cObj.sections = cObj.sections.map(s => String(s.exam_id) === examId ? { ...s, title: cu.nextTitle } : s);
            await env.TSA_KV.put('exam:' + cu.id, JSON.stringify(cObj));
          }
        }
      } catch {}
    }
    await env.TSA_KV.put('index:exams', JSON.stringify(exams));
    return json({ ok: true, message: 'Đã cập nhật tên đề thi thành công!' });
  }

  if (action === 'update_exam_duration') {
    if (!isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);
    const examId = String(body.exam_id || '').trim();
    const newDuration = Number(body.duration);

    if (!examId) return json({ ok: false, reason: 'Thiếu ID đề!' }, 400);
    if (!Number.isFinite(newDuration) || newDuration < 1) return json({ ok: false, reason: 'Thời gian không hợp lệ!' }, 400);

    const rawExam = await env.TSA_KV.get('exam:' + examId);
    if (rawExam) {
      const examObj = JSON.parse(rawExam);
      examObj.duration = newDuration;
      await env.TSA_KV.put('exam:' + examId, JSON.stringify(examObj));
    }

    const indexRaw = await env.TSA_KV.get('index:exams');
    let exams = indexRaw ? JSON.parse(indexRaw) : [];
    const comboIdsToSync = [];
    exams = exams.map(e => {
      if (String(e.id) === examId) return { ...e, duration: newDuration };
      if ((e.type === 'full' || e.is_combo) && Array.isArray(e.sections) && e.sections.some(s => String(s.exam_id) === examId)) {
        const nextSections = e.sections.map(s => String(s.exam_id) === examId ? { ...s, duration: newDuration } : s);
        const totalDur = nextSections.reduce((sum, s) => sum + (Math.max(1, Number(s.duration) || 60)), 0);
        comboIdsToSync.push({ id: e.id, totalDur });
        return { ...e, sections: nextSections, duration: totalDur };
      }
      return e;
    });
    for (const cs of comboIdsToSync) {
      try {
        const rawC = await env.TSA_KV.get('exam:' + cs.id);
        if (rawC) {
          const cObj = JSON.parse(rawC);
          if (Array.isArray(cObj.sections)) {
            cObj.sections = cObj.sections.map(s => String(s.exam_id) === examId ? { ...s, duration: newDuration } : s);
            cObj.duration = cObj.sections.reduce((sum, s) => sum + (Math.max(1, Number(s.duration) || 60)), 0);
            await env.TSA_KV.put('exam:' + cs.id, JSON.stringify(cObj));
          }
        }
      } catch {}
    }
    await env.TSA_KV.put('index:exams', JSON.stringify(exams));

    return json({ ok: true, message: 'Đã cập nhật thời gian đề thi!' });
  }

  if (action === 'super_update_user') {
    if (!isSuperAdmin(auth.user)) return json({ ok: false, reason: 'Chỉ Super Admin mới có quyền!' }, 403);
    const targetEmail = String(body.email || '').trim().toLowerCase();
    const targetRaw = await env.TSA_KV.get('auth:user:' + targetEmail);
    if (!targetRaw) return json({ ok: false, reason: 'Không tìm thấy đệ tử!' }, 404);

    const targetUser = JSON.parse(targetRaw);
    if (body.qi_exp !== undefined && body.qi_exp !== null && body.qi_exp !== '') { targetUser.qi_exp = Math.max(0, Number(body.qi_exp) || 0); targetUser.exp = targetUser.qi_exp; }
    if (body.spirit_stones !== undefined && body.spirit_stones !== null && body.spirit_stones !== '') { targetUser.spirit_stones = Math.max(0, Number(body.spirit_stones) || 0); targetUser.spiritStones = targetUser.spirit_stones; }

    const customRealm = String(body.realm_name || '').trim();
    if (customRealm && customRealm !== 'AUTO') { targetUser.realm_name = customRealm; targetUser.custom_realm = true; }
    else { targetUser.realm_name = getRealmNameByExp(targetUser.qi_exp || 0); targetUser.custom_realm = false; }

    if (body.cloak_immune !== undefined && !isSuperAdmin(targetUser)) {
      targetUser.cloak_immune = body.cloak_immune === true || body.cloak_immune === 'true';
    }

    await env.TSA_KV.put('auth:user:' + targetEmail, JSON.stringify(targetUser));
    return json({ ok: true, message: `Đã cập nhật Tu Vi cho ${targetEmail}!`, user: { email: targetUser.email, qi_exp: targetUser.qi_exp, spirit_stones: targetUser.spirit_stones, realm_name: targetUser.realm_name, cloak_immune: isSuperAdmin(targetUser) ? true : (targetUser.cloak_immune === true) } });
  }

  if (action === 'delete_exam') {
    if (!isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);
    const examId = String(body.exam_id || '');
    if (!examId) return json({ ok: false, reason: 'Thiếu ID đề!' }, 400);
    const indexRaw = await env.TSA_KV.get('index:exams');
    let exams = indexRaw ? JSON.parse(indexRaw) : [];

    const referencingCombos = [];
    for (const e of exams) {
      if (String(e.id) === examId) continue;
      if (e.type === 'full' || e.is_combo) {
        let secs = Array.isArray(e.sections) ? e.sections : null;
        if (!secs) {
          try {
            const rawC = await env.TSA_KV.get('exam:' + e.id);
            if (rawC) secs = JSON.parse(rawC)?.sections || [];
          } catch { secs = []; }
        }
        if (Array.isArray(secs) && secs.some(s => String(s.exam_id) === examId)) {
          referencingCombos.push(e.title || e.id);
        }
      }
    }
    if (referencingCombos.length > 0 && !body.force) {
      return json({
        ok: false,
        reason: `Đề này đang là thành phần của ${referencingCombos.length} Đề Hoàn Chỉnh (${referencingCombos.join(', ')}). Hãy xóa Đề Hoàn Chỉnh đó trước để không làm hỏng đề gộp!`
      }, 400);
    }

    await env.TSA_KV.delete('exam:' + examId);
    exams = exams.filter(e => String(e.id) !== examId);
    await env.TSA_KV.put('index:exams', JSON.stringify(exams));
    let subs = await env.TSA_KV.get('submissions', { type: 'json' }) || [];
    subs = subs.filter(s => String(s.exam_id) !== examId);
    await env.TSA_KV.put('submissions', JSON.stringify(subs));

    let cleanedUsers = 0;
    try {
      const userKeys = await listAllKeys(env.TSA_KV, 'auth:user:');
      const mistakePrefix = examId + '_q';
      for (let i = 0; i < userKeys.length; i += 20) {
        const chunk = userKeys.slice(i, i + 20);
        const raws = await Promise.all(chunk.map(k => env.TSA_KV.get(k.name)));
        const updates = [];
        for (let j = 0; j < chunk.length; j++) {
          const rawU = raws[j];
          if (!rawU) continue;
          let u;
          try { u = JSON.parse(rawU); } catch { continue; }
          let changed = false;

          if (Array.isArray(u.exam_history)) {
            const nextHist = u.exam_history.filter(h => String(h.exam_id) !== examId);
            if (nextHist.length !== u.exam_history.length) { u.exam_history = nextHist; changed = true; }
          }
          if (Array.isArray(u.mistakes)) {
            const nextMistakes = u.mistakes.filter(m => {
              if (!m) return false;
              if (m.exam_id !== undefined && String(m.exam_id) === examId) return false;
              if (m.combo_id !== undefined && String(m.combo_id) === examId) return false;
              if (String(m.id || '').startsWith(mistakePrefix)) return false;
              return true;
            });
            if (nextMistakes.length !== u.mistakes.length) { u.mistakes = nextMistakes; changed = true; }
          }
          if (Array.isArray(u.unlocked_exams)) {
            const nextUnlocked = u.unlocked_exams.filter(x => String(x) !== examId);
            if (nextUnlocked.length !== u.unlocked_exams.length) { u.unlocked_exams = nextUnlocked; changed = true; }
          }
          if (Array.isArray(u.completed_exam_ids)) {
            const nextComp = u.completed_exam_ids.filter(x => String(x) !== examId);
            if (nextComp.length !== u.completed_exam_ids.length) { u.completed_exam_ids = nextComp; changed = true; }
          }
          if (u.best_exam_scores && typeof u.best_exam_scores === 'object' && Object.prototype.hasOwnProperty.call(u.best_exam_scores, examId)) {
            delete u.best_exam_scores[examId];
            changed = true;
          }

          if (changed) {
            cleanedUsers++;
            updates.push(env.TSA_KV.put(chunk[j].name, JSON.stringify(u)));
          }
        }
        if (updates.length) await Promise.all(updates);
      }
    } catch {}

    return json({ ok: true, cleaned_users: cleanedUsers, message: `Đã hủy bỏ Bí Cảnh và dọn sạch dữ liệu liên quan (${cleanedUsers} hồ sơ)!` });
  }

  if (action === 'create_exam') {
    if (!isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);
    const rawTitle = String(body.title || '').trim();
    if (!rawTitle) return json({ ok: false, reason: 'Thiếu tên đề thi!' }, 400);
    const code = body.code ? String(body.code).trim() : '';
    const title = appendCodeToTitle(rawTitle, code);
    const duration = Math.max(1, Number(body.duration) || 60);

    const indexRaw = await env.TSA_KV.get('index:exams');
    let exams = indexRaw ? JSON.parse(indexRaw) : [];
    let examId = code || ('tsa-' + Date.now());
    if (!body.overwrite && exams.some(e => String(e.id) === examId)) {
      examId = (code || 'tsa') + '-' + Date.now();
    }

    const newExam = {
      id: examId,
      title,
      code: code || body.code,
      type: body.type || 'math',
      duration,
      created_at: Date.now(),
      passages: Array.isArray(body.passages) ? body.passages : [],
      questions: Array.isArray(body.questions) ? body.questions : []
    };
    await env.TSA_KV.put('exam:' + newExam.id, JSON.stringify(newExam));
    exams = exams.filter(e => String(e.id) !== String(newExam.id));
    exams.unshift({
      id: newExam.id,
      title: newExam.title,
      code: newExam.code,
      type: newExam.type,
      question_count: newExam.questions.length,
      duration: newExam.duration,
      created_at: newExam.created_at
    });
    await env.TSA_KV.put('index:exams', JSON.stringify(exams));
    return json({ ok: true, id: newExam.id, message: 'Đã khắc đề thành công!' });
  }

  if (action === 'create_combo_exam') {
    if (!isAdmin(auth.user)) return json({ ok: false, reason: 'not-admin' }, 403);
    const rawTitle = String(body.title || '').trim();
    if (!rawTitle) return json({ ok: false, reason: 'Thiếu tên đề hoàn chỉnh!' }, 400);
    const code = body.code ? String(body.code).trim() : '';
    const title = appendCodeToTitle(rawTitle, code);
    const sectionIds = body.section_ids && typeof body.section_ids === 'object' ? body.section_ids : {};

    const SLOT_META = [
      { slot: 'math', label: 'Tư duy Toán học' },
      { slot: 'reading', label: 'Tư duy Đọc hiểu' },
      { slot: 'science', label: 'Tư duy Khoa học / Giải quyết vấn đề' }
    ];

    const sections = [];
    let totalQuestions = 0;
    let totalDuration = 0;

    for (const meta of SLOT_META) {
      const subId = String(sectionIds[meta.slot] || '').trim();
      if (!subId) continue;
      const subRaw = await env.TSA_KV.get('exam:' + subId);
      if (!subRaw) return json({ ok: false, reason: `Không tìm thấy đề thành phần cho mục "${meta.label}"!` }, 404);
      const subExam = JSON.parse(subRaw);
      if (subExam.type === 'full' || subExam.is_combo) {
        return json({ ok: false, reason: 'Không thể chọn một đề gộp khác làm đề thành phần!' }, 400);
      }
      const qCount = Array.isArray(subExam.questions) ? subExam.questions.length : (Number(subExam.question_count) || 0);
      const dur = Math.max(1, Number(subExam.duration) || 60);
      totalQuestions += qCount;
      totalDuration += dur;
      sections.push({
        slot: meta.slot,
        label: meta.label,
        exam_id: subExam.id,
        title: subExam.title,
        type: meta.slot,
        duration: dur,
        question_count: qCount
      });
    }

    if (sections.length < 2) {
      return json({ ok: false, reason: 'Đề hoàn chỉnh phải bao gồm ít nhất 2 phần TSA!' }, 400);
    }

    const indexRaw = await env.TSA_KV.get('index:exams');
    let exams = indexRaw ? JSON.parse(indexRaw) : [];
    let examId = code ? `${code}-FULL-${Date.now()}` : `tsa-full-${Date.now()}`;
    while (exams.some(e => String(e.id) === examId)) {
      examId = `${code || 'tsa'}-full-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    }

    const newCombo = {
      id: examId,
      title,
      code: code || '',
      type: 'full',
      is_combo: true,
      duration: totalDuration,
      question_count: totalQuestions,
      created_at: Date.now(),
      sections
    };

    await env.TSA_KV.put('exam:' + newCombo.id, JSON.stringify(newCombo));
    exams = exams.filter(e => String(e.id) !== String(newCombo.id));
    exams.unshift({
      id: newCombo.id,
      title: newCombo.title,
      code: newCombo.code,
      type: 'full',
      is_combo: true,
      question_count: totalQuestions,
      duration: totalDuration,
      created_at: newCombo.created_at,
      sections
    });
    await env.TSA_KV.put('index:exams', JSON.stringify(exams));
    return json({ ok: true, id: newCombo.id, message: `Đã gộp Đề Hoàn Chỉnh (${sections.length} phần • ${totalQuestions} câu • ${totalDuration} phút)!` });
  }

  if (action === 'grade_combo_section') {
    const comboId = String(body.combo_id || '');
    const slot = String(body.slot || '');
    const rawCombo = await env.TSA_KV.get('exam:' + comboId);
    if (!rawCombo) return json({ ok: false, reason: 'combo-not-found' }, 404);
    const combo = JSON.parse(rawCombo);
    const sec = (combo.sections || []).find(s => s.slot === slot);
    if (!sec) return json({ ok: false, reason: 'section-not-found' }, 404);

    const subRaw = await env.TSA_KV.get('exam:' + sec.exam_id);
    if (!subRaw) return json({ ok: false, reason: 'sub-exam-not-found' }, 404);
    const subExam = JSON.parse(subRaw);
    const { correctCount, totalCount } = gradeExamQuestions(subExam, body.answers || {});
    return json({ ok: true, slot, correct_count: correctCount, total_count: Math.max(1, totalCount) });
  }

  if (action === 'submit_combo_exam') {
    const comboId = String(body.combo_id || '');
    const rawCombo = await env.TSA_KV.get('exam:' + comboId);
    if (!rawCombo) return json({ ok: false, reason: 'combo-not-found' }, 404);
    const combo = JSON.parse(rawCombo);
    if (!Array.isArray(combo.sections) || combo.sections.length < 2) {
      return json({ ok: false, reason: 'invalid-combo' }, 400);
    }

    const sectionAnswers = (body.section_answers && typeof body.section_answers === 'object') ? body.section_answers : {};
    let totalCorrect = 0;
    let totalQuestions = 0;
    const allNewMistakes = [];
    const allResolvedIds = new Set();
    const allOutcomes = [];
    const flatAnswers = {};
    const sectionResults = [];

    for (const sec of combo.sections) {
      const subRaw = await env.TSA_KV.get('exam:' + sec.exam_id);
      if (!subRaw) continue;
      const subExam = JSON.parse(subRaw);
      const secAns = sectionAnswers[sec.slot] || {};
      const isZero = Array.isArray(secAns) || Object.prototype.hasOwnProperty.call(secAns, '0');
      (subExam.questions || []).forEach((q, idx) => {
        const origNum = q.question_number || q.id || (idx + 1);
        const uAns = secAns[origNum] !== undefined ? secAns[origNum]
                   : (q.id !== undefined && secAns[q.id] !== undefined) ? secAns[q.id]
                   : (isZero ? secAns[idx] : undefined);
        if (uAns !== undefined) flatAnswers[`${sec.slot}_${origNum}`] = uAns;
      });

      const res = gradeExamQuestions(subExam, secAns, {
        comboId: combo.id,
        titleOverride: `${combo.title} • ${sec.label}`
      });
      totalCorrect += res.correctCount;
      totalQuestions += res.totalCount;
      sectionResults.push({
        slot: sec.slot,
        label: sec.label,
        correct_count: res.correctCount,
        total_count: res.totalCount
      });
      allNewMistakes.push(...res.newMistakes);
      res.resolvedIds.forEach(id => allResolvedIds.add(id));
      res.questionOutcomes.forEach(o => allOutcomes.push({ ...o, qNum: `${o.qNum} (${sec.slot})` }));
    }

    const resultPayload = await applyExamRewardsAndSave({
      env,
      auth,
      examId: combo.id,
      examTitle: combo.title,
      examType: 'full',
      correctCount: totalCorrect,
      totalCount: Math.max(1, totalQuestions),
      answersToStore: flatAnswers,
      newMistakes: allNewMistakes,
      resolvedIds: allResolvedIds,
      questionOutcomes: allOutcomes,
      telemetry: body.telemetry || null,
      mode: body.mode || 'standard',
      extraHistoryFields: {
        is_combo: true,
        section_exam_ids: combo.sections.map(s => s.exam_id),
        section_results: sectionResults
      }
    });
    return json({ ...resultPayload, section_results: sectionResults });
  }

  if (action === 'submit_exam') {
    const raw = await env.TSA_KV.get('exam:' + body.exam_id);
    if (!raw) return json({ ok: false, reason: 'exam-not-found' }, 404);
    const exam = JSON.parse(raw);
    const answers = body.answers || {};
    const { correctCount, totalCount, newMistakes, resolvedIds, questionOutcomes } = gradeExamQuestions(exam, answers);
    const resultPayload = await applyExamRewardsAndSave({
      env,
      auth,
      examId: exam.id,
      examTitle: exam.title,
      examType: exam.type || 'math',
      correctCount,
      totalCount: Math.max(1, totalCount),
      answersToStore: answers,
      newMistakes,
      resolvedIds,
      questionOutcomes,
      telemetry: body.telemetry || null,
      mode: body.mode === 'practice' ? 'practice' : 'standard'
    });
    return json(resultPayload);
  }

  return json({ ok: false, reason: 'unknown-action' }, 400);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
}
