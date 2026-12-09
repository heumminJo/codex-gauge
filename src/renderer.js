'use strict';

const root = document.getElementById('accounts');
const count = document.getElementById('account-count');
const launchCheckbox = document.getElementById('launch-at-login');
const launchHint = document.getElementById('launch-hint');
const displayMissingQuota = window.missingQuotaLabel;
const aliasDialog = document.getElementById('alias-dialog');
const aliasAccount = document.getElementById('alias-account');
const aliasInput = document.getElementById('alias-input');
const aliasError = document.getElementById('alias-error');
const aliasCancel = document.getElementById('alias-cancel');
const aliasSave = document.getElementById('alias-save');
let aliasIndex;

function editAlias(account, accountName) {
  aliasIndex = account.index;
  aliasAccount.textContent = accountName;
  aliasInput.value = account.alias || '';
  aliasError.hidden = true;
  aliasDialog.showModal();
  aliasInput.select();
}

function formatReset(value) {
  if (!value) return '초기화 시각 없음';
  return `${new Intl.DateTimeFormat('ko-KR', { month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(value))} 초기화`;
}

function makeMetric(label, data, missingLabel) {
  const metric = document.createElement('div');
  const head = document.createElement('div');
  head.className = 'metric-head';
  const name = document.createElement('span');
  name.textContent = label;
  const percent = document.createElement('strong');
  percent.textContent = data ? `${data.remainingPercent}%` : missingLabel;
  head.append(name, percent);
  const track = document.createElement('div');
  track.className = 'track';
  const fill = document.createElement('span');
  fill.className = `fill${data && data.remainingPercent <= 10 ? ' empty' : data && data.remainingPercent <= 30 ? ' low' : ''}`;
  fill.style.width = `${data?.remainingPercent ?? 0}%`;
  track.append(fill);
  const reset = document.createElement('div');
  reset.className = 'reset';
  reset.textContent = data ? formatReset(data.resetsAt) : '초기화 시각 없음';
  metric.append(head, track, reset);
  return metric;
}

function renderAccount(account, removable) {
  const card = document.createElement('section');
  card.className = 'account';
  const head = document.createElement('div');
  head.className = 'account-head';
  const accountName = account.email || `계정 ${account.displayIndex}`;
  const identity = document.createElement('div');
  identity.className = 'account-identity';
  const name = document.createElement('div');
  name.className = 'account-name';
  name.textContent = account.alias || accountName;
  name.title = name.textContent;
  identity.append(name);
  if (account.alias) {
    const email = document.createElement('div');
    email.className = 'account-email';
    email.textContent = accountName;
    email.title = accountName;
    identity.append(email);
  }
  const plan = document.createElement('span');
  plan.className = 'plan';
  plan.textContent = account.plan || '';
  const headActions = document.createElement('div');
  headActions.className = 'head-actions';
  if (account.current) {
    const badge = document.createElement('span');
    badge.className = 'current-badge';
    badge.textContent = '현재';
    headActions.append(badge);
  }
  headActions.append(plan);
  const aliasButton = document.createElement('button');
  aliasButton.type = 'button';
  aliasButton.className = 'edit-alias';
  aliasButton.textContent = '별명';
  aliasButton.setAttribute('aria-label', `${accountName} 별명 편집`);
  aliasButton.addEventListener('click', () => editAlias(account, accountName));
  headActions.append(aliasButton);
  if (removable) {
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'remove-account';
    remove.textContent = '×';
    remove.setAttribute('aria-label', `${accountName} 제거`);
    remove.addEventListener('click', () => window.codexUsage.removeAccount(account.index).catch(console.error));
    headActions.append(remove);
  }
  head.append(identity, headActions);
  card.append(head);

  if (account.connected) {
    const metrics = document.createElement('div');
    metrics.className = 'metrics';
    metrics.append(
      makeMetric('5시간', account.fiveHour, displayMissingQuota(account.plan, 'fiveHour')),
      makeMetric('주간', account.weekly, displayMissingQuota(account.plan, 'weekly'))
    );
    card.append(metrics);
    const resetCredits = window.resetCreditsLabel(account.resetCreditCount);
    if (resetCredits) {
      const count = document.createElement('div');
      count.className = 'reset-credits';
      count.textContent = resetCredits;
      card.append(count);
    }
  } else {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    const message = document.createElement('div');
    if (account.status === 'pending') {
      message.textContent = '브라우저에서 로그인을 완료해줘';
    } else {
      message.textContent = account.status === 'loading' ? '조회 중…' : account.error || '로그인 필요';
      if (account.error) message.className = 'error';
    }
    empty.append(message);
    const actions = document.createElement('div');
    actions.className = 'actions';
    if (account.status === 'pending') {
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = '취소';
      cancel.addEventListener('click', () => window.codexUsage.cancelLogin(account.index).catch(console.error));
      actions.append(cancel);
    }
    if (account.status !== 'loading') {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = account.status === 'pending' ? '다시 시도' : '로그인';
      button.addEventListener('click', () => window.codexUsage.login(account.index).catch(console.error));
      actions.append(button);
    }
    empty.append(actions);
    card.append(empty);
  }
  return card;
}

aliasCancel.addEventListener('click', () => aliasDialog.close());
aliasDialog.addEventListener('cancel', event => {
  if (aliasSave.disabled) event.preventDefault();
});
document.getElementById('alias-form').addEventListener('submit', async event => {
  event.preventDefault();
  aliasSave.disabled = true;
  aliasCancel.disabled = true;
  aliasError.hidden = true;
  try {
    await window.codexUsage.setAlias(aliasIndex, aliasInput.value);
    aliasDialog.close();
  } catch {
    aliasError.textContent = '별명을 저장하지 못했어. 다시 시도해줘.';
    aliasError.hidden = false;
  } finally {
    aliasSave.disabled = false;
    aliasCancel.disabled = false;
  }
});

function render(accounts) {
  root.replaceChildren(...accounts.map(account => renderAccount(account, accounts.length > 1)));
  count.textContent = `계정 ${accounts.length}개`;
}

document.getElementById('refresh-all').addEventListener('click', () => {
  window.codexUsage.refresh(null).catch(console.error);
});
window.codexUsage.onAccounts(render);
window.codexUsage.getAccounts().then(render);

document.getElementById('add-account').addEventListener('click', () => {
  window.codexUsage.addAccount().catch(console.error);
});

window.codexUsage.getLaunchAtLogin().then(state => {
  launchCheckbox.disabled = !state.supported;
  launchCheckbox.checked = state.enabled;
  launchHint.textContent = state.supported ? '' : '배포용 macOS 앱에서 사용할 수 있어';
});
launchCheckbox.addEventListener('change', () => {
  window.codexUsage.setLaunchAtLogin(launchCheckbox.checked).then(state => {
    launchCheckbox.checked = state.enabled;
  }).catch(error => {
    launchCheckbox.checked = !launchCheckbox.checked;
    launchHint.textContent = error.message;
  });
});
