import { SOURCE_URL } from '../shared/links.js';
import { initTheme } from '../shared/theme.js';

import '../welcome/welcome.css';
initTheme();
document.getElementById('version').textContent = chrome.runtime.getManifest().version;
document.getElementById('changelogLink').href = SOURCE_URL + '/blob/main/CHANGELOG.md';
chrome.storage.local.set({ whatsNewSeen: chrome.runtime.getManifest().version });
