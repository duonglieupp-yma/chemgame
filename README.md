 #Chemcraft AI

2D pixel-art chemistry survival & THPT review game in **1280×720 landscape** orientation.

## Features
- **Login / Register (`src/auth.js`, `src/ui_overlays.js`)**: Nickname + password registration and sign-in with per-account saved progress (`localStorage` + `lib.saveUserGameState`).
- **Expanded 3200×2400 Earth Map (`src/map.js`)**: 5 biomes (*Thị trấn & Phòng Lab*, *Rừng cây Tự nhiên*, *Mỏ muối & Quặng khoáng*, *Hồ nước & Suối*, *Khu Công nghiệp Hóa chất*) with 16-bit pixel-art houses, trees, explorer, Slime monsters, and glass reaction flask (`asset_map.json`).
- **13 THPT Chemicals & 12 Reactions (`src/chemistry.js`)**: Real-world environment-matched spawns, visible Reaction Flask particle effects (`src/effects.js`), and **Kho đồ** storing both gathered chemicals and reaction products.
- **HP & Chasing Monsters (`src/world.js`)**: Slime monsters patrol and chase the player, deal HP damage, and get stunned by nearby chemical reactions; includes Game Over & Respawn.
- **Grades 10–12 Progression (`src/progression.js`)**: Level 1 (Lớp 10: 5 reactions) → Level 2 (Lớp 11: 4 reactions) → Level 3 (Lớp 12: 3 reactions), with an interactive **Sổ tay Ôn tập** checklist.
- **AI Chemistry Tutor (`lib.llm`)**: In-game Q&A modal with quick review prompts and reaction explanations.
