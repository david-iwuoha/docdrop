// End-to-end tests: load the built extension (dist/) into Chromium and use it.
import { test as base, expect, chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { makePdf, makeXlsx, makeDocx, makeZipBomb, makeBigXlsx } from './fixtures.js';

const dist = fileURLToPath(new URL('../../dist', import.meta.url));

const test = base.extend({
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`]
    });
    await use(context);
    await context.close();
  },
  extensionId: async ({ context }, use) => {
    let [worker] = context.serviceWorkers();
    if (!worker) worker = await context.waitForEvent('serviceworker');
    await use(new URL(worker.url()).host);
  },
  // Every request to the internet is recorded and blocked.
  webRequests: async ({ context }, use) => {
    const seen = [];
    await context.route(/^https?:\/\//, (route) => {
      seen.push(route.request().url());
      route.abort();
    });
    await use(seen);
  },
  viewer: async ({ context, extensionId }, use) => {
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(`chrome-extension://${extensionId}/viewer.html`);
    await expect(page.locator('#welcomeTitle')).toHaveText('Drop a file to open it');
    // The welcome tab opens on install; keep the viewer in front like a real user would.
    await page.bringToFront();
    page.errors = errors;
    await use(page);
  }
});

// Drops a file onto the DocDrop tab, like dragging it from the downloads list.
async function dropFile(page, name, buffer, type = 'application/octet-stream') {
  await page.evaluate(({ name, data, type }) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], name, { type }));
    window.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, { name, data: buffer.toString('base64'), type });
}

test('the extension loads with a valid manifest', async ({ extensionId, context }) => {
  expect(extensionId).toMatch(/^[a-p]{32}$/);
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/manifest.json`);
  const manifest = JSON.parse(await page.locator('body').innerText());
  expect(manifest.name).toBe('DocDrop');
  expect(manifest.content_security_policy.extension_pages).toContain("object-src 'none'");
});

test('opens a PDF and draws its pages without using the internet', async ({ viewer, webRequests }) => {
  await dropFile(viewer, 'report.pdf', await makePdf(3), 'application/pdf');
  await expect(viewer.locator('#title')).toHaveText('report.pdf');
  await expect(viewer.locator('.pdf-page')).toHaveCount(3);
  await expect(viewer.locator('.pdf-page canvas').first()).toBeVisible();
  expect(webRequests).toEqual([]);
  expect(viewer.errors).toEqual([]);
});

test('opens a plain spreadsheet with no warning', async ({ viewer, webRequests }) => {
  await dropFile(viewer, 'budget.xlsx', await makeXlsx());
  await expect(viewer.locator('.grid td[data-r="2"][data-c="1"]')).toHaveText('Rent');
  await expect(viewer.locator('#notice')).toBeHidden();
  expect(webRequests).toEqual([]);
});

test('warns and protects the original when a spreadsheet has charts', async ({ viewer }) => {
  await dropFile(viewer, 'charts.xlsx', await makeXlsx({ withChart: true }));
  await expect(viewer.locator('.grid td[data-r="3"][data-c="1"]')).toHaveText('Food');
  await expect(viewer.locator('#notice')).toBeVisible();
  await expect(viewer.locator('#noticeText')).toContainText('charts');
  await expect(viewer.locator('#noticeText')).toContainText('new copy');
});

test('opens a Word document without using the internet', async ({ viewer, webRequests }) => {
  await dropFile(viewer, 'letter.docx', await makeDocx('Hello from the DocDrop test suite'));
  await expect(viewer.locator('#docHost')).toContainText('Hello from the DocDrop test suite', { timeout: 60_000 });
  expect(webRequests).toEqual([]);
});

test('refuses a zip bomb instead of freezing', async ({ viewer }) => {
  await dropFile(viewer, 'bomb.docx', await makeZipBomb());
  await expect(viewer.locator('#welcomeTitle')).toHaveText("This file couldn't be opened");
  await expect(viewer.locator('#welcomeExtra')).toContainText('suspiciously large');
});

test('refuses a fake Office file', async ({ viewer }) => {
  await dropFile(viewer, 'fake.xlsx', Buffer.from('this is not a spreadsheet'));
  await expect(viewer.locator('#welcomeExtra')).toContainText('damaged');
});

test('blocks dangerous links inside documents and asks before opening web links', async ({ viewer, webRequests }) => {
  await dropFile(viewer, 'letter.docx', await makeDocx());
  await expect(viewer.locator('#docHost')).toContainText('Hello', { timeout: 60_000 });
  await viewer.evaluate(() => {
    const host = document.getElementById('docHost');
    for (const [id, href, top] of [['bad', 'javascript:window.hacked=1', 60], ['web', 'https://example.com/', 120]]) {
      const a = document.createElement('a');
      a.id = id; a.href = href; a.textContent = id;
      a.style.cssText = `position:fixed;top:${top}px;left:10px;z-index:9999;display:block;padding:10px;background:#fff`;
      host.appendChild(a);
    }
  });
  await viewer.locator('#bad').click();
  await expect(viewer.locator('#status')).toContainText('blocked');
  expect(await viewer.evaluate(() => window.hacked)).toBeUndefined();
  await viewer.evaluate(() => document.getElementById('bad').remove());

  await viewer.locator('#web').click();
  const dialog = viewer.locator('.dd-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('https://example.com/');
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(dialog).toBeHidden();
  expect(webRequests).toEqual([]); // nothing was opened or loaded
});

