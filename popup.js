const $q = document.getElementById('q'), $hint = document.getElementById('hint');
let settings = DEFAULT_SETTINGS, iconData = {};

function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

function render() {
  const $b = document.getElementById('bundles'); $b.innerHTML = '';
  for (const b of settings.bundles) {
    const btn = el('button', 'bundle', b.name);
    btn.dataset.bundle = b.id;
    btn.append(el('small'));
    btn.onclick = () => runBundle(b.id);
    $b.append(btn);
  }
  const grid = document.getElementById('grid'); grid.innerHTML = '';
  for (const g of GROUPS) {
    const ps = PLATFORMS.filter(p => p.group === g); if (!ps.length) continue;
    const sec = el('div', 'grp'); sec.append(el('h2', null, g));
    const chips = el('div', 'chips');
    for (const p of ps) {
      const c = el('button', 'chip'); c.dataset.id = p.id; c.title = p.name;
      c.insertAdjacentHTML('beforeend', iconHtml(p, settings, iconData));
      c.append(document.createTextNode(p.name));
      if (p.id === 'ats' && !atsTemplate(settings)) { c.classList.add('setup'); c.title = 'Not set up yet: click to see how'; }
      c.onclick = (e) => go(p.id, e);
      chips.append(c);
    }
    sec.append(chips); grid.append(sec);
  }
  update();
}
function term() { return $q.value.trim(); }
function defaultBundle() { return settings.bundles[0]; }
function update() {
  const t = term(), email = routeDefault(t);
  document.querySelectorAll('.bundle[data-bundle]').forEach(btn => {
    const b = settings.bundles.find(x => x.id === btn.dataset.bundle);
    if (b) btn.querySelector('small').textContent = bundleTargets(b, t, settings).length + ' tabs';
  });
  document.querySelectorAll('.def').forEach(e => e.classList.remove('def'));
  if (!t) { $hint.textContent = 'Type or select text on the page · Enter runs the default'; return; }
  if (email) { document.querySelector('.chip[data-id="hunter"]')?.classList.add('def'); $hint.innerHTML = 'Email detected · Enter → <b>Email verifier</b>'; }
  else { const b = defaultBundle(); document.querySelector(`.bundle[data-bundle="${b.id}"]`)?.classList.add('def'); $hint.textContent = ''; $hint.append('Enter → ', el('b', null, b.name)); }
}
function nudge() { $q.focus(); $hint.textContent = 'Enter a search term first'; }
function showAtsDialog() { document.getElementById('atsDialog').hidden = false; document.getElementById('atsGo').focus(); }
async function go(id, e) {
  if (id === 'ats' && !atsTemplate(settings)) return showAtsDialog();
  if (!term()) return nudge();
  await openPlatform(id, term(), !(e && (e.ctrlKey || e.metaKey)));
}
async function runBundle(id) {
  if (!term()) return nudge();
  await chrome.runtime.sendMessage({ type: 'bundle', id, term: term() }); // runs in the background, so it survives the popup closing
  window.close();
}
$q.addEventListener('input', update);
$q.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const t = term(); if (!t) return;
  routeDefault(t) ? go('hunter') : runBundle(defaultBundle().id);
});
document.getElementById('opts').onclick = (e) => { e.preventDefault(); chrome.runtime.openOptionsPage(); };
document.getElementById('atsGo').onclick = async () => { await chrome.runtime.sendMessage({ type: 'atsSetup' }); window.close(); };
document.getElementById('atsClose').onclick = () => { document.getElementById('atsDialog').hidden = true; $q.focus(); };
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.getElementById('atsDialog').hidden) { e.preventDefault(); document.getElementById('atsClose').click(); } });

(async () => {
  settings = await getSettings();
  ({ iconData } = await chrome.storage.local.get({ iconData: {} }));
  render();
  // Logos: re-check in the background and redraw when something changed.
  chrome.storage.onChanged.addListener((c, a) => { if (a === 'local' && c.iconData) { iconData = c.iconData.newValue || {}; render(); } });
  chrome.runtime.sendMessage({ type: 'refreshIcons' });
  const ft = document.getElementById('ft');
  ft.checked = settings.floatingToolbar !== false;
  ft.onchange = () => chrome.storage.sync.set({ floatingToolbar: ft.checked });
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab && /^https?:/.test(tab.url || '')) {
      const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: () => {
        const s = window.getSelection().toString().trim(); if (s) return s;
        if (/linkedin\.com\/in\//.test(location.href)) { const h = document.querySelector('h1'); return h ? h.innerText.trim() : ''; }
        return '';
      }});
      if (r && r.result && !$q.value) { $q.value = r.result.replace(/\s+/g, ' '); update(); }
    }
  } catch (_) { /* restricted page: just use the input */ }
  $q.focus(); $q.select();
})();
