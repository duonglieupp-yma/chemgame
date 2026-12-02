/**
 * Chem Survival Academy — Pure Account Registration & Login Logic
 *
 * Pure ES module (no DOM / window references) so it can be unit-tested cleanly.
 */

export function hashPassword(password) {
  const str = String(password || '');
  let hash = 2166136261;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16);
}

export function validateCredentials(nickname, password) {
  const cleanName = String(nickname || '').trim();
  const cleanPass = String(password || '');

  if (cleanName.length < 2) {
    return { ok: false, errorVi: 'Nickname phải có ít nhất 2 ký tự.' };
  }
  if (cleanName.length > 24) {
    return { ok: false, errorVi: 'Nickname tối đa 24 ký tự.' };
  }
  if (cleanPass.length < 4) {
    return { ok: false, errorVi: 'Mật khẩu phải có ít nhất 4 ký tự.' };
  }
  return { ok: true, nickname: cleanName, errorVi: '' };
}

export function createDefaultProgress() {
  return {
    level: 1,
    score: 0,
    coins: 0,
    characterName: '',
    gender: 'male',
    tutorialDone: false,
    unlockedReactions: [],
    openedChests: [],
    inventory: {},
    homeStorage: {},
  };
}

export function registerAccount(accountsMap, nickname, password) {
  const check = validateCredentials(nickname, password);
  if (!check.ok) {
    return { ok: false, errorVi: check.errorVi };
  }

  const key = check.nickname.toLowerCase();
  if (accountsMap[key]) {
    return { ok: false, errorVi: 'Nickname này đã tồn tại. Hãy chọn Đăng nhập!' };
  }

  const account = {
    nickname: check.nickname,
    passwordHash: hashPassword(password),
    createdAt: Date.now(),
    progress: createDefaultProgress(),
  };

  accountsMap[key] = account;
  return { ok: true, account, errorVi: '' };
}

export function loginAccount(accountsMap, nickname, password) {
  const check = validateCredentials(nickname, password);
  if (!check.ok) {
    return { ok: false, errorVi: check.errorVi };
  }

  const key = check.nickname.toLowerCase();
  const account = accountsMap[key];
  if (!account) {
    return { ok: false, errorVi: 'Tài khoản chưa tồn tại. Hãy chuyển sang Đăng ký!' };
  }
  if (account.passwordHash !== hashPassword(password)) {
    return { ok: false, errorVi: 'Mật khẩu chưa đúng. Vui lòng thử lại!' };
  }

  return { ok: true, account, errorVi: '' };
}
