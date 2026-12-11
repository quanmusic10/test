// language: JavaScript, file: functions/api/shop.js
const SHOP_ITEMS = {
  1:  { name: 'Bùa Miễn Tử',          price: 150,   type: 'consumable' },
  2:  { name: 'Đan Dược X2 Tu Vi',    price: 500,   type: 'consumable' },
  3:  { name: 'Khí Tăng Liên Hoàn',   price: 300,   type: 'consumable' },
  4:  { name: 'Thẻ Đổi Danh',         price: 1000,  type: 'consumable' },

  // 10 Linh Khung Avatar (IDs 5..14)
  5:  { name: 'Chu Tước Niết Bàn',    price: 2000,  type: 'cosmetic', frame: 'fire' },
  6:  { name: 'Thanh Phong Hoa Vũ',   price: 3000,  type: 'cosmetic', frame: 'jade' },
  7:  { name: 'Huyền Băng Tuyết Vũ',  price: 2500,  type: 'cosmetic', frame: 'ice' },
  8:  { name: 'Tinh Hà Mộng Ảnh',     price: 5000,  type: 'cosmetic', frame: 'void' },
  9:  { name: 'Lôi Vân Thiên Phạt',   price: 7000,  type: 'cosmetic', frame: 'thunder' },
  10: { name: 'Thương Long Xuất Hải', price: 15000, type: 'cosmetic', frame: 'dragon' },
  11: { name: 'Đào Hoa Tiên Cảnh',    price: 4500,  type: 'cosmetic', frame: 'sakura' },
  12: { name: 'U Minh Linh Diễm',     price: 8000,  type: 'cosmetic', frame: 'abyss' },
  13: { name: 'Bỉ Ngạn Huyết Vụ',     price: 9500,  type: 'cosmetic', frame: 'bloodmoon' },
  14: { name: 'Cửu Tiêu Tiên Vân',    price: 12000, type: 'cosmetic', frame: 'celestial' },

  // 8 Hiệu Ứng Chữ Đạo Hiệu Động (IDs 21..28)
  21: { name: 'Lôi Điện Chân Danh',   price: 2500,  type: 'name_fx', name_fx: 'neon' },
  22: { name: 'Bích Ngọc Tiên Danh',  price: 3000,  type: 'name_fx', name_fx: 'jade' },
  23: { name: 'Hàn Băng Tuyệt Danh',  price: 3500,  type: 'name_fx', name_fx: 'frost' },
  24: { name: 'Chu Tước Viêm Danh',   price: 4500,  type: 'name_fx', name_fx: 'fire' },
  25: { name: 'Hư Không Tinh Danh',   price: 6000,  type: 'name_fx', name_fx: 'void' },
  26: { name: 'Huyết Ma Chân Danh',   price: 8500,  type: 'name_fx', name_fx: 'blood' },
  27: { name: 'Thất Sắc Lưu Ly Danh', price: 11000, type: 'name_fx', name_fx: 'prism' },
  28: { name: 'Hoàng Kim Đế Danh',    price: 14000, type: 'name_fx', name_fx: 'gold' }
};

const SESSION_TTL = 60 * 60 * 24 * 7;
function json(obj, status = 200) { return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } }); }
function getCookie(req) { const m = (req.headers.get('Cookie') || '').match(/(?:^|;\s*)tsa_session=([^;]+)/); return m ? m[1] : null; }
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

function snapshot(user) {
  return {
    stones: user.spirit_stones || 0,
    inventory: user.inventory || [],
    active_frame: user.active_frame || null,
    active_name_fx: user.active_name_fx || null,
    streak_shield: user.streak_shield || false,
    exp_boost_until: user.exp_boost_until || 0,
    streak: user.streak || 0,
    best_streak: Math.max(Number(user.best_streak) || 0, Number(user.streak) || 0),
    last_streak_date: user.last_streak_date || null,
    name: user.name || null
  };
}

export async function onRequestGet({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env);
  if (!auth) return json({ ok: false, reason: 'no-session' }, 401);
  return json({ ok: true, ...snapshot(auth.user) });
}

