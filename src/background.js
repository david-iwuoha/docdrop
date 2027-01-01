import { isFeatureUpdate } from './shared/nudges.js';
// DocDrop background worker: on/off state, the drop tab, and opening downloads.
const SUPPORTED = ['pdf', 'docx', 'xlsx', 'xlsm', 'xls', 'ods', 'csv', 'pptx', 'ppt', 'ppsx', 'pptm'];
const VIEWER = chrome.runtime.getURL('viewer.html');

async function isOn() {
  const { enabled } = await chrome.storage.local.get('enabled');
  return enabled === true;
}

async function showBadge(on) {
  await chrome.action.setBadgeText({ text: on ? 'ON' : '' });
  await chrome.action.setBadgeBackgroundColor({ color: '#2E8B7A' });
}

// Open the drop tab, or switch to it if one is already open.
async function openDropTab() {
  let existing = null;
  if (chrome.runtime.getContexts) {
    const pages = await chrome.runtime.getContexts({ contextTypes: ['TAB'] });
    existing = pages.find((p) => p.documentUrl === VIEWER);
  }
  if (existing) {
    await chrome.tabs.update(existing.tabId, { active: true });
    await chrome.windows.update(existing.windowId, { focused: true });
  } else {
    await chrome.tabs.create({ url: VIEWER });
  }
}

chrome.runtime.onInstalled.addListener(async ({ reason, previousVersion }) => {
  showBadge(await isOn());
  // First install: show the welcome page with the one setting Chrome requires.
  if (reason === 'install') chrome.tabs.create({ url: chrome.runtime.getURL('welcome.html') });
  // After a feature update, DocDrop's start page shows a quiet "what's new" note.
  // No tab is opened, so updates never interrupt anyone.
  if (reason === 'update' && isFeatureUpdate(previousVersion, chrome.runtime.getManifest().version)) {
    await chrome.storage.local.set({ updatedTo: chrome.runtime.getManifest().version });
  }
});
chrome.runtime.onStartup.addListener(async () => showBadge(await isOn()));

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  // Only DocDrop's own pages may send commands.
  const ours = sender.id === chrome.runtime.id && (!sender.url || sender.url.startsWith(chrome.runtime.getURL('')));
  if (!ours || !msg || typeof msg.type !== 'string') return false;
  (async () => {
    if (msg.type === 'setEnabled') {
      const on = msg.enabled === true;
      await chrome.storage.local.set({ enabled: on });
      await showBadge(on);
      if (on && msg.open !== false) await openDropTab();
    } else if (msg.type === 'openDropTab') {
      await openDropTab();
    }
    reply({ ok: true });
  })();
  return true;
});

function extensionOf(name) {
  const m = /\.([a-z0-9]+)$/i.exec(name || '');
  return m ? m[1].toLowerCase() : '';
}

// When a supported file finishes downloading, open it in DocDrop.
chrome.downloads.onChanged.addListener(async (delta) => {
  if (!delta.state || delta.state.current !== 'complete') return;
  if (!(await isOn())) return;

  const [item] = await chrome.downloads.search({ id: delta.id });
  if (!item || !SUPPORTED.includes(extensionOf(item.filename))) return;
  if (item.byExtensionId === chrome.runtime.id) return; // our own "Save" downloads

  const params = new URLSearchParams({ path: item.filename, url: item.finalUrl || item.url || '' });
  chrome.tabs.create({ url: VIEWER + '?' + params.toString() });
});
