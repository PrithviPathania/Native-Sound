#!/usr/bin/env node
/**
 * Automated license compliance check for Native Sound.
 * Verifies repository license hygiene, bundled font attributions,
 * subpath icon imports, and allowed dependency licenses in package-lock.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const codeDir = path.resolve(__dirname, '..');
const repoRoot = path.resolve(codeDir, '..');

const errors = [];

function assertFileExists(relPath) {
  const full = path.join(repoRoot, relPath);
  if (!fs.existsSync(full) || fs.statSync(full).size === 0) {
    errors.push(`Missing or empty required license/notice file: ${relPath}`);
    return null;
  }
  return fs.readFileSync(full, 'utf8');
}

// 1. Root LICENSE present; conflicting CODE/LICENSE removed
assertFileExists('LICENSE');
if (fs.existsSync(path.join(codeDir, 'LICENSE'))) {
  errors.push('Conflicting CODE/LICENSE file exists; keep only root LICENSE and THIRD_PARTY_LICENSES.md.');
}

// 2. Required notice & font license files
const thirdPartyText = assertFileExists('THIRD_PARTY_LICENSES.md') ?? '';
assertFileExists('CODE/assets/fonts/OFL-1.1.txt');
assertFileExists('CODE/assets/fonts/APACHE-2.0.txt');
const fontsLicenseText = assertFileExists('CODE/assets/fonts/FONTS_LICENSE.md') ?? '';

// 3. Verify every bundled font file is documented
const fontsDir = path.join(codeDir, 'assets', 'fonts');
if (fs.existsSync(fontsDir)) {
  const fontFiles = fs
    .readdirSync(fontsDir)
    .filter((f) => /\.(ttf|otf|woff2?)$/i.test(f));

  for (const fontFile of fontFiles) {
    if (!fontsLicenseText.includes(fontFile)) {
      errors.push(`Bundled font "${fontFile}" is not documented in CODE/assets/fonts/FONTS_LICENSE.md.`);
    }
    if (!thirdPartyText.includes(fontFile)) {
      errors.push(`Bundled font "${fontFile}" is not documented in THIRD_PARTY_LICENSES.md.`);
    }
  }
}

// 4. Verify CODE/package.json license metadata
const pkgJson = JSON.parse(fs.readFileSync(path.join(codeDir, 'package.json'), 'utf8'));
if (pkgJson.license !== 'MIT') {
  errors.push(`Expected CODE/package.json "license" to be "MIT", found: ${JSON.stringify(pkgJson.license)}`);
}

// 5. Disallow barrel imports of @expo/vector-icons in app/components (pulls unused non-MIT icon sets)
function walkSourceFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkSourceFiles(full, out);
    } else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) {
      out.push(full);
    }
  }
  return out;
}

const sourceDirs = [
  path.join(codeDir, 'app'),
  path.join(codeDir, 'components'),
  path.join(codeDir, 'context'),
  path.join(codeDir, 'services'),
  path.join(codeDir, 'utils'),
];
const barrelImportPattern = /from\s+['"]@expo\/vector-icons['"]/;
for (const dir of sourceDirs) {
  for (const filePath of walkSourceFiles(dir)) {
    const content = fs.readFileSync(filePath, 'utf8');
    if (barrelImportPattern.test(content)) {
      const rel = path.relative(repoRoot, filePath);
      errors.push(`Barrel import from "@expo/vector-icons" in ${rel}; use a subpath import (e.g. "@expo/vector-icons/Ionicons").`);
    }
  }
}

// 6. Audit all locked npm dependency licenses against allowlist
const ALLOWED_LICENSES = new Set([
  'MIT',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'Apache-2.0',
  'CC0-1.0',
  'Unlicense',
  'MIT-0',
  'BlueOak-1.0.0',
  'Python-2.0',
  'MIT AND OFL-1.1',
  '(MIT OR CC0-1.0)',
  '(MIT OR Apache-2.0)',
  '(BSD-3-Clause OR GPL-2.0)',
  'MPL-2.0',
  'CC-BY-4.0',
]);

const lock = JSON.parse(fs.readFileSync(path.join(codeDir, 'package-lock.json'), 'utf8'));
const packages = lock.packages ?? {};
let checkedCount = 0;

for (const [pkgPath, meta] of Object.entries(packages)) {
  if (pkgPath === '') continue;
  checkedCount++;
  const lic = typeof meta.license === 'string' ? meta.license.trim() : '';
  if (!lic) {
    errors.push(`Package "${pkgPath}" (${meta.version ?? 'unknown'}) is missing a license field in package-lock.json.`);
    continue;
  }
  if (!ALLOWED_LICENSES.has(lic)) {
    errors.push(`Disallowed or unreviewed license "${lic}" in ${pkgPath}@${meta.version ?? 'unknown'}.`);
  }
}

if (errors.length > 0) {
  console.error('License compliance check FAILED:\n');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  process.exit(1);
}

console.log(`License compliance check PASSED (${checkedCount} locked packages verified).`);
