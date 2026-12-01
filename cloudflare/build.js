import { copyFileSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { loadCatalog, root } from '../app/catalog.js';
import { ribbon } from '../app/ribbon.js';

const catalog = loadCatalog();
const output = join(root, 'build/cloudflare');
const assets = join(output, 'public');
rmSync(assets, { recursive: true, force: true });
mkdirSync(join(assets, 'assets'), { recursive: true });
mkdirSync(join(assets, 'screenshots'), { recursive: true });

// Wrangler bundles this into the server module. Only the public subdirectory is served.
writeFileSync(join(output, 'catalog.json'), JSON.stringify([...catalog]));
writeFileSync(join(assets, 'assets/ribbon.svg'), ribbon);
copyFileSync(join(root, 'cloudflare/_headers'), join(assets, '_headers'));

const publicFiles = new Set(['app.css', 'mark.svg', 'study.js', 'learning-metrics.js']);
const images = new Set();
for (const course of catalog.values()) {
  for (const image of [course.socialImage, course.preparation?.examBrief?.image]) {
    if (image) publicFiles.add(basename(image.path));
  }
  for (const lesson of course.modules) {
    // Include both ordinary image URLs and width-described srcset candidates.
    for (const [, name] of lesson.body.matchAll(/\/screenshots\/([\w-]+\.(?:png|webp))(?=["'\s,])/g)) {
      images.add(name);
    }
  }
}
for (const name of publicFiles) {
  copyFileSync(join(root, 'public', name), join(assets, 'assets', name));
}
for (const name of images) {
  copyFileSync(join(root, 'screenshots', name), join(assets, 'screenshots', name));
}
