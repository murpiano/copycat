import { test, expect, _electron as electron } from '@playwright/test';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { pathToFileURL } from 'node:url';

test('copies consecutive file cards and exposes diagnostics only in modern builds', async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'copycat-clipboard-'));
  const first = path.join(profile, 'first.txt');
  const second = path.join(profile, 'второй [2].txt');
  fs.writeFileSync(first, 'first');
  fs.writeFileSync(second, 'second');
  const env: Record<string, string> = {
    ...Object.fromEntries(
      Object.entries(process.env).filter(
        (entry): entry is [string, string] => entry[1] !== undefined,
      ),
    ),
    COPYCAT_DEV_WINDOW: '1',
    XDG_CONFIG_HOME: profile,
    APPDATA: profile,
  };
  delete env.ELECTRON_RUN_AS_NODE;
  const app = await electron.launch({ args: [path.resolve('out/main/index.js')], env });
  try {
    const win = await app.firstWindow();
    await win.evaluate(
      async ({ first, second }) => {
        await window.copycat.updateSettings({ language: 'ru' });
        await window.copycat.createItem({
          type: 'file',
          title: 'First file',
          content: first,
          tags: [],
          starred: false,
        });
        await window.copycat.createItem({
          type: 'file',
          title: 'Second file',
          content: second,
          tags: [],
          starred: false,
        });
      },
      { first, second },
    );
    await win.reload();
    for (const [title, file] of [
      ['First file', first],
      ['Second file', second],
    ]) {
      const card = win.getByRole('button', { name: `${title}.txt`, exact: true });
      await card.getByRole('button', { name: 'Скопировать документ', exact: true }).click();
      await expect
        .poll(() =>
          app.evaluate(async ({ clipboard }) => {
            const items = await clipboard.read();
            const item = items.find((value) => value.types.includes('text/uri-list'));
            return item ? decodeURI(await (await item.getType('text/uri-list')).text()) : '';
          }),
        )
        .toContain(decodeURI(pathToFileURL(file).href));
    }
    await win.getByRole('button', { name: 'Настройки', exact: true }).click();
    const diagnostics = win.getByLabel('Отправлять отчёты об ошибках', { exact: true });
    if (process.env.COPYCAT_LEGACY === '1') await expect(diagnostics).toHaveCount(0);
    else await expect(diagnostics).toBeVisible();
    await expect(win.getByLabel('Запускать с системой', { exact: true })).toBeVisible();
    await win.screenshot({ path: test.info().outputPath('system-settings.png') });
  } finally {
    await app.evaluate(({ app }) => app.exit(0)).catch(() => undefined);
    fs.rmSync(profile, { recursive: true, force: true });
  }
});
