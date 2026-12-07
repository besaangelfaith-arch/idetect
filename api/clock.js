const L = require('./_lib');

module.exports = L.handler(async (req, res) => {
  const fail = (message, extra = {}) => res.status(200).json({ ok: false, message, ...extra });
  if (req.method !== 'POST') return fail('POST only.');

  const { descriptor, lat, lng, accuracy } = req.body || {};
  if (!L.validDescriptor(descriptor)) return fail('We could not read your face. Please try again.');
  if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng))
    return fail('We need your location to record time. Please tap Allow for location.');
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return fail('Your location looks wrong. Please try again.');
  if (typeof accuracy === 'number' && accuracy > L.MAX_GPS_ACCURACY_M)
    return fail('Your location is not clear enough. Please go near a window or outside and try again.');

  const sb = L.sb();

  // 1) Geofence
  const locs = L.must(await sb.from('locations').select('*').eq('is_active', true));
  if (!locs.length) return fail('No allowed place is set up yet. Please ask your admin.');
  let matchLoc = null, matchDist = null, nearest = null;
  for (const l of locs) {
    const d = L.haversine(lat, lng, l.latitude, l.longitude);
    if (!nearest || d < nearest.d) nearest = { l, d };
    if (d <= l.radius_m && (matchDist === null || d < matchDist)) { matchLoc = l; matchDist = d; }
  }
  if (!matchLoc) return fail(`You are too far from ${nearest.l.name} (${Math.round(nearest.d)} m away). Please go to your workplace and try again.`);

  // 2) Face match (active employees only)
  const emps = L.must(await sb.from('employees').select('id,emp_no,full_name,face_descriptors').eq('is_active', true));
  let best = null, bestDist = 99;
  for (const e of emps) {
    if (!Array.isArray(e.face_descriptors)) continue;
    for (const s of e.face_descriptors) {
      if (!L.validDescriptor(s)) continue;
      const d = L.euclid(descriptor, s);
      if (d < bestDist) { bestDist = d; best = e; }
    }
  }
  if (!best || bestDist > L.MATCH_THRESHOLD) return fail('We could not recognize your face. Please try again. If it keeps happening, ask your admin.');

  // 3) Time in / time out
  const now = new Date();
  const today = L.localDate(now);
  const rows = L.must(await sb.from('attendance').select('*').eq('employee_id', best.id).eq('log_date', today)
    .order('id', { ascending: false }).limit(1));
  const last = rows[0];
  const gapMs = L.MIN_GAP_SECONDS * 1000;
  let type;

  if (last && !last.time_out) {
    if (now - new Date(last.time_in) < gapMs) return fail('You already timed in a moment ago. Please wait one minute.', { name: best.full_name });
    L.must(await sb.from('attendance').update({
      time_out: now.toISOString(), out_lat: lat, out_lng: lng, out_location_id: matchLoc.id, out_distance_m: Math.round(matchDist)
    }).eq('id', last.id));
    type = 'OUT';
  } else {
    if (last && now - new Date(last.time_out) < gapMs) return fail('You already timed out a moment ago. Please wait one minute.', { name: best.full_name });
    L.must(await sb.from('attendance').insert({
      employee_id: best.id, log_date: today, time_in: now.toISOString(),
      in_lat: lat, in_lng: lng, in_location_id: matchLoc.id, in_distance_m: Math.round(matchDist)
    }));
    type = 'IN';
  }

  res.status(200).json({
    ok: true, message: `Time ${type === 'IN' ? 'In' : 'Out'} recorded`, type, name: best.full_name, emp_no: best.emp_no,
    time: now.toLocaleTimeString('en-US', { timeZone: L.TZ }), location: matchLoc.name
  });
});
