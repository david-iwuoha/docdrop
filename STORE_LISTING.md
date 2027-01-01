# Store submission kit

Everything to copy into the Chrome Web Store and Microsoft Edge Add-ons dashboards for DocDrop. The screenshots and promo tiles are in `store/`.

## Before you submit

1. **Chrome:** register as a Chrome Web Store developer at https://chrome.google.com/webstore/devconsole (one-time registration fee; check the current amount on that page).
2. **Edge (free):** register at https://partner.microsoft.com/dashboard/microsoftedge (Microsoft Partner Center).
3. Download `docdrop-vX.Y.Z.zip` from the latest GitHub release (or run `npm run package`). The same zip works for both stores.
4. Check the website is live at https://david-iwuoha.github.io/docdrop/ (the privacy policy link below must open).

## Store listing

**Name:** DocDrop

**Summary (132 characters max, 109 used):**
Open, edit and present PDF, Word, Excel and PowerPoint files in Chrome. No upload, no account, works offline.

**Category:** Productivity (Chrome: Workflow & Planning or Tools; Edge: Productivity)

**Language:** English

**Description:**

DocDrop opens your documents in a browser tab and keeps them on your computer. PDF, Word, Excel and PowerPoint files open as soon as they finish downloading, or when you drag them onto the DocDrop tab. Nothing is uploaded, there is no account, and it works offline.

PDF
- Change existing text in the PDF's own font, add text, highlight, draw and sign
- Fill in forms and reorder pages
- Search, zoom and print

Word documents
- True page layout, including headers, footers, tables and sections
- Edit and save as a real .docx file
- Search, print or save as PDF

Spreadsheets
- Opens .xlsx, .xls, .xlsm, .ods and .csv
- Keeps cell colours, fonts, borders, merged cells and column widths
- Edit cells with a formula bar, insert and delete rows and columns, add and rename sheets
- Big sheets open fast: 50,000 rows in about two seconds

PowerPoint
- Opens .pptx, .ppt, .ppsx and .pptm
- Full-screen slideshow with transitions

Safe to use
- Nothing is uploaded: files are opened and saved only on your computer
- The previous version of a file is kept for 7 days before it is overwritten
- Unsaved work is autosaved and can be recovered
- Risky files are checked before they open, and links inside documents ask before opening

DocDrop is free and open source (AGPL-3.0), so anyone can check what it does.
Website: https://david-iwuoha.github.io/docdrop/
Source code: https://github.com/david-iwuoha/docdrop

Created by Dave.

DocDrop is an independent open-source project. It is not affiliated with, endorsed by or sponsored by Microsoft, Google, Adobe or any other company. Microsoft Word, Excel and PowerPoint are trademarks of Microsoft Corporation; Google Chrome and Chrome Web Store are trademarks of Google LLC; PDF is an open standard (ISO 32000). These names are used only to describe the file types DocDrop opens.

**Screenshots (1280 x 800), in this order, from `store/screenshots/`:**
1. `1-word.png`: a Word document with its real layout
2. `2-excel.png`: a spreadsheet with colours and formatting
3. `3-pdf.png`: a PDF letter ready to edit
4. `4-slides.png`: a deck playing as a slideshow
5. `5-welcome.png`: the welcome page that guides setup

**Small promo tile (440 x 280):** `store/promo-small-440x280.png`
**Marquee promo tile (1400 x 560):** `store/promo-marquee-1400x560.png`
**Promo video (optional):** upload `store/demo.mp4` to YouTube and paste the link.

**Website:** https://david-iwuoha.github.io/docdrop/
**Support:** https://github.com/david-iwuoha/docdrop/issues

## Privacy practices

**Single purpose:**
DocDrop opens, edits and presents PDF, Word, Excel and PowerPoint files inside the browser, on the user's own computer.

**Permission justifications:**

- **downloads:** Detects when a PDF, Word, Excel or PowerPoint file finishes downloading so DocDrop can open it in a tab, and shows a Save As window when the user saves an edited file.
- **storage:** Saves the user's settings (automatic opening, appearance, whether to remember recent files) and small counters such as which "What's new" note was seen.
- **activeTab:** Used only when the user clicks "Edit the PDF in this tab" in the popup, to read the PDF open in that one tab so it can be edited. DocDrop does not read or change web pages.
- **Host permission file:///\*:** Reads the file the user just downloaded or chose from their own computer so it can be displayed. DocDrop does not access any website.

**Are you using remote code?** No. All code, fonts and engines are bundled in the extension package. The content security policy allows scripts only from the extension itself.

**Data usage:** Tick nothing. DocDrop does not collect or transmit any user data.

Then tick the three certification boxes (no selling data, no unrelated use, no creditworthiness use).

**Privacy policy URL:**
https://david-iwuoha.github.io/docdrop/privacy.html

## Distribution

- Visibility: Public (or Unlisted at first, to share only by link)
- Regions: All regions

## Microsoft Edge Add-ons notes

- Upload the same zip. No code changes are needed.
- Use the same name, summary, description, screenshots and privacy policy URL as above.
- Edge asks for "Notes for certification". Paste: "DocDrop opens PDF and Office documents locally. To test: open the DocDrop popup, click Open DocDrop, and drag any .pdf, .docx, .xlsx or .pptx file onto the page. Automatic opening of downloads needs 'Allow access to file URLs' turned on in edge://extensions. DocDrop makes no network requests."

## After publishing

1. Put the store link into `src/shared/links.js` (`STORE_URL`) so DocDrop can ask happy users for a review, and add the store buttons to the website.
2. To publish an update, raise the version in `package.json` and `public/manifest.json`, push a new tag, and upload the new zip to both stores. Users get it automatically within hours. Never add a permission in an update unless it is essential: Chrome switches the extension off for every user until they accept it.
