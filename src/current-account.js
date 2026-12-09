'use strict';

const fs = require('node:fs');

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function readStoredAccount(authPath) {
  try {
    const { auth_mode: mode, tokens } = JSON.parse(fs.readFileSync(authPath, 'utf8'));
    if (mode !== undefined && !['chatgpt', 'chatgptAuthTokens', 'chatgpt_auth_tokens'].includes(mode)) return null;
    const token = tokens?.id_token?.split('.');
    if (token?.length !== 3) return null;

    const claims = JSON.parse(Buffer.from(token[1], 'base64url').toString('utf8'));
    const email = normalizeEmail(claims.email);
    if (!email) return null;
    return { email, subject: claims.sub, accountId: tokens.account_id };
  } catch {
    return null;
  }
}

function findCurrentAccount(accounts, localAccount, readProfile) {
  if (!localAccount?.email) return null;
  const candidates = [];
  for (const account of accounts) {
    const email = normalizeEmail(account.email);
    if (email ? email !== localAccount.email : !['loading', 'error'].includes(account.status)) continue;
    const profile = readProfile(account.index);
    if ((profile?.email || email) !== localAccount.email) continue;
    if (profile) {
      if (profile.subject && localAccount.subject && profile.subject !== localAccount.subject) continue;
      if (profile.accountId && localAccount.accountId) {
        if (profile.accountId === localAccount.accountId) return account;
        continue;
      }
    }
    candidates.push(account);
  }
  return candidates.length === 1 ? candidates[0] : null;
}

function presentAccounts(accounts, localAccount, readProfile = () => null) {
  const current = findCurrentAccount(accounts, localAccount, readProfile);
  return accounts
    .map(account => account === current
      ? { ...account, email: account.email || localAccount.email, current: true }
      : { ...account, current: false })
    .sort((a, b) => Number(b.current) - Number(a.current));
}

function weeklyTrayTitle(account) {
  const remaining = account?.weekly?.remainingPercent;
  return account?.current && account.connected && Number.isFinite(remaining) ? `${remaining}%` : '';
}

module.exports = { readStoredAccount, presentAccounts, weeklyTrayTitle };
