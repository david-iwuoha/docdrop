// DocDrop viewer: opens a file, picks the right engine, and runs the toolbar.
import './styles.css';
import { kindOf, extensionOf, baseName, formatBytes, timeAgo } from '../shared/formats.js';
import { addRecent, listRecent, getRecent, touchRecent, clearRecent } from '../shared/recent.js';
import { initTheme, cycleTheme, themeLabel } from '../shared/theme.js';
import { listBackups, getBackup, clearBackups } from '../shared/backups.js';
import { saveDraft, listDrafts, getDraft, deleteDraft, clearDrafts } from '../shared/drafts.js';
import { checkFile, sheetRisks, listWords, linkAction } from '../shared/safety.js';
import { readLocal, readRemote, fileAccessAllowed, pickFile, fromDrop, saveFile } from './files.js';
import { ask } from './dialog.js';
import { icon, applyIcons } from '../shared/icons.js';
import { pendingWhatsNew, markWhatsNewSeen, countSave, markReviewAsked } from '../shared/nudges.js';
import { storeUrl } from '../shared/links.js';

const $ = (id) => document.getElementById(id);

const state = {
  kind: null,      // 'doc' | 'sheet' | 'slides'
  name: '',
  handle: null,    // FileSystemFileHandle when we can write back to the original
  dirty: false,
  editing: false,
  copyOnly: false, // true when saving over the original would lose parts of it
  draftKey: null,  // identifies this file's autosaved draft
  lastChange: 0,
  lastDraftAt: 0,
  view: null
};

// Every edit calls this, so autosave knows when the person last typed.
function markChanged() {
  state.lastChange = Date.now();
  setDirty(true);
}

let sheetView = null;
let docView = null;
let slidesView = null;
let pdfView = null;

const EDITABLE = ['doc', 'sheet', 'pdf'];

// ---------- small UI helpers ----------

let statusTimer;
function status(text, isError = false) {
  const el = $('status');
  el.textContent = text || '';
  el.classList.toggle('error', isError);
  clearTimeout(statusTimer);
  if (text && !isError) statusTimer = setTimeout(() => (el.textContent = ''), 6000);
}

function setDirty(on) {
  const changed = state.dirty !== on;
  state.dirty = on;
  if (!changed) return; // called on every keystroke, so do nothing unless it changed
  $('unsaved').hidden = !on;
  document.title = (on ? '* ' : '') + (state.name || 'DocDrop');
  if (state.kind) updateChrome();
}

function showOnly(hostId) {
  for (const id of ['welcome', 'docHost', 'sheetHost', 'slidesHost', 'pdfHost']) $(id).hidden = id !== hostId;
}

function updateChrome() {
  const k = state.kind;
  const editable = EDITABLE.includes(k);
  $('kind').hidden = !k;
  $('kind').textContent = k ? extensionOf(state.name).toUpperCase() : '';
  $('title').textContent = state.name || 'DocDrop';
  $('searchBox').hidden = !editable;
  $('zoomBox').hidden = !(k === 'sheet' || k === 'pdf');
  $('editBtn').hidden = !editable;
  $('editBtn').setAttribute('aria-pressed', String(state.editing));
  $('editBtn').querySelector('.lbl').textContent = state.editing ? 'Editing' : 'Edit';
  $('saveBtn').hidden = !editable || !(state.editing || state.dirty);
  $('saveAsBtn').hidden = !editable || !(state.editing || state.dirty);
  $('presentBtn').hidden = k !== 'slides';
  $('printBtn').hidden = !k;
  $('homeBtn').hidden = !k;
  document.querySelector('.bar .sep').hidden = !k;
  $('docToolbarWrap').hidden = !(k === 'doc' && state.editing);
  $('pdfToolbar').hidden = k !== 'pdf';
  $('formulaBar').hidden = k !== 'sheet';
  $('sheetTools').hidden = !(k === 'sheet' && state.editing);
  $('sheetTabs').hidden = k !== 'sheet';
  document.title = (state.dirty ? '* ' : '') + (state.name || 'DocDrop');
}

