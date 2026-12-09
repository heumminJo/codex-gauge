'use strict';

const fs = require('node:fs');
const path = require('node:path');

const ALIAS_FILE = 'gauge-alias.txt';

function profilePath(root, index) {
  return path.join(root, `account-${index + 1}`);
}

function profileIndices(root) {
  if (!fs.existsSync(root)) return [];
  return fs.readdirSync(root, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && /^account-[1-9]\d*$/.test(entry.name))
    .map(entry => Number(entry.name.slice('account-'.length)) - 1)
    .filter(Number.isSafeInteger)
    .sort((a, b) => a - b);
}

function profileCount(root) {
  return profileIndices(root).length || 3;
}

function prepareProfiles(root) {
  fs.mkdirSync(root, { recursive: true, mode: 0o700 });
  if (profileIndices(root).length === 0) {
    for (let index = 0; index < 3; index++) {
      fs.mkdirSync(profilePath(root, index), { mode: 0o700 });
    }
  }
  return profileIndices(root).length;
}

function addProfile(root) {
  const index = Math.max(-1, ...profileIndices(root)) + 1;
  fs.mkdirSync(profilePath(root, index), { mode: 0o700 });
  return index;
}

function removeProfile(root, index) {
  if (!Number.isSafeInteger(index) || index < 0 || !profileIndices(root).includes(index)) {
    throw new Error('잘못된 계정 번호');
  }
  fs.rmSync(profilePath(root, index), { recursive: true });
}

function normalizeAlias(value) {
  return value.trim().replace(/\s+/g, ' ');
}

function readProfileAlias(root, index) {
  if (!Number.isSafeInteger(index) || index < 0) return '';
  try {
    return normalizeAlias(fs.readFileSync(path.join(profilePath(root, index), ALIAS_FILE), 'utf8'));
  } catch {
    return '';
  }
}

function writeProfileAlias(root, index, value) {
  if (!Number.isSafeInteger(index) || index < 0 || !profileIndices(root).includes(index)) {
    throw new Error('잘못된 계정 번호');
  }
  if (typeof value !== 'string') throw new Error('별명은 문자열이어야 해');

  const alias = normalizeAlias(value);
  const directory = profilePath(root, index);
  const filename = path.join(directory, ALIAS_FILE);
  if (!alias) {
    fs.rmSync(filename, { force: true });
    return '';
  }

  const temporaryDirectory = fs.mkdtempSync(path.join(directory, '.gauge-alias-'));
  try {
    const temporary = path.join(temporaryDirectory, ALIAS_FILE);
    fs.writeFileSync(temporary, alias, { mode: 0o600 });
    fs.renameSync(temporary, filename);
  } finally {
    fs.rmSync(temporaryDirectory, { recursive: true, force: true });
  }
  return alias;
}

module.exports = {
  profilePath, profileIndices, profileCount, prepareProfiles, addProfile, removeProfile,
  readProfileAlias, writeProfileAlias
};
