// Intro: the logo draws itself as the loading screen, then flies to the logo spot at the top-left.
(function () {
  var root = document.documentElement;
  if (!root.classList.contains('intro-on')) return;

  var el = document.createElement('div');
  el.id = 'intro';
  el.setAttribute('aria-label', 'Loading');
  el.innerHTML =
    '<div class="intro-bg"></div><div class="sweep"></div>' +
    '<div class="intro-core">' +
      '<div class="intro-slot"><svg class="intro-logo" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
        '<defs><linearGradient id="ig" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse"><stop stop-color="#27E0FF"/><stop offset="1" stop-color="#3DF5A0"/></linearGradient></defs>' +
        '<path class="draw" pathLength="1" d="M8 22V12a4 4 0 0 1 4-4h10M42 8h10a4 4 0 0 1 4 4v10M56 42v10a4 4 0 0 1-4 4H42M22 56H12a4 4 0 0 1-4-4V42" stroke="url(#ig)" stroke-width="4" stroke-linecap="round"/>' +
        '<circle class="draw d2" pathLength="1" cx="32" cy="32" r="15" stroke="url(#ig)" stroke-width="3"/>' +
        '<path class="pop" d="M32 20.5v2M32 41.5v2M20.5 32h2M41.5 32h2" stroke="#EAF2F8" stroke-width="2" stroke-linecap="round"/>' +
        '<g class="hands"><path d="M32 32l-6-5M32 32l6-5" stroke="#EAF2F8" stroke-width="3" stroke-linecap="round"/></g>' +
        '<circle class="pop" cx="32" cy="32" r="2.2" fill="#27E0FF"/>' +
      '</svg></div>' +
      '<div class="intro-word">FACE DTR</div>' +
      '<div class="intro-tag">BIOMETRIC TIME RECORD</div>' +
      '<div class="intro-bar"><span></span></div>' +
      '<div class="intro-state" id="introState">LOADING</div>' +
    '</div>';
  document.body.insertBefore(el, document.body.firstChild);

  var finished = false;
  var MIN_MS = 2300, MAX_MS = 9000;

  function mark() { try { sessionStorage.setItem('intro_seen', '1'); } catch (e) {} }

  function land() {
    root.classList.remove('intro-on');
    if (el.parentNode) el.parentNode.removeChild(el);
  }

  function fly() {
    var logo = el.querySelector('.intro-logo');
    var target = document.querySelector('.brand img');
    var b = target ? target.getBoundingClientRect() : null;
    if (!logo || !b || !b.width) { el.classList.add('out'); setTimeout(land, 650); return; }

    var a = logo.getBoundingClientRect();
    logo.style.position = 'fixed';
    logo.style.left = a.left + 'px';
    logo.style.top = a.top + 'px';
    logo.style.width = a.width + 'px';
    logo.style.height = a.height + 'px';
    logo.style.transformOrigin = '0 0';
    logo.style.animation = 'none';
    logo.style.filter = 'drop-shadow(0 0 6px rgba(39,224,255,.6))';
    logo.getBoundingClientRect(); // lock in the start position

    el.classList.add('fly');
    logo.style.transition = 'transform .95s cubic-bezier(.65,0,.2,1), filter .95s ease';
    logo.style.transform = 'translate(' + (b.left - a.left) + 'px,' + (b.top - a.top) + 'px) scale(' + (b.width / a.width) + ')';
    logo.style.filter = 'drop-shadow(0 0 0 rgba(39,224,255,0))';
    setTimeout(land, 980);
  }

  function finish() {
    if (finished) return;
    finished = true;
    mark();
    el.classList.add('ready');
    var s = document.getElementById('introState');
    if (s) s.textContent = 'READY';
    setTimeout(fly, 380);
  }

  // Wait for the page to be ready (the kiosk sets window.APP_READY), but never longer than MAX_MS
  var ready = Promise.race([Promise.resolve(window.APP_READY), new Promise(function (r) { setTimeout(r, MAX_MS); })]);
  Promise.all([ready, new Promise(function (r) { setTimeout(r, MIN_MS); })]).then(finish);
  el.addEventListener('click', finish); // tap to skip
})();
