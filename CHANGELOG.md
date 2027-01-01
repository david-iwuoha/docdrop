# Changelog

## 2.3.0

Safety and stability release, getting DocDrop ready for the Chrome Web Store.

- **No more silent data loss in spreadsheets.** Workbooks with charts, pivot tables, pictures, slicers, macros or external links are detected when opened. DocDrop explains what it can't keep and always saves a new copy instead of overwriting the original.
- **Backups.** Before DocDrop overwrites a file, the previous version is kept for 7 days. Reopen it from the new Backups list in the DocDrop tab.
- **Safer saving.** Saves are written to a temporary file and swapped in only when complete, so a crash can't leave a half-written file.
- **File checks before opening.** Files over 250 MB, damaged Office files and "zip bombs" (tiny files that unpack to gigabytes) are refused with a clear message instead of freezing the browser.
- **Links inside documents** only open after you confirm, and dangerous link types (`javascript:`, `file:`, `chrome:` and others) are blocked.
- **Stricter security policy** for the extension's pages, and the background worker now accepts commands only from DocDrop's own pages.
- **Recent files privacy.** New switch in the popup to stop remembering recent files; entries older than 30 days are removed automatically.
- **PDF text edits now keep the PDF's own font.** When you change existing text, DocDrop reuses the font embedded in the PDF (even rare fonts), so edits match the surrounding text. Most PDFs only carry the letters they use, so if you type a letter the PDF's font lacks, DocDrop looks for the same font installed on your computer (Chrome asks your permission once; nothing leaves your computer) and uses the full version. Fonts whose licence forbids embedding are skipped. Only if the font isn't installed does it fall back to the closest standard font, and it tells you.
- **PDF text edits keep their colour** instead of turning black.
- Better matching of serif, monospace and heavy fonts when the original font can't be reused.
- **PDFs open at 100%** (or smaller if the page is wider than the window) instead of zooming to fit the width.
- **Home button** to go back to the start page with recent files and backups.
- Save messages no longer hide warnings about substituted fonts or characters.
- In-app dialogs replace the browser's pop-ups for discarding changes, PDF passwords and renaming sheets.
- Every library is pinned to an exact version, so each build uses the same code.
- Tests: 25 unit tests, plus end-to-end tests that load the real extension in Chromium, open PDF, Word and Excel files, and fail if DocDrop contacts the internet.
- The build now checks the packaged extension for remotely hosted code, the most common reason the Chrome Web Store rejects extensions.
- GitHub: read-only build permissions, actions pinned to exact versions, signed build provenance for releases, CodeQL security scanning, Dependabot, and a security policy (SECURITY.md).

## 2.2.0

- PDF support: open PDFs with sharp, fast page rendering (only on-screen pages are drawn).
- Edit PDFs: change existing text, add text, highlight, draw, boxes, white-out, images and signatures.
- Edits are saved as real PDF content, never as pictures of pages, so nothing goes blurry.
- Changing existing text properly removes the old words from the file.
- Fill in PDF forms.
- Reorder, rotate and delete pages, and add pages from another PDF.
- Search inside PDFs, zoom and fit to width, print through Chrome's PDF viewer.
- "Edit the PDF in this tab" button in the popup.
- The DocDrop tab now reacts once when a file changes, instead of on every keystroke.

## 2.1.0

- Word documents are now centered in the DocDrop tab.
- Light appearance is now the default.
- The Open button now reads "Open New File".
- Search now works in Word documents.
- The typing cursor is solid black and easy to see.

## 2.0.0

- Word documents now open with their real page layout and can be edited and saved as `.docx` (SuperDoc).
- Spreadsheets can be edited: formula bar, typing in cells, insert and delete rows and columns, rename and add sheets, undo.
- Spreadsheet formatting (colours, fonts, borders, merged cells, column widths) is shown and kept when saving.
- PowerPoint support: view `.pptx`, `.ppt` and `.ppsx` files and play them as a slideshow.
- Save back to the original file, or Save as a new one.
- Search inside documents and across every sheet of a workbook.
- Zoom for spreadsheets, print or save as PDF, light and dark appearance.
- Recent files list in the DocDrop tab and the popup.
- "Created by Dave" footer.
- Built with Vite; GitHub Actions builds and publishes releases.
- Narrower permissions: only local file access instead of all websites.

## 1.1.0

- Popup with an on/off switch and a button to open the drop tab.

## 1.0.0

- First version: view `.docx` and spreadsheets in a tab, open downloads automatically.