function welcome({ title, html, error = false, busy = false } = {}) {
  showOnly('welcome');
  const card = document.querySelector('.dropcard');
  card.classList.toggle('error', error);
  $('welcomeTitle').textContent = title || 'Drop a file to open it';
  $('welcomeText').textContent = title ? '' : "PDF, Word, Excel and PowerPoint files. Drag one here from Chrome's downloads list or any folder.";
  $('welcomeText').hidden = !!title && !html;
  $('welcomeExtra').innerHTML = busy ? '<div class="spinner" role="status" aria-label="Loading"></div>' : html || '';
  $('welcomeOpen').hidden = busy;
  $('typeChips').hidden = !!title;
  $('recentBox').hidden = true;
  $('backupBox').hidden = true;
  $('draftBox').hidden = true;
  if (!busy && !error) { renderRecent(); renderBackups(); renderDrafts(); showWhatsNew(); }
}

async function renderDrafts() {
  const items = await listDrafts();
  const list = $('draftList');
  list.innerHTML = '';
  $('draftBox').hidden = !items.length || state.kind !== null;
  for (const it of items) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span class="ext"></span><span class="name"></span><span class="meta"></span>';
    b.querySelector('.ext').textContent = extensionOf(it.name).toUpperCase();
    b.querySelector('.name').textContent = it.name;
    b.querySelector('.meta').textContent = `autosaved ${timeAgo(it.savedAt)}`;
    b.onclick = () => openDraft(it.id);
    li.appendChild(b);
    list.appendChild(li);
  }
}

// A one-line message with a link, for "what's new" and the review request.
let tipDismiss = null;
function tip(text, linkText, href, onDismiss) {
  $('tipText').textContent = text;
  $('tipLink').textContent = linkText;
  $('tipLink').href = href;
  $('tip').hidden = false;
  tipDismiss = onDismiss;
}
function hideTip() {
  $('tip').hidden = true;
  const fn = tipDismiss;
  tipDismiss = null;
  fn?.();
}
$('tipClose').onclick = hideTip;
$('tipLink').addEventListener('click', () => setTimeout(hideTip, 0));

async function showWhatsNew() {
  const version = await pendingWhatsNew();
  if (!version || !$('tip').hidden) return;
  tip(`DocDrop was updated to ${version}.`, "See what's new", chrome.runtime.getURL('whatsnew.html'), () => markWhatsNewSeen(version));
}

function notice(text) {
  $('noticeText').textContent = text || '';
  $('notice').hidden = !text;
}

async function renderBackups() {
  const items = await listBackups();
  const list = $('backupList');
  list.innerHTML = '';
  $('backupBox').hidden = !items.length || state.kind !== null;
  for (const it of items) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span class="ext"></span><span class="name"></span><span class="meta"></span>';
    b.querySelector('.ext').textContent = extensionOf(it.name).toUpperCase();
    b.querySelector('.name').textContent = it.name;
    b.querySelector('.meta').textContent = `${formatBytes(it.size)}, kept ${timeAgo(it.savedAt)}`;
    b.onclick = () => openBackup(it.id);
    li.appendChild(b);
    list.appendChild(li);
  }
}

async function renderRecent() {
  const items = await listRecent();
  const list = $('recentList');
  list.innerHTML = '';
  $('recentBox').hidden = !items.length || state.kind !== null;
  for (const it of items) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = '<span class="ext"></span><span class="name"></span><span class="meta"></span>';
    b.querySelector('.ext').textContent = extensionOf(it.name).toUpperCase();
    b.querySelector('.name').textContent = it.name;
    b.querySelector('.meta').textContent = `${formatBytes(it.size)}, ${timeAgo(it.openedAt)}`;
    b.onclick = () => openRecent(it.id);
    li.appendChild(b);
    list.appendChild(li);
  }
}

// ---------- opening ----------

async function confirmDiscard() {
  if (!state.dirty) return true;
  const ok = await ask({
    title: 'Discard your changes?',
    text: 'You have unsaved changes. If you open another file now, they will be lost.',
    ok: 'Discard changes',
    cancel: 'Keep editing',
    danger: true
  });
  if (ok) deleteDraft(state.draftKey);
  return ok;
}

