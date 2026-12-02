/**
 * Chem Survival Academy — Classroom Server / Room & Admin Moderation Logic
 *
 * Pure ES module (no DOM / window references) managing:
 * - Creating a server/room (creator becomes Admin / Quản trị viên)
 * - Joining an existing server/room
 * - Recording reaction scores & sorting the server leaderboard
 * - Admin controls: adjusting/removing rankings and evaluating players
 */

export const MAX_SERVER_MEMBERS = 50;

export function normalizeServerCode(code) {
  return String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
}

export function createServer(serversMap, rawCode, adminNickname) {
  const code = normalizeServerCode(rawCode);
  if (code.length < 2) {
    return { ok: false, errorVi: 'Mã Server phải có ít nhất 2 ký tự (chữ/số).' };
  }
  if (serversMap[code]) {
    return { ok: false, errorVi: `Server "${code}" đã tồn tại. Hãy bỏ chọn "Tạo Server mới" để tham gia!` };
  }

  const key = adminNickname.toLowerCase();
  serversMap[code] = {
    code,
    admin: adminNickname,
    createdAt: Date.now(),
    members: {
      [key]: {
        nickname: adminNickname,
        characterName: adminNickname,
        score: 0,
        reactionsCount: 0,
        bestTimeSec: null,
        rating: 'Quản trị viên',
        note: '',
      },
    },
  };
  return { ok: true, server: serversMap[code], isAdmin: true, errorVi: '' };
}

export function joinServer(serversMap, rawCode, nickname, characterName = '') {
  const code = normalizeServerCode(rawCode);
  if (!code) {
    return { ok: true, server: null, isAdmin: false, errorVi: '' };
  }
  const server = serversMap[code];
  if (!server) {
    return { ok: false, errorVi: `Không tìm thấy Server "${code}". Hãy tích "Tạo Server mới" để tạo!` };
  }

  const key = nickname.toLowerCase();
  if (!server.members[key]) {
    if (Object.keys(server.members).length >= MAX_SERVER_MEMBERS) {
      return { ok: false, errorVi: `Server "${code}" đã đạt tối đa ${MAX_SERVER_MEMBERS} người chơi!` };
    }
    server.members[key] = {
      nickname,
      characterName: characterName || nickname,
      score: 0,
      reactionsCount: 0,
      bestTimeSec: null,
      rating: '',
      note: '',
    };
  } else if (characterName) {
    server.members[key].characterName = characterName;
  }
  const isAdmin = server.admin.toLowerCase() === key;
  return { ok: true, server, isAdmin, errorVi: '' };
}

export function recordServerScore(serversMap, rawCode, nickname, score, reactionsCount, bestTimeSec = null, characterName = '') {
  const code = normalizeServerCode(rawCode);
  const server = serversMap[code];
  if (!server) return false;
  const key = nickname.toLowerCase();
  if (!server.members[key]) {
    if (Object.keys(server.members).length >= MAX_SERVER_MEMBERS) return false;
    server.members[key] = { nickname, characterName: characterName || nickname, score: 0, reactionsCount: 0, bestTimeSec: null, rating: '', note: '' };
  }
  if (characterName) {
    server.members[key].characterName = characterName;
  }
  server.members[key].score = Math.max(0, Number(score) || 0);
  server.members[key].reactionsCount = Math.max(0, Number(reactionsCount) || 0);
  if (Number.isFinite(bestTimeSec) && bestTimeSec > 0) {
    const prev = server.members[key].bestTimeSec;
    server.members[key].bestTimeSec = prev === null || prev === undefined ? bestTimeSec : Math.min(prev, bestTimeSec);
  }
  return true;
}

export function getSortedLeaderboard(serversMap, rawCode) {
  const code = normalizeServerCode(rawCode);
  const server = serversMap[code];
  if (!server) return [];
  return Object.values(server.members).sort((a, b) => {
    const aHasTime = Number.isFinite(a.bestTimeSec);
    const bHasTime = Number.isFinite(b.bestTimeSec);
    if (aHasTime && bHasTime && a.bestTimeSec !== b.bestTimeSec) {
      return a.bestTimeSec - b.bestTimeSec;
    }
    if (aHasTime !== bHasTime) return aHasTime ? -1 : 1;
    return b.score - a.score || b.reactionsCount - a.reactionsCount;
  });
}

export function adminEvaluatePlayer(serversMap, rawCode, adminNickname, targetNickname, rating, note) {
  const code = normalizeServerCode(rawCode);
  const server = serversMap[code];
  if (!server || server.admin.toLowerCase() !== String(adminNickname || '').toLowerCase()) {
    return false;
  }
  const key = String(targetNickname || '').toLowerCase();
  if (!server.members[key]) return false;
  server.members[key].rating = String(rating || '');
  server.members[key].note = String(note || '');
  return true;
}

export function adminSetPlayerScore(serversMap, rawCode, adminNickname, targetNickname, newScore) {
  const code = normalizeServerCode(rawCode);
  const server = serversMap[code];
  if (!server || server.admin.toLowerCase() !== String(adminNickname || '').toLowerCase()) {
    return false;
  }
  const key = String(targetNickname || '').toLowerCase();
  if (!server.members[key]) return false;
  server.members[key].score = Math.max(0, Math.round(Number(newScore) || 0));
  return true;
}

export function adminRemovePlayer(serversMap, rawCode, adminNickname, targetNickname) {
  const code = normalizeServerCode(rawCode);
  const server = serversMap[code];
  if (!server || server.admin.toLowerCase() !== String(adminNickname || '').toLowerCase()) {
    return false;
  }
  const key = String(targetNickname || '').toLowerCase();
  if (key === server.admin.toLowerCase() || !server.members[key]) return false;
  delete server.members[key];
  return true;
}
