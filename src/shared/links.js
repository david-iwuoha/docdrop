// Public web addresses DocDrop links to. Opening a link is always the user's
// choice; DocDrop itself never contacts these sites.
export const SITE_URL = 'https://david-iwuoha.github.io/docdrop/';
export const PRIVACY_URL = SITE_URL + 'privacy.html';
export const SOURCE_URL = 'https://github.com/david-iwuoha/docdrop';
export const ISSUES_URL = SOURCE_URL + '/issues';

// Filled in once DocDrop is live on the Chrome Web Store. While it is empty,
// DocDrop never asks for a review. Tests may set window.DOCDROP_STORE_URL.
export const STORE_URL = '';
export function storeUrl() {
  return (typeof window !== 'undefined' && window.DOCDROP_STORE_URL) || STORE_URL;
}
