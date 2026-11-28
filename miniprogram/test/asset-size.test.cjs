const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const allowed = /\.(png|jpe?g|gif|mp3|wav|aac|m4a)$/i;
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(file);
    else if (allowed.test(entry.name)) files.push(file);
  }
}
walk(root);
const oversized = files.filter(file => fs.statSync(file).size > 200 * 1024);
assert.deepEqual(oversized, [], `assets over 200KB: ${oversized.join(', ')}`);
console.log(`PASS: ${files.length} image/audio assets are within 200KB`);
