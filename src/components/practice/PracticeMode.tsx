import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Palette } from '@/constants/theme';

type PracticeModeProps = {
  visible: boolean;
  started: boolean;
  seconds: number;
  label?: string;
  onComplete: (completed: boolean, seconds: number) => void;
};

export function PracticeMode({
  visible,
  started,
  seconds,
  label,
  onComplete,
}: PracticeModeProps) {
  const [remaining, setRemaining] = useState(seconds);
  const totalSecondsRef = useRef(seconds);
  const completedRef = useRef(false);

  useEffect(() => {
    if (!visible || !started) return;
    totalSecondsRef.current = seconds;
    completedRef.current = false;
    setRemaining(seconds);
  }, [visible, started, seconds]);

  useEffect(() => {
    if (!visible || !started || remaining <= 0) return;

    const timer = setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          if (!completedRef.current) {
            completedRef.current = true;
            onComplete(true, totalSecondsRef.current);
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [visible, started, remaining, onComplete]);

  const minutes = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const display = `${minutes}:${secs.toString().padStart(2, '0')}`;

  return (
    <Modal visible={visible} animationType="fade" presentationStyle="fullScreen">
      <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
        <Pressable
          style={styles.escapeButton}
          onPress={() => {
            if (!completedRef.current) {
              completedRef.current = true;
              onComplete(false, totalSecondsRef.current - remaining);
            }
          }}
        >
          <Text style={styles.escapeText}>End early</Text>
        </Pressable>

        <View style={styles.center}>
          {label ? <Text style={styles.label}>{label}</Text> : null}
          <View style={styles.timerWrap}>
            <Text style={styles.timer}>{display}</Text>
          </View>
          <Text style={styles.hint}>Just notice. Nothing to fix.</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Palette.ink,
    padding: 24,
  },
  escapeButton: {
    alignSelf: 'flex-end',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#2b3342',
    backgroundColor: '#101622',
  },
  escapeText: {
    color: Palette.stoneMuted,
    fontSize: 14,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  timerWrap: {
    minWidth: 260,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#2b3447',
    backgroundColor: '#101724',
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  label: {
    color: Palette.stoneMuted,
    fontSize: 16,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  timer: {
    color: Palette.stone,
    fontSize: 76,
    fontWeight: '300',
    fontVariant: ['tabular-nums'],
  },
  hint: {
    color: Palette.stoneMuted,
    fontSize: 16,
    textAlign: 'center',
    maxWidth: 280,
  },
});