import { patcher } from '@unbound-app/api';
import { SettingsPanel } from '@unbound-app/settings';

import { resetOriginalCan } from '~/lib/hidden';
import {
  patchChannelList,
  patchChannelPermissions,
  patchHiddenChannelView,
  patchMembersDrawer,
  patchMessageFetcher,
  patchReadState,
} from '~/patches';

export function start() {
  patchChannelPermissions();
  patchReadState();
  patchMessageFetcher();
  patchChannelList();
  patchHiddenChannelView();
  patchMembersDrawer();
}

export function stop() {
  patcher.unpatchAll();
  resetOriginalCan();
}

export { SettingsPanel };
