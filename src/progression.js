/**
 * Chem Survival Academy — Grade 12 Chemistry Curriculum Progression (Hóa học 12)
 *
 * - Level 1: Chương 1 — Ester – Lipid
 * - Level 2: Chương 2 — Carbohydrate
 * - Level 3: Chương 3 — Hợp chất chứa Nitrogen
 * - Level 4: Chương 4–5 — Polymer & Pin điện hóa
 * - Level 5: Chương 6–8 — Đại cương Kim loại, Nhóm IA & Fe(III)
 */

import { REACTIONS } from './chemistry.js';

export const LEVELS = [
  {
    level: 1,
    grade: 12,
    titleVi: 'Lv1 · Ch1: Ester – Lipid',
    subtitleVi: 'Phản ứng este hóa & xà phòng hóa',
    studyNotesVi:
      '• Ester (RCOOR\') có mùi thơm hoa quả, ít tan trong nước.\n' +
      '• Este hóa: Axit + Ancol (xt H₂SO₄ đặc, t°), phản ứng thuận nghịch.\n' +
      '• Xà phòng hóa: Ester hoặc Chất béo + NaOH (t°) → Muối + Ancol (Glixerol).',
  },
  {
    level: 2,
    grade: 12,
    titleVi: 'Lv2 · Ch2: Carbohydrate',
    subtitleVi: 'Glucozơ, Tinh bột & Phản ứng nhận biết',
    studyNotesVi:
      '• Glucozơ (C₆H₁₂O₆) có nhóm -CHO (tráng gương AgNO₃/NH₃, t°) và nhiều nhóm -OH kề nhau (hòa tan Cu(OH)₂ tạo dung dịch xanh lam).\n' +
      '• Hồ tinh bột tác dụng với dung dịch I₂ tạo phức màu xanh tím đặc trưng.',
  },
  {
    level: 3,
    grade: 12,
    titleVi: 'Lv3 · Ch3: Hợp chất Nitrogen',
    subtitleVi: 'Amin, Anilin & Phản ứng màu Biure Peptit',
    studyNotesVi:
      '• Metylamin (CH₃NH₂) có tính bazơ mạnh hơn NH₃, tác dụng với HCl tạo khói trắng.\n' +
      '• Anilin (C₆H₅NH₂) làm mất màu nước Br₂ tạo kết tủa trắng 2,4,6-tribromanilin.\n' +
      '• Từ Tripeptit trở lên phản ứng với Cu(OH)₂ cho phức màu tím (Biure).',
  },
  {
    level: 4,
    grade: 12,
    titleVi: 'Lv4 · Ch4–5: Polymer & Pin điện',
    subtitleVi: 'Trùng hợp Etilen & Cặp oxi hóa khử Zn-Cu',
    studyNotesVi:
      '• Monome có liên kết đôi C=C (Etilen) tham gia phản ứng trùng hợp (t°) tạo nhựa PE.\n' +
      '• Trong pin điện Zn–Cu, Zn có tính khử mạnh hơn Cu nên đẩy Cu²⁺ ra khỏi CuSO₄.',
  },
  {
    level: 5,
    grade: 12,
    titleVi: 'Lv5 · Ch6–8: Kim loại IA & Chuyển tiếp',
    subtitleVi: 'Natri, Nhôm lưỡng tính & Sắt(III)',
    studyNotesVi:
      '• Kim loại kiềm nhóm IA (Na) phản ứng mãnh liệt với H₂O ở nhiệt độ thường sinh khí H₂.\n' +
      '• Nhôm (Al) tan được trong dung dịch kiềm NaOH giải phóng H₂.\n' +
      '• Muối Fe(III) tác dụng với NaOH tạo kết tủa nâu đỏ Fe(OH)₃.',
  },
];

export function getLevelMeta(level) {
  return LEVELS.find((l) => l.level === level) || LEVELS[0];
}

export function getLevelReactions(level) {
  return REACTIONS.filter((r) => r.level === level);
}

export function getLevelProgress(unlockedIds, level) {
  const unlockedSet = new Set(Array.isArray(unlockedIds) ? unlockedIds : []);
  const reactions = getLevelReactions(level);
  const doneReactions = reactions.filter((r) => unlockedSet.has(r.id));
  const missingReactions = reactions.filter((r) => !unlockedSet.has(r.id));

  return {
    level,
    grade: 12,
    done: doneReactions.length,
    total: reactions.length,
    isComplete: reactions.length > 0 && doneReactions.length === reactions.length,
    reactions,
    missingReactions,
  };
}

export function canAdvanceToLevel(unlockedIds, targetLevel) {
  if (targetLevel <= 1) return true;
  if (targetLevel > LEVELS.length) return false;
  return getLevelProgress(unlockedIds, targetLevel - 1).isComplete;
}
