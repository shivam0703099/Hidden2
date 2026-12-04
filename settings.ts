import { defineSettings, setting } from '@unbound-app/settings/schema';

export default defineSettings({
  showLockIcon: setting.boolean({
    title: 'SHOW_LOCK_ICON',
    subtitle: 'SHOW_LOCK_ICON_SUBTITLE',
    default: true,
  }),
  hideUnreadBadges: setting.boolean({
    title: 'HIDE_UNREAD_BADGES',
    subtitle: 'HIDE_UNREAD_BADGES_SUBTITLE',
    default: true,
  }),
  showLastMessageDate: setting.boolean({
    title: 'SHOW_LAST_MESSAGE_DATE',
    subtitle: 'SHOW_LAST_MESSAGE_DATE_SUBTITLE',
    default: true,
  }),
});
