// End-to-end tests: load the built extension (dist/) into Chromium and use it.
import { test as base, expect, chromium } from '@playwright/test';
import { fileURLToPath } from 'node:url';
import { makePdf, makeXlsx, makeDocx, makeZipBomb } from './fixtures.js';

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