test('the popup offers the recent-files privacy switch', async ({ context, extensionId }) => {
  const page = await context.newPage();
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  const box = page.locator('#rememberRecent');
  await expect(box).toBeChecked();
  await box.uncheck();
  await page.reload();
  await expect(page.locator('#rememberRecent')).not.toBeChecked();
});

// Puts a file in the browser's private file system and makes DocDrop's
// "Open New File" and "Save as" windows use it, like picking a real file.
async function openViaPicker(page, name, buffer, { saveAsTarget = null } = {}) {
  await page.evaluate(async ({ name, data, saveAsTarget }) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(name, { create: true });
    const w = await handle.createWritable();
    await w.write(bytes);
    await w.close();
    handle.queryPermission = async () => 'granted';
    handle.requestPermission = async () => 'granted';
    window.showOpenFilePicker = async () => [handle];
    if (saveAsTarget === 'same') window.showSaveFilePicker = async () => handle;
  }, { name, data: buffer.toString('base64'), saveAsTarget });
  await page.locator('#openBtn').click();
}

async function readPrivateFile(page, name) {
  return page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory();
    const file = await (await root.getFileHandle(name)).getFile();
    return { size: file.size, text: await file.text() };
  }, name);
}

async function editCell(page, r, c, value) {
  await page.locator('#editBtn').click();
  await page.locator(`.grid td[data-r="${r}"][data-c="${c}"]`).click();
  await page.locator('#formula').fill(value);
  await page.locator('#formula').press('Enter');
  await expect(page.locator('#unsaved')).toBeVisible();
}

test('saving over a file keeps the old version in Backups', async ({ viewer, extensionId }) => {
  const original = await makeXlsx();
  await openViaPicker(viewer, 'budget.xlsx', original);
  await expect(viewer.locator('.grid td[data-r="2"][data-c="1"]')).toHaveText('Rent');
  await editCell(viewer, 2, 2, '1500');
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('kept in Backups');
  await expect(viewer.locator('#unsaved')).toBeHidden();

  // The file on disk changed...
  const after = await readPrivateFile(viewer, 'budget.xlsx');
  expect(after.size).not.toBe(original.length);

  // ...and the old version is listed under Backups.
  await viewer.goto(`chrome-extension://${extensionId}/viewer.html`);
  await expect(viewer.locator('#backupBox')).toBeVisible();
  await expect(viewer.locator('#backupList')).toContainText('budget.xlsx');

  // Opening the backup shows the original value.
  await viewer.locator('#backupList button').first().click();
  await expect(viewer.locator('.grid td[data-r="2"][data-c="2"]')).toHaveText('1200');
});

test('a workbook with charts is never overwritten, even through Save as', async ({ viewer }) => {
  const original = await makeXlsx({ withChart: true });
  await openViaPicker(viewer, 'charts.xlsx', original, { saveAsTarget: 'same' });
  await expect(viewer.locator('#notice')).toBeVisible();
  await editCell(viewer, 2, 2, '999');
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('different name');
  const after = await readPrivateFile(viewer, 'charts.xlsx');
  expect(after.size).toBe(original.length); // untouched
});

test('the discard dialog protects unsaved changes', async ({ viewer }) => {
  await openViaPicker(viewer, 'budget.xlsx', await makeXlsx());
  await editCell(viewer, 3, 2, '400');
  await viewer.locator('#openBtn').click();
  const dialog = viewer.locator('.dd-dialog');
  await expect(dialog).toContainText('Discard your changes?');
  await dialog.getByRole('button', { name: 'Keep editing' }).click();
  await expect(dialog).toBeHidden();
  await expect(viewer.locator('#unsaved')).toBeVisible();
});

