import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

export function StreamingIndicator() {
  return (
    <View style={styles.container}>
      <ActivityIndicator size="small" color={Palette.accent} />
      <Text style={styles.text}>Guide is writing…</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
    marginBottom: 4,
    marginLeft: 2,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#243046',
    backgroundColor: '#101721',
  },
  text: {
    color: Palette.stoneMuted,
    fontSize: 13,
  },
});
