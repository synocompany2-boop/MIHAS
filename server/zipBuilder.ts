import fs from 'fs';
import path from 'path';
import { build as viteBuild } from 'vite';
import zlib from 'zlib';

export interface ZipEntryInput {
  name: string;
  data: Buffer;
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

export function createZipBuffer(entries: ZipEntryInput[]): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const fileNameBuf = Buffer.from(entry.name.replace(/\\/g, '/'), 'utf8');
    const crc = crc32(entry.data);
    const compressed = zlib.deflateRawSync(entry.data);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 flag
    localHeader.writeUInt16LE(8, 8); // deflate
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(compressed.length, 18);
    localHeader.writeUInt32LE(entry.data.length, 22);
    localHeader.writeUInt16LE(fileNameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localChunks.push(localHeader, fileNameBuf, compressed);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0x0800, 8);
    centralHeader.writeUInt16LE(8, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(compressed.length, 20);
    centralHeader.writeUInt32LE(entry.data.length, 24);
    centralHeader.writeUInt16LE(fileNameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralChunks.push(centralHeader, fileNameBuf);
    offset += localHeader.length + fileNameBuf.length + compressed.length;
  }

  const centralDir = Buffer.concat(centralChunks);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localChunks, centralDir, endRecord]);
}

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.aistudio',
  'tmp',
]);

const EXCLUDED_FILES = new Set(['.env', '.env.local', '.env.production']);

export function collectProjectFiles(rootDir: string): ZipEntryInput[] {
  const resolvedRoot = path.resolve(rootDir);
  const entries: ZipEntryInput[] = [];

  function walk(currentDir: string): void {
    const items = fs.readdirSync(currentDir, { withFileTypes: true });
    for (const item of items) {
      const fullPath = path.resolve(currentDir, item.name);
      if (!fullPath.startsWith(resolvedRoot + path.sep)) continue;
      if (item.isDirectory()) {
        if (!EXCLUDED_DIRS.has(item.name)) {
          walk(fullPath);
        }
      } else if (item.isFile()) {
        if (EXCLUDED_FILES.has(item.name) || item.name.endsWith('.tmp')) continue;
        const relPath = path.relative(resolvedRoot, fullPath);
        entries.push({
          name: `mihas-website/${relPath}`,
          data: fs.readFileSync(fullPath),
        });
      }
    }
  }

  walk(resolvedRoot);

  const startBat = `@echo off
echo Installing MIHAS dependencies (first time only)...
if not exist node_modules call npm install
echo Starting MIHAS Website on http://localhost:3000 ...
start http://localhost:3000
call npm start
pause
`;
  const startSh = `#!/usr/bin/env bash
set -e
if [ ! -d "node_modules" ]; then
  echo "Installing MIHAS dependencies..."
  npm install
fi
echo "Starting MIHAS Website on http://localhost:3000 ..."
npm start
`;
  entries.push(
    { name: 'mihas-website/START-WEBSITE.bat', data: Buffer.from(startBat, 'utf8') },
    { name: 'mihas-website/start-website.sh', data: Buffer.from(startSh, 'utf8') }
  );

  return entries;
}

const ADMIN_PANEL_FILES = [
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'index.html',
  'public/MIHAS-Admin-Panel.html',
  '.env.example',
  'metadata.json',
  'server.ts',
  'server/auth.ts',
  'server/db.ts',
  'server/seed.ts',
  'server/zipBuilder.ts',
  'src/index.css',
  'src/main.tsx',
  'src/types/mihas.ts',
  'src/data/bdLocations.ts',
  'src/context/StoreContext.tsx',
  'src/components/MihasLogo.tsx',
  'src/pages/admin/AdminAuthGate.tsx',
  'src/pages/admin/AdminDashboard.tsx',
  'src/pages/admin/AdminOverviewAndOrders.tsx',
  'src/pages/admin/AdminProductsAndInventory.tsx',
  'src/pages/admin/AdminAccountingAndOperations.tsx',
  'src/pages/admin/AdminWebsiteEditorAndDownload.tsx',
];

