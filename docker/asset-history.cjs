const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const HASHED_ASSET_PATH = /^\/assets\/.*-[\w-]{8}\.[^/]+$/;
const SNAPSHOT_NAME = /^[a-f0-9]{64}$/;
const PREVIOUS_BUILDS_TO_KEEP = 4;

function prepareAssetHistory(root, historyDirectory) {
  fs.mkdirSync(historyDirectory, { recursive: true });
  const history = fs.realpathSync(historyDirectory);
  const build = createHash('sha256')
    .update(fs.readFileSync(path.join(root, 'index.html')))
    .digest('hex');
  const snapshot = path.join(history, build);

  if (!fs.existsSync(snapshot)) {
    const pending = fs.mkdtempSync(path.join(history, '.pending-'));
    const assets = path.join(root, 'assets');
    try {
      fs.cpSync(assets, path.join(pending, 'assets'), {
        recursive: true,
        filter(source) {
          const stat = fs.lstatSync(source);
          const url = '/assets/' + path.relative(assets, source).split(path.sep).join('/');
          return stat.isDirectory() || (stat.isFile() && HASHED_ASSET_PATH.test(url));
        },
      });
      try {
        fs.renameSync(pending, snapshot);
      } catch (error) {
        if (!['EEXIST', 'ENOTEMPTY'].includes(error.code)) throw error;
      }
    } finally {
      fs.rmSync(pending, { recursive: true, force: true });
    }
  }

  const now = new Date();
  fs.utimesSync(snapshot, now, now);
  const previous = fs
    .readdirSync(history, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && SNAPSHOT_NAME.test(entry.name) && entry.name !== build)
    .map((entry) => {
      const directory = path.join(history, entry.name);
      return { directory, mtime: fs.statSync(directory, { throwIfNoEntry: false })?.mtimeMs };
    })
    .filter(({ mtime }) => mtime !== undefined)
    .sort((a, b) => b.mtime - a.mtime);

  for (const { directory, mtime } of previous.slice(PREVIOUS_BUILDS_TO_KEEP)) {
    if (fs.statSync(directory, { throwIfNoEntry: false })?.mtimeMs === mtime) {
      fs.rmSync(directory, { recursive: true, force: true });
    }
  }
  return previous.slice(0, PREVIOUS_BUILDS_TO_KEEP).map(({ directory }) => directory);
}

module.exports = { HASHED_ASSET_PATH, prepareAssetHistory };
