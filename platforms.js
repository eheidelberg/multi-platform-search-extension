// Single source of truth for all searches.
// Add a platform = add one line. {q} is replaced by the URL-encoded search term.
const PLATFORMS = [
  { id: 'linkedin',    name: 'LinkedIn',           group: 'People',             icon: 'in', url: 'https://www.linkedin.com/search/results/people/?keywords={q}' },
  { id: 'liRecruiter', name: 'LinkedIn Recruiter', group: 'People',             icon: 'LR', url: 'https://www.linkedin.com/talent/search?searchKeyword="{q}"' },
  { id: 'x',           name: 'X',                  group: 'People',             icon: 'X',  url: 'https://x.com/search?q={q}' },
  { id: 'medium',      name: 'Medium',             group: 'People',             icon: 'M',  url: 'https://medium.com/search/users?q={q}' },
  { id: 'substack',    name: 'Substack',           group: 'People',             icon: 'Ss', url: 'https://substack.com/search/{q}?searching=profile' },
  { id: 'github',      name: 'GitHub',             group: 'Code & Data',        icon: 'GH', url: 'https://github.com/search?type=Users&q={q}' },
  { id: 'gitlab',      name: 'GitLab',             group: 'Code & Data',        icon: 'GL', url: 'https://gitlab.com/search?scope=users&search={q}' },
  // Bitbucket, Kaggle and Dribbble have no public people search, so these use a Google site search.
  { id: 'bitbucket',   name: 'Bitbucket',          group: 'Code & Data',        icon: 'BB', url: 'https://www.google.com/search?q=site%3Abitbucket.org+%22{q}%22' },
  { id: 'kaggle',      name: 'Kaggle',             group: 'Code & Data',        icon: 'K',  url: 'https://www.google.com/search?q=site%3Akaggle.com+%22{q}%22' },
  { id: 'behance',     name: 'Behance',            group: 'Design & Portfolio', icon: 'Bē', url: 'https://www.behance.net/search/users?search={q}' },
  { id: 'dribbble',    name: 'Dribbble',           group: 'Design & Portfolio', icon: 'Dr', url: 'https://www.google.com/search?q=site%3Adribbble.com+%22{q}%22' },
  { id: 'artstation',  name: 'ArtStation',         group: 'Design & Portfolio', icon: 'AS', url: 'https://www.artstation.com/search/artists?sort_by=followers&query={q}' },
  // Your own ATS. The URL comes from the settings page (atsUrl), so nothing client-specific lives in the code.
  { id: 'ats',         name: 'ATS check',          group: 'ATS',                icon: 'AT', url: null },
  { id: 'google',      name: 'Google + Games',     group: 'Other',              icon: 'G',  url: 'https://www.google.com/search?q="{q}"+(game+OR+games+OR+gaming)' },
  { id: 'hunter',      name: 'Email verifier',     group: 'Other',              icon: '@',  url: 'https://hunter.io/verify/{q}' },
];
const GROUPS = ['People', 'Code & Data', 'Design & Portfolio', 'ATS', 'Other'];
const DEFAULT_BUNDLES = [
  // 'ats' is skipped automatically until you have set up your ATS.
  { id: 'all', name: 'Check all', platforms: ['linkedin', 'liRecruiter', 'ats', 'github', 'artstation', 'google'] },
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
async function openBundle(bundleId, term) {
  term = (term || '').trim(); if (!term) return;
  const s = await getSettings();
  const b = s.bundles.find(x => x.id === bundleId); if (!b) return;
  const urls = b.platforms.map(id => PLATFORMS.find(p => p.id === id)).filter(Boolean)
    .map(p => buildUrl(p, term, s)).filter(Boolean);
  const tabs = await Promise.all(urls.map(url => chrome.tabs.create({ url, active: false })));
  if (!tabs.length) return;
  try {
    const groupId = await chrome.tabs.group({ tabIds: tabs.map(t => t.id) });
    await chrome.tabGroups.update(groupId, { title: term.slice(0, 40), color: 'cyan', collapsed: false });
  } catch (e) { console.warn('Tab grouping failed', e); }
}
// Email -> Hunter; otherwise the default bundle.
function routeDefault(term) { return EMAIL_RE.test(term.trim()) ? 'hunter' : null; }
