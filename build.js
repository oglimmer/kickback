const {readFileSync, writeFileSync} = require('node:fs');
const {join} = require('node:path');

const source = name => readFileSync(join(__dirname,'game',name),'utf8');
const html = source('index.html')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>\n' + source('style.css') + '</style>')
  .replace(/  <script defer src="[^"]+"><\/script>\n/g, '')
  .replace('</body>', () => ['physics.js','art.js','game.js'].map(file =>
    '<script>\n' + source(file) + '</script>\n'
  ).join('') + '</body>');

writeFileSync(join(__dirname,'Kickback.html'),html);
