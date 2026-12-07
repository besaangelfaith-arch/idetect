const L = require('../_lib');

module.exports = L.handler(async (req, res) => {
  if (!L.requireAdmin(req, res)) return;
  const sb = L.sb();

  if (req.method === 'GET') {
    return res.json({ locations: L.must(await sb.from('locations').select('*').order('id')) });
  }
  if (req.method !== 'POST') return L.bad(res, 'Method not allowed.', 405);

  const b = req.body || {};
  const id = Number.isInteger(b.id) ? b.id : null;

  if (b.action === 'add') {
    const name = String(b.name || '').trim();
    const latitude = Number(b.latitude), longitude = Number(b.longitude), radius_m = Math.round(Number(b.radius_m) || 100);
    if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude)) return L.bad(res, 'Name, latitude and longitude are required.');
    if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return L.bad(res, 'Invalid coordinates.');
    if (radius_m < 10 || radius_m > 5000) return L.bad(res, 'Radius must be 10 to 5000 meters.');
    L.must(await sb.from('locations').insert({ name, latitude, longitude, radius_m }));
    return res.json({ ok: true, message: 'Location added.' });
  }
  if (b.action === 'toggle' && id) {
    const cur = L.must(await sb.from('locations').select('is_active').eq('id', id).single());
    L.must(await sb.from('locations').update({ is_active: !cur.is_active }).eq('id', id));
    return res.json({ ok: true });
  }
  if (b.action === 'delete' && id) {
    L.must(await sb.from('locations').delete().eq('id', id));
    return res.json({ ok: true });
  }
  return L.bad(res, 'Unknown action.');
});
