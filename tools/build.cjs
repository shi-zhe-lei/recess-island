'use strict';
// No package installation or server needed. Use the same source and policy in
// the single-file download and the working tree, including in file:// mode.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { Script } = require('node:vm');
const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
const art = {};
for (const file of fs.readdirSync(path.join(root, 'art')).sort()) {
  if (!/^[a-z]+\.svg$/.test(file)) throw new Error('Unexpected art entry ' + file);
  const svg = read('art/' + file);
  if (/<script|<foreignObject|(?:href|src)\s*=\s*["'](?!#)/i.test(svg)) throw new Error('Non-local artwork ' + file);
  art[path.basename(file, '.svg')] = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
}
const scripts = ['window.IslandArt = ' + JSON.stringify(art) + ';'];
let html = read('index.html')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g, (_, file) => '<style>\n' + read(file) + '</style>')
  .replace('art/island.svg', art.island)
  .replace(/[ \t]*<script src="([^"]+)"><\/script>\n/g, (_, file) => {
    const js = read(file);
    new Script(js, { filename: file });
    scripts.push(js);
    return '';
  });
const script = scripts.join('\n');
if (/<\/script/i.test(script)) throw new Error('Embedded script contains an HTML end tag');
const digest = createHash('sha256').update(script).digest('base64');
html = html.replace("script-src 'self'", "script-src 'sha256-" + digest + "'")
  .replace('</body>', () => '  <script>' + script + '</script>\n</body>');
if (!html.includes("connect-src 'none'") || /<script src=|<link rel="stylesheet"|<link[^>]+href="(?!data:)/.test(html)) {
  throw new Error('Incomplete standalone document');
}
const dist = path.join(root, 'dist');
fs.mkdirSync(dist, { recursive: true });
const file = path.join(dist, 'Recess-Island.html');
fs.writeFileSync(file, html);
console.log(`Recess-Island.html · ${Buffer.byteLength(html)} bytes · ${Object.keys(art).length} SVGs · ${scripts.length - 1} scripts`);
