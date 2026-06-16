import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { Palette } from '@/constants/theme';

type ChatInputProps = {
  onSend: (text: string) => void;
  disabled?: boolean;
  hasQuickReplies?: boolean;
};

export function ChatInput({ onSend, disabled, hasQuickReplies = false }: ChatInputProps) {
  const [text, setText] = useState('');
  const hasText = text.trim().length > 0;
  const isSendDisabled = disabled || !hasText;

  const handleSend = () => {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder={hasQuickReplies ? 'Or type your own answer…' : 'Write your reply…'}
        placeholderTextColor={Palette.stoneMuted}
        multiline
        editable={!disabled}
        onSubmitEditing={handleSend}
        blurOnSubmit={false}
        returnKeyType="send"
        textAlignVertical="top"
      />
      <Pressable
        style={({ pressed }) => [
          styles.sendButton,
          pressed && !isSendDisabled && styles.sendPressed,
          isSendDisabled && styles.sendDisabled,
        ]}
        onPress={handleSend}
        disabled={isSendDisabled}
      >
        <Text style={[styles.sendText, isSendDisabled && styles.sendTextDisabled]}>Send</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 16,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    color: Palette.stone,
    fontSize: 16,
    lineHeight: 20,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    borderRadius: 22,
    backgroundColor: '#151b25',
    borderWidth: 1,
    borderColor: '#202838',
  },
  sendButton: {
    height: 44,
    minWidth: 62,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderRadius: 22,
    backgroundColor: Palette.accent,
  },
  sendPressed: {
    backgroundColor: Palette.accentMuted,
  },
  sendDisabled: {
    backgroundColor: '#1f2633',
    borderWidth: 1,
    borderColor: '#2a3342',
  },
  sendText: {
    color: Palette.ink,
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 18,
  },
  sendTextDisabled: {
    color: Palette.stoneMuted,
  },
});
