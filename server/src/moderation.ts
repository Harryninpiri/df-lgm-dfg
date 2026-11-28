const BLOCKED_WORDS = [
  'amk',
  'aq',
  'mk',
  'oc',
  'oç',
  'orospu',
  'piç',
  'pic',
  'siktir',
  'sikim',
  'yarrak',
  'yarak',
  'göt',
  'gotveren',
  'kahpe',
  'puşt',
  'ibne',
  'pezevenk',
  'fuck',
  'shit',
  'bitch',
];

const BLOCKED_REGEX = new RegExp(
  `\\b(${BLOCKED_WORDS.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})\\b`,
  'gi'
);

/**
 * Masks Turkish/English profanity in chat messages while keeping harmless messages untouched.
 */
export function sanitizeComment(comment: string): { text: string; wasFiltered: boolean } {
  let wasFiltered = false;
  const text = comment.replace(BLOCKED_REGEX, (match) => {
    wasFiltered = true;
    return '*'.repeat(match.length);
  });
  return { text, wasFiltered };
}
