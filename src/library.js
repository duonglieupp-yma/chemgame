/**
 * Chem Survival Academy — Grade 12 School Library Book & Treasure Password Quiz
 *
 * Pure ES module (no DOM / window references).
 * Players read the Grade 12 Chemistry book inside the School Library (Thư viện),
 * then answer randomized password questions from the book to unlock Treasure Chests
 * for Coins (Xu) and Rare Chemicals.
 */

export const LIBRARY_BOOK_PAGES = [
  {
    chapter: 'Chương 1: Ester – Lipid',
    summaryVi:
      '• Phản ứng este hóa giữa axit axetic và etanol (xt H₂SO₄ đặc, t°) tạo ester mùi thơm có công thức CH3COOC2H5 (Etyl axetat).\n' +
      '• Thủy phân chất béo trong dung dịch NaOH (t°) gọi là phản ứng XÀ PHÒNG HÓA, thu được muối natri của axit béo và GLIXEROL.',
  },
  {
    chapter: 'Chương 2: Carbohydrate',
    summaryVi:
      '• Glucozơ (C₆H₁₂O₆) tham gia phản ứng TRÁNG GƯƠNG với AgNO₃/NH₃ (t°) tạo kết tủa kim loại bạc màu trắng sáng là Ag.\n' +
      '• Nhỏ dung dịch I₂ vào hồ tinh bột xuất hiện phức chất màu XANH TÍM đặc trưng.',
  },
  {
    chapter: 'Chương 3: Hợp chất chứa Nitrogen',
    summaryVi:
      '• Metylamin (CH₃NH₂) tác dụng với khí HCl tạo khói trắng là muối CH3NH3Cl.\n' +
      '• Nhỏ nước Br₂ vào anilin tạo kết tủa TRẮNG. Tripeptit trở lên cho phản ứng màu BIURE với Cu(OH)₂ tạo phức màu TÍM.',
  },
  {
    chapter: 'Chương 4–5: Polymer & Pin điện',
    summaryVi:
      '• Trùng hợp etilen (CH₂=CH₂) ở t°, p cao thu được nhựa dẻo PE (Polietilen).\n' +
      '• Trong pin điện Zn–Cu, kim loại mạnh hơn đẩy kim loại yếu hơn: Zn đẩy Cu ra khỏi CuSO₄.',
  },
  {
    chapter: 'Chương 6–8: Kim loại IA & Chuyển tiếp',
    summaryVi:
      '• Kim loại kiềm Natri (Na) tác dụng với nước giải phóng khí H2 và tạo dung dịch kiềm NaOH.\n' +
      '• Nhôm (Al) tan trong dung dịch kiềm NaOH. Muối FeCl₃ tác dụng NaOH tạo kết tủa NÂU ĐỎ Fe(OH)₃.',
  },
];

export const TREASURE_QUESTIONS = [
  {
    id: 'q_ester_formula',
    questionVi: 'Công thức hóa học của Etyl axetat (sản phẩm este hóa CH₃COOH + C₂H₅OH) là gì?',
    hintVi: 'Xem Chương 1 (Ester – Lipid) trong Sách Thư viện',
    acceptedAnswers: ['ch3cooc2h5', 'c4h8o2'],
  },
  {
    id: 'q_saponification',
    questionVi: 'Phản ứng thủy phân chất béo trong dung dịch NaOH (t°) được gọi là phản ứng gì?',
    hintVi: 'Xem Chương 1 (Ester – Lipid) trong Sách Thư viện',
    acceptedAnswers: ['xa phong hoa', 'xaphonghoa'],
  },
  {
    id: 'q_glycerol',
    questionVi: 'Thủy phân chất béo trong kiềm luôn thu được xà phòng và ancol đa chức nào?',
    hintVi: 'Xem Chương 1 (Ester – Lipid) trong Sách Thư viện',
    acceptedAnswers: ['glixerol', 'glycerol', 'c3h5(oh)3'],
  },
  {
    id: 'q_silver_mirror',
    questionVi: 'Phản ứng tráng gương của Glucozơ với AgNO₃/NH₃ tạo ra kim loại nào (ký hiệu)?',
    hintVi: 'Xem Chương 2 (Carbohydrate) trong Sách Thư viện',
    acceptedAnswers: ['ag', 'bac'],
  },
  {
    id: 'q_starch_iodine',
    questionVi: 'Nhỏ dung dịch I₂ vào hồ tinh bột sẽ xuất hiện màu gì?',
    hintVi: 'Xem Chương 2 (Carbohydrate) trong Sách Thư viện',
    acceptedAnswers: ['xanh tim', 'xanhtim'],
  },
  {
    id: 'q_biuret',
    questionVi: 'Phản ứng màu đặc trưng của Tripeptit với Cu(OH)₂ tạo phức màu tím gọi là phản ứng gì?',
    hintVi: 'Xem Chương 3 (Nitrogen) trong Sách Thư viện',
    acceptedAnswers: ['biure', 'mau biure'],
  },
  {
    id: 'q_aniline_br2',
    questionVi: 'Anilin tác dụng với nước Brom tạo ra kết tủa có màu gì?',
    hintVi: 'Xem Chương 3 (Nitrogen) trong Sách Thư viện',
    acceptedAnswers: ['trang', 'mau trang'],
  },
  {
    id: 'q_pe_polymer',
    questionVi: 'Trùng hợp monome Etilen (CH₂=CH₂) thu được loại nhựa viết tắt là gì?',
    hintVi: 'Xem Chương 4–5 (Polymer) trong Sách Thư viện',
    acceptedAnswers: ['pe', 'polietilen'],
  },
  {
    id: 'q_na_h2o_gas',
    questionVi: 'Kim loại kiềm Na tác dụng với H₂O giải phóng khí gì (công thức)?',
    hintVi: 'Xem Chương 6–8 (Kim loại IA) trong Sách Thư viện',
    acceptedAnswers: ['h2', 'hidro', 'hydro'],
  },
  {
    id: 'q_feoh3_color',
    questionVi: 'Kết tủa Fe(OH)₃ tạo thành khi cho FeCl₃ tác dụng với NaOH có màu gì?',
    hintVi: 'Xem Chương 6–8 (Chuyển tiếp) trong Sách Thư viện',
    acceptedAnswers: ['nau do', 'naudo', 'do nau'],
  },
];

export const RARE_TREASURE_CHEMICALS = ['AgNO3', 'CuOH2', 'I2', 'Br2', 'Peptit', 'Etilen', 'FeCl3', 'Glucozo'];

export function normalizeAnswer(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ');
}

export function checkTreasureAnswer(question, userInput) {
  if (!question) return false;
  const norm = normalizeAnswer(userInput);
  if (!norm) return false;
  return question.acceptedAnswers.some((ans) => normalizeAnswer(ans) === norm);
}

export function pickRandomQuestion(rng = Math.random) {
  const idx = Math.floor(rng() * TREASURE_QUESTIONS.length);
  return TREASURE_QUESTIONS[idx];
}

export function rollTreasureReward(rng = Math.random) {
  const coins = 60 + Math.floor(rng() * 7) * 10; // 60..120 Xu
  const chemId = RARE_TREASURE_CHEMICALS[Math.floor(rng() * RARE_TREASURE_CHEMICALS.length)];
  return { coins, chemId };
}
