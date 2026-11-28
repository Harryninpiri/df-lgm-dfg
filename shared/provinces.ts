import type { TurkeyRegion } from './types.js';

export interface ProvinceInfo {
  plate: string; // "01" .. "81"
  name: string;
  color: string;
}

export const TURKEY_PROVINCES: ProvinceInfo[] = [
  { plate: '01', name: 'Adana', color: '#ef4444' },
  { plate: '02', name: 'Adıyaman', color: '#f97316' },
  { plate: '03', name: 'Afyonkarahisar', color: '#eab308' },
  { plate: '04', name: 'Ağrı', color: '#84cc16' },
  { plate: '05', name: 'Amasya', color: '#22c55e' },
  { plate: '06', name: 'Ankara', color: '#3b82f6' },
  { plate: '07', name: 'Antalya', color: '#f59e0b' },
  { plate: '08', name: 'Artvin', color: '#10b981' },
  { plate: '09', name: 'Aydın', color: '#06b6d4' },
  { plate: '10', name: 'Balıkesir', color: '#0ea5e9' },
  { plate: '11', name: 'Bilecik', color: '#6366f1' },
  { plate: '12', name: 'Bingöl', color: '#8b5cf6' },
  { plate: '13', name: 'Bitlis', color: '#a855f7' },
  { plate: '14', name: 'Bolu', color: '#16a34a' },
  { plate: '15', name: 'Burdur', color: '#d946ef' },
  { plate: '16', name: 'Bursa', color: '#22c55e' },
  { plate: '17', name: 'Çanakkale', color: '#ec4899' },
  { plate: '18', name: 'Çankırı', color: '#f43f5e' },
  { plate: '19', name: 'Çorum', color: '#fb7185' },
  { plate: '20', name: 'Denizli', color: '#fb923c' },
  { plate: '21', name: 'Diyarbakır', color: '#a855f7' },
  { plate: '22', name: 'Edirne', color: '#38bdf8' },
  { plate: '23', name: 'Elazığ', color: '#c026d3' },
  { plate: '24', name: 'Erzincan', color: '#e11d48' },
  { plate: '25', name: 'Erzurum', color: '#0284c7' },
  { plate: '26', name: 'Eskişehir', color: '#ef4444' },
  { plate: '27', name: 'Gaziantep', color: '#f59e0b' },
  { plate: '28', name: 'Giresun', color: '#10b981' },
  { plate: '29', name: 'Gümüşhane', color: '#94a3b8' },
  { plate: '30', name: 'Hakkari', color: '#14b8a6' },
  { plate: '31', name: 'Hatay', color: '#f97316' },
  { plate: '32', name: 'Isparta', color: '#ec4899' },
  { plate: '33', name: 'Mersin', color: '#06b6d4' },
  { plate: '34', name: 'İstanbul', color: '#eab308' },
  { plate: '35', name: 'İzmir', color: '#0ea5e9' },
  { plate: '36', name: 'Kars', color: '#e11d48' },
  { plate: '37', name: 'Kastamonu', color: '#84cc16' },
  { plate: '38', name: 'Kayseri', color: '#f43f5e' },
  { plate: '39', name: 'Kırklareli', color: '#34d399' },
  { plate: '40', name: 'Kırşehir', color: '#a78bfa' },
  { plate: '41', name: 'Kocaeli', color: '#14b8a6' },
  { plate: '42', name: 'Konya', color: '#10b981' },
  { plate: '43', name: 'Kütahya', color: '#3b82f6' },
  { plate: '44', name: 'Malatya', color: '#fb923c' },
  { plate: '45', name: 'Manisa', color: '#22c55e' },
  { plate: '46', name: 'Kahramanmaraş', color: '#ef4444' },
  { plate: '47', name: 'Mardin', color: '#d97706' },
  { plate: '48', name: 'Muğla', color: '#06b6d4' },
  { plate: '49', name: 'Muş', color: '#8b5cf6' },
  { plate: '50', name: 'Nevşehir', color: '#f59e0b' },
  { plate: '51', name: 'Niğde', color: '#ea580c' },
  { plate: '52', name: 'Ordu', color: '#6366f1' },
  { plate: '53', name: 'Rize', color: '#16a34a' },
  { plate: '54', name: 'Sakarya', color: '#2563eb' },
  { plate: '55', name: 'Samsun', color: '#dc2626' },
  { plate: '56', name: 'Siirt', color: '#9333ea' },
  { plate: '57', name: 'Sinop', color: '#0891b2' },
  { plate: '58', name: 'Sivas', color: '#e11d48' },
  { plate: '59', name: 'Tekirdağ', color: '#4f46e5' },
  { plate: '60', name: 'Tokat', color: '#db2777' },
  { plate: '61', name: 'Trabzon', color: '#991b1b' },
  { plate: '62', name: 'Tunceli', color: '#0d9488' },
  { plate: '63', name: 'Şanlıurfa', color: '#d97706' },
  { plate: '64', name: 'Uşak', color: '#b91c1c' },
  { plate: '65', name: 'Van', color: '#0284c7' },
  { plate: '66', name: 'Yozgat', color: '#ca8a04' },
  { plate: '67', name: 'Zonguldak', color: '#475569' },
  { plate: '68', name: 'Aksaray', color: '#65a30d' },
  { plate: '69', name: 'Bayburt', color: '#7c3aed' },
  { plate: '70', name: 'Karaman', color: '#c2410c' },
  { plate: '71', name: 'Kırıkkale', color: '#be123c' },
  { plate: '72', name: 'Batman', color: '#4338ca' },
  { plate: '73', name: 'Şırnak', color: '#0f766e' },
  { plate: '74', name: 'Bartın', color: '#15803d' },
  { plate: '75', name: 'Ardahan', color: '#0369a1' },
  { plate: '76', name: 'Iğdır', color: '#a21caf' },
  { plate: '77', name: 'Yalova', color: '#0e7490' },
  { plate: '78', name: 'Karabük', color: '#334155' },
  { plate: '79', name: 'Kilis', color: '#b45309' },
  { plate: '80', name: 'Osmaniye', color: '#dc2626' },
  { plate: '81', name: 'Düzce', color: '#059669' },
];

