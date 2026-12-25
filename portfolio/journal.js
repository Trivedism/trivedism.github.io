// Set the saved palette before first paint. Storage is optional.
(() => {
  const root = document.documentElement;
  const key = 'saumya-color-mode';
  let theme = 'light';
  try {
    if (localStorage.getItem(key) === 'dark') theme = 'dark';
  } catch {}
  root.dataset.theme = theme;
  document.addEventListener('DOMContentLoaded', () => {
    const toggle = document.getElementById('theme');
    const meta = document.querySelector('meta[name="theme-color"]');

    function setTheme(value) {
      root.dataset.theme = value;
      const other = value === 'dark' ? 'light' : 'dark';
      toggle.setAttribute('aria-label', 'Switch to ' + other + ' mode');
      toggle.title = 'Switch to ' + other + ' mode';
      toggle.querySelector("span").textContent = other === "dark" ? "Dark mode" : "Light mode";
      meta.content = value === 'dark' ? '#101c26' : '#fdfcf8';
    }
    setTheme(theme);
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      setTheme(next);
      try { localStorage.setItem(key,next); } catch {}
    });
    window.addEventListener('pageshow', event => {
      if (event.persisted) {
        try { setTheme(localStorage.getItem(key) === 'dark' ? 'dark' : 'light'); } catch {}
      }
    });
    window.addEventListener('storage', e => {
      if (e.key === key) setTheme(e.newValue === 'dark' ? 'dark' : 'light');
    });

    const filters = document.querySelector('.filters');
    if (!filters) return;
    const buttons = Array.from(filters.querySelectorAll('button'));
    const items = Array.from(document.querySelectorAll('#project-list li'));
    const status = document.querySelector('#project-count');
    function select(button) {
      const kind = button.dataset.filter;
      let count = 0;
      for (const control of buttons) control.setAttribute('aria-pressed',String(control===button));
      for (const item of items) {
        item.hidden = kind!=='all' && item.dataset.kind!==kind;
        if (!item.hidden) count++;
      }
      status.textContent = 'Showing ' + count + (kind === 'all' ? '' : ' ' + kind) + ' projects';
    }
    for (const control of buttons) control.addEventListener('click', () => select(control));
    filters.hidden = false;
  });
})();
