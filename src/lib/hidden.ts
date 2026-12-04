import { flux, metro } from '@unbound-app/api';

export interface DiscordChannel {
  id: string;
  type: number;
  name?: string;
  topic?: string | null;
  lastMessageId?: string | null;
}

type CanFn = (permission: bigint | number, channel: DiscordChannel) => boolean;

const DISCORD_EPOCH = 1420070400000n;
const VIEW_CHANNEL_FALLBACK = 1024n;
const DM_CHANNEL_TYPES = new Set([1, 3]);

let originalCanFn: CanFn | null = null;

export function setOriginalCan(fn: CanFn) {
  originalCanFn = fn;
}

export function resetOriginalCan() {
  originalCanFn = null;
}

export function getViewChannelPermission(): bigint | number {
  const perms = (metro.common.Constants as Record<string, any> | undefined)?.Permissions;
  return perms?.VIEW_CHANNEL ?? VIEW_CHANNEL_FALLBACK;
}

export function isHiddenChannel(channel: DiscordChannel | null | undefined): boolean {
  if (!channel || DM_CHANNEL_TYPES.has(channel.type)) return false;
  if (!originalCanFn) return false;

  try {
    return !originalCanFn(getViewChannelPermission(), channel);
  } catch {
    return false;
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
