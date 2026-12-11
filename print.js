(function () {
  'use strict';

  const LS_KEY = 'tm_print_cfg_v1';
  const FS = { s: '10.5pt', m: '11.5pt', l: '12.5pt' };
  const TYPE_LABEL = { mcq: 'Trắc nghiệm', multi: 'Nhiều đáp án', tf: 'Đúng/Sai', drag: 'Kéo thả', short: 'Điền đáp số' };
  const HINT = {
    mcq: '<i>Trắc nghiệm</i> — chọn một đáp án.',
    multi: '<i>Nhiều đáp án</i> — đánh dấu tất cả đáp án đúng.',
    tf: '<i>Đúng/Sai</i> — tick từng mệnh đề.',
    short: '<i>Điền đáp số</i> — ghi kết quả lên đường kẻ.',
    drag: '<i>Kéo thả</i> — chọn thẻ trong ngân hàng thẻ để điền vào các chỗ trống đánh số.'
  };

  const cfg = Object.assign({ cols: 1, fs: 'm', ans: 'none', head: true }, readCfg());
  let rows = [];
  const sel = new Set();
  const flt = { kw: '', exam: '', type: '' };
  let pvItems = [];
  let renderToken = 0;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => (typeof escapeHtml === 'function'
    ? escapeHtml(String(s ?? ''))
    : String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));

  /* ---------------------------------------------------------------- cấu hình */
  function readCfg() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveCfg() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(cfg)); } catch (e) { /* bỏ qua */ }
  }

  /* ----------------------------------------------------------- tiện ích dữ liệu */
  function parseMaybeJson(v) {
    if (typeof v === 'string') {
      const t = v.trim();
      if (t.startsWith('[') || t.startsWith('{')) { try { return JSON.parse(t); } catch (e) { /* giữ nguyên */ } }
    }
    return v;
  }
  function getGold(m) {
    return parseMaybeJson(m.correct_answer_json !== undefined ? m.correct_answer_json
      : m.correct_answer !== undefined ? m.correct_answer : m.answer);
  }
  function getOpts(m) {
    try { if (typeof parseQuestionOptions === 'function') return parseQuestionOptions(m) || {}; } catch (e) { /* dùng bản dự phòng */ }
    let o = m.options_json;
    if (typeof o === 'string') { try { o = JSON.parse(o); } catch (e) { o = {}; } }
    o = o || {};
    return { choices: o.choices || [], statements: o.statements || [], draggables: o.draggables || [] };
  }
  function tmType(m) {
    const raw = String(m.question_type || m.type || 'mcq').toLowerCase().trim();
    const g = getGold(m);
    if (['multi_select', 'multiple_choice', 'multi', 'checkbox'].includes(raw)) return 'multi';
    if (raw === 'true_false' || raw === 'tf') return 'tf';
    if (raw === 'drag_drop' || raw === 'drag') return 'drag';
    if (['short_answer', 'short', 'fill'].includes(raw)) return 'short';
    const o = getOpts(m);
    if (raw === 'mcq' || !raw) {
      if (Array.isArray(g) && g.length >= 2) return 'multi';
      if (typeof g === 'string' && /^[A-H](\s*[,;]\s*[A-H])+$/i.test(g.trim())) return 'multi';
      if ((o.choices || []).length) return 'mcq';
      if ((o.statements || []).length) return 'tf';
      if ((o.draggables || []).length) return 'drag';
      return 'short';
    }
    return (o.choices || []).length ? 'mcq' : 'short';
  }
  function cleanTitle(t) {
    t = String(t || '').trim();
    try { if (typeof formatExamTitleWithCode === 'function') return formatExamTitleWithCode(t, '') || t; } catch (e) { /* bỏ qua */ }
    return t;
  }
  function stemOf(m) { return String(m.stem_latex ?? m.content ?? m.question ?? ''); }
  function figOf(m) { return m.figure_url || m.image || m.imageUrl || ''; }

  /* --------------------------------------------------------- xử lý công thức/HTML */
  const MATH_SPLIT = /(\$\$[\s\S]+?\$\$|\$[^$]+?\$)/g;

  // \frac -> \dfrac cho dễ đọc khi in; hệ phương trình (cases...) chuyển thành công thức khối.
  function mathPrep(s) {
    return String(s).split(MATH_SPLIT).map((p, i) => {
      if (i % 2 === 0) return p;
      const fix = (x) => x.replace(/\\frac(?![a-zA-Z])/g, '\\dfrac');
      if (p.startsWith('$$')) return '$$' + fix(p.slice(2, -2)) + '$$';
      const inner = fix(p.slice(1, -1));
      if (/\\begin\{(cases|aligned|array|matrix|pmatrix)\}/.test(inner)) return '$$' + inner + '$$';
      return '$' + inner + '$';
    }).join('');
  }
  function rich(s) {
    let t = String(s ?? '');
    try { if (typeof normalizeMathAndRichText === 'function') t = normalizeMathAndRichText(t); } catch (e) { /* giữ nguyên */ }
    return mathPrep(t);
  }
  function richInline(s) {
    // dùng cho phương án/đáp án: bỏ thẻ <p>/<br> thừa ở hai đầu
    return rich(s).replace(/^(\s*<br\s*\/?>)+|(<br\s*\/?>\s*)+$/gi, '');
  }
  function replaceBlanks(html) {
    let idx = 0;
    const blankNumber = (g1) => {
      idx += 1;
      if (g1) idx = Math.max(idx, Number(g1) || idx);
      return g1 || idx;
    };
    const blankHtml = (g1) => '<span class="tm-blank"><i>(' + blankNumber(g1) + ')</i></span>';
    const mathBlank = (g1) => '\\text{(' + blankNumber(g1) + ')}\\;\\underline{\\qquad\\qquad}';

    return html.split(MATH_SPLIT).map((seg, i) => {
      if (i % 2 === 1) {
        // Placeholder trong công thức được thay bằng LaTeX để không làm vỡ cấu trúc như \frac{...}{...}.
        return seg.replace(/\[BLANK(?:_(\d+))?\]/gi, (_m, g1) => mathBlank(g1));
      }
      return seg.split(/(<[^>]+>)/g).map((part) => {
        if (part.startsWith('<')) return part;
        return part.replace(/\[BLANK(?:_(\d+))?\]|\[_{3,}\]|_{3,}/gi, (_m, g1) => blankHtml(g1));
      }).join('');
    }).join('');
  }
  function bulletize(html) {
    if (!/(^|<br\s*\/?>)\s*-\s/i.test(html)) return html;
    const out = []; let list = [];
    const flush = () => { if (list.length) { out.push('<ul class="tm-ul">' + list.map((x) => '<li>' + x + '</li>').join('') + '</ul>'); list = []; } };
    html.split(/<br\s*\/?>/i).forEach((l) => {
      const t = l.trim();
      if (/^-\s+/.test(t)) list.push(t.replace(/^-\s+/, ''));
      else { flush(); if (t) out.push('<div>' + t + '</div>'); }
    });
    flush();
    return out.join('');
  }
  function visLen(c) {
    return String(c).replace(/<[^>]+>/g, '').replace(/\\[a-zA-Z]+|[$\{\}^_]/g, '').length;
  }
  function stripForSnippet(s) {
    return String(s).replace(/\\\(|\\\)/g, '$').replace(/<table[\s\S]*?<\/table>/gi, ' [bảng] ')
      .replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\[BLANK(?:_\d+)?\]/gi, '___').replace(/\s+/g, ' ').trim();
  }
  function snippet(m, n) {
    n = n || 110;
    let s = stripForSnippet(stemOf(m));
    if (s.length > n) {
      s = s.slice(0, n);
      if (((s.match(/\$/g) || []).length) % 2 === 1) s = s.slice(0, s.lastIndexOf('$'));
      s = s.trim() + '…';
    }
    return s;
  }

  /* ----------------------------------------------------------- danh sách chọn câu */
  function buildRows() {
    rows = (Array.isArray(window.mistakes) ? window.mistakes : (typeof mistakes !== 'undefined' ? mistakes : [])).map((m, i) => ({
      key: String(m.id ?? ('i' + i)),
      m,
      type: tmType(m),
      no: m.question_number ?? m.questionNumber ?? (i + 1),
      exam: cleanTitle(m.exam_title || m.examTitle || 'Trận Pháp TSA'),
      examId: String(m.exam_id ?? m.examId ?? ''),
      snip: snippet(m),
      hay: (cleanTitle(m.exam_title || '') + ' ' + stripForSnippet(stemOf(m))).toLowerCase()
    }));
  }
  function visibleRows() {
    const kw = flt.kw.trim().toLowerCase();
    return rows.filter((r) => (!flt.exam || r.exam === flt.exam) && (!flt.type || r.type === flt.type)
      && (!kw || r.hay.includes(kw) || String(r.no) === kw));
  }
  function fillExamFilter() {
    const counts = new Map();
    rows.forEach((r) => counts.set(r.exam, (counts.get(r.exam) || 0) + 1));
    const el = $('tm-f-exam');
    el.innerHTML = '<option value="">Tất cả đề</option>' +
      [...counts.entries()].map(([t, c]) => '<option value="' + esc(t) + '">' + esc(t) + ' (' + c + ')</option>').join('');
    el.value = flt.exam;
  }
  function renderList() {
    const vis = visibleRows();
    const el = $('tm-list');
    if (!vis.length) {
      el.innerHTML = '<div class="tm-empty">Không có câu nào phù hợp bộ lọc.</div>';
    } else {
      el.innerHTML = vis.map((r) =>
        '<label class="tm-row"><input type="checkbox" data-key="' + esc(r.key) + '"' + (sel.has(r.key) ? ' checked' : '') + '>' +
        '<div class="tm-row-main"><div class="tm-row-top"><b>Câu ' + esc(r.no) + '</b><span class="tm-row-exam">' + esc(r.exam) +
        '</span><span class="tm-badge">' + TYPE_LABEL[r.type] + '</span></div><div class="tm-row-snip">' + esc(r.snip) + '</div></div></label>').join('');
      try { if (typeof renderMath === 'function') renderMath(el); } catch (e) { /* bỏ qua */ }
    }
    updateCount();
  }
  function updateCount() {
    $('tm-count').textContent = 'Đã chọn ' + sel.size + '/' + rows.length + ' câu';
    $('tm-go').disabled = sel.size === 0;
  }

  function ensureModal() {
    let modal = $('tm-print-modal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'tm-print-modal';
    modal.className = 'tm-print-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'tm-modal-title');
    modal.innerHTML =
      '<div class="tm-print-modal-panel">' +
        '<div class="tm-modal-head">' +
          '<div><div class="tm-modal-eyebrow">ĐẠI ĐẠO CHI THƯỢNG</div><h2 id="tm-modal-title">In Phiếu Luyện Tâm Ma</h2>' +
          '<p>Chọn những câu muốn đưa vào phiếu luyện tập A4.</p></div>' +
          '<button type="button" class="tm-modal-close" data-tm="close-modal" aria-label="Đóng"><i class="fa-solid fa-xmark"></i></button>' +
        '</div>' +
        '<div class="tm-print-filters">' +
          '<label class="tm-filter-field tm-filter-search"><span>Tìm câu hỏi</span><input id="tm-f-kw" type="search" placeholder="Nội dung hoặc số câu..." autocomplete="off"></label>' +
          '<label class="tm-filter-field"><span>Đề thi</span><select id="tm-f-exam"><option value="">Tất cả đề</option></select></label>' +
          '<label class="tm-filter-field"><span>Dạng câu</span><select id="tm-f-type"><option value="">Tất cả dạng</option><option value="mcq">Trắc nghiệm</option><option value="multi">Nhiều đáp án</option><option value="tf">Đúng / Sai</option><option value="drag">Kéo thả</option><option value="short">Điền đáp số</option></select></label>' +
        '</div>' +
        '<div class="tm-selection-tools"><div class="tm-selection-count" id="tm-count">Đã chọn 0/0 câu</div>' +
          '<div class="tm-selection-actions"><button type="button" data-tm="sel-all">Chọn tất cả đang lọc</button><button type="button" data-tm="sel-none">Bỏ chọn đang lọc</button>' +
          '<span class="tm-random-wrap"><input id="tm-rand-n" type="number" min="1" max="100" value="20" aria-label="Số câu ngẫu nhiên"><button type="button" data-tm="sel-rand"><i class="fa-solid fa-shuffle"></i> Chọn ngẫu nhiên</button></span></div>' +
        '</div>' +
        '<div id="tm-list" class="tm-print-list"></div>' +
        '<div class="tm-modal-foot"><span>Thứ tự in giữ theo danh sách gốc. Có thể chỉnh bố cục ở bước xem trước.</span>' +
          '<div><button type="button" class="btn-dao btn-ghost text-xs" data-tm="close-modal">Đóng</button>' +
          '<button type="button" class="btn-dao btn-gold text-xs" id="tm-go" data-tm="preview"><i class="fa-solid fa-file-pdf"></i> Xem trước phiếu</button></div></div>' +
      '</div>';
    document.body.appendChild(modal);
    return modal;
  }

  function openModal() {
    ensureModal();
    const list = (typeof mistakes !== 'undefined' && Array.isArray(mistakes)) ? mistakes : [];
    if (!list.length) {
      if (typeof toast === 'function') toast('Chưa có Tâm Ma nào để in.', 'info');
      return;
    }
    buildRows();
    sel.clear();
    // đang tìm kiếm thì mặc định chỉ chọn các câu đang hiện, ngược lại chọn tất cả
    let shown = null;
    try {
      const activeSearch = (document.getElementById('tam-ma-search')?.value || '').trim();
      if (activeSearch && typeof filteredMistakes !== 'undefined' && Array.isArray(filteredMistakes)) {
        shown = new Set(filteredMistakes.map((x) => String(x.id)));
      }
    } catch (e) { /* bỏ qua */ }
    rows.forEach((r) => { if (!shown || shown.has(r.key)) sel.add(r.key); });
    flt.kw = ''; flt.exam = ''; flt.type = '';
    $('tm-f-kw').value = ''; $('tm-f-type').value = '';
    fillExamFilter();
    renderList();
    $('tm-print-modal').classList.add('active');
  }
  function showModal() { ensureModal().classList.add('active'); }
  function closeModal() { const modal = $('tm-print-modal'); if (modal) modal.classList.remove('active'); }

  /* ------------------------------------------------------------------ ngữ liệu */
  function examCache() { return (typeof _examCache !== 'undefined' && _examCache) ? _examCache : (window.__tmExamCache = window.__tmExamCache || new Map()); }
  async function ensurePassages(items) {
    const need = new Set();
    items.forEach((it) => {
      const pid = it.m.passage_id ?? it.m.passageId; const eid = it.m.exam_id ?? it.m.examId;
      if (eid && pid !== null && pid !== undefined && pid !== '') need.add(String(eid));
    });
    const cache = examCache();
    await Promise.all([...need].map(async (eid) => {
      if (cache.has(eid)) return;
      try {
        const res = await api('/api/exams?action=review&id=' + encodeURIComponent(eid), {}, { method: 'GET' });
        if (res && res.ok && res.exam) cache.set(eid, res.exam);
      } catch (e) { /* ngữ liệu sẽ báo thiếu */ }
    }));
  }
  function getPassage(eid, pid) {
    const exam = examCache().get(String(eid));
    if (!exam) return null;
    return (exam.passages || []).find((x) => String(x.id ?? x.passage_id) === String(pid)) || null;
  }
  function groupItems(items) {
    const out = []; const idx = new Map();
    items.forEach((it) => {
      const pid = it.m.passage_id ?? it.m.passageId; const eid = it.m.exam_id ?? it.m.examId;
      const has = eid && pid !== null && pid !== undefined && pid !== '';
      if (!has) { out.push({ eid: null, list: [it] }); return; }
      const k = eid + '|' + pid;
      if (idx.has(k)) idx.get(k).list.push(it);
      else { const g = { eid: String(eid), pid, list: [it] }; idx.set(k, g); out.push(g); }
    });
    return out;
  }
  function passageHtml(g) {
    const p = getPassage(g.eid, g.pid);
    if (!p) return '<div class="tm-passage tm-passage-miss">Các câu dưới đây thuộc một ngữ liệu chưa tải được (xem lại trên web).</div>';
    let body = '';
    try { body = typeof renderPassageRichHtml === 'function' ? renderPassageRichHtml(p) : rich(p.content || p.text || ''); } catch (e) { body = rich(p.content || ''); }
    body = mathPrep(body).replace(/loading="lazy"/gi, 'loading="eager"');
    return '<div class="tm-passage"><div class="tm-passage-t">' + esc(p.title || 'Ngữ liệu') + '</div>' + body + '</div>';
  }

  /* ----------------------------------------------------------- dựng từng câu hỏi */
  function blankCount(g) {
    if (g && typeof g === 'object' && !Array.isArray(g)) return Math.max(1, Object.keys(g).length);
    if (Array.isArray(g)) return Math.max(1, g.length);
    if (typeof g === 'string' && g.includes(';')) return g.split(';').length;
    return 1;
  }
  function sortedKeys(o) {
    return Object.keys(o).sort((a, b) => (parseInt(a.replace(/\D/g, ''), 10) || 0) - (parseInt(b.replace(/\D/g, ''), 10) || 0));
  }
  function letterOf(i) { return String.fromCharCode(65 + i); }

  function questionHtml(it, no) {
    const m = it.m; const type = it.type; const o = getOpts(m);
    const hasTable = /<table/i.test(stemOf(m));
    let stem = bulletize(replaceBlanks(rich(stemOf(m))));
    const fig = figOf(m);
    const figHtml = fig ? '<div class="tm-fig"><img src="' + esc(fig) + '" alt="" loading="eager"></div>' : '';
    let body = '';

    if (type === 'mcq' || type === 'multi') {
      const raw = (o.choices || []).map((c) => String(c).replace(/^\s*[A-Z][.:)]\s*/i, ''));
      if (raw.length) {
        const mx = Math.max.apply(null, raw.map(visLen));
        const narrow = cfg.cols === 2;
        const c4 = narrow ? 5 : 16; const c2 = narrow ? 20 : 38;
        const cols = mx <= c4 ? 4 : (mx <= c2 ? 2 : 1);
        body = '<div class="tm-opts tm-c' + cols + '">' + raw.map((c, i) =>
          '<div class="tm-opt">' + (type === 'multi' ? '<span class="tm-box"></span>' : '') +
          '<b class="tm-opt-l">' + letterOf(i) + '.</b><div>' + richInline(c) + '</div></div>').join('') + '</div>';
      }
      if (type === 'multi') stem += ' <span class="tm-multi-note">(Chọn tất cả đáp án đúng)</span>';
    } else if (type === 'tf') {
      const st = (o.statements && o.statements.length) ? o.statements : (o.choices || []);
      body = '<table class="tm-tf"><thead><tr><th>Mệnh đề</th><th class="c">Đúng</th><th class="c">Sai</th></tr></thead><tbody>' +
        st.map((s, i) => {
          const hasLabel = /^\s*[a-h][).]\s/i.test(String(s));
          let t = richInline(s);
          t = hasLabel ? t.replace(/^\s*([a-h]\))/i, '<b>$1</b>') : '<b>' + String.fromCharCode(97 + i) + ')</b> ' + t;
          return '<tr><td>' + t + '</td><td class="c"><span class="tm-box"></span></td><td class="c"><span class="tm-box"></span></td></tr>';
        }).join('') + '</tbody></table>';
    } else if (type === 'drag') {
      const ds = o.draggables || [];
      if (ds.length) {
        body = '<div class="tm-bank"><div class="tm-bank-t">NGÂN HÀNG THẺ (chọn thẻ điền vào các chỗ trống)</div>' +
          ds.map((d) => '<span class="tm-chip">' + richInline(d) + '</span>').join('') + '</div>';
      }
    } else {
      if (!/class="tm-blank"/.test(stem)) {
        const n = blankCount(getGold(m));
        body = '<div class="tm-short"><b>Đáp số:</b> ' + (n === 1
          ? '<span class="tm-line" style="min-width:4.6cm"></span>'
          : Array.from({ length: n }, (_, i) => '<span class="tm-line-lab"><i>(' + (i + 1) + ')</i><span class="tm-line"></span></span>').join('')) + '</div>';
      }
    }

    const src = esc(cleanTitle(m.exam_title || '')) + ' · câu ' + esc(m.question_number ?? '');
    return '<section class="tm-q' + ((hasTable || type === 'tf') ? ' tm-span' : '') + '"><div class="tm-q-head"><span class="tm-q-no">Câu ' + no +
      '</span><span class="tm-q-src">' + src + '</span></div><div class="tm-stem">' + stem + '</div>' + figHtml + body + '</section>';
  }

  /* ------------------------------------------------------------------- đáp án */
  function tfWord(v) {
    const s = String(v).trim().toUpperCase();
    return (v === true || ['ĐÚNG', 'DUNG', 'TRUE', 'T', 'Đ', 'D', '1'].includes(s)) ? 'Đúng' : 'Sai';
  }
  function toLetters(g) {
    let arr = Array.isArray(g) ? g : String(g ?? '').split(/[,;\s]+/);
    arr = arr.map((x) => (typeof x === 'number' ? letterOf(x) : String(x).trim().toUpperCase().charAt(0))).filter((x) => /[A-Z]/.test(x));
    return [...new Set(arr)].sort().join(', ');
  }
  function answerHtml(it) {
    const m = it.m; const g = getGold(m);
    if (g === undefined || g === null || g === '') return '—';
    switch (it.type) {
      case 'mcq': {
        const mm = String(g).trim().toUpperCase().match(/^[A-Z]/);
        return mm ? mm[0] : esc(g);
      }
      case 'multi': return esc(toLetters(g) || String(g));
      case 'tf': {
        const arr = Array.isArray(g) ? g : (typeof g === 'object' ? sortedKeys(g).map((k) => g[k]) : [g]);
        return arr.map((v, i) => '<b>' + String.fromCharCode(97 + i) + ')</b> ' + tfWord(v)).join(' &nbsp; ');
      }
      case 'drag': {
        if (g && typeof g === 'object' && !Array.isArray(g)) {
          return sortedKeys(g).map((k) => '<b>(' + (parseInt(k.replace(/\D/g, ''), 10) || k) + ')</b> ' + richInline(g[k])).join(' &nbsp; ');
        }
        return richInline(Array.isArray(g) ? g.join('; ') : g);
      }
      default: {
        let v = g;
        if (v && typeof v === 'object' && !Array.isArray(v)) v = sortedKeys(v).map((k) => v[k]).join('; ');
        else if (Array.isArray(v)) v = v.join('; ');
        return richInline(String(v));
      }
    }
  }
  function solutionHtml(m) {
    const raw = m.explanation || m.solution_latex || '';
    if (!String(raw).trim()) return '<span class="tm-sol-none">Chưa có lời giải.</span>';
    return bulletize(rich(raw)).replace(/BLANK_(\d+)/g, 'Ô $1');
  }

  /* ------------------------------------------------------------ dựng cả tờ phiếu */
  function buildSheet(items) {
    const groups = groupItems(items);
    const flat = [];
    let qHtml = '';
    let n = 0;
    groups.forEach((g) => {
      if (g.eid) qHtml += passageHtml(g);
      g.list.forEach((it) => { n += 1; flat.push({ it, no: n }); qHtml += questionHtml(it, n); });
    });

    const types = new Set(flat.map((x) => x.it.type));
    const hints = ['mcq', 'multi', 'tf', 'short', 'drag'].filter((t) => types.has(t)).map((t) => HINT[t]).join(' ');
    const titles = [...new Set(flat.map((x) => cleanTitle(x.it.m.exam_title || '')))].filter(Boolean);
    const srcTxt = titles.slice(0, 3).map(esc).join('; ') + (titles.length > 3 ? ' và ' + (titles.length - 3) + ' đề khác' : '');

    let html = '<div class="tm-sheet tm-cols-' + cfg.cols + '" style="--tm-fs:' + FS[cfg.fs] + '"><div class="tm-main">' +
      '<div class="tm-title">PHIẾU LUYỆN TÂM MA</div><div class="tm-subtitle">Tổng hợp các câu đã làm sai · Đại Đạo Chi Thượng</div><div class="tm-rule"></div>' +
      (cfg.head ? '<div class="tm-fields"><span class="tm-f1">Họ và tên: <i class="tm-fill"></i></span><span>Lớp: <i class="tm-fill" style="min-width:2cm"></i></span>' +
        '<span>Ngày: <i class="tm-fill" style="min-width:2.6cm"></i></span><span>Điểm: <i class="tm-fill" style="min-width:1.6cm"></i></span></div>' : '') +
      '<div class="tm-info"><b>Nguồn:</b> ' + srcTxt + ' &nbsp;·&nbsp; <b>Số câu:</b> ' + flat.length +
      '<br><b>Hướng dẫn:</b> ' + hints + '</div><div class="tm-qs">' + qHtml + '</div></div>';

    if (cfg.ans !== 'none') {
      html += '<div class="tm-ans"><div class="tm-ans-title">ĐÁP ÁN' + (cfg.ans === 'full' ? ' &amp; CHÂN GIẢI' : '') + '</div>' +
        '<div class="tm-h">Bảng đáp án nhanh</div><table class="tm-key"><thead><tr><th class="n">Câu</th><th class="s">Nguồn</th><th>Đáp án</th></tr></thead><tbody>' +
        flat.map((x) => '<tr><td class="n">' + x.no + '</td><td class="s">' + esc(cleanTitle(x.it.m.exam_title || '')) + ' · câu ' + esc(x.it.m.question_number ?? '') +
          '</td><td>' + answerHtml(x.it) + '</td></tr>').join('') + '</tbody></table>';
      if (cfg.ans === 'full') {
        html += '<div class="tm-h" style="margin-top:12px">Chân giải chi tiết</div>' +
          flat.map((x) => '<div class="tm-sol"><div class="tm-sol-h">Câu ' + x.no + '.</div>' + solutionHtml(x.it.m) + '</div>').join('');
      }
      html += '</div>';
    }
    return html + '</div>';
  }

  /* ---------------------------------------------------------- màn xem trước + in */
  function waitImages(root, ms) {
    const imgs = [...root.querySelectorAll('img')].filter((i) => !i.complete);
    if (!imgs.length) return Promise.resolve();
    return Promise.race([
      Promise.all(imgs.map((i) => new Promise((r) => { i.addEventListener('load', r, { once: true }); i.addEventListener('error', r, { once: true }); }))),
      new Promise((r) => setTimeout(r, ms || 7000))
    ]);
  }
  function ensureOverlay() {
    let ov = $('tm-print-overlay');
    if (ov) return ov;
    ov = document.createElement('div');
    ov.id = 'tm-print-overlay';
    ov.innerHTML =
      '<div class="tm-pv-bar">' +
        '<div class="tm-pv-title"><i class="fa-solid fa-print"></i> Xem trước phiếu <small id="tm-pv-pages"></small></div>' +
        '<div class="tm-pv-ctrls">' +
          '<label class="tm-lbl">Cột <span class="tm-seg" data-k="cols"><button type="button" data-v="1">1</button><button type="button" data-v="2">2</button></span></label>' +
          '<label class="tm-lbl">Cỡ chữ <span class="tm-seg" data-k="fs"><button type="button" data-v="s">A−</button><button type="button" data-v="m">A</button><button type="button" data-v="l">A+</button></span></label>' +
          '<label class="tm-lbl">Kèm <select id="tm-pv-ans"><option value="none">Chỉ đề (bản làm bài)</option><option value="key">Đề + đáp án cuối phiếu</option><option value="full">Đề + đáp án + chân giải</option></select></label>' +
          '<label class="tm-lbl"><input type="checkbox" id="tm-pv-head"> Dòng Họ tên / Lớp / Ngày</label>' +
        '</div>' +
        '<div class="tm-pv-actions">' +
          '<button type="button" class="btn-dao btn-ghost text-xs" data-tm="back"><i class="fa-solid fa-arrow-left"></i> Chọn lại câu</button>' +
          '<button type="button" class="btn-dao btn-gold text-xs" data-tm="print"><i class="fa-solid fa-print"></i> In / Lưu PDF</button>' +
          '<button type="button" class="btn-dao btn-ghost text-xs" data-tm="close-pv"><i class="fa-solid fa-xmark"></i> Đóng</button>' +
        '</div>' +
      '</div>' +
      '<div class="tm-pv-scroll"><div class="tm-paper" id="tm-paper"></div></div>' +
      '<div class="tm-pv-tip">Trong hộp thoại in: chọn <b>Lưu dưới dạng PDF</b> (hoặc máy in), khổ <b>A4</b>, lề <b>Mặc định</b>. Nên tắt “Đầu trang và chân trang” và bật “Đồ họa nền” nếu có.</div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const seg = b.closest('.tm-seg');
      if (seg) {
        const k = seg.dataset.k; const v = b.dataset.v;
        cfg[k] = (k === 'cols') ? Number(v) : v;
        saveCfg(); syncControls(); renderSheet();
        return;
      }
      const act = b.dataset.tm;
      if (act === 'print') window.print();
      else if (act === 'close-pv') closePreview();
      else if (act === 'back') { closePreview(); showModal(); }
    });
    $('tm-pv-ans').addEventListener('change', (e) => { cfg.ans = e.target.value; saveCfg(); renderSheet(); });
    $('tm-pv-head').addEventListener('change', (e) => { cfg.head = e.target.checked; saveCfg(); renderSheet(); });
    return ov;
  }
  function syncControls() {
    const ov = $('tm-print-overlay'); if (!ov) return;
    ov.querySelectorAll('.tm-seg').forEach((seg) => {
      const cur = String(cfg[seg.dataset.k]);
      seg.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === cur));
    });
    $('tm-pv-ans').value = cfg.ans;
    $('tm-pv-head').checked = !!cfg.head;
  }
  async function renderSheet() {
    const paper = $('tm-paper'); if (!paper) return;
    const token = ++renderToken;
    paper.style.zoom = '1';
    paper.innerHTML = buildSheet(pvItems);
    try { if (typeof renderMath === 'function') renderMath(paper); } catch (e) { /* bỏ qua */ }
    await waitImages(paper, 7000);
    if (token !== renderToken) return;
    // ước lượng số trang A4 (vùng chữ cao 267mm ≈ 1009px)
    const H = 267 * 3.7795;
    const main = paper.querySelector('.tm-main'); const ans = paper.querySelector('.tm-ans');
    const pages = Math.max(1, Math.ceil(main.scrollHeight / H)) + (ans ? Math.max(1, Math.ceil(ans.scrollHeight / H)) : 0);
    $('tm-pv-pages').textContent = '· ' + pvItems.length + ' câu · ≈ ' + pages + ' trang A4';
    fitZoom();
  }
  function fitZoom() {
    const paper = $('tm-paper'); if (!paper) return;
    const avail = window.innerWidth - 20;
    const need = 210 * 3.7795;
    paper.style.zoom = avail < need ? String(Math.max(0.35, avail / need)) : '1';
  }
  async function openPreview() {
    pvItems = rows.filter((r) => sel.has(r.key));
    if (!pvItems.length) return;
    closeModal();
    const ov = ensureOverlay();
    syncControls();
    $('tm-paper').innerHTML = '<div class="tm-loading">Đang chuẩn bị phiếu…</div>';
    $('tm-pv-pages').textContent = '';
    ov.classList.add('active');
    document.body.classList.add('tm-printing');
    await ensurePassages(pvItems);
    await renderSheet();
  }
  function closePreview() {
    const ov = $('tm-print-overlay'); if (!ov) return;
    renderToken += 1;
    ov.classList.remove('active');
    document.body.classList.remove('tm-printing');
    $('tm-paper').innerHTML = '';
  }

  /* ------------------------------------------------------------- gắn sự kiện */
  function bind() {
    const modal = ensureModal();
    modal.addEventListener('click', (e) => {
      if (e.target === modal) { closeModal(); return; }
      const b = e.target.closest('[data-tm]'); if (!b) return;
      const act = b.dataset.tm;
      if (act === 'close-modal') closeModal();
      else if (act === 'preview') openPreview();
      else if (act === 'sel-all') { visibleRows().forEach((r) => sel.add(r.key)); renderList(); }
      else if (act === 'sel-none') { visibleRows().forEach((r) => sel.delete(r.key)); renderList(); }
      else if (act === 'sel-rand') {
        const vis = visibleRows().slice();
        for (let i = vis.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [vis[i], vis[j]] = [vis[j], vis[i]]; }
        const n = Math.max(1, Math.min(vis.length, parseInt($('tm-rand-n').value, 10) || 1));
        sel.clear(); vis.slice(0, n).forEach((r) => sel.add(r.key));
        renderList();
      }
    });
    $('tm-list').addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-key]'); if (!cb) return;
      if (cb.checked) sel.add(cb.dataset.key); else sel.delete(cb.dataset.key);
      updateCount();
    });
    $('tm-f-kw').addEventListener('input', (e) => { flt.kw = e.target.value; renderList(); });
    $('tm-f-exam').addEventListener('change', (e) => { flt.exam = e.target.value; renderList(); });
    $('tm-f-type').addEventListener('change', (e) => { flt.type = e.target.value; renderList(); });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const ov = $('tm-print-overlay');
      if (ov && ov.classList.contains('active')) closePreview();
      else if (modal.classList.contains('active')) closeModal();
    });
    window.addEventListener('resize', fitZoom);
  }

  window.openTamMaPrint = openModal;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind); else bind();
})();