export async function onRequestPost({ request, env }) {
  if (!env.TSA_KV) return json({ ok: false, reason: 'server-config' }, 500);
  const auth = await authOf(request, env);
  if (!auth) return json({ ok: false, reason: 'no-session' }, 401);

  let body; try { body = await request.json(); } catch { return json({ ok: false, reason: 'bad-json' }, 400); }
  const action = body.action;

  if (action === 'unequip') {
    const user = auth.user;
    const slot = String(body.slot || 'frame');
    if (slot === 'name_fx') user.active_name_fx = null;
    else if (slot === 'all') { user.active_frame = null; user.active_name_fx = null; }
    else user.active_frame = null;
    await env.TSA_KV.put('auth:user:' + user.email, JSON.stringify(user));
    return json({ ok: true, message: 'Đã tháo trang bị!', ...snapshot(user) });
  }

  const itemId = Number(body.item_id);
  const item = SHOP_ITEMS[itemId];
  if (!item) return json({ ok: false, reason: 'item-not-found' }, 404);

  const user = auth.user;
  user.inventory = user.inventory || [];
  let invEntry = user.inventory.find(x => Number(x.item_id) === itemId);
  const isPermanentCosmetic = item.type === 'cosmetic' || item.type === 'name_fx';

  if (action === 'buy') {
    if (isPermanentCosmetic && invEntry && invEntry.qty > 0) {
      return json({ ok: false, reason: 'already-owned' }, 400);
    }
    if ((user.spirit_stones || 0) < item.price) {
      return json({ ok: false, reason: 'not-enough-stones' }, 400);
    }
    user.spirit_stones = (user.spirit_stones || 0) - item.price;
    user.spiritStones = user.spirit_stones;

    if (invEntry) invEntry.qty = (invEntry.qty || 0) + 1;
    else { invEntry = { item_id: itemId, qty: 1 }; user.inventory.push(invEntry); }

    if (item.type === 'cosmetic') user.active_frame = item.frame;
    if (item.type === 'name_fx') user.active_name_fx = item.name_fx;

    await env.TSA_KV.put('auth:user:' + user.email, JSON.stringify(user));
    return json({ ok: true, message: `Đã mua ${item.name}!`, ...snapshot(user) });
  }

  if (action === 'use') {
    if (!invEntry || invEntry.qty <= 0) {
      return json({ ok: false, reason: 'not-owned' }, 400);
    }

    if (item.type === 'cosmetic') {
      user.active_frame = item.frame;
      await env.TSA_KV.put('auth:user:' + user.email, JSON.stringify(user));
      return json({ ok: true, message: `Đã kích hoạt ${item.name}!`, ...snapshot(user) });
    }

    if (item.type === 'name_fx') {
      user.active_name_fx = item.name_fx;
      await env.TSA_KV.put('auth:user:' + user.email, JSON.stringify(user));
      return json({ ok: true, message: `Đã trang bị đạo hiệu ${item.name}!`, ...snapshot(user) });
    }

    if (itemId === 1) {
      if (user.streak_shield) return json({ ok: false, reason: 'shield-already-active' }, 400);
      user.streak_shield = true;
    } else if (itemId === 2) {
      const base = Math.max(user.exp_boost_until || 0, Date.now());
      user.exp_boost_until = base + 24 * 60 * 60 * 1000;
    } else if (itemId === 3) {
      const vnNowMs = Date.now() + 7 * 60 * 60 * 1000;
      const todayStr = new Date(vnNowMs).toISOString().split('T')[0];
      const yesterdayStr = new Date(vnNowMs - 86400000).toISOString().split('T')[0];
      const prevStreak = Number(user.streak) || 0;
      const curLastDate = user.last_streak_date || (
        user.last_active && prevStreak > 0
          ? new Date(user.last_active + 7 * 60 * 60 * 1000).toISOString().split('T')[0]
          : null
      );
      user.streak = prevStreak + 1;
      user.best_streak = Math.max(Number(user.best_streak) || 0, user.streak);
      if (curLastDate !== todayStr && curLastDate !== yesterdayStr) {
        user.last_streak_date = yesterdayStr;
      }
      user.last_active = Date.now();
    } else if (itemId === 4) {
      const newName = String(body.new_name || '').trim().slice(0, 32);
      if (!newName) return json({ ok: false, reason: 'missing-name' }, 400);
      user.name = newName;
    }

    invEntry.qty = invEntry.qty - 1;
    if (invEntry.qty <= 0) user.inventory = user.inventory.filter(x => Number(x.item_id) !== itemId);

    await env.TSA_KV.put('auth:user:' + user.email, JSON.stringify(user));
    return json({ ok: true, message: `Đã sử dụng ${item.name}!`, ...snapshot(user) });
  }

  return json({ ok: false, reason: 'unknown-action' }, 400);
}

export async function onRequestOptions() {
  return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } });
}
