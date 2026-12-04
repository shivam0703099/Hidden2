import { assets, flux, metro, patcher, utils } from '@unbound-app/api';
import { settings } from '@unbound-app/settings';
import { Image, View } from 'react-native';

import { HiddenChannelView } from '~/components/hidden-channel-view';
import { LockIcon } from '~/components/lock-icon';
import {
  getViewChannelPermission,
  isBypassingPermissionPatch,
  isHiddenChannel,
  isHiddenChannelId,
  type DiscordChannel,
} from '~/lib/hidden';

/**
 * @description Allows hidden channels to pass VIEW_CHANNEL permission checks.
 * Patches `can` on Discord's `PermissionStore` using a re-entrancy guard so
 * `isHiddenChannel()` can query the real permission lazily without touching internals.
 */
export function patchChannelPermissions(): void {
  const PermissionStore =
    (flux.getStore('Permission') as Record<string, any> | undefined) ??
    (metro.findByProps('can', 'getChannelPermissions') as Record<string, any> | undefined);

  if (!PermissionStore) {
    logger.warn('Channel permissions skipped: Discord moved PermissionStore.');
    return;
  }

  patcher.instead(PermissionStore, 'can', ({ args, original, this: self }) => {
    if (isBypassingPermissionPatch()) {
      return original.apply(self, args);
    }

    if (args[0] === getViewChannelPermission()) {
      return true;
    }

    return original.apply(self, args);
  });
}

/**
 * @description Suppresses unread badges and mention counts on hidden channels.
 * Patches `hasUnread`, `hasRelevantUnread`, `hasNotableUnread`, `hasUnreadPins`,
 * and `getMentionCount` on Discord's `ReadStateStore`.
 */
export function patchReadState(): void {
  if (!settings.hideUnreadBadges) return;

  const ReadStateStore =
    (flux.getStore('ReadState') as Record<string, any> | undefined) ??
    (metro.findByProps('hasUnread', 'getMentionCount') as Record<string, any> | undefined);

  if (!ReadStateStore) {
    logger.warn('Read state suppression skipped: Discord moved ReadStateStore.');
    return;
  }

  const ChannelStore = flux.getStore('Channel') as
    | { getChannel?: (id: string) => DiscordChannel | undefined }
    | undefined;

  patcher.after(ReadStateStore, 'hasUnread', ({ args, result }) => {
    if (!result) return result;
    return !isHiddenChannelId(args[0]);
  });

  patcher.after(ReadStateStore, 'hasRelevantUnread', ({ args, result }) => {
    if (!result) return result;
    return !isHiddenChannel(args[0]);
  });

  patcher.after(ReadStateStore, 'hasNotableUnread', ({ args, result }) => {
    if (!result) return result;
    return !isHiddenChannelId(args[0]);
  });

  patcher.after(ReadStateStore, 'hasUnreadPins', ({ args, result }) => {
    const channel = ChannelStore?.getChannel?.(args[0]);
    if (!channel || isHiddenChannel(channel)) return false;
    return result;
  });

  patcher.after(ReadStateStore, 'getMentionCount', ({ args, result }) => {
    return isHiddenChannelId(args[0]) ? 0 : result;
  });
}

/**
 * @description Prevents unauthorized message fetches when opening a hidden channel.
 * Patches `fetchMessages` on Discord's message actions module and clears
 * `loadingMore` on `ChannelMessages`.
 */
export function patchMessageFetcher(): void {
  const Fetcher =
    (metro.findByProps('fetchMessages', 'sendMessage') as Record<string, any> | undefined) ??
    (metro.findByProps('stores', 'fetchMessages') as Record<string, any> | undefined);

  if (!Fetcher) {
    logger.warn('Message fetch guard skipped: Discord moved MessageActions.fetchMessages.');
    return;
  }

  const ChannelMessages = metro.findByProps('getOrCreate') as
    | { getOrCreate?: (channelId: string) => { loadingMore?: boolean } | undefined }
    | undefined;

  patcher.instead(Fetcher, 'fetchMessages', ({ args, original, this: self }) => {
    const channelId = args[0]?.channelId;
    if (isHiddenChannelId(channelId)) {
      const cache = ChannelMessages?.getOrCreate?.(channelId);
      if (cache) cache.loadingMore = false;
      return;
    }

    return original.apply(self, args);
  });
}

/**
 * @description Appends a LockIcon beside hidden channels in the channel list.
 * Patches `default` on Discord's `BaseChannelItem` module (`interop: false`).
 */
export function patchChannelList(): void {
  if (!settings.showLockIcon) return;

  const BaseChannelItem = metro.findByName('BaseChannelItem', { interop: false }) as
    | Record<string, any>
    | undefined;

  if (!BaseChannelItem) {
    logger.warn('Channel list lock badge skipped: Discord moved BaseChannelItem.');
    return;
  }

  patcher.react.after(BaseChannelItem, 'default', ({ props, result }) => {
    const channel: DiscordChannel | undefined = props?.channel;
    if (!isHiddenChannel(channel) || !result) return result;

    const container = utils.react.findComponent(
      result,
      (node: any) => node !== result && Array.isArray(node?.props?.children),
    ) as { props?: { children?: unknown[] } } | undefined;

    if (container?.props?.children) {
      container.props.children.push(<LockIcon key="unbound-shc-lock" />);
    }

    return result;
  });
}

/**
 * @description Renders HiddenChannelView instead of the message list for hidden channels.
 * Patches `default` on Discord's `MessagesConnected` module (`interop: false`).
 */
export function patchHiddenChannelView(): void {
  const MessagesConnected = metro.findByName('MessagesConnected', { interop: false }) as
    | Record<string, any>
    | undefined;

  if (!MessagesConnected) {
    logger.warn('Hidden channel screen skipped: Discord moved MessagesConnected.');
    return;
  }

  patcher.react.after(MessagesConnected, 'default', ({ props, result }) => {
    const channel: DiscordChannel | undefined = props?.channel ?? result?.props?.channel;
    if (!isHiddenChannel(channel)) return result;

    return <HiddenChannelView channel={channel!} />;
  });
}

/**
 * @description Replaces the member list drawer with a lock icon for hidden channels.
 * Patches `default` on Discord's `MainMembers` module (`interop: false`).
 */
export function patchMembersDrawer(): void {
  const MainMembers = metro.findByName('MainMembers', { interop: false }) as
    | Record<string, any>
    | undefined;

  if (!MainMembers) {
    logger.warn('Members drawer guard skipped: Discord moved MainMembers.');
    return;
  }

  patcher.react.after(MainMembers, 'default', ({ props, result }) => {
    const channel: DiscordChannel | undefined = props?.channel ?? result?.props?.channel;
    if (!isHiddenChannel(channel)) return result;

    const lockAssetId =
      assets.getIdByName('nsfw_gate_lock') ?? assets.getIdByName('LockIcon');

    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        {lockAssetId != null ? (
          <Image style={{ width: 75, height: 75 }} source={lockAssetId} resizeMode="contain" />
        ) : null}
      </View>
    );
  });
}