// ---------------------------------------------------------------- PDF editing with rare fonts

const rareFontsPdf = readFileSync(new URL('./files/rare-fonts.pdf', import.meta.url));
const A4_HEIGHT = 841.89;

// Clicks a point given in PDF units (from the bottom-left of the page).
async function clickPdfPoint(page, pageIndex, x, y) {
  const zoom = parseInt(await page.locator('#zoomReset').innerText(), 10) / 100;
  const s = zoom * (96 / 72);
  await page.locator('.pdf-page').nth(pageIndex).click({ position: { x: x * s, y: (A4_HEIGHT - y) * s } });
}

async function savedPdfText(page, name) {
  const b64 = await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory();
    const buf = new Uint8Array(await (await (await root.getFileHandle(name)).getFile()).arrayBuffer());
    let s = '';
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  }, name);
  if (process.env.DOCDROP_DUMP) (await import('node:fs')).writeFileSync(process.env.DOCDROP_DUMP, Buffer.from(b64, 'base64'));
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdfjs.getDocument({ data: new Uint8Array(Buffer.from(b64, 'base64')), isEvalSupported: false, fontExtraProperties: true }).promise;
  const p1 = await doc.getPage(1);
  const tc = await p1.getTextContent();
  await p1.getOperatorList();
  return tc.items.map((it) => ({ str: it.str, font: p1.commonObjs.get(it.fontName).name || '' }));
}

test('PDFs open at 100% instead of zooming in', async ({ viewer }) => {
  await dropFile(viewer, 'rare-fonts.pdf', rareFontsPdf, 'application/pdf');
  await expect(viewer.locator('.pdf-page')).toHaveCount(4);
  await expect(viewer.locator('#zoomReset')).toHaveText('100%');
});

test('editing existing text keeps the PDF\'s own rare font and colour', async ({ viewer }) => {
  await openViaPicker(viewer, 'rare-fonts.pdf', rareFontsPdf);
  await expect(viewer.locator('.pdf-page canvas').first()).toBeVisible();
  await viewer.locator('#editBtn').click();
  await viewer.locator('[data-tool="edit"]').click();

  // "Pending" (Cardo, 13 pt) sits at x=180, baseline y=508.9 on page 1.
  await clickPdfPoint(viewer, 0, 190, 512);
  const box = viewer.locator('.pdf-replace').first();
  await expect(box).toHaveText('Pending');
  expect(await box.evaluate((el) => el.style.fontFamily)).toContain('dd-pdf-');
  await viewer.keyboard.type('Approved');
  await expect(box).toHaveText('Approved');

  // The teal line keeps its colour.
  await clickPdfPoint(viewer, 0, 80, 384);
  const teal = viewer.locator('.pdf-replace').nth(1);
  await expect(teal).toContainText('teal');
  const colour = await teal.evaluate((el) => getComputedStyle(el).color);
  const [r, g, b] = colour.match(/\d+/g).map(Number);
  expect(g).toBeGreaterThan(r + 40); // greenish blue, not black
  expect(b).toBeGreaterThan(r + 30);

  await viewer.locator('.pdf-page').first().click({ position: { x: 20, y: 20 } });
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('Saved');
  await expect(viewer.locator('#status')).not.toContainText('similar font');

  // The saved file has the new word, written in Cardo, and the old word is gone.
  const items = await savedPdfText(viewer, 'rare-fonts.pdf');
  const words = items.filter((i) => !i.str.includes('try Edit')); // skip the grey hint label
  const approved = words.find((i) => i.str.trim() === 'Approved');
  expect(approved, 'Approved should be in the saved PDF').toBeTruthy();
  expect(approved.font).toContain('Cardo');
  expect(words.some((i) => i.str.includes('Pending'))).toBe(false);
});

test('the Home button goes back to the start page', async ({ viewer }) => {
  await expect(viewer.locator('#homeBtn')).toBeHidden();
  await dropFile(viewer, 'budget.xlsx', await makeXlsx());
  await expect(viewer.locator('.grid')).toBeVisible();
  await viewer.locator('#homeBtn').click();
  await expect(viewer.locator('#welcomeTitle')).toHaveText('Drop a file to open it');
  await expect(viewer.locator('#recentList')).toContainText('budget.xlsx');
  await expect(viewer.locator('#homeBtn')).toBeHidden();
});

