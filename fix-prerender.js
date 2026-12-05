const fs = require('fs');
const content = fs.readFileSync('.next/prerender-manifest.js', 'utf8');
const match = content.match(/self\.__PRERENDER_MANIFEST="([\s\S]*)"/);
if (match) {
  let jsonStr = match[1];
  jsonStr = jsonStr.replace(/\\\\/g, '\\').replace(/\\"/g, '"');
  const parsed = JSON.parse(jsonStr);
  fs.writeFileSync('.next/prerender-manifest.json', JSON.stringify(parsed));
  console.log('Created prerender-manifest.json');
  console.log(JSON.stringify(parsed, null, 2));
} else {
  console.log('No match found');
}