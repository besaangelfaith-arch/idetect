const L = require('../_lib');

module.exports = L.handler(async (req, res) => {
  if (!L.requireAdmin(req, res)) return;
  const sb = L.sb();

  if (req.method === 'GET') {
    const employees = L.must(await sb.from('employees')
      .select('id,emp_no,full_name,role,is_active,department_id,departments(name)').order('full_name'));
    const departments = L.must(await sb.from('departments').select('id,name').order('name'));
    return res.json({ employees, departments });
  }
  if (req.method !== 'POST') return L.bad(res, 'Method not allowed.', 405);

  const b = req.body || {};
  const id = Number.isInteger(b.id) ? b.id : null;

  if (b.action === 'add_department') {
    const name = String(b.name || '').trim();
    if (!name) return L.bad(res, 'Department name is required.');
    L.must(await sb.from('departments').upsert({ name }, { onConflict: 'name', ignoreDuplicates: true }));
    return res.json({ ok: true, message: 'Department saved.' });
  }

  if (b.action === 'save') {
    const emp_no = String(b.emp_no || '').trim();
    const full_name = String(b.full_name || '').trim();
    const role = String(b.role || '').trim() || null;
    const department_id = Number(b.department_id) || null;
    if (!emp_no || !full_name) return L.bad(res, 'ID number and full name are required.');
    const hasFace = b.descriptors !== undefined && b.descriptors !== null && b.descriptors !== '';
    if (hasFace && !L.validDescriptors(b.descriptors)) return L.bad(res, 'Face data is invalid. Capture the face again.');

    const existing = L.must(await sb.from('employees').select('id').eq('emp_no', emp_no).maybeSingle());
    if (existing) {
      const patch = { full_name, role, department_id };
      if (hasFace) patch.face_descriptors = b.descriptors;
      L.must(await sb.from('employees').update(patch).eq('id', existing.id));
      return res.json({ ok: true, message: hasFace ? 'Employee updated with new face data.' : 'Employee updated.' });
    }
    if (!hasFace) return L.bad(res, 'Capture the face first.');
    L.must(await sb.from('employees').insert({ emp_no, full_name, role, department_id, face_descriptors: b.descriptors }));
    return res.json({ ok: true, message: 'Employee registered.' });
  }

  if (b.action === 'toggle' && id) {
    const cur = L.must(await sb.from('employees').select('is_active').eq('id', id).single());
    L.must(await sb.from('employees').update({ is_active: !cur.is_active }).eq('id', id));
    return res.json({ ok: true });
  }
  if (b.action === 'delete' && id) {
    L.must(await sb.from('employees').delete().eq('id', id));
    return res.json({ ok: true });
  }
  return L.bad(res, 'Unknown action.');
});
