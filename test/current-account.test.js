'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { readStoredAccount, presentAccounts, weeklyTrayTitle } = require('../src/current-account');
const { accountMenuLines } = require('../src/menu-label');

test('reads the local account from the current auth file and handles logout', t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'gauge-current-account-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const authPath = path.join(directory, 'auth.json');
  const payload = Buffer.from(JSON.stringify({ email: ' Me@Example.test ', sub: 'user-1' })).toString('base64url');
  const tokens = { id_token: `header.${payload}.signature`, account_id: 'workspace-1' };

  assert.equal(readStoredAccount(authPath), null);
  fs.writeFileSync(authPath, JSON.stringify({ auth_mode: 'chatgpt', tokens }));
  assert.deepEqual(readStoredAccount(authPath), {
    email: 'me@example.test', subject: 'user-1', accountId: 'workspace-1'
  });
  fs.writeFileSync(authPath, JSON.stringify({ auth_mode: 'apikey', tokens }));
  assert.equal(readStoredAccount(authPath), null);
  fs.writeFileSync(authPath, JSON.stringify({ tokens: { id_token: 'malformed' } }));
  assert.equal(readStoredAccount(authPath), null);
});

test('moves the local account first without changing slot IDs or the other rows', () => {
  const accounts = [
    { index: 0, displayIndex: 1, email: 'other@example.test', connected: true, weekly: { remainingPercent: 100 } },
    { index: 3, displayIndex: 2, status: 'disconnected' },
    { index: 7, displayIndex: 3, email: 'Me@Example.test', connected: true, weekly: { remainingPercent: 0 } }
  ];
  const rows = presentAccounts(accounts, { email: 'me@example.test' });

  assert.deepEqual(rows.map(account => [account.index, account.displayIndex, account.current]), [
    [7, 3, true], [0, 1, false], [3, 2, false]
  ]);
  assert.deepEqual(accounts.map(account => account.index), [0, 3, 7]);
  assert.equal(accountMenuLines(rows[0])[0], 'Me@Example.test  [현재]');
  assert.equal(accountMenuLines(rows[1])[0], 'other@example.test');
  assert.equal(weeklyTrayTitle(rows[0]), '0%');

  const switched = presentAccounts(accounts, { email: 'other@example.test' });
  assert.equal(switched[0].index, 0);
  assert.equal(weeklyTrayTitle(switched[0]), '100%');
});

test('uses workspace identity to distinguish profiles with the same email', () => {
  const email = 'me@example.test';
  const accounts = [{ index: 0, email }, { index: 3, email }];
  const localAccount = { email, subject: 'user-1', accountId: 'workspace-2' };
  const stored = new Map([
    [0, { email, subject: 'user-1', accountId: 'workspace-1' }],
    [3, localAccount]
  ]);

  assert.equal(presentAccounts(accounts, localAccount, index => stored.get(index))[0].index, 3);
  assert.equal(presentAccounts(accounts, localAccount)[0].current, false);
  assert.equal(presentAccounts([accounts[0]], localAccount, index => stored.get(index))[0].current, false);
});

test('uses the default tray icon when the current weekly quota cannot be shown', () => {
  const accounts = [
    { index: 0, email: 'other@example.test', connected: true, weekly: { remainingPercent: 100 } },
    { index: 1, email: 'me@example.test', connected: true, weekly: null }
  ];
  assert.equal(weeklyTrayTitle(presentAccounts(accounts, null)[0]), '');
  const [current] = presentAccounts(accounts, { email: 'me@example.test' });
  assert.equal(current.current, true);
  assert.equal(weeklyTrayTitle(current), '');
  assert.equal(weeklyTrayTitle({ ...current, connected: false, weekly: { remainingPercent: 74 } }), '');
});

test('keeps the current profile first when its initial quota read fails', () => {
  const localAccount = { email: 'me@example.test', accountId: 'workspace-1' };
  const accounts = [
    { index: 0, email: 'other@example.test', connected: true, weekly: { remainingPercent: 100 } },
    { index: 1, status: 'error' }
  ];
  const readProfile = index => index === 1 ? localAccount : null;
  const [current] = presentAccounts(accounts, localAccount, readProfile);

  assert.equal(current.index, 1);
  assert.equal(accountMenuLines(current)[0], 'me@example.test  [현재]');
  assert.equal(weeklyTrayTitle(current), '');
});
