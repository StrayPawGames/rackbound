// Read the release from Git even on case-insensitive filesystems.
const { execFileSync } = require('node:child_process');
const http = require('node:http');
const blob = '0fe4358bd71eef90f541392cfc87b6ad4b69c9e8';
const html = execFileSync('git', ['cat-file', 'blob', blob]);
http.createServer((req, res) => {
  if (req.url !== '/index.html') return res.writeHead(404).end();
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}).listen(4173, '127.0.0.1');
