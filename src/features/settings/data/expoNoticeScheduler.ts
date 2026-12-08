import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { NoticeScheduler, ScheduledNotice } from '../domain/noticeScheduler';

export const NOTICE_CHANNEL_ID = 'avisos';

// Con la app abierta también se muestra el aviso, sin sonido.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

async function ensureChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(NOTICE_CHANNEL_ID, {
    name: 'Avisos del día',
    // eslint-disable-next-line import/namespace -- el tipo existe; la regla no resuelve este export.
    importance: Notifications.AndroidImportance.DEFAULT,
    // Con el teléfono bloqueado no se muestra el contenido del aviso.
    // eslint-disable-next-line import/namespace -- el tipo existe; la regla no resuelve este export.
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PRIVATE,
  });
}

/** Notificaciones locales con expo-notifications (sin push remotas). */
export const expoNoticeScheduler: NoticeScheduler = {
  async hasPermission() {
    try {
      return (await Notifications.getPermissionsAsync()).granted;
    } catch {
      return false;
    }
  },

  async requestPermission() {
    try {
      // En Android 13+ el canal tiene que existir antes de pedir el permiso.
      await ensureChannel();
      const current = await Notifications.getPermissionsAsync();
      if (current.granted) return true;
      return (await Notifications.requestPermissionsAsync()).granted;
    } catch {
      return false;
    }
  },

  async replaceAll(notices: ScheduledNotice[]) {
    await ensureChannel();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const notice of notices) {
      await Notifications.scheduleNotificationAsync({
        content: { title: notice.title, body: notice.body },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: notice.at,
          channelId: NOTICE_CHANNEL_ID,
        },
      });
    }
  },

  async cancelAll() {
    try {
      await Notifications.cancelAllScheduledNotificationsAsync();
    } catch {
      // Sin nada programado no hay qué cancelar.
    }
  },
};