// Like most real PDFs, this one carries only the letters it uses: the Anton
// heading has capitals but no lowercase. Typing lowercase needs the full font,
// which DocDrop finds on the computer when allowed.
const trimmedPdf = readFileSync(new URL('./files/trimmed-font.pdf', import.meta.url));

async function retypeAntonHeading(viewer) {
  await openViaPicker(viewer, 'trimmed.pdf', trimmedPdf);
  await expect(viewer.locator('.pdf-page canvas').first()).toBeVisible();
  await viewer.locator('#editBtn').click();
  await viewer.locator('[data-tool="edit"]').click();
  await clickPdfPoint(viewer, 0, 120, 742); // "LETTER OF APPROVAL", Anton 34 pt
  const box = viewer.locator('.pdf-replace').first();
  await expect(box).toHaveText('LETTER OF APPROVAL');
  await viewer.keyboard.type('Letter of approval');
  return box;
}

test('letters missing from the PDF use the full font installed on the computer', async ({ context, viewer }) => {
  await context.grantPermissions(['local-fonts']);
  const installed = await viewer.evaluate(async () => (await window.queryLocalFonts({ postscriptNames: ['Anton-Regular'] })).length > 0);
  test.skip(!installed, 'The Anton font is not installed on this machine');
  const box = await retypeAntonHeading(viewer);
  await expect(viewer.locator('#status')).toContainText('Using the full', { timeout: 15_000 });
  expect(await box.evaluate((el) => el.style.fontFamily)).toContain('dd-pdf-');
  await viewer.locator('.pdf-page').first().click({ position: { x: 20, y: 400 } });
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('Saved');
  await expect(viewer.locator('#status')).not.toContainText('similar font');
  const items = await savedPdfText(viewer, 'trimmed.pdf');
  const heading = items.find((i) => i.str.trim() === 'Letter of approval');
  expect(heading, 'the new heading should be in the saved PDF').toBeTruthy();
  expect(heading.font).toContain('Anton');
});

test('without permission, missing letters fall back and DocDrop says so', async ({ viewer }) => {
  // Nobody answers the permission prompt here; saving must still work.
  await retypeAntonHeading(viewer);
  await viewer.locator('.pdf-page').first().click({ position: { x: 20, y: 400 } });
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('similar font');
  await expect(viewer.locator('#status')).toContainText('kept in Backups');
  const items = await savedPdfText(viewer, 'trimmed.pdf');
  expect(items.some((i) => i.str.trim() === 'Letter of approval')).toBe(true);
});

test('a 50,000-row spreadsheet opens quickly and only draws what is on screen', async ({ viewer }) => {
  const big = await makeBigXlsx(50000);
  const started = Date.now();
  await dropFile(viewer, 'big.xlsx', big);
  await expect(viewer.locator('.grid td[data-r="2"][data-c="2"]')).toHaveText('Customer 1', { timeout: 60_000 });
  const openMs = Date.now() - started;
  console.log(`50,000-row sheet opened in ${openMs} ms`);
  expect(openMs).toBeLessThan(20_000);
  const drawn = await viewer.locator('.grid tbody tr:not(.spacer)').count();
  expect(drawn).toBeLessThan(300);

  // Scroll to the bottom: the last rows appear.
  await viewer.locator('.grid-wrap').evaluate((el) => { el.scrollTop = el.scrollHeight; });
  await expect(viewer.locator('.grid td[data-r="50001"][data-c="1"]')).toHaveText('50000');

  // Search jumps to a row far away and selects it.
  await viewer.locator('.grid-wrap').evaluate((el) => { el.scrollTop = 0; });
  await viewer.locator('#search').fill('findme-target');
  await viewer.locator('#search').press('Enter');
  await expect(viewer.locator('#searchCount')).toHaveText('1 of 1');
  await expect(viewer.locator('.grid td.sel')).toHaveText('findme-target');
  await expect(viewer.locator('#cellRef')).toHaveText('F45001');

  // The merged cell still shows and keyboard movement works.
  await viewer.locator('.grid-wrap').evaluate((el) => { el.scrollTop = 0; });
  await expect(viewer.locator('.grid td[data-r="1"][data-c="7"]')).toHaveText('Merged header');
});

