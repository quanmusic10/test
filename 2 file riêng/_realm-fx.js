// file: _realm-fx.js
// =============================================================================
//  HIỆU ỨNG ĐỘT PHÁ RIÊNG TỪNG CẢNH GIỚI — dựa theo hệ thống tu luyện Mục Thần Ký
//  Thần Tàng (Linh Thai → Thần Kiều): mỗi cảnh là "phá bích" một bức vách phong ấn.
//  Thiên Cung (Chân Thần → Đế Tọa): Nam Thiên Môn, Dao Trì, Trảm Thần Đài, Ngọc Kinh,
//  Lăng Tiêu, Đế Tọa… rồi Đạo Thụ / Đạo Hoa / Đạo Quả.
//
//  File tự đóng gói (CSS + canvas + âm thanh). _app.js nạp lười khi có đột phá.
//  API:  DaoRealmFX.play({ level, name, oldName, icon })  -> true nếu có hiệu ứng riêng
//        DaoRealmFX.stop()                                 -> dọn sạch
// =============================================================================
(function () {
  'use strict';
  if (typeof window !== 'undefined' && window.DaoRealmFX) return;

  /* ------------------------------ tiện ích ------------------------------ */
  const TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const eOut = t => 1 - Math.pow(1 - t, 3);
  const eIn = t => t * t * t;
  const eInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const eBack = t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
  const pulse = (t, hz) => 0.5 + 0.5 * Math.sin(t * TAU * hz);

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hexToRgb(hex) {
    let h = String(hex).replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  const rgba = (hex, a) => { const c = hexToRgb(hex); return `rgba(${c[0]},${c[1]},${c[2]},${clamp(a)})`; };

  function makeCanvas(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }

  // Sprite phát sáng dựng sẵn -> vẽ cực nhẹ bằng drawImage thay vì gradient mỗi khung
  const _sprites = new Map();
  function sprite(color) {
    let s = _sprites.get(color);
    if (s) return s;
    const S = 128;
    const c = makeCanvas(S, S);
    const g = c.getContext('2d');
    const [r, gg, b] = hexToRgb(color);
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.16, `rgba(${r},${gg},${b},0.92)`);
    gr.addColorStop(0.5, `rgba(${r},${gg},${b},0.24)`);
    gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    _sprites.set(color, c);
    return c;
  }
  // Sprite mềm (không lõi trắng) — dùng cho khói / sương / mây
  const _soft = new Map();
  function softSprite(color) {
    let s = _soft.get(color);
    if (s) return s;
    const S = 128;
    const c = makeCanvas(S, S);
    const g = c.getContext('2d');
    const [r, gg, b] = hexToRgb(color);
    const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
    gr.addColorStop(0, `rgba(${r},${gg},${b},0.55)`);
    gr.addColorStop(0.55, `rgba(${r},${gg},${b},0.18)`);
    gr.addColorStop(1, `rgba(${r},${gg},${b},0)`);
    g.fillStyle = gr;
    g.fillRect(0, 0, S, S);
    _soft.set(color, c);
    return c;
  }

  function glow(ctx, x, y, r, color, a) {
    if (a === undefined) a = 1;
    if (a <= 0.004 || r <= 0) return;
    const pa = ctx.globalAlpha;
    ctx.globalAlpha = pa * clamp(a);
    ctx.drawImage(sprite(color), x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = pa;
  }
  function mist(ctx, x, y, rx, ry, color, a) {
    if (a <= 0.004) return;
    const pa = ctx.globalAlpha;
    ctx.globalAlpha = pa * clamp(a);
    ctx.drawImage(softSprite(color), x - rx, y - ry, rx * 2, ry * 2);
    ctx.globalAlpha = pa;
  }

  function strokeCircle(ctx, x, y, r, color, lw, a) {
    if (a <= 0.004 || r <= 0) return;
    ctx.save();
    ctx.globalAlpha *= clamp(a);
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function strokeEllipse(ctx, x, y, rx, ry, color, lw, a) {
    if (a <= 0.004 || rx <= 0 || ry <= 0) return;
    ctx.save();
    ctx.globalAlpha *= clamp(a);
    ctx.strokeStyle = color; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function line(ctx, x1, y1, x2, y2, color, lw, a) {
    if (a <= 0.004) return;
    ctx.save();
    ctx.globalAlpha *= clamp(a);
    ctx.strokeStyle = color; ctx.lineWidth = lw; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.restore();
  }
  function glyph(ctx, ch, x, y, size, color, a, weight) {
    if (a <= 0.004) return;
    ctx.save();
    ctx.globalAlpha *= clamp(a);
    ctx.fillStyle = color;
    ctx.font = `${weight || 700} ${size}px "Noto Serif SC","Songti SC","STSong","SimSun","Noto Serif CJK SC",serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(ch, x, y);
    ctx.restore();
  }

  // Bóng người ngồi thiền (dùng cho Nguyên Thần / Thiên Nhân…). s = tỉ lệ; (x,y) = ngực.
  function seated(ctx, x, y, s, color, a) {
    if (a <= 0.004 || s <= 0) return;
    ctx.save();
    ctx.translate(x, y); ctx.scale(s, s);
    ctx.globalAlpha *= clamp(a);
    const g = ctx.createLinearGradient(0, -1.5, 0, 1.15);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, color);
    g.addColorStop(1, rgba(color, 0.15));
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, -1.12, 0.32, 0, TAU); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.66, 0.1);
    ctx.bezierCurveTo(-0.7, -0.52, -0.42, -0.78, 0, -0.78);
    ctx.bezierCurveTo(0.42, -0.78, 0.7, -0.52, 0.66, 0.1);
    ctx.lineTo(0.44, 0.52); ctx.lineTo(-0.44, 0.52); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-1.2, 0.92);
    ctx.bezierCurveTo(-1.2, 0.46, -0.62, 0.4, 0, 0.46);
    ctx.bezierCurveTo(0.62, 0.4, 1.2, 0.46, 1.2, 0.92);
    ctx.bezierCurveTo(0.72, 1.12, -0.72, 1.12, -1.2, 0.92);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  const SCENES = {};   // level -> { init(E, rand), draw(ctx, E, S) }

  /* =========================================================================
   *  2 · LINH THAI — Phá Linh Thai Bích
   *  Linh Thai khởi linh tính, mở thiên địa trong thân: cao là thiên, trầm là địa,
   *  Linh Thai đứng giữa làm trung tâm khai thiên lập địa, dưới chân là Linh Đài.
   * ========================================================================= */
  SCENES[2] = {
    init(E, rand) {
      const cracks = [];
      for (let i = 0; i < 18; i++) {
        let a = (i / 18) * TAU + (rand() - 0.5) * 0.25, r = 0.02;
        const pts = [[Math.cos(a) * r, Math.sin(a) * r]];
        const n = 7 + Math.floor(rand() * 4);
        for (let k = 0; k < n; k++) { r = Math.min(0.55, r + 0.05 + rand() * 0.045); a += (rand() - 0.5) * 0.3; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
        cracks.push({ pts, delay: rand() * 0.1 });
      }
      const shards = [];
      for (let i = 0; i < 28; i++) {
        shards.push({ a: (i / 28) * TAU + (rand() - 0.5) * 0.2, sp: 0.4 + rand() * 0.9, rot: (rand() - 0.5) * 7, sz: 0.045 + rand() * 0.07, r0: 0.5 + rand() * 0.07 });
      }
      const light = [], heavy = [];
      for (let i = 0; i < 90; i++) light.push({ x: rand() * 2 - 1, h: rand(), v: 0.05 + rand() * 0.11, s: 0.8 + rand() * 2, ph: rand() * TAU });
      for (let i = 0; i < 60; i++) heavy.push({ x: rand() * 2 - 1, h: rand(), v: 0.03 + rand() * 0.05, s: 1.6 + rand() * 3, ph: rand() * TAU });
      return { cracks, shards, light, heavy };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p, IN } = E;
      const BREAK = 0.38;
      const ey = cy, hy = cy + R * 0.32;               // embryo, Linh Đài (chân trời)
      const tb = Math.max(0, t - BREAK * IN);          // giây kể từ lúc phá bích
      const hb = Math.pow(Math.max(0, Math.sin(t * TAU * 1.25)), 5);
      ctx.globalCompositeOperation = 'lighter';

      // --- trước khi phá: hạt giống Linh Thai đập như nhịp tim, vỏ bích rạn nứt
      if (p < BREAK + 0.02) {
        const live = 1 - seg(p, BREAK, BREAK + 0.02);
        const shellR = R * 0.56;
        mist(ctx, cx, ey, shellR * 1.3, shellR * 1.3, '#0ea5e9', 0.25 * live);
        strokeCircle(ctx, cx, ey, shellR, '#94a3b8', 2.4, 0.55 * live);
        strokeCircle(ctx, cx, ey, shellR * 0.985, '#38bdf8', 1, 0.3 * live);
        const cp = seg(p, 0.03, BREAK - 0.01);
        ctx.lineCap = 'round';
        for (const c of S.cracks) {
          const q = clamp((cp - c.delay) / (1 - c.delay)) * (c.pts.length - 1);
          if (q <= 0) continue;
          ctx.beginPath();
          ctx.moveTo(cx + c.pts[0][0] * R, ey + c.pts[0][1] * R);
          const full = Math.floor(q);
          for (let k = 1; k <= full; k++) ctx.lineTo(cx + c.pts[k][0] * R, ey + c.pts[k][1] * R);
          let tipx = cx + c.pts[full][0] * R, tipy = ey + c.pts[full][1] * R;
          if (full < c.pts.length - 1) {
            const f = q - full, nx = c.pts[full + 1];
            tipx = cx + lerp(c.pts[full][0], nx[0], f) * R; tipy = ey + lerp(c.pts[full][1], nx[1], f) * R;
            ctx.lineTo(tipx, tipy);
          }
          ctx.strokeStyle = rgba('#7dd3fc', 0.85 * live); ctx.lineWidth = 1.3; ctx.stroke();
          glow(ctx, tipx, tipy, R * 0.035, '#bae6fd', 0.8 * live);
        }
        const seedR = R * (0.035 + 0.014 * hb + 0.05 * cp);
        glow(ctx, cx, ey, seedR * 4.2, '#38bdf8', (0.45 + 0.35 * hb) * live);
        glow(ctx, cx, ey, seedR * 1.6, '#ffffff', 0.9 * live);
        // vòng nhịp tim lan ra
        strokeCircle(ctx, cx, ey, R * (0.06 + 0.4 * ((t * 1.25) % 1)), '#7dd3fc', 1.4, 0.35 * (1 - ((t * 1.25) % 1)) * live);
      }

      // --- khoảnh khắc phá bích: mảnh vỡ + sóng xung kích
      if (tb > 0) {
        glow(ctx, cx, ey, R * (0.4 + tb * 2.8), '#ffffff', 0.9 * (1 - seg(tb, 0, 0.75)));
        strokeCircle(ctx, cx, ey, R * (0.4 + tb * 1.9), '#bae6fd', 3, 0.7 * (1 - seg(tb, 0, 1.3)));
        strokeCircle(ctx, cx, ey, R * (0.3 + tb * 1.2), '#38bdf8', 2, 0.6 * (1 - seg(tb, 0, 1.0)));
        for (const s of S.shards) {
          const al = 1 - seg(tb, 0.1, 1.5);
          if (al <= 0) continue;
          const d = R * (s.r0 + s.sp * tb * 0.95);
          const x = cx + Math.cos(s.a) * d, y = ey + Math.sin(s.a) * d + R * 0.12 * tb * tb;
          const sz = R * s.sz, rot = s.rot * tb + s.a;
          ctx.beginPath();
          ctx.moveTo(x + Math.cos(rot) * sz * 1.5, y + Math.sin(rot) * sz * 1.5);
          ctx.lineTo(x + Math.cos(rot + 2.3) * sz, y + Math.sin(rot + 2.3) * sz);
          ctx.lineTo(x + Math.cos(rot - 2.5) * sz, y + Math.sin(rot - 2.5) * sz);
          ctx.closePath();
          ctx.fillStyle = rgba('#7dd3fc', 0.28 * al); ctx.fill();
          ctx.strokeStyle = rgba('#e0f2fe', 0.8 * al); ctx.lineWidth = 1; ctx.stroke();
        }
      }

      // --- sau phá bích: thiên địa phân định (nhẹ bay lên, nặng chìm xuống)
      const sep = eOut(seg(p, BREAK + 0.03, 0.86));
      if (sep > 0) {
        for (const m of S.light) {
          const f = (m.h + t * m.v) % 1;
          const yUp = lerp(hy, cy - R * 1.05, f);
          const y = lerp(ey, yUp, sep);
          const x = cx + (m.x * R * 0.95 + Math.sin(t * 1.2 + m.ph) * 7) * lerp(0.25, 1, sep);
          glow(ctx, x, y, m.s * 4.2, '#bae6fd', sep * Math.sin(f * Math.PI) * 0.85);
        }
        for (const m of S.heavy) {
          const f = (m.h + t * m.v) % 1;
          const yDn = lerp(hy, cy + R * 1.05, f);
          const y = lerp(ey, yDn, sep);
          const x = cx + (m.x * R * 0.9 + Math.sin(t * 0.8 + m.ph) * 5) * lerp(0.25, 1, sep);
          glow(ctx, x, y, m.s * 5.5, '#0369a1', sep * Math.sin(f * Math.PI) * 0.6);
        }
        // Linh Đài
        const lp = seg(p, BREAK + 0.06, 0.7);
        mist(ctx, cx, hy, R * 0.85, R * 0.24, '#38bdf8', 0.55 * lp);
        [0.64, 0.47, 0.31].forEach((k, i) => {
          strokeEllipse(ctx, cx, hy, R * k * eOut(lp), R * k * 0.26 * eOut(lp), '#7dd3fc', 1.6 - i * 0.2, (0.75 - i * 0.12) * lp);
        });
        // cột sáng nối Linh Thai xuống Linh Đài
        const colA = 0.35 * lp;
        const gr = ctx.createLinearGradient(0, ey, 0, hy);
        gr.addColorStop(0, rgba('#7dd3fc', colA)); gr.addColorStop(1, rgba('#7dd3fc', 0));
        ctx.fillStyle = gr; ctx.fillRect(cx - R * 0.05, ey, R * 0.1, hy - ey);
        // phôi Linh Thai nở như búp sen
        const grow = eBack(seg(p, BREAK + 0.02, 0.64));
        const r0 = R * 0.12 * grow * (1 + 0.05 * hb);
        const open = eOut(seg(p, BREAK + 0.1, 0.82));
        for (let i = 0; i < 8; i++) {
          ctx.save(); ctx.translate(cx, ey); ctx.rotate((i / 8) * TAU + t * 0.14);
          ctx.beginPath(); ctx.ellipse(0, -r0 * (0.9 + 0.5 * open), r0 * 0.34, r0 * (0.8 + 0.9 * open), 0, 0, TAU);
          ctx.fillStyle = rgba('#7dd3fc', 0.2); ctx.fill();
          ctx.strokeStyle = rgba('#e0f2fe', 0.55); ctx.lineWidth = 1; ctx.stroke();
          ctx.restore();
        }
        glow(ctx, cx, ey, r0 * 3.4, '#38bdf8', 0.7);
        glow(ctx, cx, ey, r0 * 1.5, '#ffffff', 0.95);
        // gợn sóng lan trên Linh Đài
        const rp = (t * 0.55) % 1;
        strokeEllipse(ctx, cx, hy, R * (0.2 + rp * 0.65), R * (0.2 + rp * 0.65) * 0.26, '#bae6fd', 1.4, 0.5 * (1 - rp) * seg(p, 0.7, 0.9));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  3 · NGŨ DIỆU — Phá Ngũ Diệu Bích
   *  Lấy Linh Thai làm trung tâm, mượn Kim Mộc Thủy Hỏa Thổ trên trời suy ra tinh vị
   *  trong thân, dùng nguyên khí xung kích, sinh ra năm ngôi sao quay quanh Linh Đài.
   * ========================================================================= */
  SCENES[3] = {
    init(E, rand) {
      const dust = Array.from({ length: 80 }, () => ({ a: rand() * TAU, r: 0.15 + rand() * 0.95, s: 0.6 + rand() * 1.6, ph: rand() * TAU }));
      return { dust };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p } = E;
      const SQ = 0.46;
      const HX = clamp((E.W * 0.47) / (R * 0.8), 1, 1.55);   // nới quỹ đạo theo bề ngang
      // Thứ tự tương sinh: Mộc → Hỏa → Thổ → Kim → Thủy
      const EL = [
        { han: '木', col: '#34d399', rad: 0.36, sp: 0.95, ph: 0.2 },
        { han: '火', col: '#f87171', rad: 0.47, sp: 0.74, ph: 1.6 },
        { han: '土', col: '#fbbf24', rad: 0.58, sp: 0.6, ph: 2.9 },
        { han: '金', col: '#f1f5f9', rad: 0.69, sp: 0.49, ph: 4.1 },
        { han: '水', col: '#60a5fa', rad: 0.8, sp: 0.4, ph: 5.3 }
      ];
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, cy, R * 1.25, R * 0.8, '#10b981', 0.22);

      // bụi sao li ti trên các quỹ đạo
      for (const d of S.dust) {
        const a = d.a + t * 0.05, rr = d.r * R;
        glow(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * SQ, d.s * 3, '#a7f3d0', 0.25 + 0.25 * Math.sin(t * 2 + d.ph));
      }

      // vị trí các sao
      const pos = EL.map((e, i) => {
        const ti = 0.08 + 0.135 * i;
        const ig = eOut(seg(p, ti, ti + 0.1));
        const a = e.ph + t * e.sp;
        return { e, i, ti, ig, a, x: cx + Math.cos(a) * e.rad * R * HX, y: cy + Math.sin(a) * e.rad * R * SQ, d: Math.sin(a) };
      });

      // quỹ đạo
      pos.forEach(o => strokeEllipse(ctx, cx, cy, o.e.rad * R * HX, o.e.rad * R * SQ, rgba(o.e.col, 1), 1, 0.38 * o.ig));

      // Linh Đài + Linh Thai trung tâm
      strokeEllipse(ctx, cx, cy, R * 0.24 * HX, R * 0.24 * SQ, '#a7f3d0', 1.5, 0.8);
      strokeEllipse(ctx, cx, cy, R * 0.15 * HX, R * 0.15 * SQ, '#ecfdf5', 1, 0.6);
      glow(ctx, cx, cy - R * 0.03, R * (0.17 + 0.02 * pulse(t, 1.2)), '#34d399', 0.8);
      glow(ctx, cx, cy - R * 0.03, R * 0.065, '#ffffff', 0.95);

      // tương sinh / tương khắc nối các sao
      const lk = seg(p, 0.72, 0.95);
      if (lk > 0) {
        for (let i = 0; i < 5; i++) {
          const A = pos[i], B = pos[(i + 1) % 5];
          const g = ctx.createLinearGradient(A.x, A.y, B.x, B.y);
          g.addColorStop(0, rgba(A.e.col, 0.9)); g.addColorStop(1, rgba(B.e.col, 0.9));
          ctx.strokeStyle = g; ctx.lineWidth = 1.8; ctx.globalAlpha = lk * 0.85;
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(B.x, B.y); ctx.stroke();
          const C = pos[(i + 2) % 5];
          ctx.strokeStyle = '#d1fae5'; ctx.lineWidth = 0.8; ctx.globalAlpha = lk * 0.3;
          ctx.beginPath(); ctx.moveTo(A.x, A.y); ctx.lineTo(C.x, C.y); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }

      // vẽ sao (xa trước, gần sau)
      pos.slice().sort((a, b) => a.d - b.d).forEach(o => {
        const { e, ig, ti } = o;
        const dim = 0.22 + 0.78 * ig;
        const sz = R * (0.032 + 0.036 * ig) * (0.85 + 0.2 * o.d);
        // đuôi sao
        for (let k = 1; k <= 7; k++) {
          const a2 = o.a - k * 0.06 * Math.sign(e.sp);
          glow(ctx, cx + Math.cos(a2) * e.rad * R * HX, cy + Math.sin(a2) * e.rad * R * SQ, sz * (2.6 - k * 0.28), e.col, 0.28 * ig * (1 - k / 8));
        }
        glow(ctx, o.x, o.y, sz * 4.6, e.col, 0.75 * dim);
        glow(ctx, o.x, o.y, sz * 1.7, '#ffffff', 0.95 * dim);
        // xung kích lúc sinh ra
        const sw = seg(p, ti, ti + 0.14);
        if (sw > 0 && sw < 1) strokeCircle(ctx, o.x, o.y, R * 0.28 * eOut(sw), e.col, 2.2, 0.85 * (1 - sw));
        glyph(ctx, e.han, o.x, o.y - R * 0.085, R * 0.075, e.col, 0.95 * ig);
      });
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  4 · LỤC HỢP — Phá Lục Hợp Bích
   *  Linh Đài sinh đại lục, đại lục định hình: thân hợp ý, ý hợp khí, khí hợp hồn,
   *  hồn hợp linh, linh hợp thiên địa, thiên địa hợp thân — có Đông Tây Nam Bắc Thượng Hạ.
   * ========================================================================= */
  SCENES[4] = {
    init(E, rand) {
      return { dust: Array.from({ length: 60 }, () => ({ a: rand() * TAU, r: rand(), s: 0.7 + rand() * 1.6, ph: rand() * TAU })) };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p, IN } = E;
      const NODES = [['身', '身'], ['意', '意'], ['氣', '氣'], ['魂', '魂'], ['靈', '靈'], ['天', '天地']];
      const done = seg(p, 0.86, 0.95);
      const rot = Math.max(0, t - 0.86 * IN) * 0.13;
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, cy, R * 1.2, R * 1.2, '#10b981', 0.24 + 0.1 * done);

      for (const d of S.dust) {
        const a = d.a + t * 0.05, rr = (0.25 + d.r * 0.85) * R;
        glow(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, d.s * 3, '#6ee7b7', 0.2 + 0.2 * Math.sin(t * 2 + d.ph));
      }

      // đại lục (Linh Đài hóa đại lục): vài vòng đồng tâm hiện dần
      for (let i = 0; i < 3; i++) {
        const k = eOut(seg(p, 0.02 + i * 0.05, 0.2 + i * 0.05));
        strokeCircle(ctx, cx, cy, R * (0.3 + i * 0.2) * k, '#34d399', 1, 0.3 * k);
      }

      // khối lập phương = sáu hợp (hai đầu Đông Tây, Nam Bắc, Thượng Hạ)
      const cs = R * 0.3;
      const yaw = 0.6 + t * 0.55, pit = 0.5 + 0.14 * Math.sin(t * 0.7);
      const cyw = Math.cos(yaw), syw = Math.sin(yaw), cpt = Math.cos(pit), spt = Math.sin(pit);
      const proj = (x, y, z) => {
        let x1 = x * cyw + z * syw, z1 = -x * syw + z * cyw;
        let y1 = y * cpt - z1 * spt, z2 = y * spt + z1 * cpt;
        const f = 4.2 / (4.2 - z2 * 0.9);
        return [cx + x1 * cs * f, cy + y1 * cs * f, z2];
      };
      const V = [];
      for (let i = 0; i < 8; i++) V.push(proj(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1));
      const EDG = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      EDG.forEach((e, k) => {
        const q = eOut(seg(p, 0.04 + 0.035 * k, 0.12 + 0.035 * k));
        if (q <= 0) return;
        const A = V[e[0]], B = V[e[1]];
        const x2 = lerp(A[0], B[0], q), y2 = lerp(A[1], B[1], q);
        line(ctx, A[0], A[1], x2, y2, '#34d399', 6, 0.14 + 0.12 * done);
        line(ctx, A[0], A[1], x2, y2, '#d1fae5', 1.6, 0.95);
      });
      V.forEach((v, i) => glow(ctx, v[0], v[1], R * 0.035, '#a7f3d0', 0.85 * seg(p, 0.06 + i * 0.03, 0.2 + i * 0.03)));
      const FACES = [['東', 1, 0, 0], ['西', -1, 0, 0], ['南', 0, 0, 1], ['北', 0, 0, -1], ['下', 0, 1, 0], ['上', 0, -1, 0]];
      FACES.forEach((f, i) => {
        const P = proj(f[1], f[2], f[3]);
        const front = clamp(0.35 + P[2] * 0.4);
        const a = seg(p, 0.3 + i * 0.05, 0.42 + i * 0.05);
        glow(ctx, P[0], P[1], R * 0.09, '#6ee7b7', 0.35 * a * front);
        glyph(ctx, f[0], P[0], P[1], R * 0.075, '#ecfdf5', a * (0.35 + 0.65 * front));
      });
      glow(ctx, cx, cy, R * 0.16, '#34d399', 0.55);
      glow(ctx, cx, cy, R * 0.06, '#ffffff', 0.9);

      // vòng lục hợp: thân → ý → khí → hồn → linh → thiên địa → (trở về thân)
      const RR = R * 0.82;
      const pt = k => { const a = -Math.PI / 2 + (k / 6) * TAU + rot; return [cx + Math.cos(a) * RR, cy + Math.sin(a) * RR, a]; };
      for (let k = 0; k < 6; k++) {
        const t0 = 0.26 + 0.1 * k;
        const A = pt(k), B = pt(k + 1);
        const q = eInOut(seg(p, t0 + 0.02, t0 + 0.11));
        if (q > 0) {
          const a0 = A[2], a1 = a0 + (B[2] - A[2] + (k === 5 ? 0 : 0));
          ctx.save(); ctx.globalAlpha = 1;
          ctx.beginPath(); ctx.arc(cx, cy, RR, a0, a0 + (TAU / 6) * q);
          ctx.strokeStyle = rgba('#34d399', 0.3); ctx.lineWidth = 7; ctx.stroke();
          ctx.strokeStyle = rgba('#d1fae5', 0.95); ctx.lineWidth = 1.8; ctx.stroke();
          ctx.restore();
          if (q < 1) glow(ctx, cx + Math.cos(a0 + (TAU / 6) * q) * RR, cy + Math.sin(a0 + (TAU / 6) * q) * RR, R * 0.045, '#ffffff', 0.95);
        }
      }
      for (let k = 0; k < 6; k++) {
        const t0 = 0.24 + 0.1 * k;
        const lit = eOut(seg(p, t0, t0 + 0.07));
        const A = pt(k);
        // tia nối tâm → nút
        line(ctx, cx, cy, lerp(cx, A[0], 0.88 * done), lerp(cy, A[1], 0.88 * done), '#6ee7b7', 1, 0.4 * done);
        glow(ctx, A[0], A[1], R * 0.13 * (0.6 + 0.4 * lit), '#10b981', 0.6 * lit);
        strokeCircle(ctx, A[0], A[1], R * 0.07, '#a7f3d0', 1.6, 0.35 + 0.65 * lit);
        glyph(ctx, NODES[k][1] === '天地' ? '天' : NODES[k][0], A[0], A[1], R * 0.08, '#ecfdf5', 0.3 + 0.7 * lit);
        const sw = seg(p, t0, t0 + 0.12);
        if (sw > 0 && sw < 1) strokeCircle(ctx, A[0], A[1], R * 0.2 * eOut(sw), '#6ee7b7', 2, 0.8 * (1 - sw));
      }
      if (done > 0) {
        strokeCircle(ctx, cx, cy, RR * (1 + 0.04 * pulse(t, 1.5)), '#ecfdf5', 1.2, 0.5 * done);
        strokeCircle(ctx, cx, cy, RR * 1.12, '#34d399', 1, 0.35 * done);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  5 · THẤT TINH — Phá Thất Tinh Bích
   *  Lục Hợp thành, lại sinh Nhật Nguyệt; cùng Ngũ Diệu hợp thành Thất Tinh.
   *  Linh hồn dung hội tinh nguyên, nguyên thần cùng nhục thân nhất thể, nguyên thần xuất khiếu.
   * ========================================================================= */
  let _moon = null;
  function moonSprite() {
    if (_moon) return _moon;
    const S = 128, c = makeCanvas(S, S), g = c.getContext('2d');
    g.fillStyle = '#f5f3ff';
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.36, 0, TAU); g.fill();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(S / 2 + S * 0.15, S / 2 - S * 0.04, S * 0.32, 0, TAU); g.fill();
    _moon = c; return c;
  }
  SCENES[5] = {
    init(E, rand) {
      return { dust: Array.from({ length: 70 }, () => ({ x: rand() * 2 - 1, y: rand() * 2 - 1, s: 0.6 + rand() * 1.6, ph: rand() * TAU })) };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p } = E;
      const RR = R * 0.64, spin = t * 0.16;
      // Nhật, Nguyệt rồi Ngũ Diệu (Mộc Hỏa Thổ Kim Thủy)
      const B = [
        { han: '日', col: '#fbbf24', big: 1.5 }, { han: '月', col: '#c7d2fe', big: 1.15 },
        { han: '木', col: '#34d399', big: 0.8 }, { han: '火', col: '#f87171', big: 0.8 },
        { han: '土', col: '#fbbf24', big: 0.8 }, { han: '金', col: '#f1f5f9', big: 0.8 }, { han: '水', col: '#60a5fa', big: 0.8 }
      ];
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, cy, R * 1.3, R * 1.3, '#7c3aed', 0.32);
      for (const d of S.dust) glow(ctx, cx + d.x * R * 1.2, cy + d.y * R * 1.0, d.s * 3, '#c4b5fd', 0.18 + 0.2 * Math.sin(t * 1.8 + d.ph));

      const P = B.map((b, i) => {
        const a = -Math.PI / 2 + (i / 7) * TAU + spin;
        const ti = 0.06 + 0.078 * i;
        return { b, i, a, ti, lit: eOut(seg(p, ti, ti + 0.1)), x: cx + Math.cos(a) * RR, y: cy + Math.sin(a) * RR };
      });
      strokeCircle(ctx, cx, cy, RR, '#a78bfa', 1, 0.35 * seg(p, 0.05, 0.3));
      strokeCircle(ctx, cx, cy, RR * 1.18, '#7c3aed', 1, 0.25 * seg(p, 0.1, 0.4));

      // Thất Tinh nối nhau thành sao bảy cánh {7/3}
      for (let i = 0; i < 7; i++) {
        const A = P[i], C = P[(i + 3) % 7];
        const q = eInOut(seg(p, 0.5 + i * 0.03, 0.62 + i * 0.03));
        if (q <= 0) continue;
        const x2 = lerp(A.x, C.x, q), y2 = lerp(A.y, C.y, q);
        line(ctx, A.x, A.y, x2, y2, '#7c3aed', 5, 0.18);
        line(ctx, A.x, A.y, x2, y2, '#ddd6fe', 1.3, 0.85);
      }

      // nguyên thần xuất khiếu
      const sp = seg(p, 0.72, 1);
      const bodyY = cy + R * 0.08, sc = R * 0.15;
      seated(ctx, cx, bodyY, sc, '#a78bfa', 0.38 * seg(p, 0.66, 0.78));
      if (sp > 0) {
        const lift = eOut(sp) * R * 0.34;
        for (let k = 3; k >= 1; k--) seated(ctx, cx, bodyY - lift * (1 - k * 0.22), sc, '#c4b5fd', 0.12 * sp);
        glow(ctx, cx, bodyY - lift - sc * 0.4, sc * 3.2, '#a78bfa', 0.55 * sp);
        seated(ctx, cx, bodyY - lift, sc, '#e9d5ff', 0.95 * sp);
        glow(ctx, cx, bodyY - lift - sc * 1.1, sc * 0.9, '#ffffff', 0.8 * sp);
      } else {
        glow(ctx, cx, bodyY, sc * 2.2, '#7c3aed', 0.4 * seg(p, 0.5, 0.7));
      }

      // vẽ Thất Tinh (đè lên)
      P.forEach(o => {
        const { b, lit } = o;
        const sz = R * 0.05 * b.big;
        glow(ctx, o.x, o.y, sz * 5, b.col, 0.7 * lit);
        if (b.han === '月') {
          const m = moonSprite(); ctx.save(); ctx.globalAlpha *= lit; ctx.translate(o.x, o.y); ctx.rotate(o.a + 0.5);
          ctx.drawImage(m, -sz * 1.6, -sz * 1.6, sz * 3.2, sz * 3.2); ctx.restore();
        } else {
          glow(ctx, o.x, o.y, sz * 1.8, '#ffffff', 0.95 * lit);
          if (b.han === '日') {
            for (let k = 0; k < 12; k++) {
              const ra = (k / 12) * TAU + t * 0.5;
              line(ctx, o.x + Math.cos(ra) * sz * 2.2, o.y + Math.sin(ra) * sz * 2.2, o.x + Math.cos(ra) * sz * 3.4, o.y + Math.sin(ra) * sz * 3.4, '#fde68a', 1.4, 0.85 * lit);
            }
          }
        }
        glyph(ctx, b.han, o.x, o.y + (o.y < cy ? -R * 0.115 : R * 0.115), R * 0.07, b.col, 0.9 * lit);
        const sw = seg(p, o.ti, o.ti + 0.13);
        if (sw > 0 && sw < 1) strokeCircle(ctx, o.x, o.y, R * 0.22 * eOut(sw), b.col, 2, 0.8 * (1 - sw));
      });
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  6 · THIÊN NHÂN — Phá Thiên Nhân Bích
   *  Thất Tinh thành, Linh Thai đại thành, diễn sinh nhật nguyệt tinh đẩu, hóa Thiên Nhân.
   *  Lục Hợp vây quanh, Ngũ Diệu giăng trời, Nhật Nguyệt Thất Tinh treo đỉnh trời: "Thiên Địa Cực".
   *  Nguyên thần hiển hóa thành hình, du ngoạn Thái Hư.
   * ========================================================================= */
  SCENES[6] = {
    init(E, rand) {
      const stars = [];
      for (let i = 0; i < 340; i++) {
        const arm = i % 3, rr = Math.pow(rand(), 0.75);
        stars.push({ r: rr, th: arm * (TAU / 3) + rr * 3.4 + (rand() - 0.5) * 0.5, s: 0.6 + rand() * 1.8, ph: rand() * TAU,
          col: rand() < 0.2 ? '#fde68a' : rand() < 0.5 ? '#e9d5ff' : '#c084fc' });
      }
      const warp = Array.from({ length: 80 }, () => ({ a: rand() * TAU, off: rand(), sp: 0.35 + rand() * 0.6, w: 0.6 + rand() * 1.4 }));
      return { stars, warp };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p, IN } = E;
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, cy, R * 1.4, R * 1.1, '#9333ea', 0.3);
      mist(ctx, cx, cy - R * 0.2, R * 0.8, R * 0.6, '#6d28d9', 0.25);

      // 1) tinh hà bung nở từ Linh Thai
      const bloom = eOut(seg(p, 0.0, 0.38));
      const SQ = 0.58;
      for (const s of S.stars) {
        if (s.r > bloom) continue;
        const th = s.th + t * 0.16 / (0.35 + s.r);
        const rr = s.r * R * 1.32;
        const x = cx + Math.cos(th) * rr, y = cy + R * 0.08 + Math.sin(th) * rr * SQ;
        glow(ctx, x, y, s.s * 3.2, s.col, 0.35 + 0.45 * Math.sin(t * 2.2 + s.ph) * 0.5 + 0.2);
      }

      // 2) Thiên Địa Cực: Lục Hợp bao quanh, Ngũ Diệu giăng trời, Nhật Nguyệt treo đỉnh
      const st = seg(p, 0.28, 0.62);
      if (st > 0) {
        const hx = R * 0.5;
        ctx.beginPath();
        for (let i = 0; i <= 6; i++) {
          const a = -Math.PI / 2 + (i / 6) * TAU + t * 0.05;
          const x = cx + Math.cos(a) * hx, y = cy + R * 0.05 + Math.sin(a) * hx * 0.62;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.strokeStyle = rgba('#e9d5ff', 0.45 * st); ctx.lineWidth = 1.4; ctx.stroke();
        // cột trục trời đất (thiên địa cực)
        const ax = ctx.createLinearGradient(0, cy - R * 0.95, 0, cy + R * 0.7);
        ax.addColorStop(0, rgba('#fde68a', 0.55 * st)); ax.addColorStop(0.5, rgba('#c084fc', 0.12 * st)); ax.addColorStop(1, rgba('#c084fc', 0));
        ctx.fillStyle = ax; ctx.fillRect(cx - 1.5, cy - R * 0.95, 3, R * 1.65);
        // Ngũ Diệu giăng trên trời
        const FIVE = [['木', '#34d399'], ['火', '#f87171'], ['土', '#fbbf24'], ['金', '#f1f5f9'], ['水', '#60a5fa']];
        FIVE.forEach((f, i) => {
          const a = -Math.PI + 0.55 + (i / 4) * (Math.PI - 1.1);
          const lit = eOut(seg(p, 0.32 + i * 0.04, 0.46 + i * 0.04));
          const x = cx + Math.cos(a) * R * 0.88, y = cy + R * 0.05 + Math.sin(a) * R * 0.74;
          glow(ctx, x, y, R * 0.06, f[1], 0.8 * lit); glow(ctx, x, y, R * 0.022, '#fff', 0.95 * lit);
          glyph(ctx, f[0], x, y + R * 0.075, R * 0.055, f[1], 0.8 * lit);
        });
        // Nhật Nguyệt treo đỉnh
        const sunL = eOut(seg(p, 0.4, 0.58));
        glow(ctx, cx - R * 0.17, cy - R * 0.93, R * 0.14, '#fbbf24', 0.9 * sunL);
        glow(ctx, cx - R * 0.17, cy - R * 0.93, R * 0.05, '#ffffff', 0.95 * sunL);
        const mp = moonSprite(); ctx.save(); ctx.globalAlpha *= sunL; ctx.drawImage(mp, cx + R * 0.17 - R * 0.07, cy - R * 0.93 - R * 0.07, R * 0.14, R * 0.14); ctx.restore();
        glow(ctx, cx + R * 0.17, cy - R * 0.93, R * 0.12, '#c7d2fe', 0.5 * sunL);
        // mặt đất = Linh Đài
        strokeEllipse(ctx, cx, cy + R * 0.72, R * 0.8 * st, R * 0.8 * st * 0.2, '#c084fc', 1.4, 0.55 * st);
        strokeEllipse(ctx, cx, cy + R * 0.72, R * 0.5 * st, R * 0.5 * st * 0.2, '#e9d5ff', 1, 0.45 * st);
      }

      // 3) hành trình Thái Hư: sao vụt qua
      const wp = seg(p, 0.7, 0.9);
      if (wp > 0) {
        for (const w of S.warp) {
          const f = (t * w.sp * 0.5 + w.off) % 1;
          const r0 = R * (0.18 + f * f * 1.7), r1 = R * (0.18 + Math.min(1, f + 0.08) * Math.min(1, f + 0.08) * 1.7);
          line(ctx, cx + Math.cos(w.a) * r0, cy + R * 0.05 + Math.sin(w.a) * r0 * 0.62, cx + Math.cos(w.a) * r1, cy + R * 0.05 + Math.sin(w.a) * r1 * 0.62, '#f5f3ff', w.w, 0.5 * wp * f);
        }
      }

      // 4) nguyên thần hiển hóa thành hình
      const fg = eOut(seg(p, 0.58, 0.88));
      const sc = R * 0.27 * (0.85 + 0.15 * fg);
      const fy = cy + R * 0.1;
      glow(ctx, cx, fy - sc * 0.6, sc * 3.8, '#9333ea', 0.5 * fg);
      const hr = sc * 0.95 * (1 + 0.03 * Math.sin(t * 2));
      strokeCircle(ctx, cx, fy - sc * 1.12, hr, '#fde68a', 1.6, 0.8 * fg);
      strokeCircle(ctx, cx, fy - sc * 1.12, hr * 1.18, '#e9d5ff', 1, 0.45 * fg);
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * TAU + t * 0.25;
        line(ctx, cx + Math.cos(a) * hr * 1.28, fy - sc * 1.12 + Math.sin(a) * hr * 1.28, cx + Math.cos(a) * hr * 1.55, fy - sc * 1.12 + Math.sin(a) * hr * 1.55, '#fde68a', 1, 0.5 * fg);
      }
      seated(ctx, cx, fy, sc, '#c084fc', 0.92 * fg);
      glow(ctx, cx, fy - sc * 1.1, sc * 0.5, '#ffffff', 0.6 * fg);
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  7 · SINH TỬ — Phá Sinh Tử Bích
   *  Nguyên thần đủ mạnh, nối liền sinh tử: "Tử" là U Đô ẩn dưới Linh Đài, dưới chân
   *  nguyên thần; U Đô sinh thành là Sinh Tử.
   * ========================================================================= */
  SCENES[7] = {
    init(E, rand) {
      const sinh = Array.from({ length: 80 }, () => ({ x: rand() * 2 - 1, h: rand(), v: 0.06 + rand() * 0.12, s: 1 + rand() * 2.6, ph: rand() * TAU }));
      const tu = Array.from({ length: 34 }, () => ({ x: rand() * 2 - 1, y: rand(), v: 0.03 + rand() * 0.06, s: 1.5 + rand() * 3, ph: rand() * TAU }));
      // đường chân trời U Đô: tháp, cổng
      const city = [];
      let x = -1.2;
      while (x < 1.25) { const w = 0.07 + rand() * 0.12; city.push({ x, w, h: 0.08 + rand() * 0.28, tier: 1 + Math.floor(rand() * 3), win: rand() }); x += w + 0.01 + rand() * 0.04; }
      return { sinh, tu, city };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, H, t, p } = E;
      const hy = cy + R * 0.06;
      const open = eOut(seg(p, 0.0, 0.3));
      const up = eOut(seg(p, 0.2, 0.55)), dn = eOut(seg(p, 0.22, 0.6));
      // nền sáng phía Sinh
      if (up > 0) {
        const g = ctx.createLinearGradient(0, 0, 0, hy);
        g.addColorStop(0, rgba('#fbcfe8', 0)); g.addColorStop(1, rgba('#fbcfe8', 0.3 * up));
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, hy);
      }
      // nền tối phía Tử (U Đô)
      if (dn > 0) {
        const g = ctx.createLinearGradient(0, hy, 0, H);
        g.addColorStop(0, rgba('#0a0212', 0.1 * dn)); g.addColorStop(1, rgba('#020006', 0.78 * dn));
        ctx.fillStyle = g; ctx.fillRect(0, hy, W, H - hy);
        // thành U Đô
        const base = hy + R * 0.62;
        ctx.fillStyle = rgba('#07020f', 0.92 * dn);
        ctx.strokeStyle = rgba('#5b21b6', 0.55 * dn); ctx.lineWidth = 1;
        for (const b of S.city) {
          const bx = cx + b.x * R * 1.25, bw = b.w * R * 1.25, bh = b.h * R * dn;
          ctx.fillRect(bx, base - bh, bw, bh + H);
          ctx.beginPath(); ctx.moveTo(bx, base - bh); ctx.lineTo(bx + bw, base - bh); ctx.stroke();
          for (let k = 0; k < b.tier; k++) {
            const tw = bw * (1.25 - k * 0.22), ty = base - bh - k * bh * 0.18 - 4;
            ctx.beginPath(); ctx.moveTo(bx + bw / 2 - tw / 2, ty); ctx.quadraticCurveTo(bx + bw / 2, ty - bh * 0.22, bx + bw / 2 + tw / 2, ty); ctx.lineTo(bx + bw / 2, ty + 2); ctx.closePath(); ctx.fill();
          }
        }
      }
      ctx.globalCompositeOperation = 'lighter';

      // vết nứt sáng = chân trời Linh Đài mở rộng ra hai bên
      const half = W * 0.5 * open;
      const lg = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
      lg.addColorStop(0, rgba('#ffffff', 0)); lg.addColorStop(0.5, rgba('#ffffff', 0.95)); lg.addColorStop(1, rgba('#ffffff', 0));
      ctx.fillStyle = lg; ctx.fillRect(cx - half, hy - 1.2, half * 2, 2.4);
      mist(ctx, cx, hy, half * 1.1, R * 0.12, '#f472b6', 0.45 * open);

      // Sinh: điểm sáng bay lên như cánh hoa
      for (const m of S.sinh) {
        const f = (m.h + t * m.v) % 1;
        const y = hy - f * R * 1.35, x = cx + (m.x * R * 1.1 + Math.sin(t * 1.3 + m.ph) * 9);
        glow(ctx, x, y, m.s * 4, m.s > 2.2 ? '#ffffff' : '#f9a8d4', up * Math.sin(f * Math.PI) * 0.8);
      }
      // Tử: ma trơi U Đô trôi dạt
      for (const m of S.tu) {
        const f = (m.y + t * m.v) % 1;
        const y = hy + R * 0.12 + f * R * 1.0, x = cx + m.x * R * 1.15 + Math.sin(t * 0.9 + m.ph) * 16;
        const a = dn * Math.sin(f * Math.PI) * 0.85;
        for (let k = 3; k >= 0; k--) glow(ctx, x - Math.sin(t * 0.9 + m.ph) * k * 1.5, y - k * m.s * 2.2, m.s * (3.2 - k * 0.6), '#5eead4', a * (1 - k * 0.22));
        glow(ctx, x, y, m.s * 1.4, '#ecfeff', a);
      }

      // Thái Cực sinh – tử xoay
      const tj = eBack(seg(p, 0.3, 0.55)), tr = R * 0.2 * tj, ang = t * 0.7;
      if (tj > 0) {
        glow(ctx, cx, hy, tr * 2.6, '#db2777', 0.5 * tj);
        ctx.globalCompositeOperation = 'source-over';
        ctx.save(); ctx.translate(cx, hy); ctx.rotate(ang);
        ctx.fillStyle = '#fbcfe8'; ctx.beginPath(); ctx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2, true); ctx.fill();
        ctx.fillStyle = '#12051f'; ctx.beginPath(); ctx.arc(0, 0, tr, -Math.PI / 2, Math.PI / 2, false); ctx.fill();
        ctx.fillStyle = '#fbcfe8'; ctx.beginPath(); ctx.arc(0, -tr / 2, tr / 2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#12051f'; ctx.beginPath(); ctx.arc(0, tr / 2, tr / 2, 0, TAU); ctx.fill();
        ctx.fillStyle = '#12051f'; ctx.beginPath(); ctx.arc(0, -tr / 2, tr / 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fbcfe8'; ctx.beginPath(); ctx.arc(0, tr / 2, tr / 7, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.strokeStyle = rgba('#f9a8d4', 0.9 * tj); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, hy, tr, 0, TAU); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
      }
      // chữ Sinh / Tử
      const gp = seg(p, 0.45, 0.62);
      glow(ctx, cx, hy - R * 0.58, R * 0.2, '#f472b6', 0.5 * gp);
      glyph(ctx, '生', cx, hy - R * 0.58, R * 0.2, '#fdf2f8', gp);
      glow(ctx, cx, hy + R * 0.58, R * 0.2, '#22d3ee', 0.35 * gp);
      glyph(ctx, '死', cx, hy + R * 0.58, R * 0.2, '#a5f3fc', 0.9 * gp);

      // nối liền sinh tử: cột sáng xuyên từ trời xuống U Đô qua Thái Cực
      const bm = eInOut(seg(p, 0.62, 0.84));
      if (bm > 0) {
        const y0 = hy - R * 1.2 * bm, y1 = hy + R * 1.0 * bm;
        const g = ctx.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, rgba('#f9a8d4', 0.0)); g.addColorStop(0.35, rgba('#ffffff', 0.9)); g.addColorStop(0.65, rgba('#ffffff', 0.9)); g.addColorStop(1, rgba('#22d3ee', 0.0));
        ctx.fillStyle = g; ctx.fillRect(cx - 2.5, y0, 5, y1 - y0);
        ctx.fillStyle = rgba('#f472b6', 0.1 * bm); ctx.fillRect(cx - R * 0.07, y0, R * 0.14, y1 - y0);
        for (let k = 0; k < 10; k++) {
          const f = ((t * 0.9 + k / 10) % 1);
          glow(ctx, cx + Math.sin(k * 5 + t * 2) * 4, lerp(y1, y0, f), 3 + (k % 3), k % 2 ? '#fbcfe8' : '#a5f3fc', 0.9 * bm);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  8 · THẦN KIỀU — Phá Thần Kiều Bích
   *  "Sinh" chính là Thần Kiều: một nhịp cầu vươn ra từ phía trên nguyên thần, bước lên
   *  Thần Kiều mà đến Thiên Cung — nối liền cõi U Minh với trời cao.
   * ========================================================================= */
  SCENES[8] = {
    init(E, rand) {
      return {
        stars: Array.from({ length: 60 }, () => ({ x: rand() * 2 - 1, y: rand() * 2 - 1, s: 0.6 + rand() * 1.5, ph: rand() * TAU })),
        fog: Array.from({ length: 10 }, (_, i) => ({ x: rand() * 2 - 1, y: 0.7 + rand() * 0.35, w: 0.5 + rand() * 0.6, v: 0.01 + rand() * 0.02, ph: rand() * 6 })),
        rocks: Array.from({ length: 7 }, () => ({ x: (rand() < 0.5 ? -1 : 1) * (0.45 + rand() * 0.55), y: -0.5 + rand() * 1.2, s: 0.02 + rand() * 0.04, ph: rand() * TAU }))
      };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p } = E;
      const B0 = [cx - R * 0.04, cy + R * 0.98], B1 = [cx - R * 0.62, cy + R * 0.3], B2 = [cx + R * 0.6, cy - R * 0.12], B3 = [cx + R * 0.1, cy - R * 0.68];
      const bz = (s) => {
        const u = 1 - s;
        return [u * u * u * B0[0] + 3 * u * u * s * B1[0] + 3 * u * s * s * B2[0] + s * s * s * B3[0],
                u * u * u * B0[1] + 3 * u * u * s * B1[1] + 3 * u * s * s * B2[1] + s * s * s * B3[1]];
      };
      const bd = (s) => {
        const u = 1 - s;
        const dx = 3 * u * u * (B1[0] - B0[0]) + 6 * u * s * (B2[0] - B1[0]) + 3 * s * s * (B3[0] - B2[0]);
        const dy = 3 * u * u * (B1[1] - B0[1]) + 6 * u * s * (B2[1] - B1[1]) + 3 * s * s * (B3[1] - B2[1]);
        return Math.atan2(dy, dx);
      };
      ctx.globalCompositeOperation = 'lighter';
      // U Minh phía dưới, Thiên Cung phía trên
      mist(ctx, cx, cy + R * 0.95, R * 1.4, R * 0.5, '#6d28d9', 0.4);
      const gate = eOut(seg(p, 0.35, 0.8));
      mist(ctx, B3[0], B3[1], R * 0.9, R * 0.7, '#f59e0b', 0.5 * gate);
      for (const s of S.stars) glow(ctx, cx + s.x * R * 1.3, cy + s.y * R * 1.0, s.s * 3, '#fde68a', (0.15 + 0.2 * Math.sin(t * 1.6 + s.ph)) * (s.y < 0.2 ? 1 : 0.4));
      for (const f of S.fog) {
        const fx = cx + ((f.x + t * f.v + 1) % 2 - 1) * R * 1.4;
        mist(ctx, fx, cy + f.y * R, R * f.w, R * 0.18, '#a78bfa', 0.2);
      }
      // đá trôi
      for (const r of S.rocks) {
        const x = cx + r.x * R, y = cy + r.y * R + Math.sin(t * 0.8 + r.ph) * R * 0.015;
        glow(ctx, x, y, R * r.s * 3.4, '#f59e0b', 0.15 * seg(p, 0.2, 0.5));
        ctx.save(); ctx.translate(x, y); ctx.rotate(r.ph + t * 0.1);
        ctx.fillStyle = rgba('#fbbf24', 0.22 * seg(p, 0.2, 0.5)); ctx.beginPath(); ctx.moveTo(-R * r.s, 0); ctx.lineTo(0, -R * r.s * 0.7); ctx.lineTo(R * r.s, R * r.s * 0.1); ctx.lineTo(0, R * r.s * 0.8); ctx.closePath(); ctx.fill(); ctx.restore();
      }

      // Thiên Cung / Nam Thiên Môn ở cuối cầu
      if (gate > 0) {
        const gx = B3[0], gy = B3[1];
        for (let k = 0; k < 14; k++) {
          const a = -Math.PI / 2 + (k - 6.5) * 0.15 + Math.sin(t * 0.4 + k) * 0.02;
          line(ctx, gx, gy, gx + Math.cos(a) * R * 0.95, gy + Math.sin(a) * R * 0.95, '#fde68a', 2, 0.1 * gate);
        }
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = rgba('#451a03', 0.88 * gate);
        const gw = R * 0.2, gh = R * 0.15;
        ctx.fillRect(gx - gw, gy - gh * 0.9, gw * 0.28, gh * 1.2); ctx.fillRect(gx + gw - gw * 0.28, gy - gh * 0.9, gw * 0.28, gh * 1.2);
        ctx.beginPath(); ctx.moveTo(gx - gw * 1.25, gy - gh * 0.9); ctx.quadraticCurveTo(gx, gy - gh * 1.5, gx + gw * 1.25, gy - gh * 0.9); ctx.lineTo(gx + gw, gy - gh * 0.72); ctx.lineTo(gx - gw, gy - gh * 0.72); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = rgba('#fbbf24', 0.85 * gate); ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(gx - gw * 1.25, gy - gh * 0.9); ctx.quadraticCurveTo(gx, gy - gh * 1.5, gx + gw * 1.25, gy - gh * 0.9); ctx.stroke();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, gx, gy + gh * 0.1, gw * 1.1, '#fde68a', 0.85 * gate);
        glyph(ctx, '天宮', gx, gy - gh * 0.8, R * 0.05, '#fde68a', 0.9 * gate);
      }

      // các phiến Thần Kiều lần lượt nối liền (phiến đặc, có khe hở — không cộng sáng)
      const N = 30;
      let reach = 0;
      const planks = [];
      for (let i = 0; i < N; i++) {
        const s = i / (N - 1);
        const ta = 0.08 + s * 0.6;
        const q = eOut(seg(p, ta, ta + 0.07));
        if (q <= 0) continue;
        reach = Math.max(reach, s);
        planks.push({ i, s, ta, q });
      }
      // quầng sáng dưới cầu
      for (const pk of planks) { const [x, y] = bz(pk.s); glow(ctx, x, y, R * lerp(0.22, 0.07, pk.s), '#f97316', 0.11 * pk.q); }
      ctx.globalCompositeOperation = 'source-over';
      for (const pk of planks) {
        const { i, s, ta, q } = pk;
        const [x, y0] = bz(s), ang = bd(s);
        const y = y0 - (1 - q) * R * 0.14 + Math.sin(t * 1.4 + i * 0.5) * R * 0.004;
        const w = lerp(R * 0.5, R * 0.1, Math.pow(s, 0.8)), th = lerp(R * 0.017, R * 0.0075, s);
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.globalAlpha = q;
        const g = ctx.createLinearGradient(-th, 0, th, 0);
        g.addColorStop(0, '#fde68a'); g.addColorStop(0.5, '#d97706'); g.addColorStop(1, '#7c2d12');
        ctx.fillStyle = g; ctx.fillRect(-th, -w / 2, th * 2, w);
        ctx.strokeStyle = rgba('#fff7d6', 0.8); ctx.lineWidth = 1; ctx.strokeRect(-th, -w / 2, th * 2, w);
        ctx.restore();
      }
      ctx.globalCompositeOperation = 'lighter';
      for (const pk of planks) {
        const fl = 1 - seg(p, pk.ta, pk.ta + 0.1);
        if (fl > 0) { const [x, y] = bz(pk.s); glow(ctx, x, y, R * 0.16 * pk.q, '#ffffff', 0.55 * fl); }
      }
      // lan can
      if (reach > 0) {
        for (const sd of [-1, 1]) {
          ctx.beginPath();
          for (let k = 0; k <= 40; k++) {
            const s = (k / 40) * reach;
            const [x, y] = bz(s), a = bd(s) + Math.PI / 2;
            const w = lerp(R * 0.5, R * 0.1, Math.pow(s, 0.8)) * 0.5 + R * 0.01;
            const px = x + Math.cos(a) * w * sd, py = y + Math.sin(a) * w * sd - lerp(R * 0.05, R * 0.015, s);
            if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.strokeStyle = rgba('#fde68a', 0.55); ctx.lineWidth = 1.5; ctx.stroke();
        }
      }
      // người bước qua cầu (nguyên thần)
      const wk = seg(p, 0.42, 0.93);
      if (wk > 0) {
        const s = eInOut(wk);
        for (let k = 8; k >= 0; k--) { const [tx, ty] = bz(Math.max(0, s - k * 0.012)); glow(ctx, tx, ty - R * 0.05, R * (0.04 - k * 0.003), '#ffffff', 0.4 * (1 - k / 9) * (1 - seg(wk, 0.96, 1))); }
        const [wx, wy] = bz(s);
        glow(ctx, wx, wy - R * 0.06, R * 0.1, '#fde68a', 0.9 * (1 - seg(wk, 0.97, 1)));
        glow(ctx, wx, wy - R * 0.06, R * 0.035, '#ffffff', (1 - seg(wk, 0.97, 1)));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  9 · CHÂN THẦN THIÊN CUNG — Nam Thiên Môn
   *  Nguyên thần phi độ Thần Kiều, đứng ngoài Nam Thiên Môn; gánh trọn áp lực của
   *  Nam Thiên Môn mà bước vào bên trong — ấy là Chân Thần.
   * ========================================================================= */
  SCENES[9] = {
    init(E, rand) {
      return {
        press: Array.from({ length: 44 }, () => ({ a: rand() * TAU, off: rand(), sp: 0.25 + rand() * 0.4 })),
        weight: Array.from({ length: 26 }, () => ({ x: rand() * 2 - 1, off: rand(), sp: 0.3 + rand() * 0.4, l: 0.1 + rand() * 0.25 })),
        flood: Array.from({ length: 90 }, () => ({ a: (rand() - 0.5) * 2.2, off: rand(), sp: 0.3 + rand() * 0.7, s: 1 + rand() * 2.6 })),
        gold: Array.from({ length: 36 }, () => ({ x: rand() * 2 - 1, y: rand(), s: 0.8 + rand() * 1.8, ph: rand() * TAU }))
      };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, H, t, p } = E;
      const Gw = R * 1.02, Gh = R * 0.9, gy = cy + R * 0.22;   // gy = mặt đất ở chân cổng
      const topY = gy - Gh;
      const pr = seg(p, 0.05, 0.42) * (1 - seg(p, 0.5, 0.62));  // áp lực
      const op = eInOut(seg(p, 0.48, 0.8));                       // mở cửa
      const jit = pr * (1 - op) * 2.2;
      const ox = Math.sin(t * 61) * jit, oy = Math.cos(t * 53) * jit;

      // ánh sáng sau cửa
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, gy - Gh * 0.45, R * 1.5, R * 1.1, '#f59e0b', 0.28 + 0.4 * op);
      if (op > 0) {
        for (let k = 0; k < 18; k++) {
          const a = -Math.PI / 2 + (k - 8.5) * 0.17 + Math.sin(t * 0.4 + k) * 0.02;
          const cxg = cx, cyg = gy - Gh * 0.4;
          line(ctx, cxg, cyg, cxg + Math.cos(a) * R * 1.6, cyg + Math.sin(a) * R * 1.6, '#fde68a', 3 + (k % 3) * 2, 0.11 * op);
        }
        glow(ctx, cx, gy - Gh * 0.42, R * (0.35 + 1.1 * op), '#fffbeb', 0.85 * op);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.save(); ctx.translate(ox, oy);

      // hai trụ đá
      const pw = Gw * 0.13;
      for (const sd of [-1, 1]) {
        const px = cx + sd * Gw / 2 - pw / 2;
        const g = ctx.createLinearGradient(px, 0, px + pw, 0);
        g.addColorStop(0, '#2b1403'); g.addColorStop(0.5, '#5c3305'); g.addColorStop(1, '#1f0f02');
        ctx.fillStyle = g; ctx.fillRect(px, topY, pw, Gh);
        ctx.strokeStyle = rgba('#fbbf24', 0.7); ctx.lineWidth = 1.3; ctx.strokeRect(px, topY, pw, Gh);
        for (let k = 1; k < 6; k++) { ctx.fillStyle = rgba('#fbbf24', 0.6); ctx.fillRect(px, topY + (Gh / 6) * k, pw, 2); }
      }
      // cửa (hai cánh) — mở theo phối cảnh
      const leafW = (Gw - pw * 2) / 2;
      for (const sd of [-1, 1]) {
        const w = leafW * (1 - op * 0.94);
        const x0 = sd < 0 ? cx - Gw / 2 + pw / 2 + pw / 2 : cx + Gw / 2 - pw;
        const lx = sd < 0 ? x0 : x0 - w + pw * 0;
        const x = sd < 0 ? cx - Gw / 2 + pw : cx + Gw / 2 - pw - w;
        const gr = ctx.createLinearGradient(x, 0, x + w, 0);
        gr.addColorStop(0, sd < 0 ? '#6b3a07' : '#3b1f03'); gr.addColorStop(1, sd < 0 ? '#3b1f03' : '#6b3a07');
        ctx.fillStyle = gr; ctx.fillRect(x, topY + Gh * 0.1, w, Gh * 0.9);
        ctx.strokeStyle = rgba('#fbbf24', 0.8); ctx.lineWidth = 1.3; ctx.strokeRect(x, topY + Gh * 0.1, w, Gh * 0.9);
        // đinh cửa
        if (w > 12) for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
          ctx.fillStyle = rgba('#fde68a', 0.75); ctx.beginPath(); ctx.arc(x + w * (0.15 + c * 0.23), topY + Gh * (0.2 + r * 0.14), 2.2, 0, TAU); ctx.fill();
        }
      }
      // xà ngang + mái hai tầng + bảng hiệu
      ctx.fillStyle = '#2b1403'; ctx.fillRect(cx - Gw * 0.62, topY - Gh * 0.05, Gw * 1.24, Gh * 0.13);
      ctx.strokeStyle = rgba('#fbbf24', 0.85); ctx.lineWidth = 1.5; ctx.strokeRect(cx - Gw * 0.62, topY - Gh * 0.05, Gw * 1.24, Gh * 0.13);
      for (let k = 0; k < 2; k++) {
        const ry = topY - Gh * (0.05 + k * 0.17), rw = Gw * (1.45 - k * 0.38);
        ctx.beginPath();
        ctx.moveTo(cx - rw / 2, ry + Gh * 0.02); ctx.quadraticCurveTo(cx - rw * 0.22, ry - Gh * 0.02, cx, ry - Gh * 0.13);
        ctx.quadraticCurveTo(cx + rw * 0.22, ry - Gh * 0.02, cx + rw / 2, ry + Gh * 0.02); ctx.quadraticCurveTo(cx, ry + Gh * 0.0, cx - rw / 2, ry + Gh * 0.02);
        ctx.closePath(); ctx.fillStyle = '#3d1d03'; ctx.fill(); ctx.strokeStyle = rgba('#fbbf24', 0.9); ctx.stroke();
      }
      ctx.restore();
      ctx.globalCompositeOperation = 'lighter';
      glyph(ctx, '南天門', cx + ox, topY + Gh * 0.015 + oy, R * 0.08, '#fde68a', 0.95);
      glow(ctx, cx, topY + Gh * 0.015, R * 0.25, '#f59e0b', 0.25);

      // áp lực: xà xuống từ trời + vignette + vạch ép vào
      if (pr > 0) {
        for (const w of S.weight) {
          const f = (t * w.sp + w.off) % 1;
          const x = cx + w.x * R * 1.3, y0 = lerp(-20, gy, f);
          line(ctx, x, y0, x, y0 + R * w.l, '#b45309', 1.4, 0.35 * pr);
        }
        for (const q of S.press) {
          const f = 1 - ((t * q.sp + q.off) % 1);
          const r0 = R * (0.25 + f * 1.5), r1 = r0 + R * 0.12;
          line(ctx, cx + Math.cos(q.a) * r1, cy + Math.sin(q.a) * r1 * 0.8, cx + Math.cos(q.a) * r0, cy + Math.sin(q.a) * r0 * 0.8, '#fbbf24', 1.2, 0.4 * pr * (1 - f));
        }
        ctx.globalCompositeOperation = 'source-over';
        const vg = ctx.createRadialGradient(cx, cy, R * 0.5, cx, cy, Math.max(W, H) * 0.75);
        vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, `rgba(20,6,0,${0.7 * pr})`);
        ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
        ctx.globalCompositeOperation = 'lighter';
      }

      // nguyên thần đứng trước cổng: bị ép → đứng thẳng → bước vào
      const walk = eInOut(seg(p, 0.7, 0.98));
      const fgy = gy + R * 0.2 - walk * R * 0.32, fs = R * 0.085 * (1 - walk * 0.55);
      const sq = 1 - 0.18 * pr;
      ctx.save(); ctx.translate(cx, fgy); ctx.scale(1, sq); ctx.translate(-cx, -fgy);
      glow(ctx, cx, fgy - fs * 0.8, fs * 3.6, '#fbbf24', 0.55);
      seated(ctx, cx, fgy, fs, '#fde68a', 0.95 * (1 - seg(walk, 0.85, 1)));
      ctx.restore();

      // ánh vàng tràn ra, hạt bay về phía người xem
      if (op > 0.2) {
        for (const f of S.flood) {
          const k = (t * f.sp * 0.6 + f.off) % 1;
          const r = R * (0.05 + k * 1.5);
          const x = cx + Math.sin(f.a) * r * 1.2, y = gy - Gh * 0.4 + Math.cos(f.a) * r * 0.2 * (f.a > 0 ? 1 : -1) - r * 0.15;
          glow(ctx, x, y, f.s * (2 + k * 4), '#fde68a', op * (1 - k) * 0.8);
        }
        strokeCircle(ctx, cx, gy - Gh * 0.4, R * (0.3 + seg(p, 0.62, 0.95) * 1.7), '#fde68a', 2.5, 0.6 * (1 - seg(p, 0.7, 0.98)));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  10 · DAO ĐÀI — Dao Trì (Thiên Trì)
   *  Nguyên thần tiến sâu vào Thiên Cung, đến Dao Trì — còn gọi Dao Đài, Thiên Trì,
   *  người đời gọi là Thiên Thần.
   * ========================================================================= */
  SCENES[10] = {
    init(E, rand) {
      return {
        petals: Array.from({ length: 70 }, () => ({ x: rand(), off: rand(), sp: 0.05 + rand() * 0.09, sw: 0.5 + rand() * 1.2, ph: rand() * TAU, s: 3 + rand() * 4 })),
        spark: Array.from({ length: 40 }, () => ({ x: rand() * 2 - 1, y: rand(), ph: rand() * TAU, s: 1 + rand() * 2 })),
        fog: Array.from({ length: 9 }, () => ({ x: rand() * 2 - 1, y: rand(), w: 0.5 + rand() * 0.7, v: 0.012 + rand() * 0.02 }))
      };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, t, p } = E;
      const hy = cy + R * 0.3;
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, cy - R * 0.3, R * 1.5, R * 1.0, '#f59e0b', 0.22);
      // mặt hồ
      const lk = eOut(seg(p, 0.0, 0.25));
      mist(ctx, cx, hy, R * 1.35 * lk, R * 0.42 * lk, '#2dd4bf', 0.45);
      mist(ctx, cx, hy, R * 0.9 * lk, R * 0.26 * lk, '#99f6e4', 0.3);
      // sóng gợn lan ra
      for (let k = 0; k < 6; k++) {
        const age = (t * 0.45 + k / 6) % 1;
        strokeEllipse(ctx, cx, hy, R * (0.15 + age * 1.05) * lk, R * (0.15 + age * 1.05) * 0.28 * lk, '#99f6e4', 1.5, 0.7 * (1 - age) * lk);
      }
      for (const f of S.fog) mist(ctx, cx + ((f.x + t * f.v + 1) % 2 - 1) * R * 1.4, hy - f.y * R * 0.3, R * f.w, R * 0.14, '#ccfbf1', 0.18);
      for (const s of S.spark) glow(ctx, cx + s.x * R * 1.1, hy + (s.y - 0.4) * R * 0.28, s.s * 3, '#ffffff', 0.5 * Math.max(0, Math.sin(t * 2.4 + s.ph)) * lk);

      // Dao Đài: ba tầng ngọc nhô lên khỏi mặt nước
      ctx.globalCompositeOperation = 'source-over';
      const tiers = [[0.36, 0.055], [0.27, 0.055], [0.18, 0.05]];
      let yb = hy + R * 0.02;
      tiers.forEach((tr, i) => {
        const q = eOut(seg(p, 0.1 + i * 0.07, 0.3 + i * 0.07));
        if (q <= 0) return;
        const rx = R * tr[0], ry = rx * 0.28, hh = R * tr[1];
        const y = yb + (1 - q) * R * 0.18;
        ctx.globalAlpha = q;
        const g = ctx.createLinearGradient(cx - rx, 0, cx + rx, 0);
        g.addColorStop(0, '#0f766e'); g.addColorStop(0.45, '#5eead4'); g.addColorStop(1, '#134e4a');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, Math.PI); ctx.lineTo(cx - rx, y - hh); ctx.lineTo(cx + rx, y - hh); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.ellipse(cx, y - hh, rx, ry, 0, 0, TAU);
        const g2 = ctx.createRadialGradient(cx, y - hh, 0, cx, y - hh, rx);
        g2.addColorStop(0, '#ccfbf1'); g2.addColorStop(1, '#2dd4bf'); ctx.fillStyle = g2; ctx.fill();
        ctx.strokeStyle = rgba('#fde68a', 0.9); ctx.lineWidth = 1.4; ctx.stroke();
        ctx.globalAlpha = 1;
        yb = y - hh;
      });
      const topC = yb;      // tâm mặt đài trên cùng
      ctx.globalCompositeOperation = 'lighter';

      // sen nở trên Dao Đài
      const bl = eOut(seg(p, 0.38, 0.82));
      if (bl > 0) {
        const LAY = [[10, 1.0, 0.85], [8, 0.82, 0.6], [6, 0.6, 0.35]];
        const base = topC - R * 0.01, L = R * 0.27;
        glow(ctx, cx, base - L * 0.4, L * 1.8, '#fda4af', 0.22 * bl);
        ctx.globalCompositeOperation = 'source-over';
        LAY.forEach((ly, li) => {
          const n = ly[0], len = L * ly[1];
          for (let i = 0; i < n; i++) {
            const f = n === 1 ? 0 : i / (n - 1) - 0.5;      // -0.5..0.5
            const ang = f * 2 * (ly[2] * 1.45) * bl;       // quạt ra theo độ nở
            ctx.save(); ctx.translate(cx, base); ctx.rotate(ang);
            const wd = len * 0.2;
            ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-wd * 1.6, -len * 0.35, -wd * 1.1, -len * 0.85, 0, -len * bl);
            ctx.bezierCurveTo(wd * 1.1, -len * 0.85, wd * 1.6, -len * 0.35, 0, 0); ctx.closePath();
            const g = ctx.createLinearGradient(0, 0, 0, -len);
            g.addColorStop(0, rgba('#fff1f2', 0.95)); g.addColorStop(0.6, rgba('#fda4af', 0.92)); g.addColorStop(1, rgba('#f472b6', 0.95));
            ctx.fillStyle = g; ctx.fill(); ctx.strokeStyle = rgba('#ffe4e6', 0.9); ctx.lineWidth = 1; ctx.stroke();
            ctx.restore();
          }
        });
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, cx, base - L * 0.3, L * 0.34, '#fbbf24', 0.75 * bl);
        glow(ctx, cx, base - L * 0.3, L * 0.1, '#ffffff', 0.9 * bl);
        // trụ sáng
        const pg = ctx.createLinearGradient(0, base - L * 3, 0, base);
        pg.addColorStop(0, rgba('#fde68a', 0)); pg.addColorStop(1, rgba('#fde68a', 0.3 * seg(p, 0.7, 0.95)));
        ctx.fillStyle = pg; ctx.fillRect(cx - L * 0.28, base - L * 3, L * 0.56, L * 3);
      }

      // hoa đào rơi
      const pf = seg(p, 0.4, 0.6);
      for (const q of S.petals) {
        const f = (t * q.sp + q.off) % 1;
        const x = cx + (q.x * 2 - 1) * R * 1.35 + Math.sin(t * q.sw + q.ph) * 24 + f * 30, y = lerp(cy - R * 0.95, hy + R * 0.1, f);
        ctx.save(); ctx.translate(x, y); ctx.rotate(t * q.sw + q.ph); ctx.scale(1, 0.6 + 0.4 * Math.sin(t * 2 + q.ph));
        ctx.globalAlpha = pf * 0.85 * Math.sin(f * Math.PI);
        ctx.fillStyle = '#fda4af'; ctx.beginPath(); ctx.ellipse(0, 0, q.s, q.s * 0.55, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe4e6'; ctx.beginPath(); ctx.ellipse(-q.s * 0.2, 0, q.s * 0.5, q.s * 0.3, 0, 0, TAU); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  11 · TRẢM THẦN ĐÀI
   *  Nguyên thần bước lên Trảm Thần Đài: qua được thì tu vi lên một tầng,
   *  không qua được thì nguyên thần bị chém chết.
   * ========================================================================= */
  SCENES[11] = {
    init(E, rand) {
      const sparks = [];
      for (let b = 0; b < 3; b++) for (let i = 0; i < 46; i++) sparks.push({ b, a: rand() * TAU, sp: 0.4 + rand() * 1.4, s: 1 + rand() * 2.4, g: 0.4 + rand() * 0.9 });
      const embers = Array.from({ length: 70 }, () => ({ x: rand() * 2 - 1, off: rand(), sp: 0.05 + rand() * 0.12, s: 1 + rand() * 2.4, ph: rand() * TAU }));
      return { sparks, embers };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, H, t, p, IN } = E;
      const fy = cy + R * 0.12, fs = R * 0.19;                    // tâm nguyên thần
      const SL = [[0.2, -1.2, -0.7, 1.2, 0.95, 0.1], [0.36, 1.2, -0.7, -1.2, 0.95, -0.1], [0.52, 0.0, -1.25, 0.0, 1.25, 0.0]];
      const reform = eInOut(seg(p, 0.62, 0.84));
      const gold = seg(p, 0.6, 0.88);
      ctx.globalCompositeOperation = 'lighter';

      // vầng trăng máu + chữ Trảm
      mist(ctx, cx, cy - R * 0.1, R * 1.3, R * 1.0, gold > 0 ? '#f59e0b' : '#b91c1c', 0.22 + 0.2 * gold);
      glow(ctx, cx, cy - R * 0.25, R * 0.62, '#991b1b', 0.35 * (1 - gold * 0.6));
      glyph(ctx, '斬', cx, cy - R * 0.2, R * 1.05, gold > 0.2 ? '#92400e' : '#450a0a', 0.55 + 0.25 * pulse(t, 0.8) , 900);

      // Trảm Thần Đài (bệ) + vòng ấn chú xoay
      const by = cy + R * 0.66;
      mist(ctx, cx, by, R * 0.95, R * 0.2, gold > 0 ? '#f59e0b' : '#dc2626', 0.45);
      strokeEllipse(ctx, cx, by, R * 0.7, R * 0.16, gold > 0 ? '#fbbf24' : '#ef4444', 2, 0.85);
      strokeEllipse(ctx, cx, by, R * 0.52, R * 0.12, gold > 0 ? '#fde68a' : '#f87171', 1.2, 0.6);
      const RUN = '斬神台斬神台斬神';
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU + t * 0.4;
        glyph(ctx, RUN[i], cx + Math.cos(a) * R * 0.61, by + Math.sin(a) * R * 0.14, R * 0.06, gold > 0 ? '#fde68a' : '#fecaca', 0.35 + 0.35 * (Math.sin(a) > 0 ? 1 : 0.3));
      }

      // trạng thái các đao
      let dmg = 0, impact = 0;
      SL.forEach((s, i) => { if (p >= s[0]) dmg++; impact = Math.max(impact, Math.max(0, 1 - (p - s[0]) / 0.07) * (p >= s[0] ? 1 : 0)); });
      const split = (dmg >= 3 ? 1 : 0) * (1 - reform) * (0.5 + 0.5 * Math.cos(t * 50) * impact * 0.0 + 0.5) * R * 0.035 + impact * R * 0.012;

      // nguyên thần (hai nửa tách ra sau nhát thứ ba, rồi hợp lại bằng vàng)
      const fa = 0.95;
      const drawFig = () => {
        glow(ctx, cx, fy - fs * 0.7, fs * 3.2, gold > 0 ? '#fbbf24' : '#fca5a5', 0.5 + 0.2 * gold);
        seated(ctx, cx, fy, fs * (1 + 0.1 * reform), gold > 0.3 ? '#fde68a' : '#ffe4e6', fa);
      };
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, cx, H); ctx.clip(); ctx.translate(-split, 0); drawFig(); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(cx, 0, W - cx, H); ctx.clip(); ctx.translate(split, 0); drawFig(); ctx.restore();

      // vết nứt trên nguyên thần: đỏ → vàng (kintsugi)
      const cr = [[-0.5, -1.2, 0.4, 0.5], [0.5, -1.3, -0.3, 0.7], [0, -1.6, 0, 1.0]];
      cr.forEach((c, i) => {
        if (dmg <= i) return;
        const col = gold > 0 ? '#fde68a' : '#fb7185';
        ctx.beginPath(); ctx.moveTo(cx + c[0] * fs, fy + c[1] * fs); ctx.lineTo(cx + (c[0] + c[2] * 0.6) * fs, fy + (c[1] + c[3] * 1.3) * fs);
        ctx.lineTo(cx + (c[0] + c[2]) * fs, fy + (c[1] + c[3] * 2.2) * fs);
        ctx.strokeStyle = rgba(col, 0.95); ctx.lineWidth = 2; ctx.stroke();
        glow(ctx, cx + (c[0] + c[2] * 0.6) * fs, fy + (c[1] + c[3] * 1.3) * fs, fs * 0.5, col, 0.45);
      });
      // đường hợp nhất bằng vàng
      if (reform > 0) { line(ctx, cx, fy - fs * 1.7, cx, fy + fs * 1.1, '#fde68a', 3, 0.9 * (1 - seg(p, 0.82, 0.98))); glow(ctx, cx, fy - fs * 0.3, fs * 2.2, '#fde68a', 0.5 * (1 - seg(p, 0.82, 0.98))); }

      // ba nhát đao
      SL.forEach((s, i) => {
        const prog = seg(p, s[0], s[0] + 0.055), fade = 1 - seg(p, s[0] + 0.055, s[0] + 0.17);
        if (prog <= 0 || fade <= 0) return;
        const X0 = cx + s[1] * R, Y0 = cy + s[2] * R, X1 = cx + s[3] * R, Y1 = cy + s[4] * R;
        const mx = (X0 + X1) / 2 + s[5] * R * 1.2, my = (Y0 + Y1) / 2 - s[5] * R * 0.5;
        const N = 36, tail = Math.max(0, prog - 0.6), headS = eOut(prog);
        const pts = [];
        for (let k = 0; k <= N; k++) {
          const u = lerp(tail * headS, headS, k / N), v = 1 - u;
          const x = v * v * X0 + 2 * v * u * mx + u * u * X1, y = v * v * Y0 + 2 * v * u * my + u * u * Y1;
          pts.push([x, y, Math.sin((k / N) * Math.PI * 0.5 + 0.0) * 1]);
        }
        const nm = pts.map((q, k) => { const a = pts[Math.max(0, k - 1)], b = pts[Math.min(N, k + 1)]; const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; });
        for (const [wmul, col, al] of [[1.0, '#ef4444', 0.35 * fade], [0.5, '#fecaca', 0.75 * fade], [0.22, '#ffffff', 1 * fade]]) {
          ctx.beginPath();
          pts.forEach((q, k) => { const w = R * 0.07 * wmul * Math.pow(k / N, 0.8); const x = q[0] + nm[k][0] * w, y = q[1] + nm[k][1] * w; k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
          for (let k = N; k >= 0; k--) { const q = pts[k], w = R * 0.07 * wmul * Math.pow(k / N, 0.8); ctx.lineTo(q[0] - nm[k][0] * w, q[1] - nm[k][1] * w); }
          ctx.closePath(); ctx.fillStyle = rgba(col, al); ctx.fill();
        }
        const hd = pts[N];
        glow(ctx, hd[0], hd[1], R * 0.18, '#fecaca', 0.7 * fade);
        // tia lửa
        const age = Math.max(0, p - s[0]) * IN;
        if (age > 0) for (const sp of S.sparks) {
          if (sp.b !== i) continue;
          const d = R * sp.sp * age * 0.55, ax = cx + (X0 + X1) / 2 * 0 + (X0 + X1 - 2 * cx) / 2 * 0.2, ay = fy - R * 0.15;
          const x = ax + Math.cos(sp.a) * d, y = ay + Math.sin(sp.a) * d + sp.g * age * age * R * 0.35;
          glow(ctx, x, y, sp.s * 3.2, '#fecaca', Math.max(0, 1 - age / 1.1) * 0.9);
        }
        if (age < 0.25) glow(ctx, cx, fy - fs * 0.5, R * (0.4 + age * 2.2), '#ffffff', 0.55 * (1 - age / 0.25));
      });

      // sau khi vượt qua: sóng vàng + tro bay lên
      if (gold > 0) {
        const sw = seg(p, 0.78, 1.0);
        strokeCircle(ctx, cx, fy - fs * 0.3, R * (0.3 + sw * 1.5), '#fde68a', 3, 0.8 * (1 - sw));
        strokeCircle(ctx, cx, fy - fs * 0.3, R * (0.2 + sw * 1.0), '#ffffff', 1.5, 0.7 * (1 - sw));
      }
      for (const m of S.embers) {
        const f = (t * m.sp + m.off) % 1;
        glow(ctx, cx + m.x * R * 1.2 + Math.sin(t + m.ph) * 8, lerp(by + R * 0.1, cy - R * 0.9, f), m.s * 3, gold > 0.4 ? '#fbbf24' : '#f87171', 0.65 * Math.sin(f * Math.PI) * (0.4 + 0.6 * seg(p, 0.05, 0.3)));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* mái cong + tháp nhiều tầng dùng chung */
  function roofShape(ctx, x, y, w, hh) {
    ctx.beginPath();
    ctx.moveTo(x - w / 2 - w * 0.12, y + hh * 0.25);
    ctx.quadraticCurveTo(x - w * 0.28, y + hh * 0.05, x, y - hh);
    ctx.quadraticCurveTo(x + w * 0.28, y + hh * 0.05, x + w / 2 + w * 0.12, y + hh * 0.25);
    ctx.quadraticCurveTo(x, y + hh * 0.12, x - w / 2 - w * 0.12, y + hh * 0.25);
    ctx.closePath();
  }
  function pagoda(ctx, x, baseY, w, h, tiers, fill, stroke, win) {
    const th = h / tiers;
    for (let i = 0; i < tiers; i++) {
      const tw = w * (1 - i * 0.2), by = baseY - i * th;
      ctx.fillStyle = fill; ctx.fillRect(x - tw * 0.4, by - th * 0.72, tw * 0.8, th * 0.72);
      if (win) { ctx.fillStyle = win; ctx.fillRect(x - tw * 0.08, by - th * 0.5, tw * 0.16, th * 0.26); }
      roofShape(ctx, x, by - th * 0.72, tw * 1.05, th * 0.46);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = stroke; ctx.lineWidth = 1.1; ctx.stroke();
    }
    ctx.fillStyle = stroke; ctx.fillRect(x - 0.8, baseY - h - th * 0.75, 1.6, th * 0.5);
  }

  /* =========================================================================
   *  12 · NGỌC KINH — Ngọc Kinh Thành, nơi Thiên Đế cư ngụ
   * ========================================================================= */
  SCENES[12] = {
    init(E, rand) {
      const layers = [];
      for (let L = 0; L < 3; L++) {
        const arr = []; let x = -1.35;
        while (x < 1.35) {
          const w = (0.1 + rand() * 0.1) * (1 + L * 0.35);
          arr.push({ x: x + w / 2, w, h: (0.18 + rand() * 0.34) * (1 - L * 0.12), tiers: 2 + Math.floor(rand() * 3), win: rand() < 0.7 });
          x += w * (0.85 + rand() * 0.35);
        }
        layers.push(arr);
      }
      return {
        layers,
        lanterns: Array.from({ length: 60 }, () => ({ x: rand() * 2 - 1, off: rand(), sp: 0.03 + rand() * 0.07, s: 1.5 + rand() * 2.6, ph: rand() * TAU, jade: rand() < 0.35 })),
        clouds: Array.from({ length: 12 }, () => ({ x: rand() * 2 - 1, y: rand(), w: 0.4 + rand() * 0.6, v: 0.008 + rand() * 0.02 }))
      };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, H, t, p } = E;
      const base = cy + R * 0.78;
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, base - R * 0.3, R * 1.6, R * 0.95, '#fbbf24', 0.45 * eOut(seg(p, 0, 0.5)));
      mist(ctx, cx, base - R * 0.45, R * 0.9, R * 0.7, '#6ee7b7', 0.18 * seg(p, 0.3, 0.7));
      glyph(ctx, '玉京', cx, cy - R * 0.4, R * 0.95, '#7f1d1d', 0.35 * seg(p, 0.1, 0.5), 900);

      const sil = ['#2a0a12', '#3d0f1a', '#531420'];
      for (let L = 0; L < 3; L++) {
        ctx.globalCompositeOperation = 'source-over';
        const dim = 0.55 + L * 0.22;
        for (const b of S.layers[L]) {
          const ti = 0.05 + Math.abs(b.x) * 0.28 + (2 - L) * 0.04;
          const q = eOut(seg(p, ti, ti + 0.3));
          if (q <= 0) continue;
          const yoff = (1 - q) * R * 0.9;
          ctx.globalAlpha = dim * (0.4 + 0.6 * q);
          pagoda(ctx, cx + b.x * R * 1.05, base + L * R * 0.04 + yoff, b.w * R * 0.95, b.h * R * 1.7, b.tiers, sil[L], rgba('#fbbf24', 0.5 + L * 0.2), b.win && q > 0.9 ? rgba('#fde68a', 0.9) : null);
        }
        ctx.globalAlpha = 1;
        if (L === 1) {
          // Lăng Tiêu bảo điện giữa thành — nơi Thiên Đế ngự
          const cq = eOut(seg(p, 0.1, 0.55));
          if (cq > 0) {
            const hw = R * 0.34, hh = R * 0.2 * cq, yy = base + R * 0.02;
            ctx.globalAlpha = cq;
            const g = ctx.createLinearGradient(0, yy - hh, 0, yy);
            g.addColorStop(0, '#7f1d1d'); g.addColorStop(1, '#2a0a12');
            ctx.fillStyle = g; ctx.fillRect(cx - hw * 0.8, yy - hh * 0.6, hw * 1.6, hh * 0.6);
            for (let k = 0; k < 3; k++) {
              roofShape(ctx, cx, yy - hh * (0.6 + k * 0.42), hw * (2.0 - k * 0.55), hh * 0.5);
              ctx.fillStyle = k === 0 ? '#92400e' : '#b45309'; ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.5; ctx.stroke();
            }
            ctx.fillStyle = '#fde68a'; ctx.fillRect(cx - 1.2, yy - hh * 2.1, 2.4, hh * 0.35);
            ctx.globalAlpha = 1;
          }
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      // cột sáng Thiên Đế
      const bm = eOut(seg(p, 0.55, 0.85));
      if (bm > 0) {
        const g = ctx.createLinearGradient(0, 0, 0, base);
        g.addColorStop(0, rgba('#fde68a', 0)); g.addColorStop(1, rgba('#fde68a', 0.5 * bm));
        ctx.fillStyle = g; ctx.fillRect(cx - R * 0.05, 0, R * 0.1, base);
        glow(ctx, cx, base - R * 0.4, R * 0.6 * bm, '#fde68a', 0.65);
        strokeCircle(ctx, cx, base - R * 0.4, R * (0.2 + seg(p, 0.6, 0.95) * 1.5), '#fde68a', 2, 0.6 * (1 - seg(p, 0.7, 0.98)));
      }
      for (const c of S.clouds) mist(ctx, cx + ((c.x + t * c.v + 1) % 2 - 1) * R * 1.5, base - R * (0.1 + c.y * 0.5), R * c.w, R * 0.13, '#fff7d6', 0.2);
      for (const l of S.lanterns) {
        const f = (t * l.sp + l.off) % 1;
        glow(ctx, cx + l.x * R * 1.3 + Math.sin(t * 0.8 + l.ph) * 10, lerp(base, cy - R * 1.0, f), l.s * 3.4, l.jade ? '#6ee7b7' : '#fbbf24', 0.8 * Math.sin(f * Math.PI) * seg(p, 0.35, 0.6));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  13 · LĂNG TIÊU — Lăng Tiêu Điện trong Ngọc Kinh Thành
   *  Vào được Lăng Tiêu Điện đã là nhân vật số một số hai thế gian.
   * ========================================================================= */
  SCENES[13] = {
    init(E, rand) {
      return {
        clouds: Array.from({ length: 22 }, () => ({ x: rand() * 2 - 1, off: rand(), sp: 0.25 + rand() * 0.6, w: 0.35 + rand() * 0.6, h: 0.05 + rand() * 0.08, hot: rand() < 0.3 })),
        streak: Array.from({ length: 40 }, () => ({ x: rand() * 2 - 1, off: rand(), sp: 0.5 + rand(), l: 0.1 + rand() * 0.25 })),
        bolts: [0.22, 0.36, 0.5, 0.64].map(at => { const pts = []; let x = 0, y = 0; for (let i = 0; i < 9; i++) { pts.push([x, y]); x += (rand() - 0.5) * 0.2; y += 0.12 + rand() * 0.06; } return { at, x0: (rand() * 2 - 1) * 0.8, pts }; })
      };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, H, t, p } = E;
      const asc = eInOut(seg(p, 0.05, 0.78));
      const spd = 0.3 + (1 - Math.abs(asc * 2 - 1)) * 1.4;     // nhanh nhất giữa hành trình
      ctx.globalCompositeOperation = 'lighter';
      const col = ctx.createLinearGradient(0, 0, 0, H);
      col.addColorStop(0, rgba('#fbbf24', 0.0)); col.addColorStop(0.5, rgba('#f59e0b', 0.16)); col.addColorStop(1, rgba('#b91c1c', 0.0));
      ctx.fillStyle = col; ctx.fillRect(cx - R * 0.28, 0, R * 0.56, H);
      for (const c of S.clouds) {
        const f = (t * c.sp * spd * 0.3 + c.off) % 1;
        mist(ctx, cx + c.x * R * 1.3, lerp(cy - R * 1.1, cy + R * 1.1, f), R * c.w, R * c.h * (1 + spd * 0.8), c.hot ? '#f97316' : '#7f1d1d', 0.4);
      }
      for (const s of S.streak) {
        const f = (t * s.sp * spd * 0.6 + s.off) % 1, y = lerp(cy - R * 1.1, cy + R * 1.1, f), x = cx + s.x * R * 1.4;
        line(ctx, x, y, x, y + R * s.l * spd, '#fde68a', 1.1, 0.35 * Math.min(1, spd));
      }
      // sấm sét giữa tầng mây
      for (const b of S.bolts) {
        const k = seg(p, b.at, b.at + 0.05) * (1 - seg(p, b.at + 0.05, b.at + 0.12));
        if (k <= 0) continue;
        ctx.beginPath(); b.pts.forEach((q, i) => { const x = cx + (b.x0 + q[0]) * R, y = cy - R * 1.0 + q[1] * R * 1.6; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
        ctx.strokeStyle = rgba('#ffffff', 0.95 * k); ctx.lineWidth = 2.4; ctx.stroke();
        ctx.strokeStyle = rgba('#f87171', 0.5 * k); ctx.lineWidth = 7; ctx.stroke();
      }
      // Lăng Tiêu Điện hiện ra trên đỉnh
      const hl = eOut(seg(p, 0.5, 0.88));
      const hx = cx, hy = cy - R * 0.62;
      if (hl > 0) {
        mist(ctx, hx, hy, R * 1.1, R * 0.8, '#fbbf24', 0.5 * hl);
        for (let k = 0; k < 16; k++) { const a = -Math.PI / 2 + (k - 7.5) * 0.19 + Math.sin(t * 0.5 + k) * 0.02; line(ctx, hx, hy, hx + Math.cos(a) * R * 1.4, hy + Math.sin(a) * R * 1.4, '#fde68a', 3, 0.1 * hl); }
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = hl;
        const w = R * 0.62;
        ctx.fillStyle = '#4a0d12'; ctx.fillRect(hx - w * 0.38, hy, w * 0.76, R * 0.16);
        ctx.fillStyle = '#fde68a'; for (let i = 0; i < 5; i++) ctx.fillRect(hx - w * 0.3 + i * w * 0.15, hy + R * 0.04, w * 0.05, R * 0.1);
        for (let k = 0; k < 2; k++) { roofShape(ctx, hx, hy - k * R * 0.1, w * (1.2 - k * 0.4), R * 0.14); ctx.fillStyle = k ? '#b45309' : '#92400e'; ctx.fill(); ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.6; ctx.stroke(); }
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'lighter';
        glyph(ctx, '凌霄', hx, hy + R * 0.085, R * 0.08, '#fde68a', 0.9 * hl);
      }

      // Rồng vờn mây xanh
      const N = 64, LEN = 0.86, hp = eInOut(seg(p, 0.08, 0.74));
      const segs = [];
      for (let i = 0; i < N; i++) {
        const sP = hp - (i / N) * LEN * Math.min(1, 0.4 + hp);
        if (sP < 0) continue;
        const ph = sP * 8.5 - t * 1.4;
        const amp = R * (0.3 - 0.12 * sP);
        const y = cy + R * 0.98 - sP * R * 1.55;
        segs.push({ i, x: cx + Math.sin(ph) * amp, y, z: Math.cos(ph), r: R * 0.078 * (1 - Math.pow(i / N, 2.1) * 0.92) });
      }
      for (let k = segs.length - 1; k >= 0; k--) {
        const s = segs[k], sh = 0.62 + 0.38 * (s.z * 0.5 + 0.5);
        const g = ctx.createRadialGradient(s.x - s.r * 0.3, s.y - s.r * 0.3, 0, s.x, s.y, s.r * 1.3);
        g.addColorStop(0, rgba('#fde68a', sh)); g.addColorStop(0.55, rgba('#dc2626', sh)); g.addColorStop(1, rgba('#7f1d1d', sh));
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill();
        ctx.strokeStyle = rgba('#fde68a', 0.6 * sh); ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * 0.72, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
        if (k % 3 === 0) { ctx.fillStyle = rgba('#fbbf24', 0.9 * sh); ctx.beginPath(); ctx.moveTo(s.x - s.r * 0.3, s.y - s.r * 0.9); ctx.lineTo(s.x, s.y - s.r * 1.7); ctx.lineTo(s.x + s.r * 0.3, s.y - s.r * 0.9); ctx.closePath(); ctx.fill(); }
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, s.x, s.y, s.r * 2.2, '#f97316', 0.18 * sh);
      }
      if (segs.length > 1) {
        const h0 = segs[0], h1 = segs[Math.min(4, segs.length - 1)], ang = Math.atan2(h0.y - h1.y, h0.x - h1.x), hr = R * 0.07;
        ctx.save(); ctx.translate(h0.x, h0.y); ctx.rotate(ang);
        // bờm lửa
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 7; k++) { const sw = Math.sin(t * 5 + k) * 0.25; glow(ctx, -hr * (0.5 + k * 0.45), (k % 2 ? 1 : -1) * hr * 0.6 + sw * hr, hr * 0.7, '#f97316', 0.5 - k * 0.05); }
        ctx.globalCompositeOperation = 'source-over';
        // sừng cong ra sau
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-hr * 0.1, sd * hr * 0.55); ctx.quadraticCurveTo(-hr * 1.1, sd * hr * 1.5, -hr * 2.1, sd * hr * 1.1); ctx.stroke(); }
        // đầu + mõm dài
        const hg = ctx.createLinearGradient(-hr, 0, hr * 2.6, 0);
        hg.addColorStop(0, '#991b1b'); hg.addColorStop(1, '#ef4444');
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.moveTo(-hr * 0.9, 0); ctx.bezierCurveTo(-hr * 0.7, -hr * 1.0, hr * 0.9, -hr * 1.0, hr * 2.1, -hr * 0.35);
        ctx.quadraticCurveTo(hr * 2.7, -hr * 0.1, hr * 2.6, hr * 0.2); ctx.quadraticCurveTo(hr * 1.4, hr * 0.5, hr * 0.5, hr * 0.8);
        ctx.bezierCurveTo(-hr * 0.4, hr * 1.0, -hr * 0.9, hr * 0.6, -hr * 0.9, 0); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#fde68a'; ctx.lineWidth = 1.4; ctx.stroke();
        // râu rồng
        ctx.lineWidth = 1.5;
        for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hr * 2.3, sd * hr * 0.1); ctx.bezierCurveTo(hr * 3.2, sd * hr * 0.9, hr * 3.8, sd * hr * 0.2, hr * 4.6, sd * hr * 0.9); ctx.stroke(); }
        // mắt + lỗ mũi
        ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(hr * 0.75, -hr * 0.28, hr * 0.17, 0, TAU); ctx.fill();
        ctx.fillStyle = '#450a0a'; ctx.beginPath(); ctx.arc(hr * 0.8, -hr * 0.28, hr * 0.08, 0, TAU); ctx.fill();
        ctx.restore();
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, h0.x + Math.cos(ang) * hr * 0.8, h0.y + Math.sin(ang) * hr * 0.8, hr * 1.1, '#fde68a', 0.75);
        glow(ctx, h0.x, h0.y, hr * 3.2, '#f59e0b', 0.35);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  14 · ĐẾ TỌA — Tiên giới đại lão, Ma giới thiên vương
   * ========================================================================= */
  SCENES[14] = {
    init(E, rand) {
      return {
        feather: Array.from({ length: 50 }, () => ({ x: rand(), off: rand(), sp: 0.05 + rand() * 0.1, s: 1.5 + rand() * 3, ph: rand() * TAU })),
        ember: Array.from({ length: 50 }, () => ({ x: rand(), off: rand(), sp: 0.06 + rand() * 0.12, s: 1.5 + rand() * 3.2, ph: rand() * TAU }))
      };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, H, t, p } = E;
      const GOLD = '#fbbf24', CRIM = '#dc2626', hy = cy - R * 0.05;
      const rise = eOut(seg(p, 0.0, 0.35));
      ctx.globalCompositeOperation = 'lighter';
      // hai nửa hào quang: Tiên bên trái, Ma bên phải
      for (const sd of [-1, 1]) {
        ctx.save(); ctx.beginPath(); ctx.rect(sd < 0 ? 0 : cx, 0, sd < 0 ? cx : W - cx, H); ctx.clip();
        mist(ctx, cx, hy, R * 1.55 * rise, R * 1.3 * rise, sd < 0 ? '#f59e0b' : '#9f1239', 0.5);
        const n = 12;
        for (let k = 0; k < n; k++) {
          const a = (sd < 0 ? Math.PI / 2 : -Math.PI / 2) + (k - (n - 1) / 2) * (Math.PI / n) + Math.sin(t * 0.3 + k) * 0.01 * 0 ;
          const len = R * (1.1 + 0.5 * Math.sin(t * 0.8 + k * 1.7)) * rise;
          const x2 = cx + Math.cos(a) * len, y2 = hy + Math.sin(a) * len;
          const g = ctx.createLinearGradient(cx, hy, x2, y2);
          g.addColorStop(0, rgba(sd < 0 ? '#fde68a' : '#fb7185', 0.7)); g.addColorStop(1, rgba(sd < 0 ? GOLD : '#4c0519', 0));
          ctx.strokeStyle = g; ctx.lineWidth = 6 + (k % 3) * 4; ctx.globalAlpha = 0.5; ctx.beginPath(); ctx.moveTo(cx, hy); ctx.lineTo(x2, y2); ctx.stroke();
        }
        ctx.globalAlpha = 1;
        strokeCircle(ctx, cx, hy, R * 0.62 * rise, sd < 0 ? '#fde68a' : '#f43f5e', 2.5, 0.85);
        strokeCircle(ctx, cx, hy, R * 0.72 * rise, sd < 0 ? GOLD : CRIM, 1, 0.55);
        ctx.restore();
      }
      line(ctx, cx, hy - R * 0.9 * rise, cx, hy + R * 0.7 * rise, '#ffffff', 1.4, 0.5);

      // lông vũ tiên / ma diễm
      for (const f of S.feather) glow(ctx, cx - f.x * R * 1.3 + Math.sin(t + f.ph) * 8, lerp(cy + R * 0.8, cy - R * 1.1, (t * f.sp + f.off) % 1), f.s * 3, '#fde68a', 0.7 * Math.sin(((t * f.sp + f.off) % 1) * Math.PI) * rise);
      for (const f of S.ember) glow(ctx, cx + f.x * R * 1.3 + Math.sin(t + f.ph) * 8, lerp(cy + R * 0.8, cy - R * 1.1, (t * f.sp + f.off) % 1), f.s * 3.4, '#ef4444', 0.75 * Math.sin(((t * f.sp + f.off) % 1) * Math.PI) * rise);

      // bệ ba bậc + Đế Tọa dựng dần bằng nét sáng
      ctx.globalCompositeOperation = 'source-over';
      const gy = cy + R * 0.7, build = eInOut(seg(p, 0.12, 0.62));
      const lg = ctx.createLinearGradient(cx - R * 0.6, 0, cx + R * 0.6, 0);
      lg.addColorStop(0, '#fde68a'); lg.addColorStop(0.5, '#f5f5f4'); lg.addColorStop(1, '#fb7185');
      const steps = [[0.78, 0.07], [0.6, 0.07], [0.44, 0.07]];
      steps.forEach((s, i) => {
        const q = seg(build, i * 0.15, i * 0.15 + 0.3);
        if (q <= 0) return;
        const y = gy - i * R * 0.07, w = R * s[0] * q;
        ctx.globalAlpha = q; ctx.fillStyle = '#12060a'; ctx.fillRect(cx - w, y - R * 0.07, w * 2, R * 0.07);
        ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.strokeRect(cx - w, y - R * 0.07, w * 2, R * 0.07); ctx.globalAlpha = 1;
      });
      const th = seg(build, 0.4, 1), sy = gy - R * 0.21;
      if (th > 0) {
        ctx.lineJoin = 'round';
        const path = () => {
          ctx.beginPath();
          ctx.moveTo(cx - R * 0.3, sy); ctx.lineTo(cx - R * 0.3, sy - R * 0.2); ctx.lineTo(cx - R * 0.38, sy - R * 0.2); ctx.lineTo(cx - R * 0.38, sy - R * 0.36);
          ctx.lineTo(cx - R * 0.27, sy - R * 0.36); ctx.lineTo(cx - R * 0.27, sy - R * 0.62); ctx.lineTo(cx - R * 0.14, sy - R * 0.9); ctx.lineTo(cx, sy - R * 1.1);
          ctx.lineTo(cx + R * 0.14, sy - R * 0.9); ctx.lineTo(cx + R * 0.27, sy - R * 0.62); ctx.lineTo(cx + R * 0.27, sy - R * 0.36); ctx.lineTo(cx + R * 0.38, sy - R * 0.36);
          ctx.lineTo(cx + R * 0.38, sy - R * 0.2); ctx.lineTo(cx + R * 0.3, sy - R * 0.2); ctx.lineTo(cx + R * 0.3, sy); ctx.closePath();
        };
        path(); ctx.globalAlpha = th; ctx.fillStyle = '#0c0407'; ctx.fill();
        ctx.setLineDash([R * 6, R * 6]); ctx.lineDashOffset = R * 6 * (1 - th); ctx.strokeStyle = lg; ctx.lineWidth = 2.4; ctx.stroke(); ctx.setLineDash([]);
        ctx.globalAlpha = 1;
        // ghế: người ngồi trên Đế Tọa
        const sit = eOut(seg(p, 0.6, 0.85));
        ctx.globalCompositeOperation = 'lighter';
        glow(ctx, cx, sy - R * 0.45, R * 0.5 * sit, '#fff7d6', 0.4);
        seated(ctx, cx, sy - R * 0.22, R * 0.2, '#fff1f2', 0.95 * sit);
        // vương miện chín tia
        for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * 0.2; line(ctx, cx + Math.cos(a) * R * 0.2, sy - R * 0.6 + Math.sin(a) * R * 0.2, cx + Math.cos(a) * R * 0.4, sy - R * 0.6 + Math.sin(a) * R * 0.4, k % 2 ? '#fde68a' : '#fda4af', 2, 0.9 * sit); }
        glyph(ctx, '帝', cx, sy - R * 1.25, R * 0.14, '#fde68a', 0.9 * sit);
      }
      ctx.globalCompositeOperation = 'lighter';
      // sóng chấn dưới bệ
      for (let k = 0; k < 4; k++) {
        const age = (t * 0.4 + k / 4) % 1;
        strokeEllipse(ctx, cx, gy, R * (0.4 + age * 1.1), R * (0.4 + age * 1.1) * 0.2, k % 2 ? CRIM : GOLD, 2, 0.6 * (1 - age) * seg(p, 0.5, 0.7));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  15 · ĐẠI ĐẠO CHI THƯỢNG
   *  Sau Đế Tọa: tu bảy mươi hai bảo điện, ba mươi sáu thiên cung, thành Đạo,
   *  ký thác Chung Cực Hư Không, tu Đạo Thụ, Đạo Hoa, Đạo Quả.
   * ========================================================================= */
  SCENES[15] = {
    init(E, rand) {
      const br = [];
      (function grow(x, y, ang, len, d, w) {
        const x2 = x + Math.sin(ang) * len, y2 = y - Math.cos(ang) * len;
        br.push({ x, y, x2, y2, d, w });
        if (d >= 8) return;
        const sp = 0.3 + rand() * 0.22;
        grow(x2, y2, ang - sp * (0.8 + rand() * 0.5), len * (0.72 + rand() * 0.08), d + 1, w * 0.7);
        grow(x2, y2, ang + sp * (0.8 + rand() * 0.5), len * (0.72 + rand() * 0.08), d + 1, w * 0.7);
        if (d < 3 && rand() < 0.5) grow(x2, y2, ang + (rand() - 0.5) * 0.3, len * 0.66, d + 1, w * 0.6);
      })(0, 0.82, 0, 0.31, 0, 0.036);
      const tips = br.filter(b => b.d === 8);
      const cand = br.filter(b => b.d === 5).sort((a, b) => a.x2 - b.x2);
      const fruit = [];
      for (let i = 0; i < 7; i++) fruit.push(cand[Math.min(cand.length - 1, Math.floor(((i + 0.5) / 7) * cand.length))]);
      return { br, tips, fruit, dust: Array.from({ length: 90 }, () => ({ a: rand() * TAU, r: rand(), s: 0.6 + rand() * 1.6, ph: rand() * TAU })) };
    },
    draw(ctx, E, S) {
      const { cx, cy, R, W, t, p } = E;
      const SQ = 0.44, HX = clamp((W * 0.47) / R, 1, 1.6);
      ctx.globalCompositeOperation = 'lighter';
      mist(ctx, cx, cy, R * 1.5, R * 1.3, '#7f1d1d', 0.35);
      mist(ctx, cx, cy - R * 0.3, R * 1.0, R * 0.9, '#fbbf24', 0.2 * seg(p, 0.3, 0.8));
      // Chung Cực Hư Không: vòng sóng lan tỏa
      for (let k = 0; k < 4; k++) { const a = (t * 0.2 + k / 4) % 1; strokeCircle(ctx, cx, cy - R * 0.1, R * (0.2 + a * 1.4), '#fde68a', 1, 0.28 * (1 - a)); }
      for (const d of S.dust) glow(ctx, cx + Math.cos(d.a + t * 0.03) * d.r * R * 1.4 * HX, cy + Math.sin(d.a + t * 0.03) * d.r * R * 1.1, d.s * 3, '#fde68a', 0.2 + 0.2 * Math.sin(t * 2 + d.ph));
      glyph(ctx, '道', cx, cy - R * 0.25, R * 1.2, '#7f1d1d', 0.3 * seg(p, 0.1, 0.6), 900);

      // 72 bảo điện (vòng trong) và 36 thiên cung (vòng ngoài)
      for (let i = 0; i < 72; i++) {
        const a = (i / 72) * TAU + t * 0.06, lit = eOut(seg(p, 0.12 + (i / 72) * 0.4, 0.2 + (i / 72) * 0.4));
        glow(ctx, cx + Math.cos(a) * R * 0.74 * HX, cy + Math.sin(a) * R * 0.74 * SQ + R * 0.1, 5, '#fde68a', 0.8 * lit);
      }
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * TAU - t * 0.05, lit = eOut(seg(p, 0.2 + (i / 36) * 0.4, 0.28 + (i / 36) * 0.4));
        const x = cx + Math.cos(a) * R * 1.0 * HX, y = cy + Math.sin(a) * R * 1.0 * SQ + R * 0.1, s = R * 0.028;
        glow(ctx, x, y, s * 3.4, '#fbbf24', 0.5 * lit);
        if (lit > 0.05) { ctx.save(); ctx.globalAlpha *= lit; ctx.fillStyle = '#fff7d6'; ctx.fillRect(x - s * 0.5, y - s * 0.2, s, s * 0.7); ctx.beginPath(); ctx.moveTo(x - s * 0.9, y - s * 0.2); ctx.lineTo(x, y - s * 1.1); ctx.lineTo(x + s * 0.9, y - s * 0.2); ctx.closePath(); ctx.fill(); ctx.restore(); }
      }
      strokeEllipse(ctx, cx, cy + R * 0.1, R * 1.0 * HX, R * 1.0 * SQ, '#fbbf24', 1, 0.3 * seg(p, 0.2, 0.5));
      strokeEllipse(ctx, cx, cy + R * 0.1, R * 0.74 * HX, R * 0.74 * SQ, '#fde68a', 1, 0.3 * seg(p, 0.1, 0.4));

      // Đạo Thụ lớn dần
      const ox = cx, oy = cy;
      for (const b of S.br) {
        const q = eOut(seg(p, 0.06 + b.d * 0.075, 0.06 + b.d * 0.075 + 0.1));
        if (q <= 0) continue;
        const x2 = lerp(b.x, b.x2, q), y2 = lerp(b.y, b.y2, q), wd = Math.max(1, b.w * R * (b.d === 0 ? 1 : 0.9));
        const f = b.d / 8;
        line(ctx, ox + b.x * R, oy + b.y * R, ox + x2 * R, oy + y2 * R, rgba('#f59e0b', 1), wd * 2.4, 0.2);
        line(ctx, ox + b.x * R, oy + b.y * R, ox + x2 * R, oy + y2 * R, f < 0.4 ? '#fcd34d' : '#fde68a', wd, f < 0.6 ? 0.95 : 0.7);
      }
      // Đạo Hoa nở ở đầu cành
      const fl = seg(p, 0.7, 0.92);
      if (fl > 0) S.tips.forEach((b, i) => {
        const x = ox + b.x2 * R, y = oy + b.y2 * R, k = eBack(clamp(fl * 1.4 - (i % 7) * 0.05));
        glow(ctx, x, y, R * 0.013 * k, i % 3 ? '#fb7185' : '#fbbf24', 0.5);
        for (let q = 0; q < 5; q++) { const a = (q / 5) * TAU + t * 0.3 + i; line(ctx, x, y, x + Math.cos(a) * R * 0.009 * k, y + Math.sin(a) * R * 0.009 * k, '#ffe4e6', 1.4, 0.7); }
      });
      // Đạo Quả chín
      const fr = eOut(seg(p, 0.84, 1.0));
      S.fruit.forEach((b, i) => {
        const x = ox + b.x2 * R, y = oy + b.y2 * R + R * 0.02 * Math.sin(t * 1.3 + i);
        glow(ctx, x, y, R * 0.18 * fr, '#f59e0b', 0.9); glow(ctx, x, y, R * 0.08 * fr, '#fff7d6', 1);
        strokeCircle(ctx, x, y, R * 0.06 * fr, '#fde68a', 1.6, 0.95); strokeCircle(ctx, x, y, R * (0.08 + 0.03 * pulse(t, 0.8)) * fr, '#fbbf24', 1, 0.5);
      });
      // gốc cây: vầng sáng mặt đất
      mist(ctx, cx, cy + R * 0.82, R * 0.6, R * 0.12, '#fbbf24', 0.5 * seg(p, 0, 0.2));
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  /* =========================================================================
   *  HỒ SƠ TỪNG CẢNH GIỚI: lời dẫn theo nhịp, thơ, lore, bảng màu, lúc lóe sáng
   *  (nguồn lore: hệ thống cảnh giới Mục Thần Ký — Thần Tàng & Thiên Cung)
   * ========================================================================= */
  const PROFILES = {
    2: {
      name: 'Linh Thai Cảnh', icon: 'fa-spa', han: '灵胎', intro: 4.2,
      rgb: '56,189,248', accent: '#38bdf8', bg1: '#0a1830', bg2: '#03060f', shake: 0.5,
      kicker: 'Linh Thai Thần Tàng • Phá Bích Thành Công', heading: 'Linh Thai Khai Linh!',
      tier: 'Thần Tàng thứ nhất • Linh Thai Khai Linh', btn: 'Thu Liễm Linh Thai • Củng Cố Cảnh Giới',
      poem: '“Một điểm linh quang trong sọ, trời đất trong thân tự mở — Linh Thai đã khai, đạo đồ khởi bước!”',
      lore: 'Linh Thai khởi linh tính, khai mở thiên địa trong thân: cao là thiên, trầm là địa, Linh Thai đứng giữa làm trung tâm, dưới chân là Linh Đài.',
      beats: [{ at: 0, t: 'Linh Thai khởi linh tính…' }, { at: 0.36, t: 'Phá Bích!' }, { at: 0.5, t: 'Cao là thiên, trầm là địa — Linh Thai an tọa trên Linh Đài' }],
      flash: [{ at: 0.38, a: 0.95 }]
    },
    3: {
      name: 'Ngũ Diệu Cảnh', icon: 'fa-star-of-life', han: '五曜', intro: 4.2,
      rgb: '52,211,153', accent: '#34d399', bg1: '#06231b', bg2: '#02070a', shake: 0.45,
      kicker: 'Ngũ Diệu Thần Tàng • Phá Bích Thành Công', heading: 'Ngũ Diệu Quy Vị!',
      tier: 'Thần Tàng thứ hai • Ngũ Hành Tinh Thần', btn: 'Vận Chuyển Ngũ Hành • Củng Cố Cảnh Giới',
      poem: '“Kim Mộc Thủy Hỏa Thổ, năm sao xoay quanh Linh Đài — ngũ hành tương sinh, vận chuyển không dừng!”',
      lore: 'Lấy Linh Thai làm trung tâm, mượn Kim Mộc Thủy Hỏa Thổ trên trời định tinh vị trong thân, dùng nguyên khí xung kích, sinh ra năm ngôi sao quay quanh Linh Đài.',
      beats: [{ at: 0, t: 'Mượn ngũ tinh trên trời, định tinh vị trong thân…' }, { at: 0.3, t: 'Nguyên khí xung kích — Mộc, Hỏa, Thổ, Kim, Thủy lần lượt sinh' }, { at: 0.76, t: 'Ngũ Diệu quay quanh Linh Đài — Phá Bích!' }],
      flash: [{ at: 0.78, a: 0.8 }]
    },
    4: {
      name: 'Lục Hợp Cảnh', icon: 'fa-compass', han: '六合', intro: 4.2,
      rgb: '16,185,129', accent: '#6ee7b7', bg1: '#06251c', bg2: '#02070a', shake: 0.5,
      kicker: 'Lục Hợp Thần Tàng • Phá Bích Thành Công', heading: 'Lục Hợp Thành Tựu!',
      tier: 'Thần Tàng thứ ba • Thân Ý Khí Hồn Linh Thiên', btn: 'Hợp Nhất Lục Hợp • Củng Cố Cảnh Giới',
      poem: '“Thân ý khí hồn linh thiên địa, sáu mối hợp thành một — Đông Tây Nam Bắc Thượng Hạ đều về một thân!”',
      lore: 'Linh Đài sinh đại lục, đại lục định hình: thân hợp ý, ý hợp khí, khí hợp hồn, hồn hợp linh, linh hợp thiên địa, thiên địa hợp thân.',
      beats: [{ at: 0, t: 'Linh Đài hóa đại lục, đại lục định hình…' }, { at: 0.24, t: 'Thân hợp ý • ý hợp khí • khí hợp hồn • hồn hợp linh' }, { at: 0.62, t: 'Linh hợp thiên địa, thiên địa hợp thân' }, { at: 0.86, t: 'Lục Hợp thành — Phá Bích!' }],
      flash: [{ at: 0.86, a: 0.85 }]
    },
    5: {
      name: 'Thất Tinh Cảnh', icon: 'fa-moon', han: '七星', intro: 4.2,
      rgb: '167,139,250', accent: '#c4b5fd', bg1: '#170a33', bg2: '#05030c', shake: 0.45,
      kicker: 'Thất Tinh Thần Tàng • Nguyên Thần Xuất Khiếu', heading: 'Thất Tinh Hợp Nhất!',
      tier: 'Thần Tàng thứ tư • Nhật Nguyệt Ngũ Diệu', btn: 'Thu Nguyên Thần • Củng Cố Cảnh Giới',
      poem: '“Nhật Nguyệt cùng Ngũ Diệu thành Thất Tinh, nguyên thần rời khiếu — một niệm đã thấy vạn dặm!”',
      lore: 'Lục Hợp thành thì sinh Nhật Nguyệt, cùng Ngũ Diệu hợp thành Thất Tinh; linh hồn dung hội tinh nguyên, nguyên thần cùng nhục thân nhất thể và có thể xuất khiếu.',
      beats: [{ at: 0, t: 'Lục Hợp thành tựu, Nhật Nguyệt sinh ra…' }, { at: 0.35, t: 'Nhật • Nguyệt • Kim • Mộc • Thủy • Hỏa • Thổ — Thất Tinh hợp nhất' }, { at: 0.72, t: 'Nguyên thần xuất khiếu — Phá Bích!' }],
      flash: [{ at: 0.74, a: 0.85 }]
    },
    6: {
      name: 'Thiên Nhân Cảnh', icon: 'fa-cloud-sun', han: '天人', intro: 4.2,
      rgb: '192,132,252', accent: '#d8b4fe', bg1: '#1a0b2e', bg2: '#05030a', shake: 0.55,
      kicker: 'Thiên Nhân Thần Tàng • Thiên Địa Cực Thành', heading: 'Thiên Nhân Hiển Hóa!',
      tier: 'Thần Tàng thứ năm • Nhật Nguyệt Tinh Đẩu', btn: 'Ngao Du Thái Hư • Củng Cố Cảnh Giới',
      poem: '“Nhật nguyệt tinh đẩu treo đỉnh đầu, Thiên Địa Cực thành — nguyên thần hiển hóa, ngao du Thái Hư!”',
      lore: 'Nhật nguyệt tinh đẩu được diễn sinh, Lục Hợp bao quanh Linh Thai, Ngũ Diệu giăng trời, Thất Tinh treo đỉnh — nguyên thần hiển hóa thành hình, du ngoạn Thái Hư.',
      beats: [{ at: 0, t: 'Linh Thai đại thành, diễn sinh nhật nguyệt tinh đẩu…' }, { at: 0.3, t: 'Lục Hợp vây quanh, Ngũ Diệu giăng trời, Thất Tinh treo đỉnh — Thiên Địa Cực!' }, { at: 0.6, t: 'Nguyên thần hiển hóa, du ngoạn Thái Hư — Phá Bích!' }],
      flash: [{ at: 0.62, a: 0.9 }]
    },
    7: {
      name: 'Sinh Tử Cảnh', icon: 'fa-yin-yang', han: '生死', intro: 4.2,
      rgb: '244,114,182', accent: '#f9a8d4', bg1: '#200820', bg2: '#050108', shake: 0.55,
      kicker: 'Sinh Tử Thần Tàng • U Đô Tương Thông', heading: 'Sinh Tử Tương Thông!',
      tier: 'Thần Tàng thứ sáu • Sinh Tử Nhất Tuyến', btn: 'Nối Liền Sinh Tử • Củng Cố Cảnh Giới',
      poem: '“Trên là Sinh, dưới là U Đô — sinh tử một đường nối liền, từ đây không còn sợ cửa quỷ môn!”',
      lore: 'Nguyên thần đủ mạnh, nối liền sinh tử: cõi Tử là U Đô ẩn dưới Linh Đài, dưới chân nguyên thần; cõi Sinh ở phía trên.',
      beats: [{ at: 0, t: 'Nguyên thần đủ mạnh, nối liền sinh tử…' }, { at: 0.3, t: 'Trên là Sinh — dưới chân Linh Đài, U Đô hiển hiện' }, { at: 0.84, t: 'Sinh Tử tương thông — Phá Bích!' }],
      flash: [{ at: 0.84, a: 0.9 }]
    },
    8: {
      name: 'Thần Kiều Cảnh', icon: 'fa-archway', han: '神桥', intro: 4.2,
      rgb: '251,146,60', accent: '#fdba74', bg1: '#1f1030', bg2: '#06030a', shake: 0.5,
      kicker: 'Thần Kiều Thần Tàng • Bước Qua Thiên Cung', heading: 'Thần Kiều Nối Liền!',
      tier: 'Thần Tàng thứ bảy • Thần Kiều Thiên Cung', btn: 'Bước Lên Thần Kiều • Củng Cố Cảnh Giới',
      poem: '“Một nhịp Thần Kiều vắt ngang u minh — bước qua là tới Thiên Cung, bỏ lại phàm trần sau lưng!”',
      lore: 'Từ phía trên nguyên thần vươn ra một nhịp cầu — bước lên Thần Kiều mà đến Thiên Cung.',
      beats: [{ at: 0, t: 'Từ đỉnh nguyên thần, một nhịp cầu vươn lên…' }, { at: 0.35, t: 'Từng phiến Thần Kiều nối liền u minh với trời cao' }, { at: 0.9, t: 'Bước qua Thần Kiều, Thiên Cung ngay phía trước — Phá Bích!' }],
      flash: [{ at: 0.93, a: 0.9 }]
    },
    9: {
      name: 'Chân Thần Thiên Cung', icon: 'fa-gopuram', han: '真神', intro: 4.2,
      rgb: '251,191,36', accent: '#fcd34d', bg1: '#2a1505', bg2: '#060302', shake: 0.8,
      kicker: 'Chân Thần • Vượt Nam Thiên Môn', heading: 'Nam Thiên Môn Khai!',
      tier: 'Thiên Cung • Chân Thần Nhập Môn', btn: 'Nhập Thiên Cung • Củng Cố Cảnh Giới',
      poem: '“Gánh áp lực Nam Thiên Môn mà bước vào — từ nay thần đạo mở trước mắt, Chân Thần đã thành!”',
      lore: 'Nguyên thần phi độ Thần Kiều, đứng ngoài Nam Thiên Môn; chịu được áp lực của Nam Thiên Môn mà đi vào bên trong — ấy là Chân Thần.',
      beats: [{ at: 0, t: 'Nguyên thần đứng trước Nam Thiên Môn…' }, { at: 0.2, t: 'Áp lực Nam Thiên Môn đè xuống…' }, { at: 0.5, t: 'Nam Thiên Môn mở — bước vào Thiên Cung!' }],
      flash: [{ at: 0.6, a: 1 }]
    },
    10: {
      name: 'Dao Đài Cảnh', icon: 'fa-gem', han: '瑶台', intro: 4.2,
      rgb: '252,211,77', accent: '#fcd34d', bg1: '#241405', bg2: '#050302', shake: 0.3,
      kicker: 'Thiên Thần • Dao Trì Thiên Cung', heading: 'Đăng Dao Đài!',
      tier: 'Thiên Cung • Dao Trì Dao Đài', btn: 'Ngự Dao Đài • Củng Cố Cảnh Giới',
      poem: '“Dao Trì sóng ngọc, Dao Đài nở sen — một bước tới Thiên Trì, thân đã liệt vào hàng Thiên Thần!”',
      lore: 'Nguyên thần tiến sâu vào Thiên Cung, tới Dao Trì — còn gọi Dao Đài, Thiên Trì — người đời gọi là Thiên Thần.',
      beats: [{ at: 0, t: 'Xuyên qua Nam Thiên Môn, tiến sâu vào Thiên Cung…' }, { at: 0.3, t: 'Dao Trì hiện ra — hồ trời sóng ngọc' }, { at: 0.6, t: 'Dao Đài nở sen — vị liệt Thiên Thần!' }],
      flash: [{ at: 0.55, a: 0.6 }]
    },
    11: {
      name: 'Trảm Thần Đài', icon: 'fa-khanda', han: '斩神台', intro: 4.4,
      rgb: '239,68,68', accent: '#fca5a5', bg1: '#2a0707', bg2: '#050101', shake: 1,
      kicker: 'Trảm Thần Đài • Một Đao Không Diệt', heading: 'Trảm Thần Bất Diệt!',
      tier: 'Thiên Cung • Qua Đài Tu Vi Thăng Một Tầng', btn: 'Vượt Trảm Thần Đài • Củng Cố Cảnh Giới',
      poem: '“Trảm Thần Đài chém không đứt đạo tâm — qua được một đao, tu vi liền lên một tầng!”',
      lore: 'Qua được Trảm Thần Đài thì tu vi lên một tầng; không qua được thì nguyên thần bị Trảm Thần Đài chém chết.',
      beats: [{ at: 0, t: 'Nguyên thần bước lên Trảm Thần Đài…' }, { at: 0.18, t: 'Đao quang giáng xuống — qua được thì lên một tầng, không qua thì thần diệt!' }, { at: 0.62, t: 'Một đao không diệt — Phá Cảnh!' }],
      flash: [{ at: 0.2, a: 0.5, col: '#ef4444' }, { at: 0.36, a: 0.5, col: '#ef4444' }, { at: 0.52, a: 0.75, col: '#ffffff' }, { at: 0.64, a: 0.9, col: '#fbbf24' }]
    },
    12: {
      name: 'Ngọc Kinh Cảnh', icon: 'fa-crown', han: '玉京', intro: 4.2,
      rgb: '251,191,36', accent: '#fcd34d', bg1: '#3a0d0d', bg2: '#070203', shake: 0.5,
      kicker: 'Ngọc Kinh Thành • Thiên Đế Cư Ngụ', heading: 'Nhập Ngọc Kinh!',
      tier: 'Thiên Cung • Ngọc Kinh Thành', btn: 'Ngự Ngọc Kinh • Củng Cố Cảnh Giới',
      poem: '“Lầu ngọc Ngọc Kinh mở cửa đón người — nơi Thiên Đế cư ngụ, nay đã có chỗ cho ngươi đặt chân!”',
      lore: 'Ngọc Kinh Thành là nơi Thiên Đế cư ngụ.',
      beats: [{ at: 0, t: 'Nguyên thần đến Ngọc Kinh Thành…' }, { at: 0.3, t: 'Lầu son điện ngọc nối nhau mọc lên' }, { at: 0.7, t: 'Nơi Thiên Đế cư ngụ — Ngọc Kinh mở cửa!' }],
      flash: [{ at: 0.66, a: 0.8 }]
    },
    13: {
      name: 'Lăng Tiêu Cảnh', icon: 'fa-dragon', han: '凌霄', intro: 4.2,
      rgb: '245,158,11', accent: '#fbbf24', bg1: '#3a0d0d', bg2: '#070203', shake: 0.9,
      kicker: 'Lăng Tiêu Điện • Nhất Nhị Thế Gian', heading: 'Vào Lăng Tiêu Điện!',
      tier: 'Thiên Cung • Lăng Tiêu Bảo Điện', btn: 'Ngự Lăng Tiêu • Củng Cố Cảnh Giới',
      poem: '“Lăng Tiêu Điện sừng sững trên mây xanh — bước vào được điện này, đã là nhất nhì thế gian!”',
      lore: 'Lăng Tiêu Điện nằm trong Ngọc Kinh Thành; vào được điện này đã là nhân vật số một số hai thế gian.',
      beats: [{ at: 0, t: 'Rời Ngọc Kinh, hướng thẳng Lăng Tiêu…' }, { at: 0.3, t: 'Rồng cuộn mây xanh, một bước xuyên tiêu hán' }, { at: 0.78, t: 'Vào Lăng Tiêu Điện — nhất nhì thế gian!' }],
      flash: [{ at: 0.22, a: 0.4 }, { at: 0.5, a: 0.4 }, { at: 0.8, a: 0.85 }]
    },
    14: {
      name: 'Đế Tọa Cảnh', icon: 'fa-chess-king', han: '帝座', intro: 4.4,
      rgb: '244,63,94', accent: '#fda4af', bg1: '#2a0610', bg2: '#050103', shake: 1,
      kicker: 'Đế Tọa • Tiên Ma Cúi Đầu', heading: 'Đăng Lâm Đế Tọa!',
      tier: 'Thiên Cung • Đế Tọa Chí Tôn', btn: 'Ngự Đế Tọa • Củng Cố Cảnh Giới',
      poem: '“Một ngai Đế Tọa giữa Hư Không — Tiên giới đại lão, Ma giới thiên vương đều phải cúi đầu!”',
      lore: 'Đế Tọa — đại lão của Tiên giới, thiên vương của Ma giới.',
      beats: [{ at: 0, t: 'Chín tầng trời lặng đi…' }, { at: 0.25, t: 'Đế Tọa hiện giữa Hư Không — Tiên quang bên trái, Ma diễm bên phải' }, { at: 0.62, t: 'Ngồi lên Đế Tọa — Tiên Ma đều phải cúi đầu!' }],
      flash: [{ at: 0.62, a: 0.95 }]
    },
    15: {
      name: 'Đại Đạo Chi Thượng', icon: 'fa-sun', han: '大道', intro: 4.6,
      rgb: '253,230,138', accent: '#fde68a', bg1: '#3a0d0d', bg2: '#070203', shake: 0.8,
      kicker: 'Đạo Thụ • Đạo Hoa • Đạo Quả', heading: 'Đại Đạo Chi Thượng!',
      tier: 'Vượt Trên Đế Tọa • Chung Cực Hư Không', btn: 'Quy Về Đại Đạo • Củng Cố Cảnh Giới',
      poem: '“Đạo Thụ vươn cao, Đạo Hoa nở rộ, Đạo Quả viên mãn — trên Đế Tọa còn có Đại Đạo, và ngươi đã bước tới!”',
      lore: 'Sau Đế Tọa là tu bảy mươi hai bảo điện, ba mươi sáu thiên cung, thành Đạo, ký thác Chung Cực Hư Không, tu Đạo Thụ, Đạo Hoa, Đạo Quả.',
      beats: [{ at: 0, t: 'Trên Đế Tọa vẫn còn Đại Đạo…' }, { at: 0.25, t: 'Ba mươi sáu thiên cung, bảy mươi hai bảo điện hiển hóa' }, { at: 0.7, t: 'Đạo Thụ nảy mầm — Đạo Hoa nở, Đạo Quả thành!' }],
      flash: [{ at: 0.72, a: 0.6 }, { at: 0.95, a: 1 }]
    }
  };

  /* =========================================================================
   *  ÂM THANH RIÊNG TỪNG CẢNH GIỚI — tổng hợp bằng Web Audio, không cần file
   * ========================================================================= */
  function createAudio() {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      const ctx = new AC();
      if (ctx.state === 'suspended' && ctx.resume) ctx.resume().catch(() => {});
      const master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = nb.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      return { ctx, master, nb, t0: ctx.currentTime + 0.06 };
    } catch (_) { return null; }
  }
  function tone(A, f, at, dur, o) {
    o = o || {};
    const vol = Math.max(0.0002, o.vol === undefined ? 0.08 : o.vol), att = o.att || 0.012;
    const osc = A.ctx.createOscillator(), g = A.ctx.createGain(), t = A.t0 + at;
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(A.master);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  function noise(A, at, dur, o) {
    o = o || {};
    const vol = Math.max(0.0002, o.vol === undefined ? 0.05 : o.vol), att = o.att || 0.03;
    const src = A.ctx.createBufferSource(), fl = A.ctx.createBiquadFilter(), g = A.ctx.createGain(), t = A.t0 + at;
    src.buffer = A.nb; src.loop = true;
    fl.type = o.type || 'bandpass'; fl.Q.value = o.q || 1;
    fl.frequency.setValueAtTime(o.f0 || 800, t);
    if (o.f1) fl.frequency.exponentialRampToValueAtTime(o.f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(fl); fl.connect(g); g.connect(A.master);
    src.start(t); src.stop(t + dur + 0.05);
  }
  const bell = (A, f, at, dur, vol) => [[1, 1, 1], [2.76, 0.5, 0.45], [5.4, 0.25, 0.25], [8.9, 0.12, 0.15]].forEach(m => tone(A, f * m[0], at, Math.max(0.15, dur * m[2]), { vol: vol * m[1], att: 0.004 }));
  const pluck = (A, f, at, vol) => { tone(A, f, at, 0.9, { vol, att: 0.004 }); tone(A, f * 2, at, 0.4, { vol: vol * 0.35, att: 0.004, type: 'triangle' }); };
  const thump = (A, at, vol, f) => tone(A, (f || 70) * 2, at, 0.38, { vol: vol === undefined ? 0.25 : vol, to: (f || 70) * 0.6, att: 0.004 });
  const pad = (A, freqs, at, dur, vol) => freqs.forEach(f => tone(A, f, at, dur, { vol, att: dur * 0.3 }));

  const SOUNDS = {
    2(A, IN) { // nhịp tim Linh Thai → vỡ bích → chuông thiên địa
      for (let k = 0; k < 5; k++) { thump(A, k * 0.78, 0.1 + 0.04 * k, 58); thump(A, k * 0.78 + 0.22, 0.07 + 0.03 * k, 52); }
      noise(A, 0.38 * IN, 0.6, { type: 'highpass', f0: 2500, f1: 7000, vol: 0.12, att: 0.005 });
      tone(A, 2400, 0.38 * IN, 0.35, { vol: 0.05, to: 600 });
      [523, 784, 1046].forEach((f, i) => bell(A, f, 0.4 * IN + i * 0.08, 2.6, 0.07));
    },
    3(A, IN) { // ngũ âm: Mộc(角) Hỏa(徵) Thổ(宮) Kim(商) Thủy(羽)
      [659.3, 784, 523.3, 587.3, 880].forEach((f, i) => pluck(A, f, (0.08 + 0.135 * i + 0.03) * IN, 0.11));
      tone(A, 110, 0, IN, { vol: 0.05, att: 1 });
      [523.3, 659.3, 784, 1046].forEach((f, i) => bell(A, f, 0.76 * IN + i * 0.05, 2.4, 0.06));
    },
    4(A, IN) { // sáu âm hòa thành một
      tone(A, 110, 0, IN + 1, { vol: 0.07, att: 1.2 });
      [220, 330, 440, 554, 660, 880].forEach((f, k) => bell(A, f, (0.26 + 0.1 * k + 0.02) * IN, 1.8, 0.06));
      thump(A, 0.86 * IN, 0.28, 55);
      pad(A, [220, 330, 440, 660], 0.86 * IN, 2.6, 0.04);
    },
    5(A, IN) { // bảy nốt Thất Tinh + gió xuất khiếu
      [523, 587, 659, 698, 784, 880, 988].forEach((f, i) => pluck(A, f, (0.06 + 0.078 * i + 0.03) * IN, 0.09));
      tone(A, 98, 0.06 * IN, 1.8, { vol: 0.09, att: 0.05 });
      noise(A, 0.66 * IN, 1.1, { type: 'highpass', f0: 1500, f1: 8000, vol: 0.06, att: 0.4 });
      [1318, 1568, 1976].forEach((f, i) => bell(A, f, 0.74 * IN + i * 0.1, 2.2, 0.045));
    },
    6(A, IN) { // trầm vũ trụ + gió Thái Hư
      tone(A, 55, 0, IN + 1.5, { vol: 0.1, att: 1.5 }); tone(A, 82.4, 0.3, IN + 1, { vol: 0.07, att: 1.4 });
      noise(A, 0.62 * IN, 1.4, { type: 'bandpass', f0: 300, f1: 3200, q: 0.8, vol: 0.07, att: 0.7 });
      pad(A, [220, 277, 330, 440], 0.58 * IN, 3, 0.05);
      bell(A, 880, 0.62 * IN, 2.6, 0.06);
    },
    7(A, IN) { // chuông Tử trầm — chuông Sinh trong
      bell(A, 98, 0, 3.4, 0.16);
      noise(A, 0, IN, { type: 'lowpass', f0: 420, vol: 0.05, att: 1.2 });
      bell(A, 880, 0.45 * IN, 2.4, 0.07); bell(A, 1318, 0.5 * IN, 2, 0.04);
      thump(A, 0.84 * IN, 0.3, 55); bell(A, 98, 0.84 * IN, 3, 0.14); bell(A, 880, 0.84 * IN, 3, 0.08);
    },
    8(A, IN) { // cầu dựng lên: lướt âm + tiếng lách cách từng phiến
      tone(A, 220, 0.08 * IN, 0.6 * IN, { vol: 0.05, to: 880, att: 0.4 });
      for (let i = 0; i < 18; i++) tone(A, 1500 + (i % 4) * 160, (0.08 + (i / 17) * 0.6) * IN, 0.07, { vol: 0.035, type: 'triangle', att: 0.003 });
      bell(A, 1046, 0.93 * IN, 2.6, 0.08); bell(A, 1568, 0.95 * IN, 2.4, 0.05);
      pad(A, [330, 440, 554], 0.7 * IN, 2.6, 0.04);
    },
    9(A, IN) { // áp lực đè → cửa mở nghiến → chuông vang
      noise(A, 0, 0.5 * IN, { type: 'lowpass', f0: 140, vol: 0.2, att: 0.8 });
      tone(A, 55, 0.05 * IN, 0.5 * IN, { vol: 0.07, type: 'sawtooth', att: 0.8 });
      noise(A, 0.48 * IN, 0.32 * IN, { type: 'bandpass', f0: 320, f1: 150, q: 2, vol: 0.12, att: 0.1 });
      bell(A, 110, 0.5 * IN, 4, 0.22);
      pad(A, [440, 554, 659, 880], 0.58 * IN, 2.8, 0.04);
    },
    10(A, IN) { // giọt nước + hạc cầm ngũ cung
      [0.1, 0.5, 0.9, 1.5, 2.1, 2.7].forEach((a, i) => tone(A, 1300 - i * 60, a, 0.28, { vol: 0.05, to: 520, att: 0.004 }));
      [523, 587, 659, 784, 880, 1046, 1175].forEach((f, i) => pluck(A, f, (0.12 + 0.09 * i) * IN, 0.08));
      pad(A, [262, 330, 392, 523], 0.55 * IN, 3, 0.04);
    },
    11(A, IN) { // ba nhát đao + chuông kim loại + hợp vàng
      [0.2, 0.36, 0.52].forEach((a, i) => {
        noise(A, a * IN - 0.05, 0.24, { type: 'bandpass', f0: 4200, f1: 800, q: 1.5, vol: 0.14, att: 0.01 });
        bell(A, 740 - i * 90, a * IN + 0.1, 1.2, 0.09);
        thump(A, a * IN + 0.12, 0.16 + 0.06 * i, 60);
      });
      thump(A, 0.52 * IN + 0.12, 0.3, 45);
      pad(A, [392, 523, 659, 784], 0.62 * IN, 2.2, 0.06);
      bell(A, 1046, 0.64 * IN, 2.4, 0.08);
    },
    12(A, IN) { // chuông ngọc dồn dập + chuông đại
      [1318, 1568, 1760, 2093, 2349, 2637, 1976, 1568].forEach((f, k) => bell(A, f, (0.08 + 0.09 * k) * IN, 1.4, 0.04));
      bell(A, 196, 0.5 * IN, 3.4, 0.14);
      bell(A, 98, 0.68 * IN, 4, 0.18);
      pad(A, [262, 392, 523], 0.5 * IN, 3, 0.04);
    },
    13(A, IN) { // rồng gầm + sấm
      tone(A, 70, 0.1 * IN, 1.7, { vol: 0.1, type: 'sawtooth', to: 170, att: 0.5 });
      noise(A, 0.1 * IN, 1.7, { type: 'bandpass', f0: 180, f1: 700, q: 1.2, vol: 0.09, att: 0.6 });
      [0.22, 0.36, 0.5, 0.64].forEach(a => noise(A, a * IN, 0.6, { type: 'lowpass', f0: 160, vol: 0.14, att: 0.01 }));
      noise(A, 0.3 * IN, 1.6, { type: 'highpass', f0: 1800, f1: 5000, vol: 0.03, att: 0.5 });
      bell(A, 523, 0.78 * IN, 3, 0.1); pad(A, [262, 330, 392, 523], 0.76 * IN, 2.8, 0.05);
    },
    14(A, IN) { // trống trận + kèn đế vương
      [0, 0.5, 1.0, 1.25, 1.5, 2.0, 2.25, 2.5, 3.0].forEach(a => thump(A, a, 0.26, 52));
      [130.8, 196, 261.6, 392].forEach(f => tone(A, f, 0.34 * IN, 2.4, { vol: 0.03, type: 'sawtooth', att: 0.9 }));
      noise(A, 0.62 * IN, 1.4, { type: 'highpass', f0: 5000, vol: 0.08, att: 0.01 });
      bell(A, 98, 0.62 * IN, 4, 0.2); pad(A, [262, 330, 392, 523], 0.62 * IN, 3, 0.05);
    },
    15(A, IN) { // chuỗi họa âm Đại Đạo + chuông cuối
      for (let h = 1; h <= 8; h++) tone(A, 55 * h, 0.08 * IN + h * 0.2, 3.6, { vol: 0.1 / Math.sqrt(h), att: 1.1 });
      [880, 1318, 1760].forEach((f, i) => bell(A, f, (0.72 + i * 0.04) * IN, 2.8, 0.06));
      for (let i = 0; i < 7; i++) bell(A, 1568 + i * 190, (0.85 + i * 0.015) * IN, 1.2, 0.03);
      bell(A, 98, 0.95 * IN, 5, 0.2);
    }
  };

  function playSound(level, IN) {
    const A = createAudio();
    if (!A) return null;
    try { if (SOUNDS[level]) SOUNDS[level](A, IN); } catch (_) {}
    return A;
  }

  /* =========================================================================
   *  SÂN KHẤU: CSS tự đóng gói + dựng thẻ chiếu chỉ + vòng lặp canvas
   * ========================================================================= */
  const CSS = `
#dao-tribulation-stage.dao-realmfx{--rfx-rgb:250,204,21;--rfx-accent:#facc15;--rfx-bg1:#1a1030;--rfx-bg2:#05030a;
  background:radial-gradient(circle at 50% 42%,var(--rfx-bg1) 0%,var(--rfx-bg2) 78%);-webkit-backdrop-filter:none;backdrop-filter:none;cursor:default}
.dao-realmfx .dao-trib-canvas{z-index:2}
.dao-realmfx .rfx-flash{position:absolute;inset:0;z-index:4;pointer-events:none;opacity:0;
  background:radial-gradient(circle at 50% 44%,var(--rfx-fc,#fff) 0%,rgba(var(--rfx-rgb),.5) 40%,transparent 74%)}
.dao-realmfx .rfx-flash.go{animation:rfxFlash .95s ease-out both}
@keyframes rfxFlash{0%{opacity:var(--rfx-amp,.85)}100%{opacity:0}}
.dao-realmfx .rfx-cine{position:absolute;inset:0;z-index:5;pointer-events:none;display:flex;flex-direction:column;align-items:center;
  justify-content:space-between;padding:clamp(16px,5vh,44px) 1rem clamp(26px,8vh,70px);transition:opacity .7s ease}
.dao-realmfx.is-revealed .rfx-cine{opacity:0}
.dao-realmfx .rfx-han{font-family:"Noto Serif SC","Songti SC","STSong","SimSun",serif;font-weight:900;letter-spacing:.38em;text-indent:.38em;
  font-size:clamp(26px,5.2vw,54px);color:var(--rfx-accent);text-shadow:0 0 26px rgba(var(--rfx-rgb),.85),0 2px 10px rgba(0,0,0,.8);opacity:0;
  animation:rfxHan 1.5s .12s ease-out both}
@keyframes rfxHan{0%{opacity:0;transform:translateY(-12px) scale(1.18);filter:blur(7px)}100%{opacity:1;transform:none;filter:none}}
.dao-realmfx .rfx-beat{max-width:min(660px,92vw);min-height:3.4em;display:flex;align-items:flex-end;justify-content:center;text-align:center;
  font-family:'Cormorant Garamond','Playfair Display',Georgia,serif;font-style:italic;font-weight:700;font-size:clamp(18px,2.7vw,27px);line-height:1.32;
  color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.95),0 0 20px rgba(var(--rfx-rgb),.75)}
.dao-realmfx .rfx-beat span{display:block;animation:rfxBeat .7s ease-out both}
@keyframes rfxBeat{0%{opacity:0;transform:translateY(12px);filter:blur(4px)}100%{opacity:1;transform:none;filter:none}}
.dao-realmfx .rfx-skiphint{position:absolute;right:16px;bottom:12px;z-index:6;font-size:11px;letter-spacing:.08em;color:rgba(255,255,255,.5);
  pointer-events:none;transition:opacity .5s}
.dao-realmfx.is-revealed .rfx-skiphint{opacity:0}
.dao-realmfx .dao-trib-decree{opacity:0;pointer-events:none;animation:none;max-height:calc(100vh - 2rem);max-height:calc(100dvh - 2rem);overflow-y:auto;scrollbar-width:none;color:#fff;
  border-color:rgba(var(--rfx-rgb),.78);
  background:radial-gradient(circle at 50% 0%,rgba(var(--rfx-rgb),.24) 0%,transparent 62%),linear-gradient(165deg,rgba(14,12,22,.95) 0%,rgba(6,5,10,.97) 100%);
  box-shadow:0 28px 70px rgba(0,0,0,.85),0 0 56px rgba(var(--rfx-rgb),.4),inset 0 1px 0 rgba(255,255,255,.2)}
.dao-realmfx .dao-trib-decree::-webkit-scrollbar{display:none}
.dao-realmfx.is-revealed .dao-trib-decree{pointer-events:auto;animation:daoTribCardRise .72s cubic-bezier(.16,1,.3,1) both}
.dao-realmfx .dao-trib-kicker{background:rgba(var(--rfx-rgb),.14);border-color:rgba(var(--rfx-rgb),.48);color:var(--rfx-accent)}
.dao-realmfx .dao-trib-seal-wrap{border-color:var(--rfx-accent);color:var(--rfx-accent);background:radial-gradient(circle,rgba(var(--rfx-rgb),.28) 0%,rgba(var(--rfx-rgb),.06) 72%);
  box-shadow:0 0 26px rgba(var(--rfx-rgb),.45)}
.dao-realmfx .dao-trib-heading{text-shadow:0 2px 18px rgba(var(--rfx-rgb),.65)}
.dao-realmfx .dao-trib-new-box{background:linear-gradient(135deg,rgba(var(--rfx-rgb),.17) 0%,rgba(0,0,0,.28) 100%);border-color:rgba(var(--rfx-rgb),.58);box-shadow:inset 0 0 22px rgba(var(--rfx-rgb),.15)}
.dao-realmfx .dao-trib-realm-title{background:linear-gradient(90deg,#fff 0%,var(--rfx-accent) 45%,#fff 100%);-webkit-background-clip:text;background-clip:text;
  -webkit-text-fill-color:transparent;filter:drop-shadow(0 2px 10px rgba(var(--rfx-rgb),.45))}
.dao-realmfx .dao-trib-tier-sub{color:var(--rfx-accent)}
.dao-realmfx .dao-trib-old-pill{color:rgba(255,255,255,.8)}
.dao-realmfx .dao-trib-poem{color:rgba(255,255,255,.9)}
.dao-realmfx .rfx-lore{margin:-.3rem 0 1.05rem;padding:.55rem .75rem;border-radius:12px;font-size:.74rem;line-height:1.5;text-align:left;
  color:rgba(255,255,255,.8);background:rgba(255,255,255,.05);border:1px solid rgba(var(--rfx-rgb),.3)}
.dao-realmfx .rfx-lore b{color:var(--rfx-accent);font-weight:800;letter-spacing:.04em}
.dao-realmfx .dao-trib-accept-btn{border-color:rgba(255,255,255,.55);background:linear-gradient(135deg,rgba(var(--rfx-rgb),.95) 0%,rgba(var(--rfx-rgb),.55) 58%,rgba(0,0,0,.6) 150%);
  box-shadow:0 10px 26px rgba(var(--rfx-rgb),.4);text-shadow:0 1px 6px rgba(0,0,0,.7)}
.rfx-shake{animation:rfxShake .62s cubic-bezier(.36,.07,.19,.97) both}
@keyframes rfxShake{10%,90%{transform:translate3d(calc(var(--rfx-sh,6px)*-.25),0,0)}20%,80%{transform:translate3d(calc(var(--rfx-sh,6px)*.5),0,0)}
  30%,50%,70%{transform:translate3d(calc(var(--rfx-sh,6px)*-1),0,0)}40%,60%{transform:translate3d(var(--rfx-sh,6px),0,0)}}
@media (prefers-reduced-motion:reduce){.rfx-shake{animation:none}.dao-realmfx .rfx-han,.dao-realmfx .rfx-beat span{animation:none;opacity:1}}
`;
  function injectCss() {
    if (document.getElementById('dao-realmfx-css')) return;
    const st = document.createElement('style');
    st.id = 'dao-realmfx-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function makeEnv(W, H, t, IN) {
    return { W, H, cx: W / 2, cy: H * 0.44, R: Math.min(W * 0.46, H * 0.42), u: Math.min(W, H), t, p: clamp(t / IN), IN };
  }

  let _cleanup = null;
  function stop() {
    if (_cleanup) { try { _cleanup(); } catch (_) {} _cleanup = null; }
  }

  function play(opts) {
    opts = opts || {};
    const level = Number(opts.level);
    const prof = PROFILES[level], scene = SCENES[level];
    if (!prof || !scene || typeof document === 'undefined') return false;

    stop();
    const old = document.getElementById('dao-tribulation-stage');
    if (old) old.remove();
    injectCss();

    const name = opts.name || prof.name, icon = opts.icon || prof.icon, oldName = opts.oldName || '';
    const IN = prof.intro || 4.2;
    const reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    const stage = document.createElement('div');
    stage.id = 'dao-tribulation-stage';
    stage.className = 'dao-realmfx';
    stage.dataset.realm = String(level);
    stage.style.setProperty('--rfx-rgb', prof.rgb);
    stage.style.setProperty('--rfx-accent', prof.accent);
    stage.style.setProperty('--rfx-bg1', prof.bg1);
    stage.style.setProperty('--rfx-bg2', prof.bg2);
    stage.style.setProperty('--trib-accent', prof.accent);
    stage.style.setProperty('--trib-glow', `rgba(${prof.rgb},0.5)`);
    stage.innerHTML = `
      <canvas id="dao-trib-vfx-canvas" class="dao-trib-canvas"></canvas>
      <div class="rfx-flash"></div>
      <div class="rfx-cine"><div class="rfx-han" aria-hidden="true">${esc(prof.han)}</div><div class="rfx-beat" aria-live="polite"></div></div>
      <div class="rfx-skiphint">Chạm để xem ngay</div>
      <div class="dao-trib-decree" role="dialog" aria-modal="true" aria-label="Đột Phá Cảnh Giới">
        <div class="dao-trib-kicker"><i class="fa-solid fa-wand-magic-sparkles"></i><span>${esc(prof.kicker)}</span></div>
        <div class="dao-trib-seal-wrap"><i class="fa-solid ${esc(icon)}"></i></div>
        <h3 class="dao-trib-heading">${esc(prof.heading)}</h3>
        ${oldName ? `<div class="dao-trib-step-flow"><span class="dao-trib-old-pill">${esc(oldName)}</span><i class="fa-solid fa-angles-right" style="color:var(--rfx-accent);"></i><strong style="color:var(--rfx-accent);">${esc(name)}</strong></div>` : ''}
        <div class="dao-trib-new-box">
          <div class="dao-trib-realm-title">${esc(name)}</div>
          <div class="dao-trib-tier-sub">✦ Cảnh Giới Tầng ${level} / 15 • ${esc(prof.tier)} ✦</div>
        </div>
        <p class="dao-trib-poem">${esc(prof.poem)}</p>
        <div class="rfx-lore"><b>Mục Thần Ký</b> · ${esc(prof.lore)}</div>
        <button type="button" class="dao-trib-accept-btn"><i class="fa-solid fa-hand-sparkles"></i><span>${esc(prof.btn)}</span></button>
      </div>`;
    document.body.appendChild(stage);

    const cvs = stage.querySelector('canvas'), flashEl = stage.querySelector('.rfx-flash');
    const beatEl = stage.querySelector('.rfx-beat'), btn = stage.querySelector('.dao-trib-accept-btn');
    const ctx = cvs.getContext && cvs.getContext('2d');
    const closeFn = () => { if (typeof window.closeTribulationBreakthrough === 'function') window.closeTribulationBreakthrough(); else { stop(); stage.remove(); } };
    btn.addEventListener('click', closeFn);

    let W = 0, H = 0, dpr = 1;
    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = Math.max(320, window.innerWidth || 800); H = Math.max(480, window.innerHeight || 600);
      cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr);
      if (reduce && state.drawn) drawFrame(IN + 0.9);
    };

    const state = { raf: null, revealed: false, revealedAt: 0, skip: 0, beat: -1, drawn: false, errs: 0, flashIdx: 0, timers: [] };
    const S = scene.init(makeEnv(1000, 700, 0, IN), rng(level * 7919));
    const audio = playSound(level, IN);
    const flashes = prof.flash || [];
    const startMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

    function fireFlash(f) {
      flashEl.style.setProperty('--rfx-amp', String(f.a === undefined ? 0.85 : f.a));
      flashEl.style.setProperty('--rfx-fc', f.col || '#ffffff');
      flashEl.classList.remove('go'); void flashEl.offsetWidth; flashEl.classList.add('go');
      const ring = document.createElement('div');
      ring.className = 'dao-trib-ring';
      ring.style.borderColor = f.col || prof.accent;
      stage.appendChild(ring);
      state.timers.push(setTimeout(() => ring.remove(), 1500));
      const layout = document.querySelector('.app-layout');
      if (layout && !reduce) {
        layout.style.setProperty('--rfx-sh', Math.round(3 + 9 * prof.shake * (f.a === undefined ? 0.85 : f.a)) + 'px');
        layout.classList.remove('rfx-shake'); void layout.offsetWidth; layout.classList.add('rfx-shake');
        state.timers.push(setTimeout(() => layout.classList.remove('rfx-shake'), 700));
      }
    }

    function reveal() {
      if (state.revealed) return;
      state.revealed = true; state.revealedAt = nowMs();
      stage.classList.add('is-revealed');
      try { btn.focus({ preventScroll: true }); } catch (_) {}
    }

    function drawFrame(t) {
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.save();
      try { scene.draw(ctx, makeEnv(W, H, t, IN), S); state.drawn = true; }
      catch (e) { state.errs++; if (state.errs === 1 && typeof console !== 'undefined') console.warn('[DaoRealmFX]', e); }
      ctx.restore();
    }

    function frame() {
      if (!stage.isConnected) { stop(); return; }
      const t = (nowMs() - startMs) / 1000 + state.skip, p = clamp(t / IN);
      drawFrame(t);
      if (state.errs > 2) { reveal(); return; }
      while (state.flashIdx < flashes.length && p >= flashes[state.flashIdx].at) { fireFlash(flashes[state.flashIdx]); state.flashIdx++; }
      let bi = -1;
      for (let i = 0; i < prof.beats.length; i++) if (p >= prof.beats[i].at) bi = i;
      if (bi !== state.beat && bi >= 0 && !state.revealed) { state.beat = bi; beatEl.innerHTML = `<span>${esc(prof.beats[bi].t)}</span>`; }
      if (!state.revealed && t >= IN + 0.15) reveal();
      state.raf = requestAnimationFrame(frame);
    }

    function skipIntro() {
      if (state.revealed) return;
      const t = (nowMs() - startMs) / 1000 + state.skip;
      if (t < IN) state.skip += (IN - t) + 0.02;
      while (state.flashIdx < flashes.length - 1) state.flashIdx++;
      if (audio && audio.master) { try { audio.master.gain.linearRampToValueAtTime(0.25, audio.ctx.currentTime + 0.4); } catch (_) {} }
      reveal();
    }

    const onKey = ev => {
      if (!stage.isConnected) return;
      if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
        if (!state.revealed) { ev.preventDefault(); skipIntro(); }
        else if (ev.key !== ' ') closeFn();
      }
    };
    const onStageClick = ev => {
      if (!state.revealed) { skipIntro(); return; }
      if (ev.target === stage && nowMs() - state.revealedAt > 900) closeFn();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', resize);
    stage.addEventListener('click', onStageClick);
    resize();

    _cleanup = () => {
      if (state.raf !== null && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(state.raf);
      state.raf = null;
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', resize);
      state.timers.forEach(clearTimeout);
      const layout = document.querySelector('.app-layout');
      if (layout) layout.classList.remove('rfx-shake');
      if (audio && audio.ctx) { const c = audio.ctx; setTimeout(() => { try { c.close(); } catch (_) {} }, 600); }
    };

    if (reduce) {
      state.skip = IN + 0.9; state.flashIdx = flashes.length;
      drawFrame(IN + 0.9); reveal();
    } else {
      state.raf = requestAnimationFrame(frame);
    }
    return true;
  }

  window.DaoRealmFX = {
    version: '1.0.0',
    play, stop,
    has: level => !!(PROFILES[level] && SCENES[level]),
    levels: Object.keys(PROFILES).map(Number),
    profile: level => PROFILES[level] || null,
    _debug: { SCENES, PROFILES, makeEnv, rng, TAU }
  };
})();
