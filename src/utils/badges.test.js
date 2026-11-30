import { describe, expect, it } from 'vitest';
import { getBadges } from './badges';
import { BADGE_RANKS, BADGE_THEMES } from './badgeCatalog';
import { EN } from '../i18n/messages.en';

function makeState({ tasks = [], oneOffTasks = [], notes = {} } = {}) {
  return { tasks, oneOffTasks, notes };
}

function habit(id, history = {}, overrides = {}) {
  return {
    id,
    title: id,
    history,
    createdAt: undefined,
    schedule: [0, 1, 2, 3, 4, 5, 6],
    archived: false,
    pauseRanges: [],
    ...overrides,
  };
}

describe('каталог достижений', () => {
  it('состоит из 19 тем по 5 рангов — всего 95 значков', () => {
    expect(BADGE_THEMES).toHaveLength(19);
    expect(BADGE_RANKS).toHaveLength(5);
    const badges = getBadges(makeState());
    expect(badges).toHaveLength(95);
    expect(new Set(badges.map((badge) => badge.id)).size).toBe(95);
    for (const rank of BADGE_RANKS) {
      expect(badges.filter((badge) => badge.rank === rank.id)).toHaveLength(19);
    }
  });

  it('все строки каталога переведены на английский', () => {
    const source = [
      ...BADGE_RANKS.map((rank) => rank.ru),
      ...BADGE_THEMES.flatMap((theme) => [theme.ru, theme.descriptionRu]),
      'дн.',
    ];
    const missing = source.filter((text) => !(text in EN));
    expect(missing).toEqual([]);
  });
});

describe('getBadges', () => {
  it('на пустом состоянии все достижения закрыты', () => {
    expect(getBadges(makeState()).every((badge) => !badge.unlocked)).toBe(true);
  });

  it('отмечает бронзовые достижения по всем метрикам', () => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const state = makeState({
      tasks: [habit('reading', { [key]: 'done' })],
      oneOffTasks: [{ id: 'task', title: 'task', done: true, createdAt: undefined, deadline: key, priority: 'high' }],
      notes: { note: 'заметка' },
    });
    const unlocked = new Set(getBadges(state).filter((badge) => badge.unlocked).map((badge) => badge.id));
    for (const id of [
      'marks-bronze',
      'best-streak-bronze',
      'current-streak-bronze',
      'one-off-bronze',
      'perfect-days-bronze',
      'active-days-bronze',
      'active-habits-bronze',
      'all-habits-bronze',
      'notes-bronze',
      'priority-bronze',
      'daily-habits-bronze',
      'weekdays-bronze',
      'accuracy-bronze',
    ]) {
      expect(unlocked.has(id), `${id} должен быть открыт`).toBe(true);
    }
  });

  it('следующий ранг остаётся закрытым и показывает прогресс', () => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const badges = getBadges(makeState({ tasks: [habit('reading', { [key]: 'done' })] }));
    const silver = badges.find((badge) => badge.id === 'marks-silver');
    expect(silver.unlocked).toBe(false);
    expect(silver.progress).toBe('1/10');
  });
});
