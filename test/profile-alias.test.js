'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { prepareProfiles, profileIndices, removeProfile, addProfile, readProfileAlias, writeProfileAlias } = require('../src/profiles');

function createProfiles(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-gauge-alias-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  prepareProfiles(root);
  return root;
}

test('stores and updates each profile alias independently across a restart', t => {
  const root = createProfiles(t);
  assert.equal(readProfileAlias(root, 0), '');
  assert.equal(writeProfileAlias(root, 0, '  개인\t계정\n '), '개인 계정');
  assert.equal(writeProfileAlias(root, 1, '회사'), '회사');
  assert.equal(writeProfileAlias(root, 0, '개인'), '개인');

  const profilesModule = require.resolve('../src/profiles');
  const result = execFileSync(process.execPath, ['-e', `
    const { prepareProfiles, readProfileAlias } = require(process.argv[1]);
    const root = process.argv[2];
    prepareProfiles(root);
    process.stdout.write(JSON.stringify([0, 1, 2].map(index => readProfileAlias(root, index))));
  `, profilesModule, root], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(result), ['개인', '회사', '']);
});

test('clears an alias with empty input or removal of its profile', t => {
  const root = createProfiles(t);
  writeProfileAlias(root, 0, '개인');
  assert.equal(writeProfileAlias(root, 0, ' \n '), '');
  assert.equal(readProfileAlias(root, 0), '');
  assert.equal(writeProfileAlias(root, 0, ''), '');

  writeProfileAlias(root, 2, '이전 계정');
  removeProfile(root, 2);
  assert.equal(addProfile(root), 2);
  assert.equal(readProfileAlias(root, 2), '');
});

test('rejects invalid alias values and profile IDs without changing saved aliases', t => {
  const root = createProfiles(t);
  writeProfileAlias(root, 0, '개인');
  assert.throws(() => writeProfileAlias(root, 0, null), /별명은 문자열이어야 해/);
  assert.throws(() => writeProfileAlias(root, 3, '다른 계정'), /잘못된 계정 번호/);
  assert.throws(() => writeProfileAlias(root, -1, '다른 계정'), /잘못된 계정 번호/);
  assert.equal(readProfileAlias(root, 0), '개인');
  assert.equal(readProfileAlias(root, -1), '');
  assert.deepEqual(profileIndices(root), [0, 1, 2]);
});
