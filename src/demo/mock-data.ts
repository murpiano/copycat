import type { ClipboardItem } from '../shared/types';

// Vite rewrites public-dir references at build time, but data baked into a
// mock item's `content` string is never touched by that — the GitHub Pages
// base path has to be spelled out here by hand.
const asset = (name: string) => `${import.meta.env.BASE_URL}demo-assets/${name}`;

/** Seed cards for the browser demo — illustrative content only, no real
 * clipboard/filesystem access exists in a browser build. Tags here match
 * the sidebar category list seeded in seed-categories.ts. */
export function seedItems(now: number): ClipboardItem[] {
  const hour = 3_600_000;
  return [
    {
      id: 1,
      type: 'text',
      kind: 'text',
      title: null,
      content: 'npm run build && electron-builder --win',
      sourceApp: 'Terminal',
      createdAt: now - hour,
      sortOrder: null,
      starred: true,
      pinned: false,
      tags: ['work'],
    },
    {
      id: 2,
      type: 'text',
      kind: 'text',
      title: 'Flight confirmation number',
      content: 'AB-7F3K9Q',
      sourceApp: 'Mail',
      createdAt: now - 2 * hour,
      sortOrder: null,
      starred: false,
      pinned: false,
      tags: ['personal'],
    },
    {
      id: 3,
      type: 'image',
      kind: 'image',
      title: 'Interface mockup',
      content: asset('sample-1.svg'),
      sourceApp: 'Figma',
      createdAt: now - 5 * hour,
      sortOrder: null,
      starred: true,
      pinned: false,
      tags: ['work'],
    },
    {
      id: 4,
      type: 'image',
      kind: 'image',
      title: null,
      content: asset('sample-2.svg'),
      sourceApp: 'Chrome',
      createdAt: now - 26 * hour,
      sortOrder: null,
      starred: false,
      pinned: false,
      tags: [],
    },
    {
      id: 5,
      type: 'file',
      kind: 'document',
      title: 'Contract.pdf',
      content: JSON.stringify(['C:\\Users\\demo\\Documents\\Contract.pdf']),
      sourceApp: 'Explorer',
      createdAt: now - 30 * hour,
      sortOrder: null,
      starred: false,
      pinned: false,
      tags: ['work'],
    },
    {
      id: 6,
      type: 'text',
      kind: 'text',
      title: null,
      content: 'https://github.com/murpiano/copycat',
      sourceApp: 'Chrome',
      createdAt: now - 50 * hour,
      sortOrder: null,
      starred: false,
      pinned: false,
      tags: [],
    },
  ];
}
