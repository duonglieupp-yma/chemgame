/**
 * Chem Survival Academy — Building Interiors (Walkable Safe Rooms)
 *
 * Pure ES module defining the inside space of every building in Town:
 * - Nhà & Kho riêng: Tủ Sưu tầm
 * - Trạm y tế: Tủ Băng Cứu Thương (lấy băng hồi máu)
 * - Nhà dân / Nhà gỗ: Giá Vũ Khí (lấy vũ khí đánh quái)
 * - Phòng Lab / Học viện THPT: Bàn Thí Nghiệm Chuyên Sâu (tráng gương, v.v.) + Kệ Glucozơ & AgNO₃
 */

export const INTERIOR_WIDTH = 760;
export const INTERIOR_HEIGHT = 460;

export const INTERIOR_TEMPLATES = {
  house_home: {
    titleVi: 'Bên trong: Nhà & Kho riêng',
    floorColor: '#78350f',
    floorAccent: '#92400e',
    wallColor: '#451a03',
    station: {
      type: 'home_storage',
      x: 380,
      y: 130,
      w: 140,
      h: 72,
      color: '#f59e0b',
      labelVi: 'Tủ Sưu tầm Hóa chất',
      actionLabelVi: 'MỞ TỦ SƯU TẦM',
    },
    pickups: [],
  },
  house_4: {
    titleVi: 'Bên trong: Trạm Y Tế',
    floorColor: '#e2e8f0',
    floorAccent: '#cbd5e1',
    wallColor: '#94a3b8',
    station: {
      type: 'medkit',
      x: 380,
      y: 130,
      w: 150,
      h: 72,
      color: '#ef4444',
      labelVi: 'Tủ Băng Cứu Thương',
      actionLabelVi: 'LẤY BĂNG CỨU THƯƠNG',
    },
    pickups: [],
  },
  house_1: {
    titleVi: 'Bên trong: Nhà Dân (Kho Vũ Khí)',
    floorColor: '#7c2d12',
    floorAccent: '#9a3412',
    wallColor: '#431407',
    station: {
      type: 'weapon_rack',
      x: 380,
      y: 130,
      w: 160,
      h: 72,
      color: '#38bdf8',
      labelVi: 'Giá Vũ Khí Đánh Quái',
      actionLabelVi: 'LẤY VŨ KHÍ',
    },
    pickups: [],
  },
  house_3: {
    titleVi: 'Bên trong: Nhà Gỗ (Kho Vũ Khí)',
    floorColor: '#713f12',
    floorAccent: '#854d0e',
    wallColor: '#422006',
    station: {
      type: 'weapon_rack',
      x: 380,
      y: 130,
      w: 160,
      h: 72,
      color: '#38bdf8',
      labelVi: 'Giá Vũ Khí Đánh Quái',
      actionLabelVi: 'LẤY VŨ KHÍ',
    },
    pickups: [],
  },
  lab_hq: {
    titleVi: 'Bên trong: Phòng Lab Chuyên Sâu',
    floorColor: '#1e293b',
    floorAccent: '#334155',
    wallColor: '#0f172a',
    station: {
      type: 'lab_bench',
      x: 380,
      y: 130,
      w: 180,
      h: 72,
      color: '#a855f7',
      labelVi: 'Bàn Phản Ứng Khó (Tráng Gương)',
      actionLabelVi: 'PHA PHẢN ỨNG TRÁNG GƯƠNG',
    },
    pickups: [
      { id: 'lab_ch3cooh', chemId: 'CH3COOH', x: 140, y: 200 },
      { id: 'lab_c2h5oh', chemId: 'C2H5OH', x: 620, y: 200 },
      { id: 'lab_glucozo', chemId: 'Glucozo', x: 140, y: 310 },
      { id: 'lab_agno3', chemId: 'AgNO3', x: 620, y: 310 },
      { id: 'lab_naoh', chemId: 'NaOH', x: 250, y: 255 },
    ],
  },
  academy_hq: {
    titleVi: 'Bên trong: Thư Viện Trường THPT',
    floorColor: '#3f2e21',
    floorAccent: '#523b2a',
    wallColor: '#271c14',
    station: {
      type: 'library_books',
      x: 380,
      y: 130,
      w: 200,
      h: 72,
      color: '#eab308',
      labelVi: 'Kệ Sách Hóa Học 12 (Password)',
      actionLabelVi: '📚 ĐỌC SÁCH HÓA HỌC 12',
    },
    pickups: [
      { id: 'acad_glucozo', chemId: 'Glucozo', x: 160, y: 210 },
      { id: 'acad_agno3', chemId: 'AgNO3', x: 600, y: 210 },
      { id: 'acad_tinhbot', chemId: 'TinhBot', x: 160, y: 310 },
      { id: 'acad_i2', chemId: 'I2', x: 600, y: 310 },
    ],
  },
};

export const INTERIOR_EXIT_DOOR = {
  x: 380,
  y: 422,
  w: 110,
  h: 44,
};

export function getInteriorTemplate(buildingId) {
  return INTERIOR_TEMPLATES[buildingId] || INTERIOR_TEMPLATES.house_1;
}