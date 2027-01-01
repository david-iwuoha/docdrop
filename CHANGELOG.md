# Changelog

## 3.0.0

Ready for the stores, and for people to find DocDrop.

- **PDFs open on page 1.** Before, a PDF with form fields could open scrolled partway down the document. Fixed, with a test.
- **DocDrop's promises, where you can see them.** The popup and welcome page now show that nothing is uploaded, that DocDrop works offline, and link to the source code and privacy policy.
- **What's new.** After a feature update, the start page shows a quiet note linking to a new "What's new" page. No tab opens by itself, and small fixes don't trigger it.
- **Review request, done politely.** Once DocDrop is on the store, it will ask for a review once, after a few successful saves. Until then it never asks.
- **Website** in `docs/` for GitHub Pages: home page with a demo, install guide, privacy policy, and two help pages.
- **Store kit:** rewritten listing text for Chrome and Edge, five 1280 x 800 screenshots, a demo video and GIF, and launch post drafts in `launch/POSTS.md`.
- **Permission lock:** the build now also fails if optional permissions are added, since asking users for new permissions switches the extension off until they accept.
- README: demo at the top and a "Why DocDrop is safe" section. Privacy policy: mentions PDFs, Edge, the small counters and the links DocDrop shows.

## 2.4.0

Speed, polish and recovery, the last step before the Chrome Web Store.

- **Big spreadsheets open instantly.** Only the rows on screen are drawn, so a 50,000-row sheet opens in about two seconds and scrolls smoothly. Sheets up to 200,000 rows and 300 columns are supported.
- **Autosave and crash recovery.** While you edit, DocDrop quietly keeps a draft on your computer a few seconds after you stop typing. If the tab or Chrome closes before you save, reopen DocDrop and pick the file from "Recover unsaved work". Drafts are deleted when you save or discard, and after 7 days.
- **Welcome page** after installing, with a live check of the "Allow access to file URLs" setting and the auto-open switch. It can be reopened from the popup ("Setup guide").
- **Refreshed look.** A cleaner one-row toolbar with icons for every action, a search box that no longer squeezes the file name, and a friendlier start page.
- **New icon** and Chrome Web Store promo graphics (in the `store/` folder).
- **Faster opening.** When you drag a file over the page, DocDrop starts loading the right engine before you let go.
- **Spreadsheets made by other tools** (Python's openpyxl, LibreOffice, Google Sheets exports) now keep their colours and formatting. Before, a quirk in how these tools store comments made DocDrop drop all formatting. If comments still can't be read, DocDrop keeps everything else and tells you.
- Comment boxes in spreadsheets no longer trigger a false "pictures or shapes" warning.
- Accessibility: every button has a label for screen readers, the sheet grid announces its size, focus outlines are shown on all controls, and animations respect the "reduce motion" setting.
- GitHub: all build actions updated to their current versions (the yellow "deprecated" warnings are gone) and builds run on Node 24.
- Tests: speed checks for opening PDF, Word and Excel files, plus tests for big sheets, autosave recovery, the welcome page and drag-over preloading.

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
