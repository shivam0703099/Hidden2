import { assets, metro } from '@unbound-app/api';
import { format, messages, useMessages } from '@unbound-app/i18n';
import { useSetting } from '@unbound-app/settings';
import { Image, StyleSheet, Text, View } from 'react-native';

import { parseSnowflakeDate, type DiscordChannel } from '~/lib/hidden';

interface HiddenChannelViewProps {
  channel: DiscordChannel;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  image: {
    width: 96,
    height: 96,
    marginBottom: 16,
  },
  header: {
    fontWeight: '700',
    fontSize: 22,
    textAlign: 'center',
    marginBottom: 8,
  },
  description: {
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  meta: {
    marginTop: 10,
    fontSize: 14,
    textAlign: 'center',
  },
});

export function HiddenChannelView({ channel }: HiddenChannelViewProps) {
  useMessages();
  const showLastMessageDate = useSetting('showLastMessageDate');

  const Theme = metro.common.Theme as Record<string, any> | undefined;
  const bg = Theme?.colors?.BG_BASE_PRIMARY?.hex?.() ?? '#1E1F22';
  const headerColor = Theme?.colors?.HEADER_PRIMARY?.hex?.() ?? '#F2F3F5';
  const bodyColor = Theme?.colors?.HEADER_SECONDARY?.hex?.() ?? '#B5BAC1';

  const lockAssetId =
    assets.getIdByName('nsfw_gate_lock') ?? assets.getIdByName('LockIcon');

  const lastMessageDate = parseSnowflakeDate(channel.lastMessageId);

  return (
    <View style={[styles.container, { backgroundColor: bg }]}>
      {lockAssetId != null ? (
        <Image style={styles.image} source={lockAssetId} resizeMode="contain" />
      ) : null}
      <Text style={[styles.header, { color: headerColor }]}>
        {messages['hiddenView.title']}
      </Text>
      <Text style={[styles.description, { color: bodyColor }]}>
        {messages['hiddenView.description']}
      </Text>
      {showLastMessageDate ? (
        <Text style={[styles.meta, { color: bodyColor }]}>
          {lastMessageDate
            ? format('hiddenView.lastMessage', { date: lastMessageDate })
            : channel.lastMessageId
              ? format('hiddenView.lastMessage', { date: messages['hiddenView.unknownDate'] })
              : messages['hiddenView.noMessages']}
        </Text>
      ) : null}
    </View>
  );
}
