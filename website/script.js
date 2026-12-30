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
      { threshold: 0.08 }
    );
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('visible'); });
  }

  // 6. Optional real hero <video> fade-in (drop website/assets/hero-bg.mp4)
  var heroVideo = document.getElementById('heroVideo');
  if (heroVideo) {
    heroVideo.addEventListener('canplay', function () {
      heroVideo.classList.add('ready');
    });
    heroVideo.addEventListener('error', function () {
      heroVideo.style.display = 'none';
    });
  }

  // 7. Ultra-Minimal Optical Prism Spotlight & Fine Grid Shimmer (Antigravity / Kilo feel)
  var canvas = document.getElementById('heroCanvas');
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (canvas && canvas.getContext && !prefersReduced) {
    var ctx = canvas.getContext('2d');
    var width = 0;
    var height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var gridSize = 72;
    var pointer = { x: 0.5, y: 0.24, tx: 0.5, ty: 0.24 };
    var pulses = [];

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    var palette = [
      '147, 197, 253', // Ice refraction
      '196, 181, 253', // Soft violet refraction
      '249, 168, 212', // Rose quartz glint
    ];

    function spawnBeam() {
      var horizontal = Math.random() > 0.42;
      var maxLine = horizontal
        ? Math.floor((height * 0.58) / gridSize)
        : Math.floor(width / gridSize);
      var idx = Math.max(1, Math.floor(Math.random() * Math.max(2, maxLine)));
      var forward = Math.random() > 0.5;
      pulses.push({
        horizontal: horizontal,
        pos: idx * gridSize,
        progress: forward ? -160 : (horizontal ? width : height) + 160,
        speed: (forward ? 1 : -1) * (1.4 + Math.random() * 1.6),
        length: 120 + Math.random() * 120,
        color: palette[Math.floor(Math.random() * palette.length)],
      });
    }

    function drawFrame() {
      pointer.x += (pointer.tx - pointer.x) * 0.045;
      pointer.y += (pointer.ty - pointer.y) * 0.045;

      ctx.clearRect(0, 0, width, height);
      var isLight = root.getAttribute('data-theme') === 'light';

      // Whisper-soft optical cursor refraction spotlight
      var sx = pointer.x * width;
      var sy = pointer.y * height;
      var spot = ctx.createRadialGradient(sx, sy, 0, sx, sy, 420);
      if (isLight) {
        spot.addColorStop(0, 'rgba(124, 58, 237, 0.09)');
        spot.addColorStop(0.45, 'rgba(59, 130, 246, 0.05)');
        spot.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        spot.addColorStop(0, 'rgba(196, 181, 253, 0.085)');
        spot.addColorStop(0.45, 'rgba(147, 197, 253, 0.045)');
        spot.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = spot;
      ctx.fillRect(0, 0, width, height);

      // Hairline traveling optical pulses along the 72px architectural grid
      if (pulses.length < 5 && Math.random() < 0.03) {
        spawnBeam();
      }
      for (var i = pulses.length - 1; i >= 0; i--) {
        var b = pulses[i];
        b.progress += b.speed;
        var peak = isLight ? 0.38 : 0.52;

        if (b.horizontal) {
          var gx = ctx.createLinearGradient(b.progress, b.pos, b.progress + b.length, b.pos);
          gx.addColorStop(0, 'rgba(' + b.color + ',0)');
          gx.addColorStop(0.5, 'rgba(' + b.color + ',' + peak + ')');
          gx.addColorStop(1, 'rgba(' + b.color + ',0)');
          ctx.strokeStyle = gx;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(b.progress, b.pos + 0.5);
          ctx.lineTo(b.progress + b.length, b.pos + 0.5);
          ctx.stroke();
          if (b.progress > width + 200 || b.progress < -b.length - 200) pulses.splice(i, 1);
        } else {
          var gy = ctx.createLinearGradient(b.pos, b.progress, b.pos, b.progress + b.length);
          gy.addColorStop(0, 'rgba(' + b.color + ',0)');
          gy.addColorStop(0.5, 'rgba(' + b.color + ',' + peak + ')');
          gy.addColorStop(1, 'rgba(' + b.color + ',0)');
          ctx.strokeStyle = gy;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(b.pos + 0.5, b.progress);
          ctx.lineTo(b.pos + 0.5, b.progress + b.length);
          ctx.stroke();
          if (b.progress > height + 200 || b.progress < -b.length - 200) pulses.splice(i, 1);
        }
      }

      window.requestAnimationFrame(drawFrame);
    }

    resize();
    spawnBeam();
    spawnBeam();
    window.addEventListener('resize', resize);
    canvas.parentElement.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      pointer.tx = (e.clientX - rect.left) / Math.max(1, rect.width);
      pointer.ty = (e.clientY - rect.top) / Math.max(1, rect.height);
    });
    window.requestAnimationFrame(drawFrame);
  }
})();
