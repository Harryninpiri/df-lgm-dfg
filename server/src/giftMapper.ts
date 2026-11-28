import type { GiftActionType } from '../../shared/types.js';

export interface MappedGiftInfo {
  action: GiftActionType;
  displayName: string;
  defaultDiamonds: number;
}

const GIFT_KEYWORDS: Array<{
  action: GiftActionType;
  displayName: string;
  defaultDiamonds: number;
  patterns: string[];
}> = [
  {
    action: 'galaxy',
    displayName: 'Galaksi',
    defaultDiamonds: 1000,
    patterns: ['galaxy', 'galaksi', 'universe', 'planet', 'lion', 'aslan', 'tiktok universe'],
  },
  {
    action: 'cap_mustache',
    displayName: 'Şapka ve Bıyık',
    defaultDiamonds: 99,
    patterns: ['cap', 'mustache', 'moustache', 'şapka', 'sapka', 'bıyık', 'biyik', 'hat'],
  },
  {
    action: 'hand_hearts',
    displayName: 'El Kalpleri',
    defaultDiamonds: 100,
    patterns: ['hand heart', 'hand hearts', 'el kalp', 'el kalpleri', 'heart me'],
  },
  {
    action: 'sunglasses',
    displayName: 'Güneş Gözlüğü',
    defaultDiamonds: 199,
    patterns: ['sunglass', 'glasses', 'gözlük', 'gozluk', 'güneş gözlüğü'],
  },
  {
    action: 'perfume',
    displayName: 'Parfüm',
    defaultDiamonds: 20,
    patterns: ['perfume', 'parfüm', 'parfum'],
  },
  {
    action: 'donut',
    displayName: 'Donut',
    defaultDiamonds: 30,
    patterns: ['donut', 'doughnut'],
  },
  {
    action: 'finger_heart',
    displayName: 'Parmak Kalp',
    defaultDiamonds: 5,
    patterns: ['finger heart', 'parmak kalp'],
  },
  {
    action: 'rose',
    displayName: 'Gül',
    defaultDiamonds: 1,
    patterns: ['rose', 'gül', 'gul'],
  },
];

export function mapTikTokGift(
  giftName: string,
  diamondCount: number,
  overrides?: Partial<Record<GiftActionType, string[]>>
): MappedGiftInfo {
  const normalized = (giftName || '').toLowerCase().trim();

  if (overrides) {
    for (const [action, patterns] of Object.entries(overrides) as Array<[GiftActionType, string[] | undefined]>) {
      if (patterns && patterns.some((p) => p.trim() && normalized.includes(p.trim().toLowerCase()))) {
        const preset = GIFT_KEYWORDS.find((k) => k.action === action);
        return {
          action,
          displayName: preset?.displayName ?? (giftName || 'Hediye'),
          defaultDiamonds: preset?.defaultDiamonds ?? Math.max(1, diamondCount || 1),
        };
      }
    }
  }

  for (const entry of GIFT_KEYWORDS) {
    if (entry.patterns.some((p) => normalized.includes(p))) {
      return {
        action: entry.action,
        displayName: entry.displayName,
        defaultDiamonds: entry.defaultDiamonds,
      };
    }
  }

  if (diamondCount >= 1000) {
    return {
      action: 'galaxy',
      displayName: giftName || 'Büyük Hediye',
      defaultDiamonds: diamondCount,
    };
  }

  return {
    action: 'other',
    displayName: giftName || 'Hediye',
    defaultDiamonds: Math.max(1, diamondCount || 1),
  };
}

export function getPresetGiftMeta(action: GiftActionType): MappedGiftInfo {
  const found = GIFT_KEYWORDS.find((k) => k.action === action);
  if (found) {
    return {
      action: found.action,
      displayName: found.displayName,
      defaultDiamonds: found.defaultDiamonds,
    };
  }
  return {
    action: 'other',
    displayName: 'Takı Hediyesi',
    defaultDiamonds: 10,
  };
}
