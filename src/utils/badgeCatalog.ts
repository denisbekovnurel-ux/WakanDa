/**
 * Каталог достижений: 19 тем × 5 рангов = 95 значков.
 * Один источник правды для движка наград, переводов и отображения.
 */

export const BADGE_RANKS = [
  { id: 'bronze', ru: 'Бронза', en: 'Bronze', icon: '🥉' },
  { id: 'silver', ru: 'Серебро', en: 'Silver', icon: '🥈' },
  { id: 'gold', ru: 'Золото', en: 'Gold', icon: '🥇' },
  { id: 'platinum', ru: 'Платина', en: 'Platinum', icon: '💎' },
  { id: 'myth', ru: 'Миф', en: 'Myth', icon: '👑' },
] as const;

export type BadgeRankId = (typeof BADGE_RANKS)[number]['id'];
export type BadgeMetric =
  | 'totalDone'
  | 'bestStreak'
  | 'currentStreak'
  | 'oneOffDone'
  | 'perfectDays'
  | 'activeDays'
  | 'activeHabits'
  | 'allHabits'
  | 'archivedHabits'
  | 'notes'
  | 'priorityDone'
  | 'weekStreakHabits'
  | 'monthStreakHabits'
  | 'dailyHabits'
  | 'monthPerfectDays'
  | 'activeWeekdays'
  | 'comebackHabits'
  | 'longevityDays'
  | 'accuracy';

export interface BadgeTheme {
  id: string;
  ru: string;
  en: string;
  icon: string;
  descriptionRu: string;
  descriptionEn: string;
  metric: BadgeMetric;
  /** Порядок порогов: Бронза, Серебро, Золото, Платина, Миф. */
  thresholds: readonly [number, number, number, number, number];
  /** Суффикс в строке прогресса: «дн.» или «%». */
  unit: '' | 'дн.' | '%';
}

export const BADGE_THEMES: readonly BadgeTheme[] = [
  { id: 'marks', ru: 'Отметки', en: 'Check-ins', icon: '✓', descriptionRu: 'Отмечай привычки каждый день', descriptionEn: 'Check habits every day', metric: 'totalDone', thresholds: [1, 10, 50, 200, 1000], unit: '' },
  { id: 'best-streak', ru: 'Серия рекордов', en: 'Record streak', icon: '🔥', descriptionRu: 'Строй серию без сбоев', descriptionEn: 'Build an unbroken streak', metric: 'bestStreak', thresholds: [1, 7, 30, 100, 365], unit: 'дн.' },
  { id: 'current-streak', ru: 'Серия сейчас', en: 'Live streak', icon: '⚡', descriptionRu: 'Держи серию прямо сейчас', descriptionEn: 'Keep a streak going right now', metric: 'currentStreak', thresholds: [1, 7, 30, 100, 365], unit: 'дн.' },
  { id: 'one-off', ru: 'Закрытые задачи', en: 'Closed tasks', icon: '☑', descriptionRu: 'Закрывай разовые задачи', descriptionEn: 'Close one-off tasks', metric: 'oneOffDone', thresholds: [1, 10, 50, 200, 1000], unit: '' },
  { id: 'perfect-days', ru: 'Идеальные дни', en: 'Perfect days', icon: '✦', descriptionRu: 'Дни без единого пропуска', descriptionEn: 'Days with no misses', metric: 'perfectDays', thresholds: [1, 7, 30, 100, 365], unit: 'дн.' },
  { id: 'active-days', ru: 'Дни с делом', en: 'Active days', icon: '◷', descriptionRu: 'Дни, в которых было дело', descriptionEn: 'Days with completed work', metric: 'activeDays', thresholds: [1, 7, 30, 100, 365], unit: 'дн.' },
  { id: 'active-habits', ru: 'Привычки в работе', en: 'Habits in progress', icon: '✧', descriptionRu: 'Привычки, которые ты ведёшь', descriptionEn: 'Habits you keep tracking', metric: 'activeHabits', thresholds: [1, 3, 5, 10, 25], unit: '' },
  { id: 'all-habits', ru: 'Все привычки', en: 'All habits', icon: '▦', descriptionRu: 'Все созданные привычки', descriptionEn: 'All habits you created', metric: 'allHabits', thresholds: [1, 5, 15, 40, 100], unit: '' },
  { id: 'archive', ru: 'В архиве', en: 'Archived', icon: '⤳', descriptionRu: 'Привычки, завершившие путь', descriptionEn: 'Habits that finished their path', metric: 'archivedHabits', thresholds: [1, 5, 15, 40, 100], unit: '' },
  { id: 'notes', ru: 'Заметки', en: 'Notes', icon: '✎', descriptionRu: 'Записи и заметки', descriptionEn: 'Notes and records', metric: 'notes', thresholds: [1, 5, 20, 100, 500], unit: '' },
  { id: 'priority', ru: 'Важные задачи', en: 'Priority tasks', icon: '★', descriptionRu: 'Важные разовые задачи', descriptionEn: 'High-priority one-off tasks', metric: 'priorityDone', thresholds: [1, 5, 25, 100, 500], unit: '' },
  { id: 'week-streaks', ru: 'Недельные серии', en: 'Week streaks', icon: '♘', descriptionRu: 'Привычки с серией от недели', descriptionEn: 'Habits with a week-long streak', metric: 'weekStreakHabits', thresholds: [1, 3, 5, 10, 25], unit: '' },
  { id: 'month-streaks', ru: 'Месячные серии', en: 'Month streaks', icon: '♛', descriptionRu: 'Привычки с серией от месяца', descriptionEn: 'Habits with a month-long streak', metric: 'monthStreakHabits', thresholds: [1, 3, 5, 10, 25], unit: '' },
  { id: 'daily-habits', ru: 'Каждый день', en: 'Every day', icon: '◎', descriptionRu: 'Привычки на каждый день недели', descriptionEn: 'Habits scheduled for every weekday', metric: 'dailyHabits', thresholds: [1, 3, 5, 10, 25], unit: '' },
  { id: 'month-perfect', ru: 'Идеальный месяц', en: 'Perfect month', icon: '◈', descriptionRu: 'Идеальные дни в текущем месяце', descriptionEn: 'Perfect days in the current month', metric: 'monthPerfectDays', thresholds: [1, 5, 15, 25, 31], unit: 'дн.' },
  { id: 'weekdays', ru: 'Неделя целиком', en: 'Full week', icon: '▣', descriptionRu: 'Дни недели с отметками', descriptionEn: 'Weekdays with check-ins', metric: 'activeWeekdays', thresholds: [1, 2, 4, 6, 7], unit: '' },
  { id: 'comeback', ru: 'Возвращение', en: 'Comeback', icon: '↺', descriptionRu: 'Привычки с возвратом после пропуска', descriptionEn: 'Habits resumed after a miss', metric: 'comebackHabits', thresholds: [1, 3, 5, 10, 25], unit: '' },
  { id: 'longevity', ru: 'Долгий путь', en: 'Long road', icon: '⏳', descriptionRu: 'Дни с первой привычки', descriptionEn: 'Days since your first habit', metric: 'longevityDays', thresholds: [1, 30, 180, 365, 1095], unit: 'дн.' },
  { id: 'accuracy', ru: 'Точность', en: 'Accuracy', icon: '🎯', descriptionRu: 'Средняя доля выполненного', descriptionEn: 'Average completion rate', metric: 'accuracy', thresholds: [10, 30, 50, 75, 90], unit: '%' },
];
