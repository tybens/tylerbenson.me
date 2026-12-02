/* Lens glass for the floating tab bar and + button (opt-in: "Glass: Lens" at the bottom of the page).
   Safari can't bend what's behind an element (backdrop-filter has no displacement there), so each control
   gets a live copy of the page placed exactly under it and bends that instead:
   - core: the page magnified ~6% about the control's centre, softly frosted and colour-boosted;
   - rim: a second copy magnified ~40%, visible only in a band along the edge, which is what makes a
     thick glass edge look like it refracts;
   - the control's own rim light, bevel and specular sit on top.
   The copies live at the end of <body> (so getElementById / querySelector still find the real page first),
   are inert and hidden from assistive tech, follow scrolling every frame, and are re-copied shortly after
   the page changes. */
(function () {
  var KEY = 'cal-glass';
  var MQ = window.matchMedia('(max-width: 700px), (display-mode: standalone)');
  var wrap = document.querySelector('.wrap');
  if (!wrap || !document.body.animate) return;

  function getPref() { try { return localStorage.getItem(KEY) || 'standard'; } catch (e) { return 'standard'; } }
  function setPref(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }
  var m = /[?&]glass=(lens|standard)/.exec(location.search); if (m) setPref(m[1]);

  var css = document.createElement('style');
  css.textContent =
    '.lens-host{position:fixed;overflow:hidden;pointer-events:none;isolation:isolate;contain:strict}' +
    '.lens-layer{position:absolute;inset:0;overflow:hidden;border-radius:inherit}' +
    '.lens-core{filter:blur(2px) saturate(1.75) brightness(1.05)}' +
    '.lens-rim{filter:blur(.5px) saturate(1.9) brightness(1.08)}' +
    '.lens-copy{position:absolute!important;left:0!important;top:0!important;margin:0!important;transform-origin:0 0;will-change:transform;' +
    'animation:none!important;overflow:visible!important;background:var(--bg);box-sizing:border-box}' +
    '.lens-copy *{animation:none!important;transition:none!important}' +
    '.lens-veil{position:absolute;inset:0;border-radius:inherit;background:linear-gradient(180deg,rgba(255,255,255,.16),rgba(255,255,255,.3))}' +
    '.lens-veil.tint{background:linear-gradient(180deg,color-mix(in srgb,var(--accent) 62%,transparent),color-mix(in srgb,var(--accent) 78%,transparent))}' +
    // The lenses sit just under the controls; anything that makes .wrap its own layer (an opacity fade) would lift the page above them.
    'html.lens-on .wrap:not(.lens-copy){animation:none!important;opacity:1!important;transform:none!important}' +
    'html.lens-on .tabs,html.lens-on #add{-webkit-backdrop-filter:none!important;backdrop-filter:none!important;background:transparent!important}' +
    '#glassPick{margin:4px 0 0;display:flex;justify-content:center;align-items:center;gap:8px;font-size:.8rem;color:var(--muted)}' +
    '#glassPick .seg{display:inline-flex;padding:2px;border-radius:999px;background:color-mix(in srgb,var(--muted) 16%,transparent)}' +
    '#glassPick button{font:inherit;font-weight:600;border:0;background:transparent;color:var(--muted);padding:5px 12px;border-radius:999px;cursor:pointer}' +
    '#glassPick button[aria-pressed="true"]{background:var(--card);color:var(--fg);box-shadow:0 1px 3px rgba(0,0,0,.12)}' +
    '@media (min-width:701px){#glassPick{display:none}}' +
    '@media (prefers-color-scheme:dark){:root:not([data-theme="light"]) .lens-veil:not(.tint){background:linear-gradient(180deg,rgba(28,28,30,.12),rgba(28,28,30,.3))}}' +
    ':root[data-theme="dark"] .lens-veil:not(.tint){background:linear-gradient(180deg,rgba(28,28,30,.12),rgba(28,28,30,.3))}';
  document.head.appendChild(css);

  // ---- the switch ----
  var pick = document.createElement('p'); pick.id = 'glassPick';
  pick.appendChild(document.createTextNode('Glass'));
  var seg = document.createElement('span'); seg.className = 'seg'; seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Glass style');
  [['standard', 'Standard'], ['lens', 'Lens']].forEach(function (o) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = o[1]; b.dataset.v = o[0];
    b.onclick = function () { setPref(o[0]); apply(); };
    seg.appendChild(b);
  });
  pick.appendChild(seg);

  // ---- lenses ----
  var lenses = [], raf = 0, mo = null, recopyT = 0, lastRecopy = 0, maskCache = {};

  // Alpha mask for the rim band of a rounded rect (opaque at the edge, fading to clear `bezel` px inside).
  function rimMask(w, h, r, bezel) {
    var k = w + 'x' + h + 'x' + r; if (maskCache[k]) return maskCache[k];
    var s = 2, W = Math.max(1, Math.round(w * s)), H = Math.max(1, Math.round(h * s));
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var x = c.getContext('2d'), img = x.createImageData(W, H), d = img.data;
    for (var py = 0; py < H; py++) for (var px = 0; px < W; px++) {
      var qx = Math.abs((px + .5) / s - w / 2) - (w / 2 - r), qy = Math.abs((py + .5) / s - h / 2) - (h / 2 - r);
      var sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      var t = Math.min(Math.max(-sd / bezel, 0), 1), i = (py * W + px) * 4;
      d[i + 3] = 255 * Math.pow(1 - t, 1.7);
    }
    x.putImageData(img, 0, 0);
    return (maskCache[k] = c.toDataURL());
  }

  function makeCopy() {
    var c = wrap.cloneNode(true);
    // Floating things don't belong in the reflection: the controls themselves, the day sheet, the switch.
    c.querySelectorAll('.tabs, #add, #detail, #glassPick').forEach(function (n) { n.remove(); });
    c.classList.add('lens-copy'); c.setAttribute('aria-hidden', 'true'); c.inert = true;
    c.style.width = wrap.offsetWidth + 'px';
    return c;
  }

  function build() {
    teardownLenses();
    [['.tabs', false], ['#add', true]].forEach(function (p) {
      var el = document.querySelector(p[0]); if (!el || el.hidden || !el.offsetWidth) return;
      var host = document.createElement('div'); host.className = 'lens-host'; host.setAttribute('aria-hidden', 'true');
      var core = document.createElement('div'); core.className = 'lens-layer lens-core';
      var rim = document.createElement('div'); rim.className = 'lens-layer lens-rim';
      var veil = document.createElement('div'); veil.className = 'lens-veil' + (p[1] ? ' tint' : '');
      host.appendChild(core); host.appendChild(rim); host.appendChild(veil);
      document.body.appendChild(host);
      var L = { el: el, host: host, core: core, rim: rim, w: 0, h: 0 };
      fill(L); lenses.push(L);
    });
    place(true);
  }
  function fill(L) {
    L.core.textContent = ''; L.rim.textContent = '';
    L.core.appendChild(makeCopy()); L.rim.appendChild(makeCopy());
  }
  function recopy() { lastRecopy = performance.now(); lenses.forEach(fill); place(true); }
  function scheduleRecopy() {
    if (recopyT) return;
    var wait = Math.max(0, 120 - (performance.now() - lastRecopy));
    recopyT = setTimeout(function () { recopyT = 0; recopy(); }, wait);
  }

  function place(force) {
    var r = wrap.getBoundingClientRect();
    lenses.forEach(function (L) {
      var b = L.el.getBoundingClientRect(), cs = getComputedStyle(L.el);
      if (!b.width || L.el.hidden) { L.host.style.display = 'none'; return; }
      L.host.style.display = '';
      if (force || b.width !== L.w || b.height !== L.h || b.left !== L.x || b.top !== L.y) {
        L.w = b.width; L.h = b.height; L.x = b.left; L.y = b.top;
        var hs = L.host.style;
        hs.left = b.left + 'px'; hs.top = b.top + 'px'; hs.width = b.width + 'px'; hs.height = b.height + 'px';
        hs.borderRadius = cs.borderRadius; hs.zIndex = String((parseInt(cs.zIndex, 10) || 20) - 1);
        var url = 'url(' + rimMask(b.width, b.height, Math.min(b.height / 2, parseFloat(cs.borderRadius) || b.height / 2), Math.min(16, b.height * .4)) + ')';
        L.rim.style.webkitMaskImage = L.rim.style.maskImage = url;
        L.rim.style.webkitMaskSize = L.rim.style.maskSize = '100% 100%';
      }
      var ox = r.left - b.left, oy = r.top - b.top, cx = b.width / 2, cy = b.height / 2;
      set(L.core.firstChild, ox, oy, cx, cy, 1.06);
      set(L.rim.firstChild, ox, oy, cx, cy, 1.4);
    });
  }
  function set(c, ox, oy, cx, cy, s) {
    if (!c) return;
    c.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0) scale(' + s + ') translate3d(' + (ox - cx) + 'px,' + (oy - cy) + 'px,0)';
  }
  function loop() { place(false); raf = requestAnimationFrame(loop); }
  function onScroll() { if (raf) place(false); }
  window.addEventListener('scroll', onScroll, { passive: true });

  function onMut(list) {
    for (var i = 0; i < list.length; i++) {
      var t = list[i].target; if (t.nodeType !== 1) t = t.parentNode;
      // Ignore the tab bar's own bubble moving and the + button popping; anything else changes the page.
      if (t && t.closest && (t.closest('.tabs') || t.closest('#add') || t.closest('#glassPick'))) continue;
      scheduleRecopy(); return;
    }
  }

  function teardownLenses() { lenses.forEach(function (L) { L.host.remove(); }); lenses = []; }
  function stop() {
    cancelAnimationFrame(raf); raf = 0; if (mo) { mo.disconnect(); mo = null; }
    clearTimeout(recopyT); recopyT = 0; teardownLenses(); document.documentElement.classList.remove('lens-on');
  }
  function start() {
    if (raf) return;
    document.documentElement.classList.add('lens-on');
    build();
    mo = new MutationObserver(onMut);
    mo.observe(wrap, { subtree: true, childList: true, attributes: true, characterData: true, attributeFilter: ['class', 'hidden', 'style', 'aria-pressed', 'value'] });
    raf = requestAnimationFrame(loop);
  }
  function apply() {
    var v = getPref();
    seg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.v === v ? 'true' : 'false'); });
    if (v === 'lens' && MQ.matches) start(); else stop();
  }
  MQ.addEventListener && MQ.addEventListener('change', apply);
  window.addEventListener('resize', function () { if (raf) build(); });
  // The + button appears once signed in; rebuild when it shows up.
  var add = document.getElementById('add');
  if (add) new MutationObserver(function () { if (raf) build(); }).observe(add, { attributes: true, attributeFilter: ['hidden'] });

  function mountPick() { if (!pick.isConnected) wrap.appendChild(pick); }
  mountPick();
  // Keep the switch last (sign-in adds a line after it).
  new MutationObserver(function () { if (wrap.lastElementChild !== pick) wrap.appendChild(pick); }).observe(wrap, { childList: true });
  apply();
})();
