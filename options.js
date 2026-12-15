const $ = (id) => document.getElementById(id);
$('ids').textContent = 'Platform ids: ' + PLATFORMS.map(p => p.id).join(', ');

function say(id, text, ok) { $(id).textContent = text; $(id).className = 'msg ' + (ok ? 'ok' : 'err'); }

async function load() {
  const s = await getSettings();
  $('atsUrl').value = s.atsUrl || '';
  $('ft').checked = s.floatingToolbar !== false;
  $('bundles').value = JSON.stringify(s.bundles, null, 2);
}

// ATS: empty clears it, anything else must be an http(s) URL.
function readAts() {
  const v = $('atsUrl').value.trim();
  if (v && !atsTemplate({ atsUrl: v })) throw new Error('Use a full URL that starts with https://');
  return v;
}
$('atsSave').onclick = async () => {
  try {
    const v = readAts();
    await chrome.storage.sync.set({ atsUrl: v });
    say('atsMsg', v ? 'Saved ✓ ATS check is ready' : 'Cleared', true);
  } catch (e) { say('atsMsg', e.message, false); }
};
$('atsTest').onclick = async () => {
  try {
    const v = readAts();
    if (!v) return say('atsMsg', 'Paste your ATS search URL first', false);
    chrome.tabs.create({ url: buildUrl({ id: 'ats' }, 'Jane Doe', { atsUrl: v }) });
  } catch (e) { say('atsMsg', e.message, false); }
};

$('save').onclick = async () => {
  try {
    const bundles = JSON.parse($('bundles').value);
    if (!Array.isArray(bundles) || !bundles.length || !bundles.every(b => b.id && b.name && Array.isArray(b.platforms))) throw new Error('Invalid bundle format');
    await chrome.storage.sync.set({ bundles });
    say('msg', 'Saved ✓', true);
  } catch (e) { say('msg', 'Error: ' + e.message, false); }
};
$('reset').onclick = async () => { await chrome.storage.sync.set({ bundles: DEFAULT_BUNDLES }); load(); say('msg', 'Restored ✓', true); };
$('ft').onchange = () => chrome.storage.sync.set({ floatingToolbar: $('ft').checked });

// Opened from an ATS check without a configured ATS: jump to and highlight the ATS section.
if (location.hash === '#ats') { $('atsSection').classList.add('focus'); setTimeout(() => $('atsUrl').focus(), 50); }
load();
