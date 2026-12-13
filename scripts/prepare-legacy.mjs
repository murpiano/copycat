import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const target = path.join(root, 'build/legacy');
const packageData = JSON.parse(readFileSync(path.join(root, 'legacy/package.json'), 'utf8'));
const rootPackage = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'));

packageData.version = rootPackage.version;
rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
cpSync(path.join(root, 'out'), path.join(target, 'out'), { recursive: true });
cpSync(path.join(root, 'resources'), path.join(target, 'resources'), { recursive: true });
cpSync(path.join(root, 'electron-builder.legacy.yml'), path.join(target, 'electron-builder.yml'));
writeFileSync(path.join(target, 'package.json'), JSON.stringify(packageData, null, 2) + '\n');

const lock = JSON.parse(readFileSync(path.join(root, 'legacy/package-lock.json'), 'utf8'));
lock.version = packageData.version;
lock.packages[''].version = packageData.version;
writeFileSync(path.join(target, 'package-lock.json'), JSON.stringify(lock, null, 2) + '\n');
