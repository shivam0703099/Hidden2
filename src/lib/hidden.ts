import { flux, metro } from '@unbound-app/api';

export interface DiscordChannel {
  id: string;
  type: number;
  name?: string;
  topic?: string | null;
  lastMessageId?: string | null;
}

const DISCORD_EPOCH = 1420070400000n;
const VIEW_CHANNEL_FALLBACK = 1024n;
const DM_CHANNEL_TYPES = new Set([1, 3]);

let bypassPermissionPatch = false;

export function isBypassingPermissionPatch(): boolean {
  return bypassPermissionPatch;
}

export function resetHiddenState(): void {
  bypassPermissionPatch = false;
}

export function getViewChannelPermission(): bigint | number {
  const perms = (metro.common.Constants as Record<string, any> | undefined)?.Permissions;
  return perms?.VIEW_CHANNEL ?? VIEW_CHANNEL_FALLBACK;
}

export function isHiddenChannel(channel: DiscordChannel | null | undefined): boolean {
  if (!channel || DM_CHANNEL_TYPES.has(channel.type)) return false;

  const PermissionStore =
    (flux.getStore('Permission') as Record<string, any> | undefined) ??
    (metro.findByProps('can', 'getChannelPermissions') as Record<string, any> | undefined);

  if (!PermissionStore || typeof PermissionStore.can !== 'function') {
    return false;
  }

  bypassPermissionPatch = true;
  try {
    return !PermissionStore.can(getViewChannelPermission(), channel);
  } catch {
    return false;
  } finally {
    bypassPermissionPatch = false;
  }
}

export function isHiddenChannelId(channelId: string | null | undefined): boolean {
  if (!channelId) return false;
  const ChannelStore = flux.getStore('Channel') as
    | { getChannel?: (id: string) => DiscordChannel | undefined }
    | undefined;
  const channel = ChannelStore?.getChannel?.(channelId);
  return isHiddenChannel(channel);
}

export function parseSnowflakeDate(snowflake: string | null | undefined): string | null {
  if (!snowflake) return null;
  try {
    const id = BigInt(snowflake);
    const timestamp = Number((id >> 22n) + DISCORD_EPOCH);
    if (!Number.isFinite(timestamp)) return null;
    return new Date(timestamp).toLocaleString();
  } catch {
    return null;
  }
}
