(function () {
  var root = document.documentElement;
  var toggle = document.getElementById('themeToggle');
  var storageKey = 'haptic-web-theme';

  try {
    var saved = localStorage.getItem(storageKey);
    if (saved === 'light' || saved === 'dark') {
      root.setAttribute('data-theme', saved);
    }
  } catch (e) {
    // Ignore storage errors
  }

  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      try {
        localStorage.setItem(storageKey, next);
      } catch (e) {
        // Ignore storage errors
      }
    });
  }
})();
