const { execFileSync } = require('node:child_process');
const { readdirSync } = require('node:fs');

// Include directory prefixes so Foo/a and foo/b also fail.
function checkPaths(paths) {
  const seen = new Map();
  for (const file of paths) {
    let path = '';
    for (const part of file.split('/')) {
      path = path ? path + '/' + part : part;
      const key = path.normalize('NFC').toLowerCase();
      const previous = seen.get(key);
      if (previous && previous !== path) {
        throw Error('Case-insensitive path collision: ' + previous + ' and ' + path);
      }
      seen.set(key, path);
    }
  }
}

if (require.main === module) {
  const paths = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
    { encoding: 'utf8' }).split('\0').filter(Boolean);
  checkPaths(paths);
  if (!paths.includes('index.html') || !readdirSync('.').includes('index.html')) {
    throw Error('Expected the exact lowercase entry point index.html');
  }
  console.log('Repository paths passed the case-collision check.');
}

module.exports = { checkPaths };
