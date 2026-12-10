import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const launch = promisify(execFile);
const scratch = fileURLToPath(new URL('../../scratch/', import.meta.url));
const chrome = process.env.CHROME;
if (!chrome) throw new Error('Set CHROME to the Chrome binary');
const output = fileURLToPath(new URL('../screenshots/', import.meta.url));
const shots = JSON.parse(await readFile(new URL('../shots.json', import.meta.url), 'utf8'));
const origin = `http://127.0.0.1:${process.env.PORT ?? 8080}/`;

await mkdir(output, { recursive: true });
const profile = await mkdtemp(join(scratch, 'chrome-'));
try {
  for (const { name, query } of shots) {
    const path = join(output, name);
    await launch(chrome, [
      '--headless=new', '--no-sandbox', '--disable-dev-shm-usage', '--disable-background-networking',
      '--disable-component-update', '--no-first-run', '--force-device-scale-factor=1',
      '--hide-scrollbars', '--window-size=1280,720', '--virtual-time-budget=1000',
      `--user-data-dir=${profile}`, `--screenshot=${path}`, origin + query
    ], {
      cwd: scratch, timeout: 15000,
      env: { ...process.env, TMPDIR: '/proc/self/cwd' }
    });
    const bytes = await readFile(path);
    const w = bytes.readUInt32BE(16), h = bytes.readUInt32BE(20);
    if (bytes.toString('hex', 0, 8) !== '89504e470d0a1a0a' || w !== 1280 || h !== 720 || bytes.length > 256 * 1024) {
      throw new Error(`Invalid screenshot ${name}: ${w}×${h}, ${bytes.length} bytes`);
    }
    console.log(`${name} ${w}×${h} ${bytes.length} bytes`);
  }
} finally {
  await rm(profile, { recursive: true, force: true });
}
