import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Writes dist/sw.js with the list of files, so that the site works offline after the first visit. */
function offline(): Plugin {
  return {
    name: 'hufco-offline',
    apply: 'build',
    writeBundle({ dir }) {
      const root = dir!;
      const files = readdirSync(root, { recursive: true, encoding: 'utf8' })
        .map((file) => file.replaceAll('\\', '/'))
        .filter((file) => file !== 'sw.js' && statSync(join(root, file)).isFile())
        .sort();
      const hash = createHash('sha256');
      for (const file of files) hash.update(file).update(readFileSync(join(root, file)));
      const template = readFileSync('src/sw.template.js', 'utf8');
      writeFileSync(join(root, 'sw.js'), template
        .replace('__VERSION__', hash.digest('hex').slice(0, 12))
        .replace('__FILES__', JSON.stringify(files.map((file) => (file === 'index.html' ? './' : file)))));
    },
  };
}

// Relative paths, so the site also works inside a folder (GitHub Pages).
export default defineConfig({ base: './', plugins: [offline()] });
