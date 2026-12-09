'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { trayBadgeLabel, fitTrayLabel } = require('../src/tray-badge');

test('uses the alias first and otherwise starts with the email before the domain', () => {
  const account = { email: 'alpha@example.test', alias: 'Work' };
  assert.equal(trayBadgeLabel(account), 'Work');
  assert.equal(trayBadgeLabel({ ...account, alias: '' }), 'alpha');
  assert.equal(trayBadgeLabel(null), '');
});

test('shows as many initial characters as fit above the percentage', () => {
  const widths = { W: 8, i: 2, d: 4, e: 4 };
  const measure = text => [...text].reduce((width, char) => width + widths[char], 0);
  assert.equal(fitTrayLabel('Wide', 10, measure), 'Wi');
  assert.equal(fitTrayLabel('Wide', 7, measure), '');
  assert.equal(fitTrayLabel('Wide', 18, measure), 'Wide');
});

test('never splits a combined character to gain space', () => {
  const label = 'A👩‍💻B';
  const measure = text => [...text].length * 4;
  assert.equal(fitTrayLabel(label, 12, measure), 'A');
  assert.equal(fitTrayLabel(label, 16, measure), 'A👩‍💻');
});
