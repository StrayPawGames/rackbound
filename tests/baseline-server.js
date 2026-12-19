const { execFileSync } = require('node:child_process');
const { readFileSync } = require('node:fs');
const http = require('node:http');

const mode = process.env.RACKBOUND_MODE ?? 'development';
if (!['development', 'reference'].includes(mode)) {
  throw Error('RACKBOUND_MODE must be development or reference');
}
const blob = '0fe4358bd71eef90f541392cfc87b6ad4b69c9e8';
const reference = mode === 'reference'
  ? execFileSync('git', ['--no-replace-objects', 'cat-file', 'blob', blob])
  : null;
console.log('Rackbound ' + mode + ' source: ' + (reference ? blob : 'working-tree index.html'));
http.createServer((req, res) => {
  if (req.url !== '/index.html') return res.writeHead(404).end();
  const html = reference ?? readFileSync('index.html');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}).listen(4173, '127.0.0.1');
