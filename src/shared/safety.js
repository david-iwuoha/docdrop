// Safety checks that run before DocDrop hands a file to an engine.
// Pure functions with no browser APIs, so they are easy to test.

export const LIMITS = {
  fileBytes: 250 * 1024 * 1024,        // refuse files larger than this
  unzippedBytes: 1024 * 1024 * 1024,   // refuse Office files that unzip to more than this
  entries: 20000,                      // refuse Office files with more parts than this
  ratio: 200,                          // a single part may not expand more than this...
  ratioMinBytes: 50 * 1024 * 1024      // ...once it is bigger than this
};

const OOXML = ['docx', 'xlsx', 'xlsm', 'pptx', 'ppsx', 'pptm'];

function u16(v, o) { return v.getUint16(o, true); }
function u32(v, o) { return v.getUint32(o, true); }
function u64(v, o) { return Number(v.getBigUint64(o, true)); }

export function isZip(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  return b.length >= 4 && b[0] === 0x50 && b[1] === 0x4b && b[2] === 0x03 && b[3] === 0x04;
}

/**
 * Reads a zip file's central directory (the table of contents at the end)
 * without unpacking anything. Returns [{ name, size, csize }].
 * Throws if the directory is missing or damaged.
 */
export function listZip(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const len = bytes.byteLength;

  // End of central directory record: within the last 64 KB + 22 bytes.
  let eocd = -1;
  for (let i = len - 22; i >= Math.max(0, len - 65557); i--) {
    if (u32(view, i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('This file is damaged (its contents table is missing).');

  let count = u16(view, eocd + 10);
  let cdOffset = u32(view, eocd + 16);

  // Zip64: the real values live in a separate record.
  if (count === 0xffff || cdOffset === 0xffffffff) {
    const loc = eocd - 20;
    if (loc >= 0 && u32(view, loc) === 0x07064b50) {
      const z64 = u64(view, loc + 8);
      if (z64 + 56 <= len && u32(view, z64) === 0x06064b50) {
        count = u64(view, z64 + 32);
        cdOffset = u64(view, z64 + 48);
      }
    }
  }
  if (count > LIMITS.entries) throw new Error('This file has too many parts to open safely.');

  const decoder = new TextDecoder();
  const entries = [];
  let p = cdOffset;
  for (let n = 0; n < count; n++) {
    if (p + 46 > len || u32(view, p) !== 0x02014b50) throw new Error('This file is damaged (its contents table is broken).');
    let csize = u32(view, p + 20);
    let size = u32(view, p + 24);
    const nameLen = u16(view, p + 28);
    const extraLen = u16(view, p + 30);
    const commentLen = u16(view, p + 32);
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen));

    if (size === 0xffffffff || csize === 0xffffffff) {
      // Zip64 extra field (id 0x0001) holds the 64-bit sizes, in this order.
      let e = p + 46 + nameLen;
      const end = e + extraLen;
      while (e + 4 <= end) {
        const id = u16(view, e), sz = u16(view, e + 2);
        if (id === 0x0001) {
          let q = e + 4;
          if (size === 0xffffffff && q + 8 <= e + 4 + sz) { size = u64(view, q); q += 8; }
          if (csize === 0xffffffff && q + 8 <= e + 4 + sz) { csize = u64(view, q); }
          break;
        }
        e += 4 + sz;
      }
    }

    entries.push({ name, size, csize });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

/**
 * Checks a file before opening. Returns { ok, reason, entries }.
 * For Office files it also looks for zip bombs: tiny files that unpack to gigabytes.
 */
export function checkFile(buffer, ext) {
  const size = buffer.byteLength;
  if (size === 0) return { ok: false, reason: 'This file is empty.' };
  if (size > LIMITS.fileBytes) {
    return { ok: false, reason: `This file is larger than ${Math.round(LIMITS.fileBytes / 1048576)} MB, which is more than DocDrop can open safely.` };
  }
  if (!OOXML.includes(ext)) return { ok: true, entries: null };
  if (!isZip(buffer)) return { ok: false, reason: 'This file is damaged or is not really a .' + ext + ' file.' };

  let entries;
  try {
    entries = listZip(buffer);
  } catch (e) {
    return { ok: false, reason: e.message };
  }
  let total = 0;
  for (const e of entries) {
    total += e.size;
    if (e.size > LIMITS.ratioMinBytes && e.csize > 0 && e.size / e.csize > LIMITS.ratio) {
      return { ok: false, reason: 'This file unpacks to a suspiciously large size, so DocDrop did not open it.' };
    }
  }
  if (total > LIMITS.unzippedBytes) {
    return { ok: false, reason: 'This file unpacks to more than 1 GB, so DocDrop did not open it.' };
  }
  return { ok: true, entries };
}

/**
 * Things in an Excel file that DocDrop's spreadsheet engine cannot keep when saving.
 * Returns plain-language labels, e.g. ['charts', 'macros'].
 */
export function sheetRisks(entries, ext) {
  if (!entries) return [];
  const has = (re) => entries.some((e) => re.test(e.name));
  const risks = [];
  if (has(/^xl\/(charts|chartsheets)\//i)) risks.push('charts');
  if (has(/^xl\/(pivotTables|pivotCache)\//i)) risks.push('pivot tables');
  // DrawingML parts and media are pictures and shapes. (Comments use VML
  // files in the same folder, which are not pictures.)
  if (has(/^xl\/drawings\/[^/]+\.xml$/i) || has(/^xl\/media\//i)) risks.push('pictures or shapes');
  if (has(/^xl\/(slicers|slicerCaches|timelines|timelineCaches)\//i)) risks.push('slicers');
  if (has(/^xl\/externalLinks\//i)) risks.push('links to other workbooks');
  if (has(/^xl\/connections\.xml$/i)) risks.push('data connections');
  if (ext === 'xlsm' || has(/vbaProject\.bin$/i)) risks.push('macros');
  return risks;
}

export function listWords(items) {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

/**
 * Decides what to do with a link found inside a document.
 * 'open' (after asking), 'internal' (a jump within the document) or 'block'.
 */
export function linkAction(href) {
  const h = String(href || '').trim();
  if (!h || h.startsWith('#')) return { action: 'internal' };
  let url;
  try {
    url = new URL(h);
  } catch {
    return { action: 'block', reason: 'This link is not a valid web address.' };
  }
  if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') {
    return { action: 'open', url: url.href };
  }
  return { action: 'block', reason: `Links that start with "${url.protocol}" are blocked for your safety.` };
}
