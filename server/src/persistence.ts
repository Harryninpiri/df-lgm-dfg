import fs from 'fs';
import path from 'path';
import type { PersistentStats } from '../../shared/types.js';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STATS_FILE = path.join(DATA_DIR, 'memleket-live-stats.json');

interface RawStatsStore {
  allTimeDiamonds: number;
  totalRounds: number;
  donors: Record<string, number>;
  cities: Record<string, { name: string; diamonds: number }>;
}

const DEFAULT_RAW: RawStatsStore = {
  allTimeDiamonds: 0,
  totalRounds: 0,
  donors: {},
  cities: {},
};

export class PersistenceStore {
  private store: RawStatsStore = { ...DEFAULT_RAW, donors: {}, cities: {} };
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(STATS_FILE)) {
        const raw = JSON.parse(fs.readFileSync(STATS_FILE, 'utf-8')) as Partial<RawStatsStore>;
        this.store = {
          allTimeDiamonds: Number(raw.allTimeDiamonds || 0),
          totalRounds: Number(raw.totalRounds || 0),
          donors: raw.donors && typeof raw.donors === 'object' ? raw.donors : {},
          cities: raw.cities && typeof raw.cities === 'object' ? raw.cities : {},
        };
      }
    } catch (error) {
      console.error('İstatistikler okunamadı:', error);
      this.store = { ...DEFAULT_RAW, donors: {}, cities: {} };
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      try {
        if (!fs.existsSync(DATA_DIR)) {
          fs.mkdirSync(DATA_DIR, { recursive: true });
        }
        const temporaryFile = STATS_FILE + '.tmp';
        fs.writeFileSync(temporaryFile, JSON.stringify(this.store, null, 2), 'utf-8');
        fs.renameSync(temporaryFile, STATS_FILE);
      } catch (error) {
        console.error('İstatistikler kaydedilemedi:', error);
      }
    }, 1500);
  }

  public recordGift(username: string, diamonds: number, plate?: string, cityName?: string): void {
    if (!Number.isFinite(diamonds) || diamonds <= 0) return;
    this.store.allTimeDiamonds += diamonds;
    const key = username.toLowerCase();
    const previous = Object.hasOwn(this.store.donors, key) ? this.store.donors[key] : 0;
    Object.defineProperty(this.store.donors, key, {
      value: previous + diamonds, configurable: true, enumerable: true, writable: true,
    });

    if (plate && cityName) {
      const existing = this.store.cities[plate] || { name: cityName, diamonds: 0 };
      existing.diamonds += diamonds;
      this.store.cities[plate] = existing;
    }
    this.scheduleSave();
  }

  public recordRoundCompleted(): void {
    this.store.totalRounds += 1;
    this.scheduleSave();
  }

  public getStats(): PersistentStats {
    const topDonors = Object.entries(this.store.donors)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([username, diamonds]) => ({ username, diamonds }));

    const topCities = Object.entries(this.store.cities)
      .sort((a, b) => b[1].diamonds - a[1].diamonds)
      .slice(0, 5)
      .map(([plate, info]) => ({ plate, name: info.name, diamonds: info.diamonds }));

    return {
      allTimeDiamonds: this.store.allTimeDiamonds,
      totalRounds: this.store.totalRounds,
      topDonors,
      topCities,
    };
  }
}
