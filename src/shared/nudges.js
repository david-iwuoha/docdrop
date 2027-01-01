// Small one-time messages: "what's new" after an update and a gentle review
// request after a few successful saves. Everything is stored on this computer.
import { storeUrl } from './links.js';

const get = (keys) => new Promise((r) => chrome.storage.local.get(keys, r));
const set = (obj) => new Promise((r) => chrome.storage.local.set(obj, r));

export const SAVES_BEFORE_REVIEW = 3;

// Returns the new version to announce, or null.
export async function pendingWhatsNew() {
  const { updatedTo, whatsNewSeen } = await get(['updatedTo', 'whatsNewSeen']);
  return updatedTo && updatedTo !== whatsNewSeen ? updatedTo : null;
}
export const markWhatsNewSeen = (version) => set({ whatsNewSeen: version });

// Counts a successful save; returns true once, when it is time to ask for a review.
export async function countSave() {
  const { saveCount = 0, reviewAsked = false } = await get(['saveCount', 'reviewAsked']);
  const count = saveCount + 1;
  await set({ saveCount: count });
  return !reviewAsked && !!storeUrl() && count >= SAVES_BEFORE_REVIEW;
}
export const markReviewAsked = () => set({ reviewAsked: true });

// Only announce real feature releases (2.4 -> 3.0), not small fixes (3.0.0 -> 3.0.1).
export function isFeatureUpdate(previous, current) {
  if (!previous || !current) return false;
  const a = String(previous).split('.').map(Number);
  const b = String(current || '').split('.').map(Number);
  if (!a.length || a.some(isNaN) || b.some(isNaN)) return false;
  return b[0] > a[0] || (b[0] === a[0] && (b[1] || 0) > (a[1] || 0));
}
