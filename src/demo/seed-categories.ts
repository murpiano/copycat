import { DEMO_SEED_VERSION } from './seed-version';

// The sidebar's category list lives in its own localStorage key
// (`copycat.categories`, read by useClipboardStore at module-eval time),
// entirely separate from window.copycat — importing this module before
// `../renderer/App` (and the store it pulls in) seeds it in time for that
// first read, so the demo's sidebar lists the same categories the seeded
// items are tagged with.
const CATEGORIES_KEY = 'copycat.categories';
const VERSION_KEY = 'copycat-demo-categories-version';

if (localStorage.getItem(VERSION_KEY) !== String(DEMO_SEED_VERSION)) {
  localStorage.setItem(CATEGORIES_KEY, JSON.stringify(['work', 'personal']));
  localStorage.setItem(VERSION_KEY, String(DEMO_SEED_VERSION));
}
