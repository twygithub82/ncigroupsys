// make-font.js
const fs = require('fs');
const path = require('path');

const input = path.join(__dirname, 'NotoSansKR-Bold.ttf');
const output = path.join(__dirname, 'NotoSansKR-Bold.js');

if (!fs.existsSync(input)) {
  console.error('TTF not found:', input);
  console.error('Files in folder:', fs.readdirSync(__dirname));
  process.exit(1);
}

const b64 = fs.readFileSync(input).toString('base64');
fs.writeFileSync(output, `window.FontNotoSansKRBold = "${b64}";`);
console.log('Created', output, 'length:', b64.length);