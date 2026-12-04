import { assets, flux, metro, patcher, utils } from '@unbound-app/api';
import { settings } from '@unbound-app/settings';
import { Image, View } from 'react-native';

import { HiddenChannelView } from '~/components/hidden-channel-view';
import { LockIcon } from '~/components/lock-icon';
import {
  getViewChannelPermission,
  isHiddenChannel,
  isHiddenChannelId,
  setOriginalCan,
  type DiscordChannel,
} from '~/lib/hidden';

/**
 * Patches PermissionStore.can so hidden channels pass VIEW_CHANNEL checks
 * while retaining a reference to the original check for isHiddenChannel().
 */
export function patchChannelPermissions() {
  const PermissionStore =
    (flux.getStore('Permission') as Record<string, any> | undefined) ??
    (metro.findByProps('can', 'getChannelPermissions') as Record<string, any> | undefined);

  if (!PermissionStore || typeof PermissionStore.can !== 'function') {
    logger.warn('Channel permissions skipped: Discord moved PermissionStore.');
    return;
  }

  const baseCan = PermissionStore.can.__original ?? PermissionStore.can;
  setOriginalCan(baseCan.bind(PermissionStore));

  patcher.after(PermissionStore, 'can', ({ args, result }) => {
    if (result) return;
    const viewPerm = getViewChannelPermission();
    if (args[0] === viewPerm) {
      return true;
    }
  });
}

/**
 * Patches ReadStateStore unread and mention helpers so hidden channels never
 * show false unread badges or ping counts.
 */
export function patchReadState() {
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

  if (typeof ReadStateStore.hasUnread === 'function') {
    patcher.after(ReadStateStore, 'hasUnread', ({ args, result }) => {
      if (!result) return result;
      return !isHiddenChannelId(args[0]);
    });
  }

  if (typeof ReadStateStore.hasRelevantUnread === 'function') {
    patcher.after(ReadStateStore, 'hasRelevantUnread', ({ args, result }) => {
      if (!result) return result;
      return !isHiddenChannel(args[0]);
    });
  }

  if (typeof ReadStateStore.hasNotableUnread === 'function') {
    patcher.after(ReadStateStore, 'hasNotableUnread', ({ args, result }) => {
      if (!result) return result;
      return !isHiddenChannelId(args[0]);
    });
  }

  if (typeof ReadStateStore.hasUnreadPins === 'function') {
    patcher.after(ReadStateStore, 'hasUnreadPins', ({ args, result }) => {
      const channel = ChannelStore?.getChannel?.(args[0]);
      if (!channel || isHiddenChannel(channel)) return false;
      return result;
    });
  }

  if (typeof ReadStateStore.getMentionCount === 'function') {
    patcher.after(ReadStateStore, 'getMentionCount', ({ args, result }) => {
      return isHiddenChannelId(args[0]) ? 0 : result;
    });
  }
}

/**
 * Patches Discord's message fetcher so opening a hidden channel does not fire
 * unauthorized fetchMessages requests.
 */
export function patchMessageFetcher() {
  const Fetcher =
    (metro.findByProps('fetchMessages', 'sendMessage') as Record<string, any> | undefined) ??
    (metro.findByProps('stores', 'fetchMessages') as Record<string, any> | undefined);

  if (!Fetcher || typeof Fetcher.fetchMessages !== 'function') {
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
 * Patches BaseChannelItem in the channel list to append a LockIcon beside
 * hidden channels.
 */
export function patchChannelList() {
  if (!settings.showLockIcon) return;

  const BaseChannelItem = metro.findByName('BaseChannelItem', { esModules: false }) as
    | Record<string, any>
    | undefined;

  if (!BaseChannelItem || typeof BaseChannelItem.default !== 'function') {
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
 * Patches MessagesConnected to render HiddenChannelView when viewing a hidden
 * channel.
 */
export function patchHiddenChannelView() {
  const MessagesConnected = metro.findByName('MessagesConnected', { esModules: false }) as
    | Record<string, any>
    | undefined;

  if (!MessagesConnected || typeof MessagesConnected.default !== 'function') {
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
 * Patches MainMembers to display a lock graphic instead of an empty or broken
 * member list when swiping right inside a hidden channel.
 */
export function patchMembersDrawer() {
  const MainMembers = metro.findByName('MainMembers', { esModules: false }) as
    | Record<string, any>
    | undefined;

  if (!MainMembers || typeof MainMembers.default !== 'function') {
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
