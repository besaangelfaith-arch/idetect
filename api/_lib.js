const { createClient } = require('@supabase/supabase-js');
const crypto = require('crypto');

const TZ = process.env.APP_TIMEZONE || 'Asia/Manila';
const MATCH_THRESHOLD = parseFloat(process.env.MATCH_THRESHOLD || '0.5');
const MIN_GAP_SECONDS = parseInt(process.env.MIN_GAP_SECONDS || '60', 10);
const MAX_GPS_ACCURACY_M = parseInt(process.env.MAX_GPS_ACCURACY_M || '150', 10);

class ConfigError extends Error {}

let _sb;
function sb() {
  if (!_sb) {
    const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new ConfigError('Server is missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.');
    _sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return _sb;
}

function must(r) { if (r.error) throw r.error; return r.data; }

// Turns common setup mistakes into a clear message (details still go to the Vercel logs)
function explain(e) {
  if (e instanceof ConfigError) return e.message;
  const m = String((e && e.message) || e || '');
  if ((e && e.code === 'PGRST205') || /schema cache|does not exist/i.test(m))
    return 'The database tables are missing. Run supabase.sql in the Supabase SQL Editor.';
  if (/invalid api key|jwt|apikey|unauthorized/i.test(m))
    return 'Supabase rejected the key. Check SUPABASE_SERVICE_ROLE_KEY in Vercel.';
  if (/fetch failed|ENOTFOUND|getaddrinfo|ECONNREFUSED|invalid url/i.test(m))
    return 'Cannot reach Supabase. Check SUPABASE_URL in Vercel (it should look like https://xxxx.supabase.co).';
  return 'Server error. Check the Vercel function logs.';
}

// Wraps a handler so errors become clean JSON (details go to Vercel logs)
function handler(fn) {
  return async (req, res) => {
    try {
      await fn(req, res);
    } catch (e) {
      console.error(e);
      const msg = explain(e);
      res.status(500).json({ ok: false, error: msg, message: msg });
    }
  };
}

function bad(res, msg, code = 400) { return res.status(code).json({ ok: false, error: msg, message: msg }); }

function localDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371000, rad = x => x * Math.PI / 180;
  const dp = rad(lat2 - lat1), dl = rad(lon2 - lon1);
  const a = Math.sin(dp / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dl / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function euclid(a, b) {
  let s = 0;
  for (let i = 0; i < 128; i++) { const d = a[i] - b[i]; s += d * d; }
  return Math.sqrt(s);
}

const validDescriptor = d => Array.isArray(d) && d.length === 128 && d.every(v => typeof v === 'number' && Number.isFinite(v));
const validDescriptors = l => Array.isArray(l) && l.length >= 1 && l.length <= 20 && l.every(validDescriptor);

// ---- Admin auth: signed, HttpOnly cookie ----
function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 16) throw new ConfigError('Server is missing AUTH_SECRET (at least 16 characters).');
  return s;
}
function sign(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return body + '.' + sig;
}
function verify(token) {
  if (!token) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const exp = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(exp);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString());
    return p.exp > Date.now() ? p : null;
  } catch { return null; }
}
function getCookie(req, name) {
  const found = (req.headers.cookie || '').split(';').map(s => s.trim()).find(s => s.startsWith(name + '='));
  return found ? decodeURIComponent(found.slice(name.length + 1)) : null;
}
function requireAdmin(req, res) {
  if (verify(getCookie(req, 'admin_session'))) return true;
  res.status(401).json({ ok: false, error: 'Not logged in' });
  return false;
}
function safeEqual(a, b) {
  const ha = crypto.createHash('sha256').update(String(a)).digest();
  const hb = crypto.createHash('sha256').update(String(b)).digest();
  return crypto.timingSafeEqual(ha, hb);
}

module.exports = {
  TZ, MATCH_THRESHOLD, MIN_GAP_SECONDS, MAX_GPS_ACCURACY_M, ConfigError,
  sb, must, handler, bad, localDate, haversine, euclid, validDescriptor, validDescriptors,
  sign, verify, getCookie, requireAdmin, safeEqual
};
