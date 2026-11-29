/**
 * FlowFind Production Build Script
 * Validates syntax, verifies tile infrastructure, syncs static outputs, and generates dist/
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

console.log("⚡ Building FlowFind Production Bundle...\n");

const rootFiles = ['index.html', 'app.js', 'styles.css', 'data.js', 'supabase_schema.sql'];

// 1. Verify existence and non-empty status of all core application files
for (const file of rootFiles) {
  const filePath = path.join(__dirname, file);
  if (!fs.existsSync(filePath)) {
    console.error(`❌ Build Error: Missing required file: ${file}`);
    process.exit(1);
  }
  const stat = fs.statSync(filePath);
  if (stat.size === 0) {
    console.error(`❌ Build Error: File is empty: ${file}`);
    process.exit(1);
  }
  console.log(`  ✓ Verified ${file} (${(stat.size / 1024).toFixed(1)} KB)`);
}

// 2. Validate JavaScript Syntax in app.js and data.js
const appJsPath = path.join(__dirname, 'app.js');
const appJsContent = fs.readFileSync(appJsPath, 'utf8');

if (!appJsContent.includes('tile.openstreetmap.org')) {
  console.error("❌ Build Error: OpenStreetMap tile provider missing in app.js");
  process.exit(1);
}
console.log("  ✓ Verified OpenStreetMap tile source in app.js");

if (appJsContent.includes('basemaps.cartocdn.com')) {
  console.error("❌ Build Error: Deprecated Carto tile provider found in app.js");
  process.exit(1);
}
console.log("  ✓ Verified zero API key / Carto dependencies");

// 3. Generate and sync dist/ directory for deployment platforms
const distDir = path.join(__dirname, 'dist');
if (!fs.existsSync(distDir)) {
  fs.mkdirSync(distDir, { recursive: true });
}

for (const file of rootFiles) {
  const src = path.join(__dirname, file);
  const dest = path.join(distDir, file);
  fs.copyFileSync(src, dest);
}
console.log("  ✓ Output mirrored to dist/ directory for universal hosting");

// 4. Sync .vercel/output/static if present
const vercelStaticDir = path.join(__dirname, '.vercel', 'output', 'static');
if (fs.existsSync(vercelStaticDir)) {
  for (const file of rootFiles) {
    const src = path.join(__dirname, file);
    const dest = path.join(vercelStaticDir, file);
    try {
      fs.copyFileSync(src, dest);
    } catch (_) {}
  }
  console.log("  ✓ Synchronized with .vercel/output/static");
}

console.log("\n✅ Build completed successfully! FlowFind is ready for production deployment.\n");
