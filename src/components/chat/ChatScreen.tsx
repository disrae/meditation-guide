import { useEffect, useRef } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PracticeMode } from '@/components/practice/PracticeMode';
import { Palette } from '@/constants/theme';
import { useChatSession } from '@/hooks/useChatSession';
import { useNetwork } from '@/hooks/useNetwork';
import { useProfile } from '@/hooks/useProfile';

import { ChatInput } from './ChatInput';
import { MessageBubble } from './MessageBubble';
import { QuickChips } from './QuickChips';
import { StreamingIndicator } from './StreamingIndicator';
import { TimerOffer } from './TimerOffer';

export function ChatScreen() {
  const listRef = useRef<FlatList<{ id: string; role: 'user' | 'assistant'; text: string }> | null>(
    null
  );
  const { isConnected } = useNetwork();
  const { profile, isLoading: profileLoading, error: profileError, setProfile: saveProfileState } =
    useProfile();
  const {
    messages,
    chips,
    isStreaming,
    error,
    practice,
    openSession,
    sendMessage,
    startPractice,
    completePractice,
    setProfile,
  } = useChatSession(profile, saveProfileState);

  const pendingPractice = practice && !practice.started ? practice : null;
  const activePractice = practice?.started ? practice : null;

  useEffect(() => {
    if (profile) {
      setProfile(profile);
    }
  }, [profile, setProfile]);

  useEffect(() => {
    if (profile && !profileLoading && isConnected) {
      void openSession();
    }
  }, [profile, profileLoading, isConnected, openSession]);

  useEffect(() => {
    if (profileLoading) return;
    const timer = setTimeout(() => {
      listRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [profileLoading, messages.length, isStreaming, chips.length]);

  if (profileLoading) {
    return (
      <View style={styles.centered}>
        <Text style={styles.loadingText}>Loading…</Text>
      </View>
    );
  }

  const displayError = profileError ?? error;

  return (
    <View style={styles.root}>
      <SafeAreaView edges={['top']} style={styles.headerSafe}>
        <View style={styles.header}>
          <Text style={styles.title}>Inward</Text>
          {/* <Text style={styles.subtitle}>A meditation guide</Text> */}
        </View>
      </SafeAreaView>

      {displayError ? (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{displayError}</Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.select({ ios: 'padding', android: undefined })}
        keyboardVerticalOffset={Platform.select({ ios: 4, android: 0 })}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messageList}
          renderItem={({ item }) => <MessageBubble role={item.role} text={item.text} />}
          ListFooterComponent={
            <>
              {isStreaming ? <StreamingIndicator /> : null}
              {pendingPractice ? (
                <TimerOffer
                  seconds={pendingPractice.seconds}
                  label={pendingPractice.label}
                  onStart={startPractice}
                  disabled={isStreaming}
                />
              ) : (
                <QuickChips options={chips} onSelect={sendMessage} disabled={isStreaming} />
              )}
            </>
          }
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />

        <SafeAreaView edges={['bottom']} style={styles.composerSafe}>
          <ChatInput
            onSend={sendMessage}
            disabled={isStreaming}
            hasQuickReplies={chips.length > 0}
          />
        </SafeAreaView>
      </KeyboardAvoidingView>

      <PracticeMode
        visible={activePractice !== null}
        started={activePractice !== null}
        seconds={activePractice?.seconds ?? 0}
        label={activePractice?.label}
        onComplete={completePractice}
      />
    </View>
  );
}

const SURFACE = '#0d1015';

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: Palette.ink,
  },
  headerSafe: {
    backgroundColor: SURFACE,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
  },
  loadingText: {
    color: Palette.stoneMuted,
    fontSize: 16,
  },
  header: {
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Palette.inkElevated,
  },
  title: {
    color: Palette.stone,
    fontSize: 22,
    fontWeight: '600',
    textAlign: 'center',
  },
  subtitle: {
    color: Palette.stoneMuted,
    fontSize: 14,
    marginTop: 2,
  },
  flex: {
    flex: 1,
  },
  messageList: {
    flexGrow: 1,
    gap: 14,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 16,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginTop: 8,
    padding: 12,
    borderRadius: 8,
    backgroundColor: '#3a2020',
  },
  errorText: {
    color: '#e8b4b4',
    fontSize: 14,
  },
  composerSafe: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Palette.inkElevated,
    backgroundColor: SURFACE,
  },
});
