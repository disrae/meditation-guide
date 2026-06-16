import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Fonts, Palette } from '@/constants/theme';

type QuickChipsProps = {
  options: string[];
  onSelect: (option: string) => void;
  disabled?: boolean;
};

export function QuickChips({ options, onSelect, disabled }: QuickChipsProps) {
  if (options.length === 0) return null;

  return (
    <View style={styles.wrapper}>
      <Text style={styles.heading}>Choose a response</Text>
      <View style={styles.list}>
        {options.map((option, index) => (
          <Pressable
            key={`${option}-${index}`}
            onPress={() => onSelect(option)}
            disabled={disabled}
          >
            {({ pressed }) => (
              <View
                style={[
                  styles.chip,
                  pressed && styles.chipPressed,
                  disabled && styles.chipDisabled,
                ]}
              >
                <Text style={styles.chipText}>{option}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginTop: 4,
    paddingTop: 4,
  },
  heading: {
    color: Palette.stoneMuted,
    fontSize: 12,
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  list: {
    gap: 8,
  },
  chip: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#2a3342',
    borderLeftWidth: 3,
    borderLeftColor: Palette.accentMuted,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: Palette.inkElevated,
  },
  chipPressed: {
    backgroundColor: '#1a212c',
    borderColor: Palette.accentMuted,
    borderLeftColor: Palette.accent,
  },
  chipDisabled: {
    opacity: 0.45,
  },
  chipText: {
    color: Palette.stone,
    fontSize: 15,
    lineHeight: 21,
    fontFamily: Fonts.sans,
    fontWeight: '500',
  },
});
