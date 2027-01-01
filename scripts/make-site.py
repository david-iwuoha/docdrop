#!/usr/bin/env python3
"""Builds DocDrop's website in docs/ (served by GitHub Pages).

Run from the repo root:  python3 scripts/make-site.py
Needs the Python "markdown" package for the privacy page.
"""
import html, json, shutil
from pathlib import Path
import markdown

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs'
VERSION = json.loads((ROOT / 'package.json').read_text())['version']
REPO = 'https://github.com/david-iwuoha/docdrop'
RELEASE = REPO + '/releases/latest'

CSS = """
:root{--ink:#1C2329;--muted:#5E6A73;--line:#D6DCE0;--bg:#F4F7F8;--panel:#fff;--slate:#1F3A4D;--teal:#2E8B7A}
*{box-sizing:border-box}
body{margin:0;font:17px/1.6 "Segoe UI",system-ui,-apple-system,Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg)}
a{color:var(--teal)}
.top{background:var(--slate);color:#fff}
.top .in{display:flex;align-items:center;gap:12px;max-width:1040px;margin:auto;padding:14px 20px}
.top a.brand{display:flex;align-items:center;gap:10px;color:#fff;text-decoration:none;font-weight:700;font-size:19px}
.top nav{margin-left:auto;display:flex;gap:18px;flex-wrap:wrap}
.top nav a{color:#CFE3EE;text-decoration:none;font-size:15px}
.top nav a:hover{color:#fff}
main{max-width:1040px;margin:auto;padding:0 20px 40px}
.hero{display:grid;grid-template-columns:1.05fr 1fr;gap:36px;align-items:center;padding:48px 0 28px}
.hero h1{font-size:44px;line-height:1.12;margin:0 0 14px;color:var(--slate)}
.hero p.lead{font-size:20px;color:var(--muted);margin:0 0 22px}
.btns{display:flex;gap:12px;flex-wrap:wrap}
.btn{display:inline-block;padding:12px 20px;border-radius:9px;font-weight:700;text-decoration:none}
.btn.primary{background:var(--teal);color:#fff}
.btn.ghost{border:2px solid var(--teal);color:var(--teal)}
.note{font-size:14px;color:var(--muted);margin-top:12px}
.demo{width:100%;border-radius:12px;box-shadow:0 10px 30px rgba(20,40,55,.18);border:1px solid var(--line)}
.chips{display:flex;gap:8px;margin-bottom:16px}
.chip{padding:3px 10px;border-radius:6px;font-size:13px;font-weight:700;color:#fff}
.pdf{background:#C2453D}.doc{background:#2B5FB8}.xls{background:#1E7A4B}.ppt{background:#C8642A}
.grid3{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin:18px 0 34px}
.card{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:20px}
.card h3{margin:0 0 6px;color:var(--slate)}
.card p{margin:0;color:var(--muted);font-size:15.5px}
h2{color:var(--slate);font-size:28px;margin:38px 0 12px}
.shots{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}
.shots figure{margin:0}
.shots img{width:100%;border-radius:10px;border:1px solid var(--line)}
.shots figcaption{font-size:14px;color:var(--muted);margin-top:6px}
table{border-collapse:collapse;width:100%;background:var(--panel)}
th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}
th{background:#EAF0F2}
.doc-page{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 32px 30px;margin-top:32px}
ol.steps li{margin:10px 0}
kbd,code{background:#EAF0F2;border-radius:4px;padding:1px 5px;font-size:.92em}
footer{border-top:1px solid var(--line);color:var(--muted);font-size:14px}
footer .in{max-width:1040px;margin:auto;padding:20px;display:flex;gap:18px;flex-wrap:wrap}
@media (max-width:820px){.hero{grid-template-columns:1fr}.grid3,.shots{grid-template-columns:1fr}.hero h1{font-size:34px}}
"""

def page(name, title, description, body):
    doc = f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(description)}">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(description)}">
<meta property="og:image" content="promo-marquee-1400x560.png">
<link rel="icon" href="icon128.png">
<link rel="stylesheet" href="style.css">
</head>
<body>
<header class="top"><div class="in">
  <a class="brand" href="index.html"><img src="icon128.png" alt="" width="32" height="32">DocDrop</a>
  <nav><a href="index.html#features">Features</a><a href="install.html">Install</a><a href="privacy.html">Privacy</a><a href="{REPO}">Source code</a></nav>
</div></header>
<main>
{body}
</main>
<footer><div class="in">
  <span>DocDrop {VERSION} · Free and open source (AGPL-3.0) · Created by Dave</span>
  <a href="privacy.html">Privacy policy</a><a href="{REPO}/issues">Report a problem</a>
  <span>DocDrop is independent and not affiliated with Microsoft, Google or Adobe. Word, Excel and PowerPoint are trademarks of Microsoft Corporation; Chrome is a trademark of Google LLC.</span>
