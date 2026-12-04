import { defineSettings, setting } from '@unbound-app/settings/schema';

export default defineSettings({
  showLockIcon: setting.boolean({
    title: 'settings.showLockIcon.title',
    subtitle: 'settings.showLockIcon.subtitle',
    default: true,
  }),
  hideUnreadBadges: setting.boolean({
    title: 'settings.hideUnreadBadges.title',
    subtitle: 'settings.hideUnreadBadges.subtitle',
    default: true,
  }),
  showLastMessageDate: setting.boolean({
    title: 'settings.showLastMessageDate.title',
    subtitle: 'settings.showLastMessageDate.subtitle',
    default: true,
  }),
});
