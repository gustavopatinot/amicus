import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';

const ROOT = process.cwd();

function walkTsFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkTsFiles(full));
    } else if (entry.isFile() && entry.name.endsWith('.ts')) {
      results.push(full);
    }
  }
  return results;
}

// 1. Si tsc local está instalado (entorno con node_modules), ejecutar verificación completa de tipos
const localTsc = path.join(ROOT, 'node_modules', '.bin', 'tsc');
if (fs.existsSync(localTsc)) {
  execFileSync(localTsc, ['--noEmit'], { stdio: 'inherit' });
}

// 2. Verificar que prototype/amicus_jardinero.html permanece 100 % intacto
const protoDiff = execFileSync('git', ['diff', 'HEAD', '--', 'prototype/amicus_jardinero.html'], {
  cwd: ROOT,
  encoding: 'utf8'
});
if (protoDiff.trim().length > 0) {
  console.error('❌ Violación de regla: prototype/amicus_jardinero.html fue modificado.');
  process.exit(1);
}

// 3. Validar sintaxis TypeScript (verbatimModuleSyntax) en todos los archivos src/ y tests/
const allTsFiles = [...walkTsFiles(path.join(ROOT, 'src')), ...walkTsFiles(path.join(ROOT, 'tests'))];
for (const file of allTsFiles) {
  const source = fs.readFileSync(file, 'utf8');
  try {
    stripTypeScriptTypes(source, { mode: 'strip' });
  } catch (err) {
    console.error(`❌ Error de sintaxis TypeScript en ${path.relative(ROOT, file)}:`, err);
    process.exit(1);
  }
}

// 4. Verificar pureza estricta de src/engine/ (cero APIs del navegador/DOM)
const FORBIDDEN_ENGINE_GLOBALS =
  /\b(window|document|HTMLElement|HTMLCanvasElement|CanvasRenderingContext2D|AudioContext|indexedDB|localStorage|navigator)\b/;

for (const file of walkTsFiles(path.join(ROOT, 'src', 'engine'))) {
  const stripped = stripTypeScriptTypes(fs.readFileSync(file, 'utf8'), { mode: 'strip' });
  const match = stripped.match(FORBIDDEN_ENGINE_GLOBALS);
  if (match) {
    console.error(
      `❌ Violación de arquitectura: ${path.relative(ROOT, file)} referencia global prohibida "${match[1]}".`
    );
    process.exit(1);
  }
}

// 5. Verificar contrato ético anti-manipulación en código fuente
const FORBIDDEN_DARK_PATTERNS = /\b(Notification\.requestPermission|sendBeacon)\b/;
for (const file of walkTsFiles(path.join(ROOT, 'src'))) {
  const src = fs.readFileSync(file, 'utf8');
  const match = src.match(FORBIDDEN_DARK_PATTERNS);
  if (match) {
    console.error(
      `❌ Violación ética: patrón prohibido "${match[1]}" detectado en ${path.relative(ROOT, file)}.`
    );
    process.exit(1);
  }
}

// 6. Verificar que todos los selectores getElementById(...) en src/ existan en index.html
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const htmlIds = new Set([...indexHtml.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
for (const file of walkTsFiles(path.join(ROOT, 'src'))) {
  const src = fs.readFileSync(file, 'utf8');
  for (const m of src.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)) {
    if (!htmlIds.has(m[1])) {
      console.error(
        `❌ ID faltante en index.html: "${m[1]}" referenciado desde ${path.relative(ROOT, file)}.`
      );
      process.exit(1);
    }
  }
}

// 7. Verificar accesibilidad WCAG en index.html (sin bloqueo de zoom)
if (/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?/i.test(indexHtml)) {
  console.error('❌ Violación WCAG 1.4.4 en index.html: zoom bloqueado en meta viewport.');
  process.exit(1);
}

console.log(
  `✓ Contratos verificados: ${allTsFiles.length} módulos TS limpios, prototipo intacto, engine puro, ${htmlIds.size} IDs DOM sincronizados y WCAG conforme.`
);
