# DocDrop launch posts

Ready-to-post drafts. Attach `store/demo.mp4` (or `store/demo.gif`) wherever a platform allows video. Replace `[link]` with the website (https://david-iwuoha.github.io/docdrop/) until the store pages exist, then with the store link.

Rules that keep this honest and effective: post real progress, answer every comment, never buy or fake reviews or upvotes, and read each community's self-promotion rules before posting.

## Build-in-public series (X and LinkedIn, one every 2 or 3 days)

**1. The problem**
Someone sends you a Word file. You don't have Office. Your choices: pay, upload it to a random website, or convert it through Google Drive.
I got tired of that, so I built DocDrop: it opens PDF, Word, Excel and PowerPoint files right in Chrome, and the file never leaves your computer.
Demo below. Free and open source. [link]

**2. The privacy angle**
Most "free PDF editor" sites work by uploading your file to their servers. For a contract, a payslip or a medical letter, that's a lot of trust.
DocDrop does everything on your own computer. No upload, no account, works offline. And the code is public, so you don't have to take my word for it. [link]

**3. Speed**
A 50,000-row spreadsheet opens in DocDrop in about two seconds. The trick: only the rows on screen are ever drawn. Scroll, and it draws the next ones.
Small engineering choices like this are what make a tool feel fast. [link]

**4. A detail I'm proud of**
When you edit text in a PDF, most editors swap in a generic font and it looks pasted on. DocDrop reuses the PDF's own font, and if a letter is missing from it, it finds the same font on your computer. The edit just blends in. [link]

**5. Safety nets**
Every time DocDrop saves over a file, it keeps the previous version for 7 days. Close the tab by accident? Your unsaved work is autosaved. Tools should forgive mistakes. [link]

**6. Ask**
DocDrop is free, open source and built by one student in Lagos. If it saves you even one "I don't have Office" moment, try it and tell me what breaks. [link]

## Show HN (Hacker News)

Title: Show HN: DocDrop, open and edit PDF/Office files in Chrome without uploading them

Text:
DocDrop is an open-source (AGPL-3.0) browser extension that opens, edits and presents PDF, .docx, .xlsx and .pptx files locally in a Chrome or Edge tab. There is no server: files are parsed and saved in the extension, and the build fails if any remote code or new permission sneaks in.
Under the hood: PDF.js, pdf-lib and MuPDF for PDFs (text edits reuse the embedded font via fontkit), SuperDoc for Word, ExcelJS and SheetJS for sheets with a virtualized grid, and a PPTX renderer for slideshows. It keeps a backup before every overwrite and autosaves drafts to IndexedDB.
I built it because every alternative either uploads your file or needs an account. Feedback on rendering fidelity is very welcome.
[link] · https://github.com/david-iwuoha/docdrop

## Reddit (r/chrome_extensions, r/opensource; check each group's rules first)

Title: I built a free, open-source extension that opens PDF, Word, Excel and PowerPoint files in Chrome without uploading them

Body:
Hi all. DocDrop opens documents in a browser tab and keeps them on your computer: no upload, no account, works offline. You can edit PDF text (it keeps the PDF's own font), edit Word files with their real layout, edit spreadsheets without losing formatting, and present slide decks.
It's AGPL-3.0, so the code is public: https://github.com/david-iwuoha/docdrop
I'd love feedback, especially files that don't render well. Demo attached.

## Product Hunt

Tagline (60 characters max): Open and edit PDF and Office files in Chrome, privately
Description: DocDrop opens, edits and presents PDF, Word, Excel and PowerPoint files right in a browser tab. Nothing is uploaded, there's no account, and it works offline. Free and open source.
First comment: Hi Product Hunt! I'm Dave, a student in Lagos. I built DocDrop because every way of opening an Office file without Office meant uploading it somewhere or signing in. DocDrop keeps everything on your computer, and its code is public so anyone can check. I'd love your feedback on which files it struggles with.

## WhatsApp broadcast (class groups, communities)

Don't have Microsoft Office on your laptop? 👀
I built a free tool called DocDrop that opens PDF, Word, Excel and PowerPoint files straight in Chrome. You can edit them, fill forms and present slides, and nothing gets uploaded, so it uses no data to open a file.
Try it here: [link]
If anything doesn't work, reply and tell me. I'm fixing things every week.