function teardown() {
  docView?.destroy();
  sheetView?.destroy();
  slidesView?.destroy();
  pdfView?.destroy();
  state.kind = null;
  state.editing = false;
  state.copyOnly = false;
  state.handle = null;
  state.view = null;
  notice('');
  setDirty(false);
  $('search').value = '';
  $('searchCount').textContent = '';
}

async function getSheetView() {
  if (!sheetView) {
    const { SheetView } = await import('./sheets.js');
    sheetView = new SheetView({
      host: $('sheetHost'),
      tabsEl: $('sheetTabs'),
      refEl: $('cellRef'),
      formulaEl: $('formula'),
      onDirty: markChanged,
      onStatus: (t) => status(t)
    });
  }
  return sheetView;
}

async function getDocView() {
  if (!docView) {
    const { DocxView } = await import('./docx.js');
    docView = new DocxView({
      host: $('docHost'),
      toolbarHost: $('docToolbar'),
      onDirty: markChanged,
      onError: (e) => status(e?.message || 'Something went wrong in the document.', true)
    });
  }
  return docView;
}

async function getSlidesView() {
  if (!slidesView) {
    const { SlidesView } = await import('./slides.js');
    slidesView = new SlidesView({
      host: $('slidesHost'),
      onError: (e) => status(e?.message || 'Something went wrong in the presentation.', true)
    });
  }
  return slidesView;
}

async function getPdfView() {
  if (!pdfView) {
    const { PdfView } = await import('./pdf.js');
    pdfView = new PdfView({
      host: $('pdfHost'),
      toolbarHost: $('pdfToolbar'),
      onDirty: markChanged,
      onStatus: (t) => status(t)
    });
  }
  return pdfView;
}