export function collectAdminPanelFiles(rootDir: string): ZipEntryInput[] {
  const resolvedRoot = path.resolve(rootDir);
  const entries: ZipEntryInput[] = [];

  for (const rel of ADMIN_PANEL_FILES) {
    const fullPath = path.resolve(resolvedRoot, rel);
    if (!fullPath.startsWith(resolvedRoot + path.sep)) continue;
    if (EXCLUDED_FILES.has(path.basename(fullPath))) continue;
    if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile()) {
      entries.push({
        name: `mihas-admin-panel/${rel}`,
        data: fs.readFileSync(fullPath),
      });
    }
  }

  // Include visual brand assets used inside Admin invoices, previews & branding
  const assetsDir = path.resolve(resolvedRoot, 'src/assets');
  if (fs.existsSync(assetsDir) && assetsDir.startsWith(resolvedRoot + path.sep)) {
    const walkAssets = (dir: string): void => {
      for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.resolve(dir, item.name);
        if (!full.startsWith(assetsDir + path.sep)) continue;
        if (item.isDirectory()) {
          walkAssets(full);
        } else if (item.isFile()) {
          const relPath = path.relative(resolvedRoot, full);
          entries.push({
            name: `mihas-admin-panel/${relPath}`,
            data: fs.readFileSync(full),
          });
        }
      }
    };
    walkAssets(assetsDir);
  }

  // Include a clean standalone Admin-only App.tsx entry
  const adminAppTsx = `import { StoreProvider } from './context/StoreContext.tsx';
import { AdminDashboard } from './pages/admin/AdminDashboard.tsx';

export default function App() {
  return (
    <StoreProvider>
      <AdminDashboard />
    </StoreProvider>
  );
}
`;
  entries.push({
    name: 'mihas-admin-panel/src/App.tsx',
    data: Buffer.from(adminAppTsx, 'utf8'),
  });

  const adminBat = `@echo off
echo Installing MIHAS Admin dependencies (first time only)...
if not exist node_modules call npm install
echo Starting MIHAS Admin Console on http://localhost:3000/admin ...
start http://localhost:3000/admin
call npm start
pause
`;
  entries.push({
    name: 'mihas-admin-panel/START-ADMIN.bat',
    data: Buffer.from(adminBat, 'utf8'),
  });

  // Include a clean Admin-only entry README
  const adminReadme = `# MIHAS Admin Panel Package

This archive contains the standalone MIHAS Operations & Admin Console modules, server API, RBAC security layer, inventory, accounting, CRM, and website CMS editor.

## Quick Start
1. Copy \`.env.example\` to \`.env\` and configure \`SESSION_SECRET\` (and optional \`ADMIN_PASSCODE\`).
2. On Windows, double-click \`START-ADMIN.bat\`, OR run \`npm install\` then \`npm start\`.
3. Open \`http://localhost:3000/admin\` (or \`http://localhost:3000\`) in your browser and claim your Super Admin account on first run.
`;
  entries.push({
    name: 'mihas-admin-panel/README-ADMIN.md',
    data: Buffer.from(adminReadme, 'utf8'),
  });

  return entries;
}

export interface StaticStorefrontSnapshot {
  products: unknown[];
  settings: unknown;
  campaigns: unknown[];
}

let activeStaticBuild: Promise<unknown> | null = null;

export async function collectStaticWebsiteBundle(
  rootDir: string,
  snapshot: StaticStorefrontSnapshot
): Promise<ZipEntryInput[]> {
  const resolvedRoot = path.resolve(rootDir);
  const distDir = path.resolve(resolvedRoot, 'dist');

  if (!activeStaticBuild) {
    activeStaticBuild = viteBuild({
      root: resolvedRoot,
      logLevel: 'silent',
    }).finally(() => {
      activeStaticBuild = null;
    });
  }
  await activeStaticBuild;

  const entries: ZipEntryInput[] = [];
  const addedNames = new Set<string>();

  const pushEntry = (name: string, data: Buffer) => {
    const clean = name.replace(/\\/g, '/').replace(/^\/+/, '');
    if (!clean || addedNames.has(clean)) return;
    addedNames.add(clean);
    entries.push({ name: clean, data });
  };

  if (fs.existsSync(distDir)) {
    const walkDist = (currentDir: string): void => {
      for (const item of fs.readdirSync(currentDir, { withFileTypes: true })) {
        const full = path.resolve(currentDir, item.name);
        if (!full.startsWith(distDir + path.sep)) continue;
        if (item.isDirectory()) {
          walkDist(full);
        } else if (item.isFile()) {
          const rel = path.relative(distDir, full).replace(/\\/g, '/');
          // Keep admin shortcut out of public static storefront bundle
          if (rel === 'MIHAS-Admin-Panel.html') continue;
          pushEntry(rel, fs.readFileSync(full));
        }
      }
    };
    walkDist(distDir);
  }

  // Include custom uploaded brand & product media in uploads/
  const uploadsDir = path.resolve(resolvedRoot, 'uploads');
  if (fs.existsSync(uploadsDir) && uploadsDir.startsWith(resolvedRoot + path.sep)) {
    for (const item of fs.readdirSync(uploadsDir, { withFileTypes: true })) {
      if (!item.isFile()) continue;
      const full = path.resolve(uploadsDir, item.name);
      if (!full.startsWith(uploadsDir + path.sep)) continue;
      pushEntry(`uploads/${item.name}`, fs.readFileSync(full));
    }
  }

  // Embed sanitized public storefront data (no supplier/cost/PII fields)
  pushEntry('storefront-data.json', Buffer.from(JSON.stringify(snapshot, null, 2), 'utf8'));

  // SPA routing rules for Netlify / Cloudflare Pages & Apache / cPanel
  pushEntry('_redirects', Buffer.from('/* /index.html 200\n', 'utf8'));
  pushEntry(
    '.htaccess',
    Buffer.from(
      `Options -MultiViews
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteRule ^ index.html [QSA,L]
`,
      'utf8'
    )
  );

  const readme = `MIHAS — Static Website Hosting Package (HTML, CSS & Assets)
=============================================================

This ZIP contains the compiled MIHAS storefront ready to host on any static hosting provider:
- index.html (compiled HTML entry point)
- assets/ (compiled CSS stylesheets and JavaScript bundles)
- src/assets/ & uploads/ (all brand logos, hero imagery, and product photography)
- storefront-data.json (public catalog, brand CMS settings, and active campaigns)
- _redirects & .htaccess (clean URL routing for Netlify, Cloudflare Pages, Apache & cPanel)

How to Host Anywhere:
1. Extract this ZIP archive.
2. Upload ALL extracted files and folders to your host's root web directory:
   - cPanel / Shared Hosting: Upload inside \`public_html/\`
   - Netlify: Drag and drop the extracted folder onto app.netlify.com/drop
   - Vercel / Cloudflare Pages / GitHub Pages: Upload or deploy the extracted folder directly.
3. No Node.js installation or build step is required for static storefront hosting.
`;
  pushEntry('README-HOSTING.txt', Buffer.from(readme, 'utf8'));

  return entries;
}



