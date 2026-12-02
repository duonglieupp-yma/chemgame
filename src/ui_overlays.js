/**
 * Chem Survival Academy — HTML Overlays (Home, Auth, AI Tutor, Global Leaderboard)
 */

import { registerAccount, loginAccount } from './auth.js';
import { getLevelMeta, getLevelProgress } from './progression.js';
import { CHEMICALS } from './chemistry.js';
import { LIBRARY_BOOK_PAGES } from './library.js';

const ACCOUNTS_STORAGE_KEY = 'csa_accounts_v1';
const LAST_USER_KEY = 'csa_last_user_v1';
const AUTO_USER_KEY = 'csa_auto_user_v1';

let memoryAccounts = {};
let memoryLastUser = '';
let memoryAutoUser = '';

export async function hydrateCloudAccounts() {
  try {
    const res = await lib.getUserGameState?.();
    const st = res?.state;
    if (st && typeof st === 'object') {
      if (st.accounts && typeof st.accounts === 'object') {
        memoryAccounts = { ...st.accounts, ...loadAccounts() };
        saveAccounts(memoryAccounts);
      }
      if (st.lastUser && !loadLastUser()) {
        saveLastUser(st.lastUser);
      }
      if (st.autoUser && !loadAutoUser()) {
        saveAutoUser(st.autoUser);
      }
    }
  } catch {
    // ignore
  }
}

export function pushCloudSnapshot(activeNickname, progress) {
  const accounts = loadAccounts();
  lib.saveUserGameState?.({
    nickname: activeNickname || loadLastUser(),
    progress,
    lastUser: loadLastUser(),
    autoUser: loadAutoUser(),
    accounts,
  }).catch(() => {});
}

export function saveAutoUser(nickname) {
  memoryAutoUser = nickname || '';
  try {
    if (nickname) window.localStorage.setItem(AUTO_USER_KEY, nickname);
    else window.localStorage.removeItem(AUTO_USER_KEY);
  } catch {
    // ignore
  }
}

export function loadAutoUser() {
  try {
    const v = window.localStorage.getItem(AUTO_USER_KEY);
    if (v !== null) memoryAutoUser = v;
  } catch {
    // ignore
  }
  return memoryAutoUser;
}

export function getSavedAccount(nickname) {
  if (!nickname) return null;
  const accounts = loadAccounts();
  return accounts[nickname.toLowerCase()] || null;
}

function loadAccounts() {
  try {
    const raw = window.localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (raw) memoryAccounts = JSON.parse(raw);
  } catch {
    // fallback
  }
  return memoryAccounts;
}

function saveAccounts(accounts) {
  memoryAccounts = accounts;
  try {
    window.localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // fallback
  }
}

function saveLastUser(nickname) {
  if (nickname) memoryLastUser = nickname;
  try {
    if (nickname) window.localStorage.setItem(LAST_USER_KEY, nickname);
  } catch {
    // ignore
  }
}

function loadLastUser() {
  try {
    const v = window.localStorage.getItem(LAST_USER_KEY);
    if (v) memoryLastUser = v;
  } catch {
    // ignore
  }
  return memoryLastUser;
}

export function saveAccountProgress(nickname, progress) {
  if (!nickname) return;
  const accounts = loadAccounts();
  const key = nickname.toLowerCase();
  if (accounts[key]) {
    accounts[key].progress = progress;
    saveAccounts(accounts);
  }
}

export function setupHomeOverlay({ onPlay, onPlay2P }) {
  const screen = document.getElementById('home-screen');
  const playBtn = document.getElementById('home-play-btn');
  const twoPBtn = document.getElementById('home-2p-btn');

  playBtn.onclick = () => {
    screen.classList.remove('active');
    lib.haptics.play('tap');
    onPlay();
  };

  twoPBtn.onclick = () => {
    screen.classList.remove('active');
    lib.haptics.play('success');
    onPlay2P();
  };

  return {
    open: () => screen.classList.add('active'),
    close: () => screen.classList.remove('active'),
  };
}

