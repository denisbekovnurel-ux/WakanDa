import { useCallback, useEffect } from 'react';
import { pluralize } from '../utils/pluralize';
import { useFeedback } from '../components/FeedbackContext';
import { useAuth } from '../auth/AuthContext';
import { translate } from '../i18n';
import type { OneOffTask } from '../types';

const PERIODIC_SYNC_TAG = 'wakanda-daily-reminder';
// Как и сервер, догоняем пропущенное напоминание в пределах трёх часов.
const DAILY_GRACE_MS = 3 * 60 * 60 * 1000;
// Напоминание о разовой задаче полезно и спустя сутки: задача всё ещё не закрыта.
const ONE_OFF_GRACE_MS = 24 * 60 * 60 * 1000;

interface PeriodicSyncManager {
  register: (tag: string, options?: { minInterval: number }) => Promise<void>;
}

type PeriodicSyncRegistration = ServiceWorkerRegistration & {
  periodicSync?: PeriodicSyncManager;
};

export interface ReminderSettings {
  enabled: boolean;
  reminderTimes: string[];
  oneOffTasks: OneOffTask[];
  pendingHabits: number;
  todayKey: string;
}

async function getActiveServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  // В dev service worker не регистрируется, и `ready` ждал бы вечно.
  const registrations = await navigator.serviceWorker.getRegistrations();
  if (!registrations.length) return null;
  return navigator.serviceWorker.ready;
}

let audioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioContext || audioContext.state === 'closed') audioContext = new Ctx();
  return audioContext;
}

/** Короткий мягкий сигнал. Вызывается из пользовательских сценариев/таймера вкладки. */
export async function playReminderSound(): Promise<void> {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') await ctx.resume();
    const start = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5-E5-G5, дружелюбный аккорд
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const at = start + index * 0.12;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.32);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.34);
    });
  } catch {
    // Звук не критичен: уведомление всё равно показываем.
  }
}

async function showLocalReminder(message: string, title = translate('WakanDa — время свериться')): Promise<boolean> {
  void playReminderSound();
  try {
    const registration = await getActiveServiceWorker();
    if (registration) {
      const options: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
        body: message,
        icon: '/icons/icon.svg',
        badge: '/icons/icon.svg',
        tag: `wakanda-local-${title}`,
        renotify: true,
        silent: false,
        vibrate: [200, 100, 200, 100, 300],
      };
      await registration.showNotification(title, options);
    } else {
      new Notification(title, { body: message, icon: '/icons/icon.svg', silent: false });
    }
    return true;
  } catch {
    try {
      new Notification(title, { body: message, icon: '/icons/icon.svg', silent: false });
      return true;
    } catch {
      // уведомление не показали — фиксируем успех только после реальной отправки
      return false;
    }
  }
}

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return false;
  }
}

function writeFlag(key: string): void {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // приватный режим: на время сессии просто не повторимся чаще интервала
  }
}

async function registerPeriodicSync(): Promise<void> {
  try {
    if (!('serviceWorker' in navigator) || !('Notification' in window)) return;
    const registration = await getActiveServiceWorker() as PeriodicSyncRegistration | null;
    if (!registration) return;
    const periodicSync = registration.periodicSync;
    if (!periodicSync) return;
    await periodicSync.register(PERIODIC_SYNC_TAG, {
      minInterval: 12 * 60 * 60 * 1000, // браузер может увеличить интервал сам
    });
  } catch {
    // periodicBackgroundSync поддерживается только в части браузеров — тихо отступаем
  }
}

/**
 * Единственное место, где живёт локальная логика напоминаний.
 * Честно: без фоновой синхронизации уведомление приходит, только пока сайт открыт.
 */
