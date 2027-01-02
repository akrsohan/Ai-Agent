(function () {
  'use strict';
  var root = document.documentElement;
  var themeKey = 'haptic-web-theme';
  var themeToggle = document.getElementById('themeToggle');
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Theme preference: storage errors must never break the page.
  try {
    var saved = localStorage.getItem(themeKey);
    if (saved === 'light' || saved === 'dark') root.setAttribute('data-theme', saved);
  } catch (error) {}
  function syncTheme() {
    if (!themeToggle) return;
    var light = root.getAttribute('data-theme') === 'light';
    themeToggle.setAttribute('aria-pressed', light ? 'true' : 'false');
    themeToggle.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    themeToggle.setAttribute('title', light ? 'Switch to dark theme' : 'Switch to light theme');
  }
  syncTheme();
  if (themeToggle) themeToggle.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem(themeKey, next); } catch (error) {}
    syncTheme();
  });

  // Accessible showcase tabs: click/touch plus arrow, Home and End keys.
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.sc-tab'));
  var panes = Array.prototype.slice.call(document.querySelectorAll('.sc-pane'));
  function activateTab(tab, moveFocus) {
    var target = tab.getAttribute('data-pane');
    tabs.forEach(function (item) {
      var active = item === tab;
      item.classList.toggle('active', active);
      item.setAttribute('aria-selected', active ? 'true' : 'false');
      item.setAttribute('tabindex', active ? '0' : '-1');
      var pane = document.querySelector('[data-pane-content="' + item.getAttribute('data-pane') + '"]');
      if (pane) {
        if (!pane.id) pane.id = 'showcase-' + item.getAttribute('data-pane');
        item.setAttribute('aria-controls', pane.id);
      }
    });
    panes.forEach(function (pane) {
      var active = pane.getAttribute('data-pane-content') === target;
      pane.classList.toggle('active', active);
      pane.hidden = !active;
    });
    if (moveFocus) tab.focus();
  }
  tabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { activateTab(tab, false); });
    tab.addEventListener('keydown', function (event) {
      var next = index;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = tabs.length - 1;
      else return;
      event.preventDefault();
      activateTab(tabs[next], true);
    });
  });
  if (tabs.length) activateTab(tabs.find(function (tab) { return tab.classList.contains('active'); }) || tabs[0], false);

  // Plugin category filters: expose selected state and visible result count.
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll('.pf'));
  var pluginCards = Array.prototype.slice.call(document.querySelectorAll('.pg-card'));
  var countLabel = document.querySelector('.plugin-count');
  var filterGroup = document.querySelector('.plugin-filters');
  if (filterGroup) {
    filterGroup.setAttribute('role', 'group');
    filterGroup.setAttribute('aria-label', 'Filter plugins by category');
  }
  function filterPlugins(button) {
    var category = button.getAttribute('data-cat');
    var visible = 0;
    filterButtons.forEach(function (item) {
      var active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    pluginCards.forEach(function (card) {
      var match = category === 'All' || card.getAttribute('data-cat') === category;
      card.hidden = !match;
      card.classList.toggle('hidden', !match);
      if (match) visible += 1;
    });
    if (countLabel) countLabel.textContent = category === 'All'
      ? visible + ' integrations · Extensible JSON catalog + Custom MCP'
      : visible + ' ' + category + ' integrations';
  }
  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () { filterPlugins(button); });
  });
  if (filterButtons.length) filterPlugins(filterButtons.find(function (button) { return button.classList.contains('active'); }) || filterButtons[0]);

  // The approval card is explicitly a demo; state changes are announced to assistive tech.
  var stateBadge = document.getElementById('demoActionState');
  var buttonWrap = document.getElementById('demoActionBtns');
  function setDemoState(kind, label) {
    if (!stateBadge || !buttonWrap) return;
    stateBadge.className = 'da-state ' + kind;
    stateBadge.textContent = label;
    buttonWrap.innerHTML = '<button type="button" class="btn btn-secondary btn-sm" id="demoReset">Reset demo</button>';
    var reset = document.getElementById('demoReset');
    if (reset) reset.addEventListener('click', resetDemo);
  }
  function bindDemoButtons() {
    var apply = document.getElementById('demoApply');
    var reject = document.getElementById('demoReject');
    if (apply) apply.addEventListener('click', function () { setDemoState('applied', 'Demo approved'); });
    if (reject) reject.addEventListener('click', function () { setDemoState('rejected', 'Demo rejected'); });
  }
  function resetDemo() {
    if (!stateBadge || !buttonWrap) return;
    stateBadge.className = 'da-state';
    stateBadge.textContent = 'Pending';
    buttonWrap.innerHTML =
      '<button type="button" class="btn btn-ghost btn-sm" id="demoReject">Reject</button>' +
      '<button type="button" class="btn btn-primary btn-sm" id="demoApply">Apply Change</button>';
    bindDemoButtons();
    var first = document.getElementById('demoReject');
    if (first) first.focus();
  }
  if (stateBadge) stateBadge.setAttribute('aria-live', 'polite');
  bindDemoButtons();

  // Reveal content progressively, but fail open when motion/observers are unavailable.
  var revealItems = document.querySelectorAll('.reveal');
  if (!reducedMotion && 'IntersectionObserver' in window) {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          revealObserver.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px 40px 0px' });
    revealItems.forEach(function (item) { revealObserver.observe(item); });
  } else {
    revealItems.forEach(function (item) { item.classList.add('visible'); });
  }

  // Optional video asset; hide missing media without affecting the hero fallback.
  var heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    heroVideo.addEventListener('canplay', function () { heroVideo.classList.add('ready'); });
    heroVideo.addEventListener('error', function () { heroVideo.hidden = true; });
  }

  // Decorative canvas animation pauses off-screen and when the tab is backgrounded.
  var canvas = document.getElementById('heroCanvas');
  if (!canvas || !canvas.getContext || reducedMotion) return;
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  var width = 0, height = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var gridSize = 72;
  var pointer = { x: 0.5, y: 0.24, tx: 0.5, ty: 0.24 };
  var pulses = [];
  var frame = 0;
  var inView = true;
  var palette = ['147, 197, 253', '196, 181, 253', '249, 168, 212'];

  function resize() {
    var rect = canvas.parentElement.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function spawnPulse() {
    var horizontal = Math.random() > 0.42;
    var extent = horizontal ? height * 0.58 : width;
    var lines = Math.max(2, Math.floor(extent / gridSize));
    var position = Math.max(1, Math.floor(Math.random() * lines)) * gridSize;
    var forward = Math.random() > 0.5;
    pulses.push({
      horizontal: horizontal, position: position,
      progress: forward ? -160 : (horizontal ? width : height) + 160,
      speed: (forward ? 1 : -1) * (1.4 + Math.random() * 1.6),
      length: 120 + Math.random() * 120,
      color: palette[Math.floor(Math.random() * palette.length)]
    });
  }
  function draw() {
    frame = 0;
    if (!inView || document.hidden) return;
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;
    ctx.clearRect(0, 0, width, height);
    var light = root.getAttribute('data-theme') === 'light';
    var x = pointer.x * width, y = pointer.y * height;
    var spot = ctx.createRadialGradient(x, y, 0, x, y, 420);
    spot.addColorStop(0, light ? 'rgba(124, 58, 237, 0.09)' : 'rgba(196, 181, 253, 0.085)');
    spot.addColorStop(0.45, light ? 'rgba(59, 130, 246, 0.05)' : 'rgba(147, 197, 253, 0.045)');
    spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = spot;
    ctx.fillRect(0, 0, width, height);
    if (pulses.length < 5 && Math.random() < 0.03) spawnPulse();
    for (var i = pulses.length - 1; i >= 0; i--) {
      var pulse = pulses[i], gradient;
      pulse.progress += pulse.speed;
      ctx.beginPath();
      if (pulse.horizontal) {
        gradient = ctx.createLinearGradient(pulse.progress, pulse.position, pulse.progress + pulse.length, pulse.position);
        ctx.moveTo(pulse.progress, pulse.position + 0.5);
        ctx.lineTo(pulse.progress + pulse.length, pulse.position + 0.5);
        if (pulse.progress > width + 200 || pulse.progress < -pulse.length - 200) pulses.splice(i, 1);
      } else {
        gradient = ctx.createLinearGradient(pulse.position, pulse.progress, pulse.position, pulse.progress + pulse.length);
        ctx.moveTo(pulse.position + 0.5, pulse.progress);
        ctx.lineTo(pulse.position + 0.5, pulse.progress + pulse.length);
        if (pulse.progress > height + 200 || pulse.progress < -pulse.length - 200) pulses.splice(i, 1);
      }
      gradient.addColorStop(0, 'rgba(' + pulse.color + ',0)');
      gradient.addColorStop(0.5, 'rgba(' + pulse.color + ',' + (light ? 0.38 : 0.52) + ')');
      gradient.addColorStop(1, 'rgba(' + pulse.color + ',0)');
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    frame = window.requestAnimationFrame(draw);
  }
  function start() {
    if (inView && !document.hidden && !frame) frame = window.requestAnimationFrame(draw);
  }
  function stop() {
    if (frame) window.cancelAnimationFrame(frame);
    frame = 0;
  }
  resize();
  spawnPulse();
  spawnPulse();
  window.addEventListener('resize', resize, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  if ('IntersectionObserver' in window) {
    var canvasObserver = new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      if (inView) start(); else stop();
    });
    canvasObserver.observe(canvas);
  }
  canvas.parentElement.addEventListener('pointermove', function (event) {
    var rect = canvas.getBoundingClientRect();
    pointer.tx = (event.clientX - rect.left) / Math.max(1, rect.width);
    pointer.ty = (event.clientY - rect.top) / Math.max(1, rect.height);
  }, { passive: true });
  start();
})();