export function setupAuthOverlay({ onAuthenticated, onBack }) {
  const screen = document.getElementById('auth-screen');
  const tabLogin = document.getElementById('auth-tab-login');
  const tabRegister = document.getElementById('auth-tab-register');
  const form = document.getElementById('auth-form');
  const nickInput = document.getElementById('auth-nickname');
  const passInput = document.getElementById('auth-password');
  const errorEl = document.getElementById('auth-error');
  const quickBtn = document.getElementById('auth-quick-btn');
  const submitBtn = document.getElementById('auth-submit');
  const backBtn = document.getElementById('auth-back-btn');

  let authMode = 'login';

  function setAuthMode(next) {
    authMode = next;
    tabLogin.classList.toggle('active', next === 'login');
    tabRegister.classList.toggle('active', next === 'register');
    submitBtn.textContent = next === 'login' ? 'VÀO PHÒNG THÍ NGHIỆM' : 'ĐĂNG KÝ & BẮT ĐẦU';
    errorEl.textContent = '';
  }

  tabLogin.onclick = () => setAuthMode('login');
  tabRegister.onclick = () => setAuthMode('register');

  function handleSubmit(e) {
    if (e) e.preventDefault();
    const accounts = loadAccounts();
    const res = authMode === 'login'
      ? loginAccount(accounts, nickInput.value, passInput.value)
      : registerAccount(accounts, nickInput.value, passInput.value);

    if (!res.ok) {
      errorEl.textContent = res.errorVi;
      lib.haptics.play('error');
      return;
    }

    saveAccounts(accounts);
    saveLastUser(res.account.nickname);
    saveAutoUser(res.account.nickname);
    pushCloudSnapshot(res.account.nickname, res.account.progress);

    screen.classList.remove('active');
    lib.haptics.play('success');
    onAuthenticated(res.account);
  }

  quickBtn.onclick = () => {
    const saved = getSavedAccount(loadLastUser());
    if (!saved) return;
    saveAutoUser(saved.nickname);
    screen.classList.remove('active');
    lib.haptics.play('success');
    onAuthenticated(saved);
  };

  form.onsubmit = handleSubmit;
  submitBtn.onclick = handleSubmit;
  backBtn.onclick = () => {
    screen.classList.remove('active');
    lib.haptics.play('tick');
    onBack?.();
  };

  return {
    open: () => {
      errorEl.textContent = '';
      const last = loadLastUser();
      const saved = getSavedAccount(last);
      if (saved) {
        nickInput.value = saved.nickname;
        quickBtn.style.display = 'block';
        quickBtn.textContent = `TIẾP TỤC VỚI TÀI KHOẢN: ${saved.nickname}`;
      } else {
        quickBtn.style.display = 'none';
      }
      passInput.value = '';
      screen.classList.add('active');
    },
    close: () => screen.classList.remove('active'),
  };
}

