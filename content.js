// Floating toolbar: select a name, handle or email on any page and the search options appear next to it.
(() => {
  if (window.__mpsToolbar || !/^https?:$/.test(location.protocol)) return;
  window.__mpsToolbar = true;
  const QUICK = ['linkedin', 'liRecruiter', 'ats', 'github', 'artstation', 'google'];
  let enabled = true, atsUrl = '', iconData = {}, host, root, pill, timer, current = '';

  chrome.storage.sync.get({ floatingToolbar: true, atsUrl: '' }, (s) => { enabled = s.floatingToolbar !== false; atsUrl = s.atsUrl || ''; });
  chrome.storage.local.get({ iconData: {} }, (l) => { iconData = l.iconData || {}; });
  chrome.storage.onChanged.addListener((c, a) => {
    if (a === 'local' && c.iconData) iconData = c.iconData.newValue || {};
    if (a !== 'sync') return;
    if (c.floatingToolbar) { enabled = c.floatingToolbar.newValue !== false; if (!enabled) hide(); }
    if (c.atsUrl) atsUrl = c.atsUrl.newValue || '';
  });

  const CSS = `:host{all:initial}
  .pill{position:fixed;z-index:2147483647;display:flex;flex-wrap:wrap;align-items:center;gap:4px;max-width:340px;padding:5px;border-radius:999px;background:rgba(18,20,24,.96);border:1px solid rgba(0,255,255,.55);box-shadow:0 0 14px rgba(0,255,255,.3),0 6px 20px rgba(0,0,0,.5);font:12px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#e8f4f6;opacity:0;transform:translateY(4px);transition:opacity .12s,transform .12s}
  .pill.on{opacity:1;transform:none}.pill.open,.pill.notice{border-radius:14px}
  button{all:unset;cursor:pointer;box-sizing:border-box}
  .main{padding:6px 11px;border-radius:999px;background:#00ffff;color:#06121a;font-weight:650;box-shadow:0 0 10px rgba(0,255,255,.5)}
  .main:hover{filter:brightness(1.1)}
  .ic{display:inline-grid;place-items:center;min-width:24px;height:24px;padding:0 4px;border-radius:999px;background:rgba(0,255,255,.12);color:#00ffff;font-size:10px;font-weight:700}
  .ic:hover{background:rgba(0,255,255,.28);box-shadow:0 0 8px rgba(0,255,255,.4)}
  .ic .ico:not(.logo){display:contents}
  .ic:has(.logo){padding:0;width:24px;background:#eef4f6}
  .ic:has(.logo):hover{background:#fff;box-shadow:0 0 8px rgba(0,255,255,.6)}
  .logo{position:relative;display:inline-grid;place-items:center;width:24px;height:24px}
  .logo img{width:15px;height:15px;display:block}
  .badge{position:absolute;right:-3px;bottom:-3px;min-width:11px;height:11px;padding:0 2px;border-radius:6px;background:#00ffff;color:#06121a;font:700 8px/11px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 1.5px #121418}
  .more{width:100%;display:none;flex-wrap:wrap;gap:4px;padding:4px 2px 2px;border-top:1px solid #2a2f38;margin-top:2px}
  .open .more{display:flex}
  .chip{padding:4px 8px;border-radius:999px;border:1px solid #2a2f38;background:#1b1e24;font-size:11px}
  .chip:hover{border-color:#00ffff}
  .note{width:100%;display:none;padding:8px 6px 4px;border-top:1px solid #2a2f38;margin-top:2px;line-height:1.4;font-size:11px;color:#c9d6dc}
  .notice .note{display:block}
  .note b{color:#00ffff}
  .note .main{display:inline-block;margin-top:6px}`;

  function ensure() {
    if (host && host.isConnected) return;
    host = document.createElement('mps-toolbar');
    root = host.attachShadow({ mode: 'closed' });
    root.innerHTML = `<style>${CSS}</style><div class="pill"></div>`;
    pill = root.querySelector('.pill');
    pill.addEventListener('mousedown', (e) => e.preventDefault()); // keep the selection
    pill.addEventListener('click', onClick);
    document.documentElement.append(host);
  }
  const P = (id) => PLATFORMS.find(p => p.id === id);
  function build(term) {
    const email = EMAIL_RE.test(term);
    let h = email ? `<button class="main" data-p="hunter">@ Verify email</button><button class="ic" data-b="all" title="Check all">★</button>`
                  : `<button class="main" data-b="all">★ Check all</button>`;
    h += QUICK.map(id => `<button class="ic" data-p="${id}" title="${P(id).name}">${iconHtml(P(id), { atsUrl }, iconData)}</button>`).join('');
    h += `<button class="ic" data-more title="All platforms">⋯</button><div class="more">`;
    h += PLATFORMS.map(p => `<button class="chip" data-p="${p.id}">${p.name}</button>`).join('') + '</div>';
    h += `<div class="note"><b>No ATS set up yet.</b> Add the search URL of your own ATS once in the settings, then ATS check searches your own database.<br><button class="main" data-atssetup>Set up ATS</button></div>`;
    pill.innerHTML = h;
  }
  function onClick(e) {
    const b = e.target.closest('button'); if (!b) return;
    if (b.hasAttribute('data-more')) { pill.classList.remove('notice'); pill.classList.toggle('open'); return; }
    if (b.hasAttribute('data-atssetup')) { chrome.runtime.sendMessage({ type: 'atsSetup' }); hide(); return; }
    if (b.dataset.p === 'ats' && !atsTemplate({ atsUrl })) { pill.classList.remove('open'); pill.classList.add('notice'); return; }
    if (b.dataset.b) chrome.runtime.sendMessage({ type: 'bundle', id: b.dataset.b, term: current });
    else if (b.dataset.p) chrome.runtime.sendMessage({ type: 'platform', id: b.dataset.p, term: current });
    hide();
  }
  function editable(node) {
    const el = node && (node.nodeType === 1 ? node : node.parentElement);
    return !!(el && el.closest('input,textarea,select,[contenteditable=""],[contenteditable="true"]'));
  }
  function show() {
    if (!enabled) return;
    const sel = window.getSelection();
    const term = sel ? sel.toString().trim().replace(/\s+/g, ' ') : '';
    if (term.length < 2 || term.length > 80 || !sel.rangeCount || editable(sel.anchorNode) ||
        (document.activeElement && editable(document.activeElement))) return hide();
    const r = sel.getRangeAt(0).getBoundingClientRect();
    if (!r.width && !r.height) return hide();
    ensure(); current = term; build(term);
    pill.classList.remove('open', 'notice');
    const w = 340, top = r.top > 50 ? r.top - 42 : r.bottom + 8;
    pill.style.top = top + 'px';
    pill.style.left = Math.max(8, Math.min(r.left + r.width / 2 - 120, innerWidth - w - 8)) + 'px';
    requestAnimationFrame(() => pill.classList.add('on'));
  }
  function hide() { clearTimeout(timer); if (pill) { pill.classList.remove('on', 'open', 'notice'); pill.style.top = '-9999px'; } current = ''; }
  function schedule(e) {
    if (e && host && e.composedPath().includes(host)) return;
    clearTimeout(timer); timer = setTimeout(show, 150);
  }
  document.addEventListener('mouseup', schedule, true);
  document.addEventListener('keyup', (e) => { if (e.key === 'Escape') hide(); else if (e.shiftKey || e.key.startsWith('Arrow')) schedule(e); }, true);
  document.addEventListener('mousedown', (e) => { if (!host || !e.composedPath().includes(host)) hide(); }, true);
  document.addEventListener('selectionchange', () => { if (current && !window.getSelection().toString().trim()) hide(); });
  window.addEventListener('scroll', hide, { passive: true, capture: true });
  window.addEventListener('blur', hide);
})();