export const PROVINCE_MAP: Record<string, ProvinceInfo> = Object.fromEntries(
  TURKEY_PROVINCES.map((p) => [p.plate, p])
);

export function parsePlateFromText(text: string): ProvinceInfo | null {
  const match = text.match(/!(0?[1-9]|[1-7][0-9]|8[01])\b/);
  if (!match) return null;
  const plate = match[1].padStart(2, '0');
  return PROVINCE_MAP[plate] ?? null;
}

const KARADENIZ_PLATES = new Set(['05', '08', '14', '19', '28', '29', '37', '52', '53', '55', '57', '60', '61', '67', '69', '74', '78', '81']);
const EGE_PLATES = new Set(['03', '09', '20', '35', '43', '45', '48', '64']);
const AKDENIZ_PLATES = new Set(['01', '07', '15', '31', '32', '33', '46', '80']);
const DOGU_PLATES = new Set(['04', '12', '13', '23', '24', '25', '30', '36', '44', '49', '62', '65', '75', '76']);
const GUNEYDOGU_PLATES = new Set(['02', '21', '27', '47', '56', '63', '72', '73', '79']);
const MARMARA_PLATES = new Set(['10', '11', '16', '17', '22', '34', '39', '41', '54', '59', '77']);

export function getRegionByPlate(plate?: string): TurkeyRegion {
  if (!plate) return 'ic_anadolu';
  if (KARADENIZ_PLATES.has(plate)) return 'karadeniz';
  if (EGE_PLATES.has(plate)) return 'ege';
  if (AKDENIZ_PLATES.has(plate)) return 'akdeniz';
  if (DOGU_PLATES.has(plate)) return 'dogu';
  if (GUNEYDOGU_PLATES.has(plate)) return 'guneydogu';
  if (MARMARA_PLATES.has(plate)) return 'marmara';
  return 'ic_anadolu';
}