export function setupAiOverlay({ getState, onClose }) {
  const modal = document.getElementById('ai-modal');
  const closeBtn = document.getElementById('ai-close-btn');
  const logEl = document.getElementById('ai-log');
  const form = document.getElementById('ai-form');
  const input = document.getElementById('ai-input');
  const chipLast = document.getElementById('ai-chip-last');
  const chipHint = document.getElementById('ai-chip-hint');
  const chipReview = document.getElementById('ai-chip-review');

  const history = [];
  let busy = false;

  function appendMessage(role, text) {
    const div = document.createElement('div');
    div.className = `ai-msg ${role === 'user' ? 'user' : 'bot'}`;
    div.textContent = text;
    logEl.appendChild(div);
    logEl.scrollTop = logEl.scrollHeight;
  }

  appendMessage('bot', 'Chào bạn! Mình là Trợ lý AI Hóa học THPT. Bạn có thể hỏi về phương trình, hiện tượng phản ứng hoặc cách tìm nguyên tố nhé!');

  async function askAi(question) {
    const clean = String(question || '').trim();
    if (!clean || busy) return;
    busy = true;
    appendMessage('user', clean);
    history.push({ role: 'user', content: clean });
    if (history.length > 10) history.splice(0, history.length - 10);

    const state = getState();
    const lvlMeta = getLevelMeta(state.level);
    const prog = getLevelProgress(state.unlockedReactions, state.level);
    const systemPrompt =
      `Bạn là Trợ lý AI Hóa học Lớp 12 (chương trình GDPT 2018 Việt Nam) trong game Chem Survival Academy. ` +
      `Học sinh "${state.characterName || state.nickname}" đang ở ${lvlMeta.titleVi} (${prog.done}/${prog.total} phản ứng). ` +
      `Hãy trả lời bằng tiếng Việt ngắn gọn (3-5 câu), dễ hiểu.`;

    try {
      const reply = await lib.llm({
        messages: history,
        systemPrompt,
        config: { temperature: 0.6, maxOutputTokens: 280 },
      });
      const text = reply?.text || 'Mình chưa nhận được phản hồi, bạn thử hỏi lại nhé!';
      history.push({ role: 'assistant', content: text });
      appendMessage('bot', text);
    } catch {
      const fallback = state.lastReaction
        ? `Phản ứng ${state.lastReaction.equation}: ${state.lastReaction.phenomenonVi}.`
        : 'Bạn hãy thử thu thập chất và vào Phòng Lab để làm thí nghiệm nhé!';
      appendMessage('bot', fallback);
    } finally {
      busy = false;
    }
  }

  closeBtn.onclick = () => {
    modal.classList.remove('active');
    onClose();
  };

  form.onsubmit = (e) => {
    e.preventDefault();
    const q = input.value;
    input.value = '';
    askAi(q);
  };

  chipLast.onclick = () => {
    const state = getState();
    if (state.lastReaction) {
      askAi(`Hãy giải thích chi tiết phương trình và hiện tượng của phản ứng: ${state.lastReaction.equation}`);
    } else {
      askAi('Mình chưa thực hiện phản ứng nào, hãy gợi ý cho mình một phản ứng dễ ở Level 1!');
    }
  };

  chipHint.onclick = () => {
    const state = getState();
    const prog = getLevelProgress(state.unlockedReactions, state.level);
    if (prog.missingReactions.length === 0) {
      askAi(`Mình đã hoàn thành tất cả phản ứng ở Level ${state.level}! Cho mình một câu hỏi ôn tập nhanh nhé.`);
    } else {
      const next = prog.missingReactions[0];
      const cA = CHEMICALS[next.reactants[0]];
      const cB = CHEMICALS[next.reactants[1]];
      askAi(`Gợi ý cho mình cách tìm ${cA.formula} và ${cB.formula} ở ngoài đời (đừng giải đáp ngay phương trình).`);
    }
  };

  chipReview.onclick = () => {
    const state = getState();
    const meta = getLevelMeta(state.level);
    askAi(`Tóm tắt kiến thức trọng tâm ${meta.titleVi} (${meta.subtitleVi}) trong 4 gạch đầu dòng ngắn.`);
  };

  return {
    open: () => modal.classList.add('active'),
    close: () => modal.classList.remove('active'),
  };
}

