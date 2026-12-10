import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

// Ejecutar siempre validación de contratos antes de construir
execFileSync(process.execPath, ['--no-warnings', path.join(ROOT, 'scripts', 'verify-contracts.mjs')], {
  stdio: 'inherit'
});

const localVite = path.join(ROOT, 'node_modules', '.bin', 'vite');
if (fs.existsSync(localVite)) {
  execFileSync(localVite, ['build'], { stdio: 'inherit' });
  process.exit(0);
}

// Modo offline sin dependencias externas: emisión ESM pura con Node 22 stripTypeScriptTypes
fs.rmSync(DIST, { recursive: true, force: true });
fs.mkdirSync(DIST, { recursive: true });

function copyDir(srcDir, destDir) {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    const d = path.join(destDir, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

copyDir(path.join(ROOT, 'public'), DIST);

const emittedAssets = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './src/ui/styles.css'
];

function compileSrcTree(srcDir, outDir, relPrefix = './src') {
  fs.mkdirSync(outDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const s = path.join(srcDir, entry.name);
    if (entry.isDirectory()) {
      compileSrcTree(s, path.join(outDir, entry.name), `${relPrefix}/${entry.name}`);
    } else if (entry.name.endsWith('.ts')) {
      const rawTs = fs.readFileSync(s, 'utf8');
      const stripped = stripTypeScriptTypes(rawTs, { mode: 'strip' }).replace(
        /(from\s+['"][^'"]+)\.ts(['"])/g,
        '$1.js$2'
      );
      const jsName = entry.name.replace(/\.ts$/, '.js');
      const outPath = path.join(outDir, jsName);
      fs.writeFileSync(outPath, stripped, 'utf8');
      emittedAssets.push(`${relPrefix}/${jsName}`);
    } else if (entry.name.endsWith('.css')) {
      fs.copyFileSync(s, path.join(outDir, entry.name));
    }
  }
}

compileSrcTree(path.join(ROOT, 'src'), path.join(DIST, 'src'));

const indexHtml = fs
  .readFileSync(path.join(ROOT, 'index.html'), 'utf8')
  .replace('./src/main.ts', './src/main.js');
fs.writeFileSync(path.join(DIST, 'index.html'), indexHtml, 'utf8');

// Actualizar lista de activos precacheados en dist/sw.js para PWA 100 % offline
const swPath = path.join(DIST, 'sw.js');
if (fs.existsSync(swPath)) {
  const swRaw = fs.readFileSync(swPath, 'utf8');
  const uniqueAssets = [...new Set(emittedAssets)];
  const updatedSw = swRaw.replace(
    /const CORE_ASSETS = \[[\s\S]*?\];/,
    `const CORE_ASSETS = ${JSON.stringify(uniqueAssets, null, 2)};`
  );
  fs.writeFileSync(swPath, updatedSw, 'utf8');
}

console.log(`✓ Construcción modular completada en dist/ (${emittedAssets.length} recursos offline listos).`);
