# Security policy

DocDrop opens files that may come from anywhere, so security reports are very welcome.

## Reporting a problem

Please **do not open a public issue** for a security problem. Instead, report it privately through GitHub: go to the **Security** tab of this repository and click **Report a vulnerability**.

Please include:

- what the problem is and what an attacker could do with it
- the steps (or a sample file) to reproduce it
- the DocDrop version (shown on `chrome://extensions`)

You should get a reply within 7 days. Once a fix is released, you will be credited in the release notes unless you prefer not to be.

## Supported versions

Only the latest release receives security fixes.

## How DocDrop protects you

- Files are opened and saved only on your computer. DocDrop has no servers and sends no data anywhere; an automated test checks this on every change.
- All code is bundled inside the extension. Nothing is downloaded and run later, and the content security policy blocks it.
- Files are checked before opening: very large files and "zip bombs" (tiny files that unpack to gigabytes) are refused.
- PDFs are rendered with font compilation switched off, which blocks the PDF.js code execution flaw CVE-2024-4367.
- Links inside documents only open after you confirm, and dangerous link types (such as `javascript:` and `file:`) are blocked.
- Before a file is overwritten, the previous version is kept for 7 days.
- Only DocDrop's own pages can send commands to its background worker.