export function setupLeaderboardOverlay({ getState, onRenameCharacter, onChangeGender, onClose }) {
  const modal = document.getElementById('leaderboard-modal');
  const closeBtn = document.getElementById('lb-close-btn');
  const renameInput = document.getElementById('lb-rename-input');
  const renameBtn = document.getElementById('lb-rename-btn');
  const maleBtn = document.getElementById('lb-male-btn');
  const femaleBtn = document.getElementById('lb-female-btn');
  const listEl = document.getElementById('lb-list');

  function syncGenderButtons() {
    const g = getState().gender || 'male';
    maleBtn.style.background = g === 'male' ? '#0284c7' : '#334155';
    femaleBtn.style.background = g === 'female' ? '#db2777' : '#334155';
  }

  maleBtn.onclick = () => {
    onChangeGender?.('male');
    syncGenderButtons();
    lib.haptics.play('tick');
  };

  femaleBtn.onclick = () => {
    onChangeGender?.('female');
    syncGenderButtons();
    lib.haptics.play('tick');
  };

  async function renderGlobalList() {
    const state = getState();
    listEl.innerHTML = '<div class="lb-row">Đang tải bảng xếp hạng toàn cầu...</div>';

    try {
      const res = await lib.getTopNEntriesFromLeaderboard?.(10);
      const entries = res?.entries || [];
      listEl.innerHTML = '';
      if (entries.length === 0) {
        const selfRow = document.createElement('div');
        selfRow.className = 'lb-row admin-row';
        selfRow.innerHTML = `<strong>#1 ${state.characterName || state.nickname}</strong> · <span style="color:#fde047;">${state.score} điểm</span>`;
        listEl.appendChild(selfRow);
        return;
      }
      entries.forEach((e, idx) => {
        const isSelf = res?.userRank === idx + 1 || e.username === state.nickname;
        const shownName = isSelf ? (state.characterName || state.nickname) : (e.username || 'Người chơi');
        const row = document.createElement('div');
        row.className = `lb-row${isSelf ? ' admin-row' : ''}`;
        row.innerHTML = `<strong>#${idx + 1} ${shownName}</strong> · <span style="color:#fde047;">${e.score} điểm</span>`;
        listEl.appendChild(row);
      });
    } catch {
      listEl.innerHTML = '<div class="lb-row">Không thể tải BXH Toàn Cầu lúc này.</div>';
    }
  }

  renameBtn.onclick = () => {
    const ok = onRenameCharacter?.(renameInput.value);
    if (ok) {
      lib.haptics.play('success');
      renderGlobalList();
    } else {
      lib.haptics.play('error');
    }
  };

  closeBtn.onclick = () => {
    modal.classList.remove('active');
    onClose();
  };

  return {
    open: () => {
      renameInput.value = getState().characterName || getState().nickname;
      syncGenderButtons();
      modal.classList.add('active');
      renderGlobalList();
    },
    close: () => modal.classList.remove('active'),
  };
}

export function setupLibraryOverlay({ onClose }) {
  const modal = document.getElementById('library-modal');
  const closeBtn = document.getElementById('lib-close-btn');
  const pagesEl = document.getElementById('lib-pages');

  pagesEl.innerHTML = '';
  for (const page of LIBRARY_BOOK_PAGES) {
    const card = document.createElement('div');
    card.className = 'lb-row';
    card.style.flexDirection = 'column';
    card.style.alignItems = 'flex-start';
    card.innerHTML = `<strong style="color:#fde047;font-size:17px;margin-bottom:4px;">${page.chapter}</strong>` +
      `<div style="white-space:pre-line;color:#e2e8f0;line-height:1.45;">${page.summaryVi}</div>`;
    pagesEl.appendChild(card);
  }

  closeBtn.onclick = () => {
    modal.classList.remove('active');
    onClose();
  };

  return {
    open: () => modal.classList.add('active'),
    close: () => modal.classList.remove('active'),
  };
}

export function setupChestOverlay({ onSubmitPassword, onClose }) {
  const modal = document.getElementById('chest-modal');
  const closeBtn = document.getElementById('chest-close-btn');
  const questionEl = document.getElementById('chest-question');
  const hintEl = document.getElementById('chest-hint');
  const form = document.getElementById('chest-form');
  const input = document.getElementById('chest-input');
  const errorEl = document.getElementById('chest-error');
  const submitBtn = document.getElementById('chest-submit');

  function handleSubmit(e) {
    if (e) e.preventDefault();
    const res = onSubmitPassword(input.value);
    if (!res.ok) {
      errorEl.textContent = res.errorVi;
      lib.haptics.play('error');
      return;
    }
    modal.classList.remove('active');
    lib.haptics.play('success');
  }

  form.onsubmit = handleSubmit;
  submitBtn.onclick = handleSubmit;
  closeBtn.onclick = () => {
    modal.classList.remove('active');
    onClose();
  };

  return {
    open: (question) => {
      questionEl.textContent = question?.questionVi || '';
      hintEl.textContent = question?.hintVi ? `💡 ${question.hintVi}` : '';
      input.value = '';
      errorEl.textContent = '';
      modal.classList.add('active');
    },
    close: () => modal.classList.remove('active'),
  };
}
