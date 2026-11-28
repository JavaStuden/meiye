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
const totalBytes = files.reduce((total, file) => total + fs.statSync(file).size, 0);
assert(totalBytes < 200 * 1024, `total packaged media should stay below 200KB: ${totalBytes}`);
console.log(`PASS: ${files.length} local media assets, ${totalBytes} bytes total, within 200KB`);