</div></footer>
</body>
</html>
"""
    (OUT / name).write_text(doc)

def main():
    OUT.mkdir(exist_ok=True)
    (OUT / 'style.css').write_text(CSS.strip() + '\n')
    (OUT / '.nojekyll').write_text('')
    shutil.copy(ROOT / 'public/icons/icon128.png', OUT / 'icon128.png')
    for f in ['demo.gif', 'demo.mp4', 'promo-marquee-1400x560.png']:
        shutil.copy(ROOT / 'store' / f, OUT / f)
    shots = OUT / 'screenshots'
    shots.mkdir(exist_ok=True)
    for f in (ROOT / 'store/screenshots').glob('*.png'):
        shutil.copy(f, shots / f.name)

    page('index.html', 'DocDrop: open PDF, Word, Excel and PowerPoint files in Chrome, privately',
         'Open, edit and present PDF, Word, Excel and PowerPoint files in Chrome. No upload, no account, works offline. Free and open source.', f"""
<section class="hero">
  <div>
    <div class="chips"><span class="chip pdf">PDF</span><span class="chip doc">DOCX</span><span class="chip xls">XLSX</span><span class="chip ppt">PPTX</span></div>
    <h1>Open your documents in Chrome. Keep them on your computer.</h1>
    <p class="lead">DocDrop opens, edits and presents PDF, Word, Excel and PowerPoint files right in a browser tab. No upload, no account, and it works offline.</p>
    <div class="btns"><a class="btn primary" href="install.html">Install DocDrop free</a><a class="btn ghost" href="{REPO}">See the code</a></div>
    <p class="note">For Chrome and Edge on Windows, Mac, Linux and ChromeOS.</p>
  </div>
  <img class="demo" src="demo.gif" alt="DocDrop opening a PDF, a Word document, a spreadsheet and a slideshow, one after another">
</section>

<section id="features" class="grid3">
  <div class="card"><h3>Nothing is uploaded</h3><p>Files are opened and saved only on your computer. DocDrop has no servers and never contacts the internet.</p></div>
  <div class="card"><h3>Edit, don't just view</h3><p>Change PDF text in its own font, fill in forms, edit Word documents with their real layout, and update spreadsheets without losing formatting.</p></div>
  <div class="card"><h3>Safe to use</h3><p>The previous version of a file is kept for 7 days before it is overwritten, unsaved work is autosaved, and risky files are checked before they open.</p></div>
  <div class="card"><h3>Present anywhere</h3><p>Play PowerPoint decks as a full-screen slideshow on any computer with Chrome, no Office needed.</p></div>
  <div class="card"><h3>Fast with big files</h3><p>Spreadsheets with 50,000 rows open in about two seconds, because only what is on screen is drawn.</p></div>
  <div class="card"><h3>Open for anyone to check</h3><p>Every line of code is public. Anyone can confirm that DocDrop does what it says, and nothing else.</p></div>
</section>

<h2>See it working</h2>
<div class="shots">
  <figure><img src="screenshots/1-word.png" alt="A Word document open in DocDrop with its original layout"><figcaption>Word documents keep their real layout.</figcaption></figure>
  <figure><img src="screenshots/2-excel.png" alt="A budget spreadsheet open in DocDrop with colours and formatting"><figcaption>Spreadsheets keep colours, fonts and merged cells.</figcaption></figure>
  <figure><img src="screenshots/3-pdf.png" alt="A PDF letter open in DocDrop, ready to edit"><figcaption>PDF edits keep the document's own font.</figcaption></figure>
  <figure><img src="screenshots/4-slides.png" alt="A slide deck playing as a full-screen slideshow"><figcaption>Decks play as a slideshow.</figcaption></figure>
</div>

<h2>Why DocDrop is different</h2>
<p>Most online PDF tools work by uploading your file to their servers. That is a risk for contracts, payslips, medical letters and school records. Browser extensions can be risky too: in 2023 a popular PDF extension with about two million users was caught running hidden code on the websites its users visited. DocDrop takes the opposite approach. Everything happens on your computer, its permissions are kept to the minimum, and its code is public so the promise can be checked.</p>

<h2>Common questions</h2>
<p><b>Is it really free?</b> Yes. DocDrop is free and open source under the AGPL-3.0 licence.</p>
<p><b>Do I need Microsoft Office?</b> No. DocDrop opens and edits these files on its own.</p>
<p><b>Does it work without internet?</b> Yes. Once installed, DocDrop never needs a connection.</p>
<p><b>Which files work?</b> PDF, Word (.docx), Excel (.xlsx and .csv; older .xls, .xlsm and .ods files are saved as a new .xlsx copy) and PowerPoint (.pptx, .ppt, .ppsx, .pptm; view and present). Old .doc files are not supported yet.</p>
""")

    page('install.html', 'Install DocDrop', 'How to install DocDrop in Chrome or Edge.', f"""
