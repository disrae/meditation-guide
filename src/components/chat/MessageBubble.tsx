import { StyleSheet, Text, View } from 'react-native';

import { Fonts, Palette } from '@/constants/theme';

type MessageBubbleProps = {
  role: 'user' | 'assistant';
  text: string;
};

export function MessageBubble({ role, text }: MessageBubbleProps) {
  const isGuide = role === 'assistant';

  return (
    <View style={[styles.container, isGuide ? styles.guideContainer : styles.userContainer]}>
      <Text style={[styles.meta, !isGuide && styles.userMeta]}>{isGuide ? 'Guide' : 'You'}</Text>
      <Text style={[styles.text, isGuide ? styles.guideText : styles.userText]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    maxWidth: '88%',
    paddingVertical: 11,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
  },
  guideContainer: {
    alignSelf: 'flex-start',
    backgroundColor: '#131821',
    borderColor: '#1f2633',
    borderTopLeftRadius: 6,
  },
  userContainer: {
    alignSelf: 'flex-end',
    backgroundColor: Palette.accent,
    borderColor: '#c1a07c',
    borderTopRightRadius: 6,
  },
  meta: {
    fontSize: 11,
    letterSpacing: 0.2,
    marginBottom: 5,
    color: Palette.stoneMuted,
    opacity: 0.9,
  },
  userMeta: {
    color: '#3f301d',
    opacity: 0.85,
  },
  text: {
    fontSize: 16,
    lineHeight: 25,
  },
  guideText: {
    color: Palette.stone,
    fontFamily: Fonts.serif,
  },
  userText: {
    color: Palette.ink,
    fontFamily: Fonts.sans,
    fontWeight: '500',
  },
});