async function openBuffer(buf, name, { handle = null, remember = true, draftKey = null } = {}) {
  const kind = kindOf(name);
  if (!kind) {
    return welcome({
      title: "DocDrop can't open this type of file",
      html: '<p>It opens .pdf, .docx, .xlsx, .xls, .xlsm, .ods, .csv, .pptx, .ppt and .ppsx files.</p>',
      error: true
    });
  }

  const check = checkFile(buf, extensionOf(name));
  if (!check.ok) {
    teardown();
    state.name = name;
    updateChrome();
    return welcome({ title: "This file couldn't be opened", html: `<p>${escapeHtml(check.reason)}</p>`, error: true });
  }

  teardown();
  state.name = name;
  updateChrome();
  welcome({ title: 'Opening ' + name, busy: true });

  try {
    if (kind === 'sheet') {
      const v = await getSheetView();
      await v.load(buf, name);
      showOnly('sheetHost');
      state.view = v;
      const risks = [...new Set([...sheetRisks(check.entries, extensionOf(name)), ...(v.lost || [])])];
      if (risks.length) {
        state.copyOnly = true;
        notice(`This workbook has ${listWords(risks)}, which DocDrop can't keep when saving. To protect your original, saving will always create a new copy.`);
      } else if (v.convertedFrom) {
        status(`Opened a .${v.convertedFrom} file. Saving will create an .xlsx copy.`);
      }
    } else if (kind === 'doc') {
      const v = await getDocView();
      showOnly('docHost');
      await v.load(buf, name);
      state.view = v;
    } else if (kind === 'pdf') {
      const v = await getPdfView();
      showOnly('pdfHost');
      $('pdfToolbar').hidden = false;
      await v.load(buf, name);
      state.view = v;
      $('zoomReset').textContent = Math.round(v.zoom * 100) + '%';
    } else {
      const v = await getSlidesView();
      showOnly('slidesHost');
      await v.load(buf, name);
      state.view = v;
    }
    state.kind = kind;
    state.handle = handle;
    state.draftKey = draftKey || `${name}|${buf.byteLength}|${Date.now()}`;
    state.lastChange = 0;
    state.lastDraftAt = 0;
    updateChrome();
    if (remember) addRecent(name, new Blob([buf]));
    if (kind === 'sheet') $('sheetHost').querySelector('.grid-wrap')?.focus();
  } catch (err) {
    console.error(err);
    teardown();
    state.name = name;
    updateChrome();
    welcome({
      title: "This file couldn't be opened",
      html: `<p>${escapeHtml(err?.message || 'It may be damaged or password protected.')}</p>`,
      error: true
    });
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

async function openFile(file, handle = null) {
  if (!file || !(await confirmDiscard())) return;
  await openBuffer(await file.arrayBuffer(), file.name, { handle });
}

async function openDraft(id) {
  if (!(await confirmDiscard())) return;
  const it = await getDraft(id);
  if (!it) return status('That unsaved work is no longer available.', true);
  await openBuffer(await it.blob.arrayBuffer(), it.name, { remember: false, draftKey: it.id });
  if (state.kind) {
    markChanged(); // recovered work still needs saving
    notice('Recovered your unsaved changes. Use Save as to keep them as a file.');
  }
}

async function openBackup(id) {
  if (!(await confirmDiscard())) return;
  const it = await getBackup(id);
  if (!it) return status('That backup is no longer available.', true);
  await openBuffer(await it.blob.arrayBuffer(), it.name, { remember: false });
  if (state.kind) status('Opened a backup. Use Save as to keep it as a file.');
}

async function openRecent(id) {
  if (!(await confirmDiscard())) return;
  const it = await getRecent(id);
  if (!it) return status('That file is no longer in the recent list.', true);
  touchRecent(id);
  await openBuffer(await it.blob.arrayBuffer(), it.name, { remember: false });
}

async function openFromQuery() {
  const q = new URLSearchParams(location.search);
  if (q.get('recent')) return openRecent(q.get('recent'));
  const path = q.get('path');
  const remote = q.get('url');
  if (!path && !remote) return welcome();

  const name = path ? baseName(path) : q.get('name') || 'document.pdf';
  state.name = name;
  updateChrome();
  welcome({ title: 'Opening ' + name, busy: true });

  let buf = null;
  if (path) { try { buf = await readLocal(path); } catch { /* try the web address next */ } }
  if (!buf && remote) { try { buf = await readRemote(remote); } catch { /* fall through */ } }
  if (buf) return openBuffer(buf, name);

  const allowed = await fileAccessAllowed();
  welcome({
    title: 'Drag the file here to open it',
    error: true,
    html: allowed
      ? "<p>DocDrop couldn't read the file automatically. Download it, then drag it in from Chrome's downloads list.</p>"
      : `<p>To open downloads automatically, turn on file access once:</p>
         <ol><li>Go to <code>chrome://extensions</code></li>
         <li>Click <b>Details</b> on DocDrop</li>
         <li>Turn on <b>Allow access to file URLs</b></li></ol>`
  });
}

// ---------- actions ----------

async function toggleEdit() {
  if (!state.view || !EDITABLE.includes(state.kind)) return;
  state.editing = !state.editing;
  state.view.setEditing(state.editing);
  updateChrome();
  status(state.editing ? 'Editing is on. Press Save when you are done.' : 'Editing is off.');
}

async function save(saveAs = false) {
  if (!state.view || !EDITABLE.includes(state.kind)) return;
  const name = saveName();
  const produce = () => produceBlob();
  try {
    status('Saving...');
    const copyOnly = state.kind === 'sheet' && state.copyOnly;
    const result = await saveFile({ name, handle: state.handle, saveAs, produce, copyOnly });
    if (!result) return status('Save cancelled.');
    if (copyOnly && result.handle) {
      // The new copy is DocDrop's own file, so later saves may overwrite it.
      state.copyOnly = false;
      notice('');
    }
    state.handle = result.handle;
    if (result.name !== state.name) {
      state.name = result.name;
      if (sheetView && state.kind === 'sheet') { sheetView.name = result.name; sheetView.ext = extensionOf(result.name); }
    }
    setDirty(false);
    deleteDraft(state.draftKey); // saved, so the autosaved draft is no longer needed
    updateChrome();
    const note = state.kind === 'pdf' ? pdfView.lastNote : '';
    const saved = result.backedUp
      ? `Saved ${result.name}. The previous version is kept in Backups for 7 days.`
      : 'Saved ' + result.name + '.';
    status(note ? `${saved} ${note}` : saved);
    if (await countSave()) {
      markReviewAsked(); // asked once, whatever the answer
      tip('Enjoying DocDrop? A short review helps other people find it.', 'Leave a review', storeUrl(), null);
    }
  } catch (err) {
    console.error(err);
    status('Could not save: ' + (err?.message || 'unknown error'), true);
  }
}

function saveName() {
  return state.kind === 'sheet' ? sheetView.outputName() : state.name;
}

function produceBlob(opts = {}) {
  if (state.kind === 'sheet') return sheetView.exportBlob();
  if (state.kind === 'pdf') return pdfView.exportBlob(opts);
  return docView.exportDocx();
}

// ---------- autosave ----------
// Runs only after a pause in typing and when the browser is idle, so it never
// slows down editing. Drafts are cleared when the file is saved or discarded.
const AUTOSAVE_PAUSE = () => window.DOCDROP_AUTOSAVE_PAUSE ?? 8000;
let autosaving = false;

function autosaveTick() {
  if (autosaving || !state.dirty || !state.view || !EDITABLE.includes(state.kind) || !state.draftKey) return;
  if (Date.now() - state.lastChange < AUTOSAVE_PAUSE()) return;
  if (state.lastDraftAt >= state.lastChange) return; // nothing new since the last draft
  autosaving = true;
  const started = Date.now();
  const key = state.draftKey;
  const idle = window.requestIdleCallback || ((fn) => setTimeout(fn, 200));
  idle(async () => {
    try {
      const blob = await produceBlob({ autosave: true });
      if (state.draftKey === key && state.dirty && (await saveDraft({ id: key, name: saveName(), blob }))) {
        state.lastDraftAt = started;
      }
    } catch (e) {
      console.warn('DocDrop: autosave skipped', e);
    } finally {
      autosaving = false;
    }
  }, { timeout: 5000 });
}
setInterval(autosaveTick, 2000);

function print() {
  if (state.kind === 'doc') docView.print(state.name);
  else if (state.kind === 'slides') slidesView.print();
  else if (state.kind === 'pdf') pdfView.print();
  else window.print();
}

async function runSearch(dir) {
  if (!state.view || !EDITABLE.includes(state.kind)) return;
  const q = $('search').value;
  const res = await (dir === 0 || state.lastQuery !== q ? state.view.search(q) : state.view.step(dir));
  state.lastQuery = q;
  $('searchCount').textContent = !q ? '' : res.count ? `${res.index + 1} of ${res.count}` : 'No matches';
  if (res.where) status(res.where);
}

function zoom(delta) {
  const v = state.kind === 'sheet' ? sheetView : state.kind === 'pdf' ? pdfView : null;
  if (!v) return;
  const z = delta === 0 ? (state.kind === 'pdf' ? v.fitWidth() : v.setZoom(1)) : v.setZoom(v.zoom + delta);
  $('zoomReset').textContent = Math.round(z * 100) + '%';
}

// ---------- wiring ----------

async function openPicker() {
  if (!(await confirmDiscard())) return;
  const picked = await pickFile($('picker'));
  if (picked) {
    await openBuffer(await picked.file.arrayBuffer(), picked.file.name, { handle: picked.handle });
  }
}

async function goHome() {
  if (!(await confirmDiscard())) return;
  teardown();
  state.name = '';
  history.replaceState(null, '', location.pathname); // drop ?path= so a reload stays here
  updateChrome();
  welcome();
}

$('homeBtn').onclick = goHome;
$('openBtn').onclick = openPicker;
$('welcomeOpen').onclick = openPicker;
$('editBtn').onclick = toggleEdit;
$('saveBtn').onclick = () => save(false);
$('saveAsBtn').onclick = () => save(true);
$('printBtn').onclick = print;
$('presentBtn').onclick = () => slidesView?.present();
$('zoomIn').onclick = () => zoom(0.1);
$('zoomOut').onclick = () => zoom(-0.1);
$('zoomReset').onclick = () => zoom(0);
$('searchNext').onclick = () => runSearch(1);
$('searchPrev').onclick = () => runSearch(-1);
$('search').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); runSearch(e.shiftKey ? -1 : 1); }
  if (e.key === 'Escape') { $('search').value = ''; $('searchCount').textContent = ''; }
});
$('clearRecent').onclick = async () => { await clearRecent(); renderRecent(); };
$('clearDrafts').onclick = async () => {
  const sure = await ask({ title: 'Discard all unsaved work?', text: 'The autosaved changes will be deleted. This cannot be undone.', ok: 'Discard all', danger: true });
  if (sure) { await clearDrafts(); renderDrafts(); }
};
$('clearBackups').onclick = async () => {
  const sure = await ask({ title: 'Clear all backups?', text: 'The saved old versions will be deleted. Your current files are not affected.', ok: 'Clear backups', danger: true });
  if (sure) { await clearBackups(); renderBackups(); }
};
$('noticeClose').onclick = () => notice('');

