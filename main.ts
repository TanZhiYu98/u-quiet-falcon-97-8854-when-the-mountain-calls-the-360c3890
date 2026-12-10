import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, readGameTree } from './vendor/makefun-game.ts';

const source = fileURLToPath(new URL('.', import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const caps = {
  text_max_bytes: 160 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000
};

const game = join(source, 'game');
const screenshots = join(source, 'screenshots');
readGameTree(game, caps);

const frames = readdirSync(screenshots, { withFileTypes: true });
if (frames.length !== 4) throw new Error('The entry requires four screenshots');
for (const frame of frames) {
  if (!frame.isFile() || !/^[1-4]-[a-z]+\.png$/.test(frame.name)) {
    throw new Error(`Unexpected screenshot file ${frame.name}`);
  }
  const png = readFileSync(join(screenshots, frame.name));
  if (png.length < 24 || png.length > caps.screenshots.max_bytes ||
      png.toString('hex', 0, 8) !== '89504e470d0a1a0a' ||
      png.toString('ascii', 12, 16) !== 'IHDR' ||
      png.readUInt32BE(16) !== 1280 || png.readUInt32BE(20) !== 720) {
    throw new Error(`Screenshot ${frame.name} must be a 1280×720 PNG within 256 KiB`);
  }
}

mkdirSync(output, { recursive: true });
cpSync(game, join(output, 'game'), { recursive: true });
cpSync(screenshots, join(output, 'screenshots'), { recursive: true });
const dossier = buildDossier(output, caps);
if (dossier.byteLength > 1536 * 1024) throw new Error('Dossier exceeds 1.5 MiB');
writeFileSync(join(output, 'dossier.json'), dossier);
