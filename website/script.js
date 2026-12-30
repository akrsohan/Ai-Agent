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
  var applyBtn = document.getElementById('demoApply');
  var rejectBtn = document.getElementById('demoReject');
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
})();