// Links inside documents: only web and email links may open, and only after asking.
document.addEventListener('click', async (e) => {
  const a = e.target.closest?.('a[href]');
  if (!a || !a.closest('#docHost, #sheetHost, #slidesHost, #pdfHost')) return;
  const decision = linkAction(a.getAttribute('href'));
  if (decision.action === 'internal') return;
  e.preventDefault();
  e.stopPropagation();
  if (decision.action === 'block') return status(decision.reason, true);
  const go = await ask({ title: 'Open this link?', text: decision.url, ok: 'Open link' });
  if (go) window.open(decision.url, '_blank', 'noopener,noreferrer');
}, true);
$('sheetTools').addEventListener('click', (e) => {
  const act = e.target.closest('button')?.dataset.act;
  if (act && sheetView) sheetView[act]();
});

function paintTheme(theme) {
  const label = 'Appearance: ' + themeLabel(theme);
  $('themeBtn').innerHTML = icon({ light: 'sun', dark: 'moon', auto: 'auto' }[theme] || 'sun');
  $('themeBtn').setAttribute('aria-label', label);
  $('themeBtn').title = label + ' (click to change)';
}

$('themeBtn').onclick = async () => paintTheme(await cycleTheme());

document.addEventListener('keydown', (e) => {
  const mod = e.ctrlKey || e.metaKey;
  if (!mod) return;
  const k = e.key.toLowerCase();
  if (k === 's' && (state.editing || state.dirty)) { e.preventDefault(); save(e.shiftKey); }
  else if (k === 'o') { e.preventDefault(); openPicker(); }
  else if (k === 'f' && EDITABLE.includes(state.kind)) { e.preventDefault(); $('search').focus(); $('search').select(); }
  else if (k === 'p' && state.kind) { e.preventDefault(); print(); }
});

