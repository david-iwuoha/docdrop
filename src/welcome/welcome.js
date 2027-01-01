import { SOURCE_URL, PRIVACY_URL } from '../shared/links.js';
// Welcome page shown once after install: walks through the one setting
// Chrome requires, and ticks it off live when it's done.
import './welcome.css';
import { initTheme } from '../shared/theme.js';

const $ = (id) => document.getElementById(id);

function fileAccess() {
  return new Promise((resolve) => chrome.extension.isAllowedFileSchemeAccess(resolve));
}

async function refreshFiles() {
  const ok = await fileAccess();
  $('stepFiles').classList.toggle('done', ok);
  $('filesState').textContent = ok ? 'Done' : 'Not allowed yet';
  $('openSettings').hidden = ok;
}

async function refreshAuto() {
  const { enabled } = await chrome.storage.local.get('enabled');
  $('autoOpen').checked = enabled === true;
  $('autoLabel').textContent = enabled === true ? 'On' : 'Off';
  $('stepAuto').classList.toggle('done', enabled === true);
}

$('openSettings').onclick = () => chrome.tabs.create({ url: `chrome://extensions/?id=${chrome.runtime.id}` });
$('autoOpen').onchange = async (e) => {
  await chrome.runtime.sendMessage({ type: 'setEnabled', enabled: e.target.checked, open: false });
  refreshAuto();
};
$('openDocDrop').onclick = () => chrome.runtime.sendMessage({ type: 'openDropTab' });

// The setting lives on another page, so check again whenever the person comes back.
document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshFiles(); });
setInterval(refreshFiles, 2000);
chrome.storage.onChanged.addListener((changes) => { if (changes.enabled) refreshAuto(); });

initTheme();
refreshFiles();
refreshAuto();

document.getElementById('sourceLink').href = SOURCE_URL;
document.getElementById('privacyLink').href = PRIVACY_URL;
