import { patcher } from '@unbound-app/api';

import { resetHiddenState } from '~/lib/hidden';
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
  resetHiddenState();
}