window.addEventListener('beforeunload', (e) => {
  if (state.dirty) { e.preventDefault(); e.returnValue = ''; }
});

// Drag and drop anywhere on the page.
let depth = 0;
addEventListener('dragenter', (e) => {
  if (![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault();
  depth++;
  $('dropCover').hidden = false;
  if (depth === 1) preloadFor(e.dataTransfer);
});

// While a file is still being dragged, start loading the engine it will need.
// Browsers reveal only the file's type (not its name) during a drag.
const PRELOAD = [
  [/pdf/, () => import('./pdf.js'), 'pdf'],
  [/wordprocessingml|msword|opendocument\.text/, () => import('./docx.js'), 'docx'],
  [/spreadsheetml|ms-excel|csv|opendocument\.spreadsheet/, () => import('./sheets.js'), 'sheets'],
  [/presentationml|ms-powerpoint/, () => import('./slides.js'), 'slides']
];
const preloaded = new Set();
function preloadFor(dt) {
  for (const item of dt.items || []) {
    if (item.kind !== 'file') continue;
    const hit = PRELOAD.find(([re]) => re.test(item.type || ''));
    if (!hit || preloaded.has(hit)) continue;
    preloaded.add(hit);
    hit[1]()
      .then(() => { document.documentElement.dataset.preloaded = [...preloaded].map((h) => h[2]).join(' '); })
      .catch(() => preloaded.delete(hit));
  }
}
addEventListener('dragleave', () => { if (--depth <= 0) { depth = 0; $('dropCover').hidden = true; } });
addEventListener('dragover', (e) => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', (e) => {
  if (![...e.dataTransfer.types].includes('Files')) return;
  e.preventDefault();
  depth = 0;
  $('dropCover').hidden = true;
  fromDrop(e).then((got) => got && openFile(got.file, got.handle));
});

// Start.
applyIcons();
initTheme().then(paintTheme);
updateChrome();
openFromQuery();
