import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Writes the service worker last, once every file it has to keep is there. Its version comes from what is in them, so it only changes when the game does. */
function offline(): Plugin {
  let out = '';
  return {
    name: 'offline', apply: 'build',
    configResolved(c) { out = resolve(c.root, c.build.outDir); },
    closeBundle() {
      const files = (readdirSync(out, { recursive: true }) as string[]).filter((f) => f !== 'sw.js' && statSync(join(out, f)).isFile()).map((f) => relative(out, join(out, f)).split(sep).join('/')).sort();
      const sw = readFileSync('src/sw.js', 'utf8'), version = createHash('sha256').update(sw);
      for (const f of files) version.update(f).update(readFileSync(join(out, f)));
      writeFileSync(join(out, 'sw.js'), sw.replace('__VERSION__', JSON.stringify(version.digest('hex').slice(0, 12))).replace('__FILES__', JSON.stringify(files)));
    },
  };
}

// base './' lets the built game run from any folder. JSX settings come from tsconfig.json.
// The manual is a page of its own, so that it can be read beside the game.
export default defineConfig({ base: './', plugins: [offline()], build: { rolldownOptions: { input: ['index.html', 'manual.html'] } } });
