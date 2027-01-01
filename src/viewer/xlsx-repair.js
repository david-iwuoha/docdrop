// Repairs for Excel files that the ExcelJS library can't read as they are.
// ExcelJS only finds cell comments stored as "xl/commentsN.xml", the way Excel
// writes them. Files from other tools (Python scripts, converters) use other
// paths and make ExcelJS crash, which used to cost every colour and border.
import JSZip from 'jszip';

const COMMENTS_TYPE = /\/(comments|vmlDrawing)$/;

function resolvePart(fromDir, target) {
  if (target.startsWith('/')) return target.slice(1);
  const parts = (fromDir + '/' + target).split('/');
  const out = [];
  for (const p of parts) {
    if (p === '..') out.pop();
    else if (p && p !== '.') out.push(p);
  }
  return out.join('/');
}

function relsOf(doc) {
  return [...doc.getElementsByTagName('Relationship')];
}

// Part types ExcelJS only finds under exact names, and the names it expects.
const KINDS = [
  { type: /\/comments$/, ok: /^\.\.\/comments\d+\.xml$/, dir: 'xl', prefix: 'comments', ext: 'xml', rel: '../' },
  { type: /\/vmlDrawing$/, ok: /^\.\.\/drawings\/vmlDrawing\d+\.vml$/, dir: 'xl/drawings', prefix: 'vmlDrawing', ext: 'vml', rel: '../drawings/' }
];

/** Moves comment parts to the names ExcelJS expects. Returns new bytes, or null if nothing changed. */
export async function normalizeComments(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();
  const serializer = new XMLSerializer();
  const counters = new Map(KINDS.map((k) => {
    let n = 1;
    while (zip.file(`${k.dir}/${k.prefix}${n}.${k.ext}`)) n++;
    return [k, n];
  }));
  let changed = false;

  for (const relsPath of Object.keys(zip.files).filter((n) => /^xl\/worksheets\/_rels\/[^/]+\.rels$/.test(n))) {
    const doc = parser.parseFromString(await zip.file(relsPath).async('string'), 'application/xml');
    let touched = false;
    for (const rel of relsOf(doc)) {
      const target = rel.getAttribute('Target') || '';
      const kind = KINDS.find((k) => k.type.test(rel.getAttribute('Type') || ''));
      if (!kind || kind.ok.test(target)) continue;
      const file = zip.file(resolvePart('xl/worksheets', target));
      if (!file) continue;
      const n = counters.get(kind);
      counters.set(kind, n + 1);
      const name = `${kind.prefix}${n}.${kind.ext}`;
      zip.file(`${kind.dir}/${name}`, await file.async('uint8array'));
      rel.setAttribute('Target', kind.rel + name);
      touched = true;
    }
    if (touched) {
      zip.file(relsPath, serializer.serializeToString(doc));
      changed = true;
    }
  }
  if (!changed) return null;
  return zip.generateAsync({ type: 'uint8array' });
}

/** Last resort before losing formatting: drop comment links so the rest can load. */
export async function withoutComments(buffer) {
  const zip = await JSZip.loadAsync(buffer);
  const parser = new DOMParser();
  const serializer = new XMLSerializer();
  let changed = false;
  for (const relsPath of Object.keys(zip.files).filter((n) => /^xl\/worksheets\/_rels\/[^/]+\.rels$/.test(n))) {
    const doc = parser.parseFromString(await zip.file(relsPath).async('string'), 'application/xml');
    const drop = relsOf(doc).filter((r) => COMMENTS_TYPE.test(r.getAttribute('Type') || ''));
    if (!drop.length) continue;
    drop.forEach((r) => r.parentNode.removeChild(r));
    zip.file(relsPath, serializer.serializeToString(doc));
    changed = true;
  }
  if (!changed) return null;
  return zip.generateAsync({ type: 'uint8array' });
}
