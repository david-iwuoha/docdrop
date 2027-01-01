// Builds test documents in memory, so the repo needs no binary test files.
import JSZip from 'jszip';
import ExcelJS from 'exceljs';
import { PDFDocument, StandardFonts } from 'pdf-lib';

export async function makePdf(pages = 3) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 1; i <= pages; i++) {
    const page = doc.addPage([400, 300]);
    page.drawText(`DocDrop test page ${i}`, { x: 40, y: 200, size: 20, font });
  }
  return Buffer.from(await doc.save());
}

export async function makeXlsx({ withChart = false } = {}) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Budget');
  ws.addRow(['Item', 'Cost']);
  ws.addRow(['Rent', 1200]);
  ws.addRow(['Food', 300]);
  ws.getCell('A1').font = { bold: true };
  const buf = Buffer.from(await wb.xlsx.writeBuffer());
  if (!withChart) return buf;
  // ExcelJS cannot make charts, so add a chart part by hand. DocDrop only
  // needs to notice that the part exists.
  const zip = await JSZip.loadAsync(buf);
  zip.file('xl/charts/chart1.xml', '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"/>');
  return Buffer.from(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

export async function makeDocx(text = 'Hello from the DocDrop test suite') {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`);
  zip.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body><w:p><w:r><w:t>${text}</w:t></w:r></w:p><w:sectPr/></w:body>
</w:document>`);
  return Buffer.from(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }));
}

export async function makeZipBomb() {
  const zip = new JSZip();
  zip.file('[Content_Types].xml', '<Types/>');
  zip.file('word/document.xml', Buffer.alloc(80 * 1024 * 1024));
  return Buffer.from(await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 9 } }));
}

export async function makeBigXlsx(rows = 50000) {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Data');
  ws.addRow(['ID', 'Name', 'Region', 'Amount', 'Date', 'Note']);
  for (let i = 1; i <= rows; i++) {
    ws.addRow([i, `Customer ${i}`, ['Lagos', 'Abuja', 'Kano', 'Enugu'][i % 4], (i * 37) % 100000, new Date(Date.UTC(2026, i % 12, (i % 28) + 1)), i === rows - 5000 ? 'findme-target' : '']);
  }
  ws.mergeCells('G1:H3');
  ws.getCell('G1').value = 'Merged header';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
