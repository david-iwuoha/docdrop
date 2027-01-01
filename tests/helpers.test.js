import { describe, it, expect } from 'vitest';
import { kindOf, extensionOf, baseName, formatBytes } from '../src/shared/formats.js';
import { toFileUrl, copyName } from '../src/viewer/files.js';
import { prune } from '../src/shared/db.js';

describe('file types', () => {
  it('sends each file type to the right engine', () => {
    expect(kindOf('report.PDF')).toBe('pdf');
    expect(kindOf('letter.docx')).toBe('doc');
    expect(kindOf('budget.xlsx')).toBe('sheet');
    expect(kindOf('old.xls')).toBe('sheet');
    expect(kindOf('deck.pptx')).toBe('slides');
    expect(kindOf('notes.txt')).toBe(null);
    expect(kindOf('no-extension')).toBe(null);
  });

  it('reads names and extensions from Windows and Mac paths', () => {
    expect(baseName('C:\\Users\\me\\Downloads\\a b.docx')).toBe('a b.docx');
    expect(baseName('/Users/me/x.xlsx')).toBe('x.xlsx');
    expect(extensionOf('archive.tar.gz')).toBe('gz');
  });

  it('formats sizes', () => {
    expect(formatBytes(500)).toBe('500 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('toFileUrl', () => {
  it('builds file addresses for Windows paths with spaces and symbols', () => {
    expect(toFileUrl('C:\\Users\\me\\Downloads\\a b#1.docx')).toBe('file:///C:/Users/me/Downloads/a%20b%231.docx');
  });

  it('builds file addresses for Mac and Linux paths', () => {
    expect(toFileUrl('/Users/me/My Files/x.xlsx')).toBe('file:///Users/me/My%20Files/x.xlsx');
  });
});

describe('copyName', () => {
  it('adds "(edited)" before the extension', () => {
    expect(copyName('Budget 2027.xlsx')).toBe('Budget 2027 (edited).xlsx');
    expect(copyName('README')).toBe('README (edited)');
  });
});

describe('prune', () => {
  it('keeps the newest items that are young enough and deletes the rest', () => {
    const deleted = [];
    const store = { delete: (id) => deleted.push(id) };
    const now = 1_000_000;
    const items = [
      { id: 'old', t: now - 5000 },
      { id: 'a', t: now - 10 },
      { id: 'b', t: now - 20 },
      { id: 'c', t: now - 30 }
    ];
    const kept = prune(store, items, { max: 2, maxAgeMs: 1000, now, dateKey: 't' });
    expect(kept.map((i) => i.id)).toEqual(['a', 'b']);
    expect(deleted.sort()).toEqual(['c', 'old']);
  });
});