export function useReminders({ enabled, reminderTimes, oneOffTasks, pendingHabits, todayKey }: ReminderSettings) {
  const { notify } = useFeedback();
  const { user } = useAuth();
  const userId = user?.id ?? 'anon';
  const timesKey = reminderTimes.join(',');

  useEffect(() => {
    if (!enabled) return undefined;
    const times = timesKey.split(',').filter(Boolean);

    async function checkReminder() {
      if (pendingHabits === 0 || !('Notification' in window) || Notification.permission !== 'granted') return;
      // Когда вкладка скрыта, не показываем сразу; при возврате сработают
      // visibilitychange/focus, а grace-окно позволит догнать пропущенный слот.
      if (document.visibilityState === 'hidden') return;
      const now = new Date();
      // Проверяем каждый слот отдельно. Напоминание, которое уже ушло, не
      // повторяем: ключ в localStorage привязан ко времени и дате.
      const due = times.filter((time) => {
        const [hours, minutes] = String(time).split(':').map(Number);
        if (!Number.isInteger(hours) || !Number.isInteger(minutes)) return false;
        const target = new Date(now);
        target.setHours(hours, minutes, 0, 0);
        const diff = now.getTime() - target.getTime();
        return diff >= 0 && diff <= DAILY_GRACE_MS;
      });
      if (!due.length) return;

      // Локальное напоминание оставляем как подстраховку даже при наличии push:
      // на Render free сервер может спать и не отправить push вовремя.
      // localStorage-ключ не даёт показать один и тот же слот дважды.

      const message = translate('Осталось отметить {count} {unit}.', {
        count: pendingHabits,
        unit: pluralize(pendingHabits, 'привычку', 'привычки', 'привычек'),
      });
      for (const time of due) {
        const key = `wakanda-last-reminder:${userId}:${todayKey}:${time}`;
        if (readFlag(key)) continue;
        if (await showLocalReminder(message)) writeFlag(key);
      }
    }

    const interval = window.setInterval(checkReminder, 15000);
    document.addEventListener('visibilitychange', checkReminder);
    window.addEventListener('focus', checkReminder);
    checkReminder();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', checkReminder);
      window.removeEventListener('focus', checkReminder);
    };
  }, [enabled, timesKey, pendingHabits, todayKey, userId]);

  // Напоминания о разовых задачах не зависят от ежедневного переключателя:
  // если пользователь выбрал время для задачи, он ждёт уведомление.
  useEffect(() => {
    const scheduled = oneOffTasks.filter((task) => !task.done && task.reminderAt);
    if (!scheduled.length) return undefined;

    async function checkOneOff() {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      // ??????? ??????: ??? ???????? ? ?????????? ???????? ???? ? grace-????.
      if (document.visibilityState === 'hidden') return;
      const now = Date.now();
      for (const task of scheduled) {
        const at = task.reminderAt ? Date.parse(task.reminderAt) : Number.NaN;
        if (!Number.isFinite(at) || at > now || now - at > ONE_OFF_GRACE_MS) continue;
        const key = `wakanda-oneoff-reminder:${userId}:${task.id}:${task.reminderAt}`;
        if (readFlag(key)) continue;
        if (await showLocalReminder(task.title, translate('WakanDa — напоминание о задаче'))) writeFlag(key);
      }
    }

    const interval = window.setInterval(checkOneOff, 15000);
    document.addEventListener('visibilitychange', checkOneOff);
    window.addEventListener('focus', checkOneOff);
    checkOneOff();
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', checkOneOff);
      window.removeEventListener('focus', checkOneOff);
    };
  }, [oneOffTasks, userId]);

  const enable = useCallback(async () => {
    if (!('Notification' in window)) {
      notify('Этот браузер не поддерживает уведомления. Напоминание останется в заголовке сайта.', { tone: 'warning' });
      return false;
    }
    try {
      const permission = await Notification.requestPermission();
      if (permission === 'granted') {
        void registerPeriodicSync();
        return true;
      }
      notify('Разреши уведомления для этого сайта в настройках браузера, чтобы получать напоминания.', { tone: 'warning' });
      return false;
    } catch {
      notify('Браузер не смог запросить разрешение. Разреши уведомления в настройках сайта.', { tone: 'error' });
      return false;
    }
  }, [notify]);

  return { enable };
}
