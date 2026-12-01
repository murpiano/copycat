// Shared by mock-api.ts (seeded items/settings) and seed-categories.ts
// (sidebar category list) — bump this whenever either seed's shape or
// content changes, so a visitor's stale localStorage gets reseeded instead
// of staying stuck on old data.
export const DEMO_SEED_VERSION = 3;
