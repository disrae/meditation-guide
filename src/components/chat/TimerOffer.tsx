import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Palette } from '@/constants/theme';

type TimerOfferProps = {
  seconds: number;
  label?: string;
  onStart: () => void;
  disabled?: boolean;
};

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return secs > 0 ? `${minutes}:${secs.toString().padStart(2, '0')}` : `${minutes} min`;
}

export function TimerOffer({ seconds, label, onStart, disabled }: TimerOfferProps) {
  const duration = formatDuration(seconds);

  return (
    <View style={styles.wrapper}>
      <Text style={styles.heading}>Ready when you are</Text>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <Pressable onPress={onStart} disabled={disabled}>
        {({ pressed }) => (
          <View style={[styles.button, pressed && styles.buttonPressed, disabled && styles.buttonDisabled]}>
            <Text style={styles.buttonText}>Start · {duration}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 4,
    paddingTop: 4,
    gap: 10,
  },
  heading: {
    color: Palette.stoneMuted,
    fontSize: 12,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
  },
  label: {
    color: Palette.stone,
    fontSize: 15,
    lineHeight: 21,
  },
  button: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    borderWidth: 1,
    borderColor: Palette.accentMuted,
    backgroundColor: Palette.accent,
    paddingHorizontal: 22,
    paddingVertical: 14,
  },
  buttonPressed: {
    opacity: 0.88,
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  buttonText: {
    color: Palette.ink,
    fontSize: 16,
    fontWeight: '600',
    fontFamily: Fonts.sans,
  },
});
