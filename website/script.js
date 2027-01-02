(function () {
  'use strict';

  var root = document.documentElement;
  var themeKey = 'haptic-web-theme';
  var themeToggle = document.getElementById('themeToggle');
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Theme preference: keep the visitor's choice, but never let storage failure break the page.
  try {
    var savedTheme = localStorage.getItem(themeKey);
    if (savedTheme === 'light' || savedTheme === 'dark') root.setAttribute('data-theme', savedTheme);
  } catch (error) {}

  function syncThemeControl() {
    if (!themeToggle) return;
    var light = root.getAttribute('data-theme') === 'light';
    themeToggle.setAttribute('aria-pressed', light ? 'true' : 'false');
    themeToggle.setAttribute('aria-label', light ? 'Switch to dark theme' : 'Switch to light theme');
    themeToggle.setAttribute('title', light ? 'Switch to dark theme' : 'Switch to light theme');
  }
  syncThemeControl();

  if (themeToggle) {
    themeToggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem(themeKey, next); } catch (error) {}
      syncThemeControl();
    });
  }

  // Workspace showcase tabs: mouse, touch, and arrow-key navigation.
  var showcaseTabs = Array.prototype.slice.call(document.querySelectorAll('.sc-tab'));
  var showcasePanes = Array.prototype.slice.call(document.querySelectorAll('.sc-pane'));

  function activateShowcaseTab(tab, moveFocus) {
    var target = tab.getAttribute('data-pane');
    showcaseTabs.forEach(function (item) {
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
    showcasePanes.forEach(function (pane) {
      var active = pane.getAttribute('data-pane-content') === target;
      pane.classList.toggle('active', active);
      pane.hidden = !active;
    });
    if (moveFocus) tab.focus();
  }

  showcaseTabs.forEach(function (tab, index) {
    tab.addEventListener('click', function () { activateShowcaseTab(tab, false); });
    tab.addEventListener('keydown', function (event) {
      var next = index;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % showcaseTabs.length;
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index - 1 + showcaseTabs.length) % showcaseTabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = showcaseTabs.length - 1;
      else return;
      event.preventDefault();
      activateShowcaseTab(showcaseTabs[next], true);
    });
  });
  if (showcaseTabs.length) activateShowcaseTab(showcaseTabs.find(function (tab) { return tab.classList.contains('active'); }) || showcaseTabs[0], false);

  // Plugin filters are filters, not tabs: expose their pressed state accurately.
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll('.pf'));
  var pluginCards = Array.prototype.slice.call(document.querySelectorAll('.pg-card'));
  var pluginCount = document.querySelector('.plugin-count');
  var filterGroup = document.querySelector('.plugin-filters');
  if (filterGroup) {
    filterGroup.setAttribute('role', 'group');
    filterGroup.setAttribute('aria-label', 'Filter plugins by category');
  }

  function applyPluginFilter(button) {
    var category = button.getAttribute('data-cat');
    var visible = 0;
    filterButtons.forEach(function (item) {
      var active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    pluginCards.forEach(function (card) {
      var match = category === 'All' || card.getAttribute('data-cat') === category;
      card.classList.toggle('hidden', !match);
      card.hidden = !match;
      if (match) visible += 1;
    });
    if (pluginCount) pluginCount.textContent = category === 'All'
      ? visible + ' integrations · Extensible JSON catalog + Custom MCP'
      : visible + ' ' + category + ' integrations';
  }

  filterButtons.forEach(function (button) {
    button.addEventListener('click', function () { applyPluginFilter(button); });
  });
  if (filterButtons.length) applyPluginFilter(filterButtons.find(function (button) { return button.classList.contains('active'); }) || filterButtons[0]);

  // Approval demo is a simulation only; announce the result and provide a reliable reset.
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
    var firstButton = document.getElementById('demoReject');
    if (firstButton) firstButton.focus();
  }
  bindDemoButtons();

  // Scroll reveal: fail open so content remains visible if observers are unavailable.
  var revealItems = document.querySelectorAll('.reveal');
  if (!reducedMotion && 'IntersectionObserver' in window) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('visible');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.06, rootMargin: '0px 0px 40px 0px' });
    revealItems.forEach(function (item) { observer.observe(item); });
  } else {
    revealItems.forEach(function (item) { item.classList.add('visible'); });
  }

  // Optional hero video: hide a missing asset without leaving a broken media layer.
  var heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    heroVideo.addEventListener('canplay', function () { heroVideo.classList.add('ready'); });
    heroVideo.addEventListener('error', function () { heroVideo.hidden = true; });
  }

  // Decorative canvas pauses when off-screen/backgrounded and respects reduced motion.
  var canvas = document.getElementById('heroCanvas');
  if (!canvas || !canvas.getContext || reducedMotion) return;
  var context = canvas.getContext('2d');
  if (!context) return;

  var width = 0;
  var height = 0;
  var dpr = Math.min(window.devicePixelRatio || 1, 2);
  var gridSize = 72;
  var pointer = { x: 0.5, y: 0.24, tx: 0.5, ty: 0.24 };
  var pulses = [];
  var animationFrame = 0;
  var inViewport = true;
  var colors = ['147, 197, 253', '196, 181, 253', '249, 168, 212'];

  function resizeCanvas() {
    var rect = canvas.parentElement.getBoundingClientRect();
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function spawnPulse() {
    var horizontal = Math.random() > 0.42;
    var extent = horizontal ? height * 0.58 : width;
    var maxLines = Math.max(2, Math.floor(extent / gridSize));
    var position = Math.max(1, Math.floor(Math.random() * maxLines)) * gridSize;
    var forward = Math.random() > 0.5;
    pulses.push({
      horizontal: horizontal,
      position: position,
      progress: forward ? -160 : (horizontal ? width : height) + 160,
      speed: (forward ? 1 : -1) * (1.4 + Math.random() * 1.6),
      length: 120 + Math.random() * 120,
      color: colors[Math.floor(Math.random() * colors.length)]
    });
  }

  function renderFrame() {
    animationFrame = 0;
    if (!inViewport || document.hidden) return;
    pointer.x += (pointer.tx - pointer.x) * 0.045;
    pointer.y += (pointer.ty - pointer.y) * 0.045;
    context.clearRect(0, 0, width, height);

    var light = root.getAttribute('data-theme') === 'light';
    var sx = pointer.x * width;
    var sy = pointer.y * height;
    var spotlight = context.createRadialGradient(sx, sy, 0, sx, sy, 420);
    spotlight.addColorStop(0, light ? 'rgba(124, 58, 237, 0.09)' : 'rgba(196, 181, 253, 0.085)');
    spotlight.addColorStop(0.45, light ? 'rgba(59, 130, 246, 0.05)' : 'rgba(147, 197, 253, 0.045)');
    spotlight.addColorStop(1, 'rgba(0, 0, 0, 0)');
    context.fillStyle = spotlight;
    context.fillRect(0, 0, width, height);

    if (pulses.length < 5 && Math.random() < 0.03) spawnPulse();
    for (var i = pulses.length - 1; i >= 0; i -= 1) {
      var pulse = pulses[i];
      pulse.progress += pulse.speed;
      var peak = light ? 0.38 : 0.52;
      var gradient;
      context.beginPath();
      if (pulse.horizontal) {
        gradient = context.createLinearGradient(pulse.progress, pulse.position, pulse.progress + pulse.length, pulse.position);
        context.moveTo(pulse.progress, pulse.position + 0.5);
        context.lineTo(pulse.progress + pulse.length, pulse.position + 0.5);
        if (pulse.progress > width + 200 || pulse.progress < -pulse.length - 200) pulses.splice(i, 1);
      } else {
        gradient = context.createLinearGradient(pulse.position, pulse.progress, pulse.position, pulse.progress + pulse.length);
        context.moveTo(pulse.position + 0.5, pulse.progress);
        context.lineTo(pulse.position + 0.5, pulse.progress + pulse.length);
        if (pulse.progress > height + 200 || pulse.progress < -pulse.length - 200) pulses.splice(i, 1);
      }
      gradient.addColorStop(0, 'rgba(' + pulse.color + ',0)');
      gradient.addColorStop(0.5, 'rgba(' + pulse.color + ',' + peak + ')');
      gradient.addColorStop(1, 'rgba(' + pulse.color + ',0)');
      context.strokeStyle = gradient;
      context.lineWidth = 1;
      context.stroke();
    }
    animationFrame = window.requestAnimationFrame(renderFrame);
  }

  function startCanvas() {
    if (inViewport && !document.hidden && !animationFrame) animationFrame = window.requestAnimationFrame(renderFrame);
  }
  function stopCanvas() {
    if (animationFrame) window.cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }

  resizeCanvas();
  spawnPulse();
  spawnPulse();
  window.addEventListener('resize', resizeCanvas, { passive: true });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopCanvas();
    else startCanvas();
  });
  if ('IntersectionObserver' in window) {
    var canvasObserver = new IntersectionObserver(function (entries) {
      inViewport = entries[0].isIntersecting;
      if (inViewport) startCanvas();
      else stopCanvas();
    });
    canvasObserver.observe(canvas);
  }
  canvas.parentElement.addEventListener('pointermove', function (event) {
    var rect = canvas.getBoundingClientRect();
    pointer.tx = (event.clientX - rect.left) / Math.max(1, rect.width);
    pointer.ty = (event.clientY - rect.top) / Math.max(1, rect.height);
  }, { passive: true });
  startCanvas();
})();