test('unsaved work is autosaved and can be recovered after a crash', async ({ context, extensionId, viewer }) => {
  await viewer.evaluate(() => { window.DOCDROP_AUTOSAVE_PAUSE = 300; });
  await openViaPicker(viewer, 'budget.xlsx', await makeXlsx());
  await editCell(viewer, 2, 2, '7777');

  // Another DocDrop tab (as after a crash) offers to recover the work.
  const other = await context.newPage();
  await expect(async () => {
    await other.goto(`chrome-extension://${extensionId}/viewer.html`);
    await expect(other.locator('#draftBox')).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 20_000 });
  await expect(other.locator('#draftList')).toContainText('budget.xlsx');
  await other.locator('#draftList button').first().click();
  await expect(other.locator('.grid td[data-r="2"][data-c="2"]')).toHaveText('7777');
  await expect(other.locator('#notice')).toContainText('Recovered');
  await expect(other.locator('#unsaved')).toBeVisible();

  // Saving in the first tab clears the draft.
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('Saved');
  const third = await context.newPage();
  await third.goto(`chrome-extension://${extensionId}/viewer.html`);
  await expect(third.locator('#welcomeTitle')).toHaveText('Drop a file to open it');
  await expect(third.locator('#draftBox')).toBeHidden();
});

test('a fresh install opens the welcome page, which guides the setup', async ({ context, extensionId }) => {
  const welcomeUrl = `chrome-extension://${extensionId}/welcome.html`;
  let page = context.pages().find((p) => p.url() === welcomeUrl);
  if (!page) page = await context.waitForEvent('page', { predicate: (p) => p.url() === welcomeUrl, timeout: 10_000 });
  await expect(page.locator('h1')).toHaveText('DocDrop is installed');
  // Step 1 shows the real file-access setting (the test browser may already allow it).
  const allowed = await page.evaluate(() => new Promise((r) => chrome.extension.isAllowedFileSchemeAccess(r)));
  await expect(page.locator('#filesState')).toHaveText(allowed ? 'Done' : 'Not allowed yet');
  await expect(page.locator('#openSettings')).toBeVisible({ visible: !allowed });
  // Step 2 turns on auto-open without opening another tab.
  const tabsBefore = context.pages().length;
  await page.locator('#autoOpen').check({ force: true });
  await expect(page.locator('#stepAuto')).toHaveClass(/done/);
  await expect(page.locator('#autoLabel')).toHaveText('On');
  expect(context.pages().length).toBe(tabsBefore);
  if (process.env.DOCDROP_SHOTS) await page.screenshot({ path: `${process.env.DOCDROP_SHOTS}/welcome.png`, fullPage: true });
});

test('keeps colours and comments in workbooks made by other tools', async ({ viewer }) => {
  // Made with a Python library: its comment is stored where ExcelJS doesn't look.
  const file = readFileSync(new URL('./files/budget-openpyxl.xlsx', import.meta.url));
  await dropFile(viewer, 'budget.xlsx', file);
  const title = viewer.locator('.grid td[data-r="1"][data-c="1"]');
  await expect(title).toHaveText('DocDrop Test: Monthly Budget 2027');
  const bg = await title.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(31, 58, 77)'); // slate title bar
  await expect(viewer.locator('#notice')).toBeHidden(); // no false "pictures" warning
  await expect(viewer.locator('#status')).not.toContainText('formatting could not be read');
});

// Speed checks. The limits are generous so slow CI machines pass, but a big
// slowdown (for example an engine loading eagerly or twice) will fail here.
test('speed: each kind of file opens within its time limit', async ({ viewer }) => {
  const cases = [
    ['speed.pdf', await makePdf(5), 'application/pdf', () => viewer.locator('.pdf-page canvas').first(), 6_000],
    ['speed.xlsx', await makeXlsx(), undefined, () => viewer.locator('.grid td[data-r="2"][data-c="1"]'), 6_000],
    ['speed.docx', await makeDocx('Speed check text'), undefined, () => viewer.locator('#docHost').getByText('Speed check text').first(), 15_000]
  ];
  const times = {};
  for (const [name, bytes, type, ready, limit] of cases) {
    if (await viewer.locator('#homeBtn').isVisible()) await viewer.locator('#homeBtn').click();
    const started = Date.now();
    await dropFile(viewer, name, bytes, type);
    await expect(ready()).toBeVisible({ timeout: limit });
    times[name] = Date.now() - started;
    expect(times[name], `${name} took ${times[name]} ms`).toBeLessThan(limit);
  }
  console.log('open times (ms):', JSON.stringify(times));
});