<div class="doc-page">
<h1>Install DocDrop</h1>
<p>DocDrop is coming to the Chrome Web Store and Microsoft Edge Add-ons. Until then, you can install it straight from GitHub in about a minute.</p>
<h2>Install from GitHub</h2>
<ol class="steps">
  <li>Download <b>docdrop-v{VERSION}.zip</b> from the <a href="{RELEASE}">latest release</a>.</li>
  <li>Unzip it. Keep the folder somewhere it won't be deleted, such as your Documents folder.</li>
  <li>In Chrome, open <code>chrome://extensions</code>. In Edge, open <code>edge://extensions</code>.</li>
  <li>Switch on <b>Developer mode</b>.</li>
  <li>Click <b>Load unpacked</b> and choose the unzipped folder.</li>
  <li>DocDrop's welcome page opens and walks you through the last two settings.</li>
</ol>
<p class="note">Versions installed this way don't update themselves. Download the new zip from the releases page when a new version comes out, or switch to the store version once it is published.</p>
<h2>After installing</h2>
<p>Open DocDrop from its toolbar button and drag any document onto the page. To have downloads open in DocDrop automatically, switch on <b>Allow access to file URLs</b> for DocDrop in the extensions page, then turn DocDrop on in its popup.</p>
</div>
""")

    body = markdown.markdown((ROOT / 'PRIVACY.md').read_text(), extensions=['tables'])
    body = body.replace('<h1>DocDrop privacy policy</h1>', '<h1>Privacy policy</h1>')
    page('privacy.html', 'DocDrop privacy policy', 'DocDrop does not collect, send, sell or share any of your data.', f'<div class="doc-page">{body}</div>')

    page('open-word-files-in-chrome.html', 'How to open Word, Excel and PowerPoint files in Chrome without Office',
         'Open and edit .docx, .xlsx and .pptx files in Chrome without Microsoft Office, without uploading them and without an account.', f"""
<div class="doc-page">
<h1>Open Word, Excel and PowerPoint files in Chrome without Office</h1>
<p>Chrome opens PDFs by itself, but when you download a Word document, a spreadsheet or a slide deck, it just sits in your downloads. The usual fixes each have a catch: installing Office costs money, online converters upload your file to someone else's server, and opening files through Google Drive needs a Google account and changes the file's format.</p>
<h2>The quick way</h2>
<ol class="steps">
  <li><a href="install.html">Install DocDrop</a>, a free extension for Chrome and Edge.</li>
  <li>Drag the file onto the DocDrop tab, or turn on automatic opening so downloads open by themselves.</li>
  <li>Read, edit and save it. Word files save as real .docx files and spreadsheets keep their formatting. Slide decks play as a slideshow.</li>
</ol>
<p>Everything happens on your computer. The file is never uploaded, and DocDrop works without an internet connection.</p>
<p class="note">Old .doc files from Word 97-2003 are not supported yet. PowerPoint files can be viewed and presented but not edited.</p>
<p><a class="btn primary" href="install.html">Install DocDrop free</a></p>
</div>
""")

    page('edit-pdf-without-uploading.html', 'How to edit a PDF without uploading it',
         'Edit PDF text, fill in forms and sign PDFs in Chrome without uploading your file to a website.', f"""
<div class="doc-page">
<h1>Edit a PDF without uploading it</h1>
<p>Most free PDF editors online work by uploading your file to their servers, editing it there and sending it back. For a contract, a payslip, an ID scan or a medical letter, that means a private document leaves your computer. Some services delete uploads after a few hours, but you have to take their word for it.</p>
<h2>Edit it on your own computer instead</h2>
<ol class="steps">
  <li><a href="install.html">Install DocDrop</a>, a free extension for Chrome and Edge.</li>
  <li>Open the PDF in DocDrop and click <b>Edit</b>.</li>
  <li>Click text to change it. DocDrop reuses the PDF's own font so the change matches. You can also add text, highlight, draw, sign, fill in forms and reorder pages.</li>
  <li>Click <b>Save</b>. The previous version is kept for 7 days in case you change your mind.</li>
</ol>
<p>The file never leaves your computer, and DocDrop's code is public, so anyone can check that promise.</p>
<p><a class="btn primary" href="install.html">Install DocDrop free</a></p>
</div>
""")
    print('site built in', OUT)

if __name__ == '__main__':
    main()
