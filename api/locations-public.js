// Public: lets the kiosk show "inside / outside allowed area" live. The server still enforces the real check.
const L = require('./_lib');
module.exports = L.handler(async (req, res) => {
  const rows = L.must(await L.sb().from('locations').select('id,name,latitude,longitude,radius_m').eq('is_active', true));
  res.setHeader('Cache-Control', 'no-store');
  res.json(rows);
});
