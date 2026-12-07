const L = require('../_lib');

module.exports = L.handler(async (req, res) => {
  if (req.method !== 'POST') return L.bad(res, 'POST only.', 405);
  const u = process.env.ADMIN_USERNAME, p = process.env.ADMIN_PASSWORD;
  if (!u || !p) throw new L.ConfigError('Server is missing ADMIN_USERNAME or ADMIN_PASSWORD.');
  const { username, password } = req.body || {};
  const ok = L.safeEqual(username || '', u) & L.safeEqual(password || '', p);
  if (!ok) {
    await new Promise(r => setTimeout(r, 700)); // slow down guessing
    return L.bad(res, 'Wrong username or password.', 401);
  }
  const token = L.sign({ u, exp: Date.now() + 8 * 3600 * 1000 });
  res.setHeader('Set-Cookie', `admin_session=${encodeURIComponent(token)}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`);
  res.json({ ok: true });
});
