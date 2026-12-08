import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { expoNoticeScheduler } from './expoNoticeScheduler';

jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  setNotificationChannelAsync: jest.fn().mockResolvedValue(undefined),
  getPermissionsAsync: jest.fn(),
  requestPermissionsAsync: jest.fn(),
  cancelAllScheduledNotificationsAsync: jest.fn().mockResolvedValue(undefined),
  scheduleNotificationAsync: jest.fn().mockResolvedValue('id'),
  AndroidImportance: { DEFAULT: 3 },
  AndroidNotificationVisibility: { PRIVATE: 2 },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));

const mocked = jest.mocked(Notifications);
const granted = (value: boolean) =>
  ({ granted: value }) as Notifications.NotificationPermissionsStatus;

beforeEach(() => {
  jest.clearAllMocks();
  Platform.OS = 'android';
});

describe('expoNoticeScheduler', () => {
  it('crea el canal «avisos» antes de pedir el permiso', async () => {
    mocked.getPermissionsAsync.mockResolvedValue(granted(false));
    mocked.requestPermissionsAsync.mockResolvedValue(granted(true));
    expect(await expoNoticeScheduler.requestPermission()).toBe(true);
    expect(mocked.setNotificationChannelAsync).toHaveBeenCalledWith(
      'avisos',
      expect.objectContaining({ name: 'Avisos del día', lockscreenVisibility: 2 }),
    );
  });

  it('no vuelve a pedir el permiso si ya está concedido', async () => {
    mocked.getPermissionsAsync.mockResolvedValue(granted(true));
    expect(await expoNoticeScheduler.requestPermission()).toBe(true);
    expect(mocked.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('cancela lo programado y agenda cada aviso con trigger de fecha', async () => {
    const at = new Date(2026, 10, 12, 9, 0, 0);
    await expoNoticeScheduler.replaceAll([{ at, title: 'T', body: 'B' }]);
    expect(mocked.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(mocked.scheduleNotificationAsync).toHaveBeenCalledWith({
      content: { title: 'T', body: 'B' },
      trigger: { type: 'date', date: at, channelId: 'avisos' },
    });
  });
});
