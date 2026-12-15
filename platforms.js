// Single source of truth for all searches.
// Add a platform = add one line. {q} is replaced by the URL-encoded search term.
// site: the page Chrome takes the logo (favicon) from. icon: short text shown until Chrome has that logo. badge: small letter on the logo.
const PLATFORMS = [
  { id: 'linkedin',    name: 'LinkedIn',           group: 'People',             icon: 'in', site: 'https://www.linkedin.com/', url: 'https://www.linkedin.com/search/results/people/?keywords={q}' },
  { id: 'liRecruiter', name: 'LinkedIn Recruiter', group: 'People',             icon: 'LR', site: 'https://www.linkedin.com/', badge: 'R', url: 'https://www.linkedin.com/talent/search?searchKeyword="{q}"' },
  { id: 'x',           name: 'X',                  group: 'People',             icon: 'X', site: 'https://x.com/',  url: 'https://x.com/search?q={q}' },
  { id: 'medium',      name: 'Medium',             group: 'People',             icon: 'M', site: 'https://medium.com/',  url: 'https://medium.com/search/users?q={q}' },
  { id: 'substack',    name: 'Substack',           group: 'People',             icon: 'Ss', site: 'https://substack.com/', url: 'https://substack.com/search/{q}?searching=profile' },
  { id: 'github',      name: 'GitHub',             group: 'Code & Data',        icon: 'GH', site: 'https://github.com/', url: 'https://github.com/search?type=Users&q={q}' },
  { id: 'gitlab',      name: 'GitLab',             group: 'Code & Data',        icon: 'GL', site: 'https://gitlab.com/', url: 'https://gitlab.com/search?scope=users&search={q}' },
  // Bitbucket, Kaggle and Dribbble have no public people search, so these use a Google site search.
  { id: 'bitbucket',   name: 'Bitbucket',          group: 'Code & Data',        icon: 'BB', site: 'https://bitbucket.org/', url: 'https://www.google.com/search?q=site%3Abitbucket.org+%22{q}%22' },
  { id: 'kaggle',      name: 'Kaggle',             group: 'Code & Data',        icon: 'K', site: 'https://www.kaggle.com/',  url: 'https://www.google.com/search?q=site%3Akaggle.com+%22{q}%22' },
  { id: 'behance',     name: 'Behance',            group: 'Design & Portfolio', icon: 'Bē', site: 'https://www.behance.net/', url: 'https://www.behance.net/search/users?search={q}' },
  { id: 'dribbble',    name: 'Dribbble',           group: 'Design & Portfolio', icon: 'Dr', site: 'https://dribbble.com/', url: 'https://www.google.com/search?q=site%3Adribbble.com+%22{q}%22' },
  { id: 'artstation',  name: 'ArtStation',         group: 'Design & Portfolio', icon: 'AS', site: 'https://www.artstation.com/', url: 'https://www.artstation.com/search/artists?sort_by=followers&query={q}' },
  // Your own ATS. The URL comes from the settings page (atsUrl), so nothing client-specific lives in the code.
  { id: 'ats',         name: 'ATS check',          group: 'ATS',                icon: 'ATS', url: null },
  { id: 'google',      name: 'Google + Games',     group: 'Other',              icon: 'G', site: 'https://www.google.com/',  url: 'https://www.google.com/search?q="{q}"+(game+OR+games+OR+gaming)' },
  { id: 'hunter',      name: 'Email verifier',     group: 'Other',              icon: '@', site: 'https://hunter.io/',  url: 'https://hunter.io/verify/{q}' },
];
const GROUPS = ['People', 'Code & Data', 'Design & Portfolio', 'ATS', 'Other'];
// A bundle opens several searches at once. '*' means every platform.
// In every bundle, ATS check is skipped until your ATS is set up, and Email verifier only runs for an email address.
const DEFAULT_BUNDLES = [
  { id: 'all', name: 'Check all', platforms: ['*'] },
];
const DEFAULT_SETTINGS = { atsUrl: '', bundles: DEFAULT_BUNDLES, floatingToolbar: true };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function getSettings() {
  const s = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  if (!Array.isArray(s.bundles) || !s.bundles.length) s.bundles = DEFAULT_BUNDLES;
  return s;
}
// A valid ATS URL is http(s). With {q} the term goes there, otherwise it is added to the end.
function atsTemplate(s) {
  const u = String((s && s.atsUrl) || '').trim();
  if (!/^https?:\/\/\S+$/i.test(u)) return null;
  return u.includes('{q}') ? u : u + '{q}';
}
function buildUrl(p, term, s) {
  const tpl = p.id === 'ats' ? atsTemplate(s) : p.url;
  if (!tpl) return null;
  return tpl.split('{q}').join(encodeURIComponent(term.trim()));
}
// Opens the settings page at the ATS section, for an ATS check without a configured ATS.
async function openAtsSetup() {
  await chrome.tabs.create({ url: chrome.runtime.getURL('options.html#ats') });
}
async function openPlatform(id, term, active = true) {
  const p = PLATFORMS.find(x => x.id === id); term = (term || '').trim();
  if (!p || !term) return;
  const url = buildUrl(p, term, await getSettings());
  if (!url) { if (id === 'ats') await openAtsSetup(); return; }
  await chrome.tabs.create({ url, active });
}
// The platforms a bundle really opens for this term.
function bundleTargets(b, term, s) {
  const ids = b.platforms.includes('*') ? PLATFORMS.map(p => p.id) : b.platforms;
  const email = EMAIL_RE.test((term || '').trim());
  return [...new Set(ids)].map(id => PLATFORMS.find(p => p.id === id)).filter(Boolean)
    .filter(p => p.id !== 'hunter' || email)
    .filter(p => p.id !== 'ats' || atsTemplate(s));
}
async function openBundle(bundleId, term) {
  term = (term || '').trim(); if (!term) return;
  const s = await getSettings();
  const b = s.bundles.find(x => x.id === bundleId); if (!b) return;
  const urls = bundleTargets(b, term, s).map(p => buildUrl(p, term, s)).filter(Boolean);
  const tabs = await Promise.all(urls.map(url => chrome.tabs.create({ url, active: false })));
  if (!tabs.length) return;
  try {
    const groupId = await chrome.tabs.group({ tabIds: tabs.map(t => t.id) });
    await chrome.tabGroups.update(groupId, { title: term.slice(0, 40), color: 'cyan', collapsed: false });
  } catch (e) { console.warn('Tab grouping failed', e); }
}
// Email -> Hunter; otherwise the default bundle.
function routeDefault(term) { return EMAIL_RE.test(term.trim()) ? 'hunter' : null; }

