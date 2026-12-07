// Shared admin helpers
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

async function api(path, body) {
  const opts = { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' } };
  if (body !== undefined) { opts.method = 'POST'; opts.body = JSON.stringify(body); }
  const r = await fetch(path, opts);
  if (r.status === 401 && !path.endsWith('/login')) { location.href = '/admin/login.html'; throw new Error('Not logged in'); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Request failed');
  return j;
}

function renderNav(active) {
  const links = [['employees.html', 'Employees'], ['locations.html', 'Locations'], ['dtr.html', 'DTR']];
  document.getElementById('nav').innerHTML =
    '<div class="brand"><img src=\"/logo.svg\" width=\"34\" height=\"34\" alt=\"\"><span>Face DTR</span></div><nav>' +
    links.map(([h, l]) => `<a href="${h}"${active === h ? ' class="active"' : ''}>${l}</a>`).join('') +
    '<a href="/">Camera</a><a href="#" id="logout">Logout</a></nav>';
  document.getElementById('logout').onclick = async e => {
    e.preventDefault();
    await fetch('/api/admin/logout', { method: 'POST', credentials: 'same-origin' });
    location.href = 'login.html';
  };
}

function flash(msg, isErr) {
  const el = document.getElementById('flash');
  el.className = 'msg' + (isErr ? ' err' : '');
  el.textContent = msg;
  el.classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
