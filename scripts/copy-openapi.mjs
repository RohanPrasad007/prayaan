import { copyFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

copyFileSync(
  fileURLToPath(new URL('../docs/api/openapi.yaml', import.meta.url)),
  fileURLToPath(new URL('../apps/api/dist/openapi.json', import.meta.url)),
);

const fontDir = fileURLToPath(
  new URL('../apps/api/dist/assets/fonts/', import.meta.url),
);
mkdirSync(fontDir, { recursive: true });
copyFileSync(
  fileURLToPath(
    new URL('../apps/api/assets/fonts/NotoSans.ttf', import.meta.url),
  ),
  fileURLToPath(
    new URL('../apps/api/dist/assets/fonts/NotoSans.ttf', import.meta.url),
  ),
);
copyFileSync(
  fileURLToPath(new URL('../apps/api/assets/fonts/OFL.txt', import.meta.url)),
  fileURLToPath(
    new URL('../apps/api/dist/assets/fonts/OFL.txt', import.meta.url),
  ),
);
for (const file of ['NotoSansKannada.ttf', 'NotoSansKannada-OFL.txt']) {
  copyFileSync(
    fileURLToPath(new URL(`../apps/api/assets/fonts/${file}`, import.meta.url)),
    fileURLToPath(
      new URL(`../apps/api/dist/assets/fonts/${file}`, import.meta.url),
    ),
  );
}
