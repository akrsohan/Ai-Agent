(function () {
  var root = document.documentElement;
  var themeKey = 'haptic-web-theme';

  // 1. Theme toggle (persisted)
  try {
    var saved = localStorage.getItem(themeKey);
    if (saved === 'light' || saved === 'dark') {
      root.setAttribute('data-theme', saved);
    }
  } catch (e) {}

  var toggle = document.getElementById('themeToggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try {
        localStorage.setItem(themeKey, next);
      } catch (e) {}
    });
  }

  // 2. Interactive Showcase Tabs
  var tabs = document.querySelectorAll('.sc-tab');
  var panes = document.querySelectorAll('.sc-pane');
  tabs.forEach(function (tab) {
    tab.addEventListener('click', function () {
      var target = tab.getAttribute('data-pane');
      tabs.forEach(function (t) {
        var active = t === tab;
        t.classList.toggle('active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      panes.forEach(function (p) {
        p.classList.toggle('active', p.getAttribute('data-pane-content') === target);
      });
    });
  });

  // 3. Interactive Plugin Category Filter
  var filterBtns = document.querySelectorAll('.pf');
  var pluginCards = document.querySelectorAll('.pg-card');
  filterBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var cat = btn.getAttribute('data-cat');
      filterBtns.forEach(function (b) {
        b.classList.toggle('active', b === btn);
      });
      pluginCards.forEach(function (card) {
        var match = cat === 'All' || card.getAttribute('data-cat') === cat;
        card.classList.toggle('hidden', !match);
      });
    });
  });

  // 4. Interactive Agent Approval Card Demo
  var stateBadge = document.getElementById('demoActionState');
  var btnWrap = document.getElementById('demoActionBtns');

  function setDemoState(kind, label) {
    if (!stateBadge || !btnWrap) return;
    stateBadge.className = 'da-state ' + kind;
    stateBadge.textContent = label;
    btnWrap.innerHTML =
      '<button type="button" class="btn btn-ghost btn-sm" id="demoReset">Reset demo</button>';
    var reset = document.getElementById('demoReset');
    if (reset) {
      reset.addEventListener('click', function () {
        stateBadge.className = 'da-state';
        stateBadge.textContent = 'Pending';
        btnWrap.innerHTML =
          '<button type="button" class="btn btn-ghost btn-sm" id="demoReject">Reject</button>' +
          '<button type="button" class="btn btn-primary btn-sm" id="demoApply">Apply Change</button>';
        bindDemoButtons();
      });
    }
  }

  function bindDemoButtons() {
    var a = document.getElementById('demoApply');
    var r = document.getElementById('demoReject');
    if (a) a.addEventListener('click', function () { setDemoState('applied', 'Applied locally'); });
    if (r) r.addEventListener('click', function () { setDemoState('rejected', 'Rejected'); });
  }
  bindDemoButtons();

  // 5. Scroll Reveal (IntersectionObserver)
  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('visible'); });
  }

  // 6. Optional real hero <video> fade-in (if user adds website/assets/hero-bg.mp4)
  var heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    heroVideo.addEventListener('canplay', function () {
      heroVideo.classList.add('ready');
    });
    heroVideo.addEventListener('error', function () {
      heroVideo.style.display = 'none';
    });
  }

  // 7. Flagship Volumetric Silk Aurora + Architectural Grid Light Pulses
  var canvas = document.getElementById('heroCanvas');
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (canvas && canvas.getContext && !prefersReduced) {
    var ctx = canvas.getContext('2d');
    var width = 0;
    var height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var gridSize = 64;
    var pulses = [];
    var pointer = { x: 0.5, y: 0.25, tx: 0.5, ty: 0.25 };
    var t = 0;

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function spawnPulse() {
      var horizontal = Math.random() > 0.45;
      var maxLine = horizontal
        ? Math.floor((height * 0.72) / gridSize)
        : Math.floor(width / gridSize);
      var lineIdx = Math.max(1, Math.floor(Math.random() * Math.max(2, maxLine)));
      var forward = Math.random() > 0.5;
      pulses.push({
        horizontal: horizontal,
        pos: lineIdx * gridSize,
        progress: forward ? -180 : (horizontal ? width : height) + 180,
        speed: (forward ? 1 : -1) * (1.8 + Math.random() * 2.2),
        length: 110 + Math.random() * 140,
        isDiamond: Math.random() > 0.45,
      });
    }

    function getVar(name, fallback) {
      return getComputedStyle(root).getPropertyValue(name).trim() || fallback;
    }

    function drawFrame() {
      t += 0.008;
      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      ctx.clearRect(0, 0, width, height);
      var goldRgb = getVar('--canvas-rgb', '250, 204, 21');
      var diaRgb = getVar('--canvas-diamond-rgb', '241, 245, 249');
      var isLight = root.getAttribute('data-theme') === 'light';

      // Soft interactive cursor spotlight (champagne + diamond sheen)
      var sx = pointer.x * width;
      var sy = pointer.y * height;
      var spot = ctx.createRadialGradient(sx, sy, 0, sx, sy, 360);
      spot.addColorStop(0, 'rgba(' + (isLight ? '255,255,255' : goldRgb) + ',' + (isLight ? 0.46 : 0.11) + ')');
      spot.addColorStop(0.5, 'rgba(' + goldRgb + ',' + (isLight ? 0.11 : 0.045) + ')');
      spot.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, width, height);

      // Concentric glowing horizon rings centered behind the hero headline
      ctx.save();
      var cx = width * 0.5;
      var cy = height * 0.24;
      for (var ring = 0; ring < 3; ring++) {
        var radius = 210 + ring * 135 + Math.sin(t * 1.1 + ring) * 14;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + goldRgb + ',' + ((isLight ? 0.22 : 0.14) - ring * 0.03).toFixed(3) + ')';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      ctx.restore();

      // Slow volumetric silk light arcs sweeping behind hero title
      ctx.save();
      ctx.globalCompositeOperation = isLight ? 'multiply' : 'screen';
      for (var a = 0; a < 3; a++) {
        var baseY = height * (0.14 + a * 0.11);
        var grad = ctx.createLinearGradient(0, baseY - 60, width, baseY + 60);
        var rgb = a === 1 ? diaRgb : goldRgb;
        grad.addColorStop(0, 'rgba(' + rgb + ',0)');
        grad.addColorStop(0.35, 'rgba(' + rgb + ',' + (isLight ? 0.12 : 0.11) + ')');
        grad.addColorStop(0.65, 'rgba(' + rgb + ',' + (isLight ? 0.08 : 0.08) + ')');
        grad.addColorStop(1, 'rgba(' + rgb + ',0)');

        ctx.beginPath();
        ctx.moveTo(0, baseY);
        for (var x = 0; x <= width; x += 32) {
          var wave =
            Math.sin(x * 0.0026 + t * (1.2 + a * 0.35) + a * 1.4) * 38 +
            Math.cos(x * 0.0014 - t * 0.8 + a) * 24;
          ctx.lineTo(x, baseY + wave);
        }
        ctx.lineTo(width, baseY + 115);
        ctx.lineTo(0, baseY + 115);
        ctx.closePath();
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.restore();

      // Precision traveling light beams gliding along the 64px architectural grid
      if (pulses.length < 7 && Math.random() < 0.045) {
        spawnPulse();
      }
      for (var i = pulses.length - 1; i >= 0; i--) {
        var p = pulses[i];
        p.progress += p.speed;
        var pRgb = p.isDiamond ? diaRgb : goldRgb;
        var alpha = isLight ? 0.52 : 0.68;

        if (p.horizontal) {
          var gx = ctx.createLinearGradient(p.progress, p.pos, p.progress + p.length, p.pos);
          gx.addColorStop(0, 'rgba(' + pRgb + ',0)');
          gx.addColorStop(0.5, 'rgba(' + pRgb + ',' + alpha + ')');
          gx.addColorStop(1, 'rgba(' + pRgb + ',0)');
          ctx.strokeStyle = gx;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.progress, p.pos + 0.5);
          ctx.lineTo(p.progress + p.length, p.pos + 0.5);
          ctx.stroke();
          if (p.progress > width + 220 || p.progress < -p.length - 220) pulses.splice(i, 1);
        } else {
          var gy = ctx.createLinearGradient(p.pos, p.progress, p.pos, p.progress + p.length);
          gy.addColorStop(0, 'rgba(' + pRgb + ',0)');
          gy.addColorStop(0.5, 'rgba(' + pRgb + ',' + alpha + ')');
          gy.addColorStop(1, 'rgba(' + pRgb + ',0)');
          ctx.strokeStyle = gy;
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(p.pos + 0.5, p.progress);
          ctx.lineTo(p.pos + 0.5, p.progress + p.length);
          ctx.stroke();
          if (p.progress > height + 220 || p.progress < -p.length - 220) pulses.splice(i, 1);
        }
      }

      window.requestAnimationFrame(drawFrame);
    }

    resize();
    spawnPulse();
    spawnPulse();
    spawnPulse();
    window.addEventListener('resize', resize);
    canvas.parentElement.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.tx = (e.clientX - rect.left) / Math.max(1, rect.width);
      pointer.ty = (e.clientY - rect.top) / Math.max(1, rect.height);
    });
    window.requestAnimationFrame(drawFrame);
  }
})();