// ---- Logos ----
// The logos are the sites' own favicons, taken from Chrome's local favicon cache (the "favicon" permission).
// Nothing is bundled and nothing is sent anywhere. Until Chrome has a site's favicon (you never visited it),
// the short text label is shown instead.
function siteOf(p, s) {
  if (p.id !== 'ats') return p.site || null;
  const t = atsTemplate(s); if (!t) return null;
  try { return new URL(t.split('{q}').join('x')).origin + '/'; } catch { return null; }
}
function faviconUrl(site) {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', site);
  u.searchParams.set('size', '32');
  return u.toString();
}
// HTML for an icon: the logo when Chrome has it (iconOk[id]), otherwise the text label.
function iconHtml(p, s, iconOk) {
  const site = siteOf(p, s);
  const badge = p.badge ? `<b class="badge">${p.badge}</b>` : '';
  if (site && iconOk && iconOk[p.id]) return `<span class="ico logo"><img src="${faviconUrl(site)}" alt="">${badge}</span>`;
  return `<span class="ico">${p.icon}</span>`;
}
// Background only: checks which sites Chrome has a favicon for, by comparing each with Chrome's default icon.
async function refreshIconCache() {
  try {
    const bytes = async (site) => new Uint8Array(await (await fetch(faviconUrl(site))).arrayBuffer());
    const s = await getSettings();
    const def = await bytes('https://no-favicon.invalid/');
    const same = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    const iconOk = {};
    for (const p of PLATFORMS) { const site = siteOf(p, s); if (site) iconOk[p.id] = !same(await bytes(site), def); }
    await chrome.storage.local.set({ iconOk });
  } catch (e) { console.warn('Icon check failed', e); }
}
