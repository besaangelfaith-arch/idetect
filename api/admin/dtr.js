const L = require('../_lib');

const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(Date.parse(s + 'T00:00:00Z'));

module.exports = L.handler(async (req, res) => {
  if (!L.requireAdmin(req, res)) return;
  if (req.method !== 'GET') return L.bad(res, 'Method not allowed.', 405);
  const sb = L.sb();

  const today = L.localDate();
  let from = isDate(req.query.from) ? req.query.from : today.slice(0, 8) + '01';
  let to = isDate(req.query.to) ? req.query.to : today;
  if (to < from) to = from;
  const days = (Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000;
  if (days > 62) to = new Date(Date.parse(from + 'T00:00:00Z') + 62 * 86400000).toISOString().slice(0, 10);

  const empId = parseInt(req.query.employee_id, 10) || 0;
  let q = sb.from('employees').select('id,emp_no,full_name,role,is_active,departments(name)').order('full_name');
  q = empId ? q.eq('id', empId) : q.eq('is_active', true);
  const employees = L.must(await q);
  const allEmployees = L.must(await sb.from('employees').select('id,emp_no,full_name').order('full_name'));

  // Supabase returns at most 1000 rows per request, so page through
  const logs = [];
  for (let start = 0; ; start += 1000) {
    let lq = sb.from('attendance').select('employee_id,log_date,time_in,time_out')
      .gte('log_date', from).lte('log_date', to).order('time_in').range(start, start + 999);
    if (empId) lq = lq.eq('employee_id', empId);
    const part = L.must(await lq);
    logs.push(...part);
    if (part.length < 1000) break;
  }
  res.json({ tz: L.TZ, from, to, employees, allEmployees, logs });
});