test('dragging a PDF over the page starts loading the PDF engine early', async ({ viewer }) => {
  const html = viewer.locator('html');
  await expect(html).not.toHaveAttribute('data-preloaded', /pdf/);
  await viewer.evaluate(() => {
    const dt = new DataTransfer();
    dt.items.add(new File(['%PDF-1.7'], 'x.pdf', { type: 'application/pdf' }));
    document.dispatchEvent(new DragEvent('dragenter', { dataTransfer: dt, bubbles: true }));
  });
  await expect(viewer.locator('#dropCover')).toBeVisible();
  await expect(html).toHaveAttribute('data-preloaded', 'pdf');
  await viewer.evaluate(() => document.dispatchEvent(new DragEvent('dragleave', { bubbles: true })));
  await expect(viewer.locator('#dropCover')).toBeHidden();
});

test('the popup and welcome page show the privacy promises with working links', async ({ context, extensionId }) => {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup.html`);
  await expect(popup.locator('#trust')).toContainText('Nothing is uploaded');
  await expect(popup.locator('#sourceLink')).toHaveAttribute('href', 'https://github.com/david-iwuoha/docdrop');
  const welcome = await context.newPage();
  await welcome.goto(`chrome-extension://${extensionId}/welcome.html`);
  await expect(welcome.locator('#privacyLink')).toHaveAttribute('href', /david-iwuoha\.github\.io\/docdrop\/privacy\.html$/);
});

test('after a feature update the start page links to what is new, once', async ({ viewer, extensionId }) => {
  await expect(viewer.locator('#tip')).toBeHidden();
  await viewer.evaluate(() => chrome.storage.local.set({ updatedTo: '3.0.0' }));
  await viewer.reload();
  await expect(viewer.locator('#tipText')).toHaveText('DocDrop was updated to 3.0.0.');
  await expect(viewer.locator('#tipLink')).toHaveAttribute('href', `chrome-extension://${extensionId}/whatsnew.html`);
  await viewer.locator('#tipClose').click();
  await expect(viewer.locator('#tip')).toBeHidden();
  await viewer.reload();
  await expect(viewer.locator('#welcomeTitle')).toBeVisible();
  await expect(viewer.locator('#tip')).toBeHidden();

  const news = await viewer.context().newPage();
  await news.goto(`chrome-extension://${extensionId}/whatsnew.html`);
  await expect(news.locator('h1')).toContainText('3.0.0');
});

// Changes a cell when edit mode is already on.
async function typeCell(page, r, c, value) {
  await page.locator(`.grid td[data-r="${r}"][data-c="${c}"]`).click();
  await page.locator('#formula').fill(value);
  await page.locator('#formula').press('Enter');
  await expect(page.locator('#unsaved')).toBeVisible();
}

test('asks for a review once, after a few saves, and only when a store link exists', async ({ viewer }) => {
  // No store link yet: saving never asks.
  await viewer.evaluate(() => chrome.storage.local.set({ saveCount: 5 }));
  await openViaPicker(viewer, 'a.xlsx', await makeXlsx());
  await editCell(viewer, 2, 2, '1300');
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('Saved');
  await expect(viewer.locator('#tip')).toBeHidden();

  // With a store link, the next save asks once.
  await viewer.evaluate(() => { window.DOCDROP_STORE_URL = 'https://example.invalid/docdrop'; });
  await typeCell(viewer, 2, 2, '1400');
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#tipLink')).toHaveText('Leave a review');
  await expect(viewer.locator('#tipLink')).toHaveAttribute('href', 'https://example.invalid/docdrop');
  await viewer.locator('#tipClose').click();
  await typeCell(viewer, 2, 2, '1500');
  await viewer.locator('#saveBtn').click();
  await expect(viewer.locator('#status')).toContainText('Saved');
  await expect(viewer.locator('#tip')).toBeHidden();
});

test('a PDF opens at the top of page 1', async ({ viewer }) => {
  await dropFile(viewer, 'rare-fonts.pdf', readFileSync(new URL('./files/rare-fonts.pdf', import.meta.url)), 'application/pdf');
  await expect(viewer.locator('.pdf-page canvas').first()).toBeVisible();
  await viewer.waitForTimeout(800);
  expect(await viewer.locator('.pdf-scroll').evaluate((el) => el.scrollTop)).toBeLessThan(2);
});
