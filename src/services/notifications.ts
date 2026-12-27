import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { translate } from '../i18n';
import { DAY, isOverdue, isToday, ltr } from '../logic';
import type { Data } from '../types';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const CHANNEL = 'maintenance';
let queue: Promise<void> = Promise.resolve();

/** Rebuilds every scheduled notification. Android restores them after a reboot. */
export function syncNotifications(data: Data) {
  queue = queue.catch(() => {}).then(() => rebuild(data));
  return queue;
}

async function rebuild(data: Data) {
  if (Platform.OS === 'web') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'Maintenance', importance: Notifications.AndroidImportance.HIGH });
  await Notifications.cancelAllScheduledNotificationsAsync();
  const { lang, reminders, summary, summaryHour } = data.settings;
  const now = Date.now();
  const at = (date: number, title: string, body: string, taskId?: string) =>
    Notifications.scheduleNotificationAsync({
      content: { title, body, data: taskId ? { taskId } : {} },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date, channelId: CHANNEL },
    });

  if (reminders) {
    const open = data.tasks.filter((t) => t.reminder && t.status !== 'done' && t.at > now).sort((a, b) => a.at - b.at);
    for (const t of open.slice(0, 200)) await at(t.at, `${translate('task', lang)} ${ltr(t.componentCode || t.place)}`, t.fault, t.id);
    for (const p of data.plans.filter((p) => p.active)) {
      // Several future dates, so reminders continue even if the app stays closed.
      for (let i = 0; i < 4; i++) {
        const date = p.next + i * p.days * DAY;
        if (date > now) await at(date, translate('preventive', lang), `${ltr(p.componentCode)} · ${p.title}`);
      }
    }
  }
  if (summary) {
    for (let i = 0; i < 14; i++) {
      const d = new Date();
      d.setDate(d.getDate() + i);
      d.setHours(summaryHour, 0, 0, 0);
      const when = d.getTime();
      if (when <= now) continue;
      const overdue = data.tasks.filter((t) => isOverdue(t, when)).length;
      const today = data.tasks.filter((t) => isToday(t, when) && t.at >= when).length;
      if (overdue + today === 0) continue;
      await at(when, translate('summary', lang), translate('summaryText', lang).replace('{a}', ltr(overdue)).replace('{b}', ltr(today)));
    }
  }
}
