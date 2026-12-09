const STORAGE_KEY = 'color_lines_1992_state_v1';
export const TOP_COUNT = 10;

export function defaultTopTable() {
  const list = [{ name: 'Король', score: 100 }];
  for (let i = 1; i < TOP_COUNT; i++) {
    list.push({ name: '- Пусто -', score: 0 });
  }
  return list;
}

export function loadState() {
  const defaults = {
    top: defaultTopTable(),
    lastName: 'Ирина',
    settings: {
      pathHint: true,
      sound: true,
      nextHint: true,
      gfxMode: 'hd', // 'hd' | 'pixel'
      partyMode: true,
      playerLabel: 'Ирина',
      cardSeen: false,
    },
    bestStats: {
      gamesPlayed: 0,
      crownsWon: 0,
    },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw);
    return {
      top: Array.isArray(parsed.top) && parsed.top.length === TOP_COUNT ? parsed.top : defaults.top,
      lastName: typeof parsed.lastName === 'string' ? parsed.lastName : '',
      settings: { ...defaults.settings, ...(parsed.settings || {}) },
      bestStats: { ...defaults.bestStats, ...(parsed.bestStats || {}) },
    };
  } catch {
    return defaults;
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

/**
 * Original Top Ten rule (re/NOTES.md):
 * A new score goes above the first entry whose score is strictly lower
 * (an equal score does not displace).
 */
export function qualifiesForTop(top, score) {
  if (score <= 0) return false;
  return score > top[top.length - 1].score;
}

export function insertTopScore(top, name, score) {
  const cleanName = (name || 'Игрок').trim().slice(0, 13) || 'Игрок';
  const next = top.map((item) => ({ ...item }));
  let idx = next.findIndex((item) => score > item.score);
  if (idx === -1) return { top: next, rank: -1 };
  next.splice(idx, 0, { name: cleanName, score });
  next.length = TOP_COUNT;
  return { top: next, rank: idx };
}
