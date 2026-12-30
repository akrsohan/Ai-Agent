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

  // 7. Cinematic 60fps Champagne-Gold & Light-Diamond Motion Canvas
  var canvas = document.getElementById('heroCanvas');
  var prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (canvas && canvas.getContext && !prefersReduced) {
    var ctx = canvas.getContext('2d');
    var width = 0;
    var height = 0;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var nodes = [];
    var nodeCount = 46;
    var mouse = { x: -9999, y: -9999 };
    var tick = 0;

    function resize() {
      var rect = canvas.parentElement.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function initNodes() {
      nodes = [];
      for (var i = 0; i < nodeCount; i++) {
        nodes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.34,
          vy: (Math.random() - 0.5) * 0.28,
          r: 1.4 + Math.random() * 2.0,
          isDiamond: i % 3 === 0,
          phase: Math.random() * Math.PI * 2,
        });
      }
    }

    function getVar(name, fallback) {
      return getComputedStyle(root).getPropertyValue(name).trim() || fallback;
    }

    function drawDiamond(x, y, size, fill) {
      ctx.save();
      ctx.translate(x, y);
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.lineTo(size * 0.8, 0);
      ctx.lineTo(0, size);
      ctx.lineTo(-size * 0.8, 0);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
    }

    function frame() {
      tick += 0.015;
      ctx.clearRect(0, 0, width, height);
      var goldRgb = getVar('--canvas-rgb', '250, 204, 21');
      var diaRgb = getVar('--canvas-diamond-rgb', '241, 245, 249');
      var isLight = root.getAttribute('data-theme') === 'light';
      var lineMax = isLight ? 0.14 : 0.16;

      // Flowing subtle ambient ribbon wave (video-like kinetic feel)
      ctx.save();
      ctx.beginPath();
      for (var x = 0; x <= width; x += 24) {
        var y = height * 0.28 + Math.sin(x * 0.0045 + tick) * 38 + Math.cos(x * 0.002 - tick * 0.7) * 20;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = 'rgba(' + goldRgb + ',' + (isLight ? 0.20 : 0.14) + ')';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      for (var x2 = 0; x2 <= width; x2 += 24) {
        var y2 = height * 0.34 + Math.cos(x2 * 0.004 - tick * 0.9) * 32 + Math.sin(x2 * 0.0025 + tick) * 18;
        if (x2 === 0) ctx.moveTo(x2, y2);
        else ctx.lineTo(x2, y2);
      }
      ctx.strokeStyle = 'rgba(' + diaRgb + ',' + (isLight ? 0.22 : 0.12) + ')';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        var shimmer = 0.65 + 0.35 * Math.sin(tick * 2.2 + n.phase);
        if (n.isDiamond) {
          drawDiamond(n.x, n.y, n.r * 2.1, 'rgba(' + diaRgb + ',' + (shimmer * (isLight ? 0.45 : 0.52)).toFixed(3) + ')');
        } else {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + goldRgb + ',' + (shimmer * (isLight ? 0.42 : 0.48)).toFixed(3) + ')';
          ctx.fill();
        }

        for (var j = i + 1; j < nodes.length; j++) {
          var m = nodes[j];
          var dx = n.x - m.x;
          var dy = n.y - m.y;
          var dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 135) {
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.strokeStyle = 'rgba(' + goldRgb + ',' + ((1 - dist / 135) * lineMax).toFixed(3) + ')';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        }

        var mdx = n.x - mouse.x;
        var mdy = n.y - mouse.y;
        var mdist = Math.sqrt(mdx * mdx + mdy * mdy);
        if (mdist < 165) {
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.strokeStyle = 'rgba(' + diaRgb + ',' + ((1 - mdist / 165) * 0.28).toFixed(3) + ')';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      window.requestAnimationFrame(frame);
    }

    resize();
    initNodes();
    window.addEventListener('resize', resize);
    canvas.parentElement.addEventListener('mousemove', function (e) {
      var rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    });
    canvas.parentElement.addEventListener('mouseleave', function () {
      mouse.x = -9999;
      mouse.y = -9999;
    });
    window.requestAnimationFrame(frame);
  }
})();
