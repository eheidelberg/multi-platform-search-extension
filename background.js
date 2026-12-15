importScripts('platforms.js');

// Right-click menu on selected text: bundles first, then every platform.
async function buildMenus() {
  await chrome.contextMenus.removeAll();
  const s = await getSettings();
  chrome.contextMenus.create({ id: 'root', title: 'Search "%s"', contexts: ['selection'] });
  for (const b of s.bundles) chrome.contextMenus.create({ id: 'b:' + b.id, parentId: 'root', title: '★ ' + b.name, contexts: ['selection'] });
  chrome.contextMenus.create({ id: 'sep', parentId: 'root', type: 'separator', contexts: ['selection'] });
  for (const p of PLATFORMS) chrome.contextMenus.create({ id: 'p:' + p.id, parentId: 'root', title: p.name, contexts: ['selection'] });
}
chrome.runtime.onInstalled.addListener(() => { buildMenus(); refreshIconCache(); });
chrome.runtime.onStartup.addListener(() => { buildMenus(); refreshIconCache(); });
chrome.storage.onChanged.addListener((c, area) => {
  if (area !== 'sync') return;
  if (c.bundles) buildMenus();
  if (c.atsUrl) refreshIconCache();
});
// After a page has loaded on one of the platforms (or your ATS), Chrome may have its logo now: check again.
let iconTimer;
chrome.tabs.onUpdated.addListener(async (_id, info, tab) => {
  if (info.status !== 'complete' || !/^https?:/.test(tab.url || '')) return;
  const s = await getSettings();
  const host = new URL(tab.url).host;
  if (!PLATFORMS.some(p => { const site = siteOf(p, s); return site && new URL(site).host === host; })) return;
  clearTimeout(iconTimer); iconTimer = setTimeout(refreshIconCache, 1500);
});

chrome.contextMenus.onClicked.addListener((info) => {
  const term = (info.selectionText || '').trim(); if (!term) return;
  const [kind, id] = String(info.menuItemId).split(':');
  if (kind === 'b') openBundle(id, term);
  else if (kind === 'p') openPlatform(id, term);
});

async function termFromActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || !/^https?:/.test(tab.url || '')) return '';
  try {
    const [r] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: pageTerm });
    return (r && r.result || '').trim();
  } catch { return ''; }
}
// Selected text, or the name on an open LinkedIn profile.
function pageTerm() {
  const sel = window.getSelection().toString().trim();
  if (sel) return sel;
  if (/linkedin\.com\/in\//.test(location.href)) { const h = document.querySelector('h1'); return h ? h.innerText.trim() : ''; }
  return '';
}

chrome.commands.onCommand.addListener(async (cmd) => {
  if (cmd === 'toggle-floating') {
    const { floatingToolbar } = await chrome.storage.sync.get({ floatingToolbar: true });
    await chrome.storage.sync.set({ floatingToolbar: !floatingToolbar });
    return;
  }
  const bundle = { 'run-all': 'all' }[cmd];
  if (!bundle) return;
  const term = await termFromActiveTab();
  if (term) openBundle(bundle, term);
});

// Messages from the popup and the floating toolbar. Runs here so it survives the popup closing.
chrome.runtime.onMessage.addListener((m, _s, reply) => {
  if (m.type === 'bundle') openBundle(m.id, m.term).then(() => reply(true));
  else if (m.type === 'platform') openPlatform(m.id, m.term, true).then(() => reply(true));
  else if (m.type === 'atsSetup') openAtsSetup().then(() => reply(true));
  else if (m.type === 'refreshIcons') refreshIconCache().then(() => reply(true));
  else return false;
  return true;
});
