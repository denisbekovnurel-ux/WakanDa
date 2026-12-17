import type { AppState, Badge } from '../types';
import { buildDayPercent, getBestStreak, getStreak } from './calc';
import { BADGE_RANKS, BADGE_THEMES } from './badgeCatalog';
import type { BadgeMetric, BadgeTheme } from './badgeCatalog';
import { translate } from '../i18n';

const FULL_SCHEDULE = [0, 1, 2, 3, 4, 5, 6];

/** Дата ключа вида 2026-11-30 и ISO-строка создаются в локальном времени. */
function parseDate(value?: string): Date | null {
  if (!value) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12)
    : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function progressFor(theme: BadgeTheme, rankIndex: number, value: number): string {
  const target = theme.thresholds[rankIndex];
  const current = Math.min(value, target);
  // «дн.» переводим, чтобы строка прогресса не оставалась русской в EN.
  const suffix = theme.unit === 'дн.' ? ` ${translate('дн.')}` : theme.unit;
  return `${current}/${target}${suffix}`;
}

/**
 * Награды вычисляются из данных, а не хранятся отдельно.
 * Каждая тема имеет 5 порогов — по одному на ранг от Бронзы до Мифа.
 */
export function getBadges({ tasks, oneOffTasks, notes }: Pick<AppState, 'tasks' | 'oneOffTasks' | 'notes'>): Badge[] {
  const today = new Date();
  const activeHabits = tasks.filter((task) => !task.archived);
  const todayKey = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const monthPrefix = todayKey.slice(0, 8);

  let totalDone = 0;
  let perfectDays = 0;
  let activeDays = 0;
  let monthPerfectDays = 0;
  let comebackHabits = 0;
  let weekStreakHabits = 0;
  let monthStreakHabits = 0;
  let dailyHabits = 0;
  const weekdays = new Set<number>();
  const dayPercents: number[] = [];
  const dateKeys = new Set<string>();
  const bestByTask: number[] = [];

  for (const task of tasks) {
    const history = task.history || {};
    const schedule = task.schedule || FULL_SCHEDULE;
    const best = getBestStreak(history, schedule, task.pauseRanges || []);
    bestByTask.push(best);
    if (best >= 7) weekStreakHabits += 1;
    if (best >= 30) monthStreakHabits += 1;
    if (!task.archived && schedule.length >= 7) dailyHabits += 1;
    Object.keys(history).forEach((key) => dateKeys.add(key));
    const values = Object.values(history);
    if (values.includes('done') && values.includes('failed')) comebackHabits += 1;
    totalDone += values.filter((value) => value === 'done').length;
  }

  for (const key of dateKeys) {
    const date = parseDate(key);
    if (!date) continue;
    const percent = buildDayPercent(tasks, key, date, today);
    if (percent === null) continue;
    dayPercents.push(percent);
    if (percent >= 1) {
      perfectDays += 1;
      if (key.startsWith(monthPrefix)) monthPerfectDays += 1;
    }
    const hasDone = tasks.some((task) => task.history?.[key] === 'done');
    if (hasDone) {
      activeDays += 1;
      weekdays.add(date.getDay());
    }
  }

  const createdDates = tasks.map((task) => parseDate(task.createdAt)).filter((date): date is Date => date !== null);
  const firstDate = createdDates.length ? new Date(Math.min(...createdDates.map((date) => date.getTime()))) : null;
  const longevityDays = firstDate ? Math.max(0, Math.floor((today.getTime() - firstDate.getTime()) / 86_400_000)) : 0;
  const accuracy = dayPercents.length
    ? Math.round((dayPercents.reduce((sum, percent) => sum + percent, 0) / dayPercents.length) * 100)
    : 0;

  const metrics: Record<BadgeMetric, number> = {
    totalDone,
    bestStreak: Math.max(0, ...bestByTask),
    currentStreak: Math.max(
      0,
      ...activeHabits.map((task) => getStreak(task.history || {}, task.schedule || FULL_SCHEDULE, today, task.pauseRanges || [])),
    ),
    oneOffDone: oneOffTasks.filter((task) => task.done).length,
    perfectDays,
    activeDays,
    activeHabits: activeHabits.length,
    allHabits: tasks.length,
    archivedHabits: tasks.length - activeHabits.length,
    notes: Object.values(notes).filter((value) => Boolean(value?.trim())).length,
    priorityDone: oneOffTasks.filter((task) => task.done && task.priority === 'high').length,
    weekStreakHabits,
    monthStreakHabits,
    dailyHabits,
    monthPerfectDays,
    activeWeekdays: weekdays.size,
    comebackHabits,
    longevityDays,
    accuracy,
  };

  return BADGE_RANKS.flatMap((rank, rankIndex) =>
    BADGE_THEMES.map((theme) => {
      const value = metrics[theme.metric];
      return {
        id: `${theme.id}-${rank.id}`,
        icon: theme.icon,
        // Ранг показываем отдельной группой, поэтому в заголовке только тема.
        title: theme.ru,
        description: theme.descriptionRu,
        unlocked: value >= theme.thresholds[rankIndex],
        progress: progressFor(theme, rankIndex, value),
        rank: rank.id,
      };
    }),
  );
}
