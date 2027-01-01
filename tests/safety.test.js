import { describe, it, expect } from 'vitest';
import JSZip from 'jszip';
import { checkFile, listZip, isZip, sheetRisks, linkAction, listWords, LIMITS } from '../src/shared/safety.js';

async function zipOf(files, options = {}) {
  const zip = new JSZip();
  for (const [name, content] of Object.entries(files)) zip.file(name, content, { createFolders: false });
  return new Uint8Array(await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE', createFolders: false, ...options }));
}

describe('listZip', () => {
  it('lists every part with its real size', async () => {
    const buf = await zipOf({ '[Content_Types].xml': '<Types/>', 'xl/workbook.xml': 'x'.repeat(5000) });
    const entries = listZip(buf);
    expect(entries.map((e) => e.name).sort()).toEqual(['[Content_Types].xml', 'xl/workbook.xml']);
    expect(entries.find((e) => e.name === 'xl/workbook.xml').size).toBe(5000);
  });

  it('rejects a file with no contents table', () => {
    expect(() => listZip(new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]))).toThrow(/damaged/);
  });
});

describe('checkFile', () => {
  it('accepts a normal Office file', async () => {
    const buf = await zipOf({ 'word/document.xml': '<w:document/>' });
    const res = checkFile(buf, 'docx');
    expect(res.ok).toBe(true);
    expect(res.entries.length).toBe(1);
  });

  it('refuses empty files', () => {
    expect(checkFile(new Uint8Array(0), 'pdf').ok).toBe(false);
  });

  it('refuses files that are too large without reading them', () => {
    const fake = { byteLength: LIMITS.fileBytes + 1 };
    expect(checkFile(fake, 'pdf').ok).toBe(false);
  });

  it('refuses an Office file that is not a zip', () => {
    const res = checkFile(new TextEncoder().encode('not a real docx'), 'docx');
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/damaged/);
  });

  it('blocks a zip bomb (tiny file that unpacks hugely)', async () => {
    // 60 MB of zeros compresses to a few kilobytes.
    const buf = await zipOf({ 'xl/sharedStrings.xml': new Uint8Array(60 * 1024 * 1024) }, { compressionOptions: { level: 9 } });
    expect(buf.byteLength).toBeLessThan(1024 * 1024);
    const res = checkFile(buf, 'xlsx');
    expect(res.ok).toBe(false);
    expect(res.reason).toMatch(/suspiciously large/);
  });

  it('does not unzip PDFs or CSV files', () => {
    expect(checkFile(new TextEncoder().encode('%PDF-1.7'), 'pdf').ok).toBe(true);
    expect(checkFile(new TextEncoder().encode('a,b\n1,2'), 'csv').ok).toBe(true);
  });

  it('recognises zip files by their header', async () => {
    expect(isZip(await zipOf({ a: 'b' }))).toBe(true);
    expect(isZip(new TextEncoder().encode('%PDF'))).toBe(false);
  });
});

describe('sheetRisks', () => {
  const e = (...names) => names.map((name) => ({ name, size: 1, csize: 1 }));

  it('finds nothing in a plain workbook', () => {
    expect(sheetRisks(e('xl/workbook.xml', 'xl/worksheets/sheet1.xml', 'xl/styles.xml'), 'xlsx')).toEqual([]);
  });

  it('finds charts, pivot tables, pictures and macros', () => {
    const risks = sheetRisks(e('xl/charts/chart1.xml', 'xl/pivotTables/pivotTable1.xml', 'xl/media/image1.png', 'xl/vbaProject.bin'), 'xlsx');
    expect(risks).toEqual(['charts', 'pivot tables', 'pictures or shapes', 'macros']);
  });

  it('does not mistake the comment drawing for a picture', () => {
    expect(sheetRisks(e('xl/workbook.xml', 'xl/comments/comment1.xml', 'xl/drawings/commentsDrawing1.vml', 'xl/drawings/vmlDrawing1.vml'), 'xlsx')).toEqual([]);
    expect(sheetRisks(e('xl/drawings/drawing1.xml'), 'xlsx')).toEqual(['pictures or shapes']);
  });

  it('treats every .xlsm file as having macros', () => {
    expect(sheetRisks(e('xl/workbook.xml'), 'xlsm')).toEqual(['macros']);
  });

  it('handles old formats that were not unzipped', () => {
    expect(sheetRisks(null, 'xls')).toEqual([]);
  });
});

describe('linkAction', () => {
  it('lets web and email links open after asking', () => {
    expect(linkAction('https://example.com/a?b=1')).toEqual({ action: 'open', url: 'https://example.com/a?b=1' });
    expect(linkAction('mailto:someone@example.com').action).toBe('open');
  });

  it('blocks dangerous link types', () => {
    for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'file:///C:/Windows/system32', 'chrome://settings', 'data:text/html,<script>x</script>', 'vbscript:x']) {
      expect(linkAction(bad).action, bad).toBe('block');
    }
  });

  it('leaves jumps within the document alone', () => {
    expect(linkAction('#section-2').action).toBe('internal');
    expect(linkAction('').action).toBe('internal');
  });

  it('blocks things that are not valid addresses', () => {
    expect(linkAction('not a url').action).toBe('block');
  });
});

describe('listWords', () => {
  it('joins words naturally', () => {
    expect(listWords(['charts'])).toBe('charts');
    expect(listWords(['charts', 'macros'])).toBe('charts and macros');
    expect(listWords(['a', 'b', 'c'])).toBe('a, b and c');
  });
});
