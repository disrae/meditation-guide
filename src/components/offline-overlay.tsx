import { Modal, StyleSheet, Text, View } from 'react-native';

import { Palette } from '@/constants/theme';

type OfflineOverlayProps = {
  visible: boolean;
};

export function OfflineOverlay({ visible }: OfflineOverlayProps) {
  return (
    <Modal visible={visible} animationType="fade" transparent={false}>
      <View style={styles.container}>
        <Text style={styles.title}>You're offline</Text>
        <Text style={styles.body}>Inward needs a connection.</Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Palette.ink,
    padding: 32,
    gap: 12,
  },
  title: {
    color: Palette.stone,
    fontSize: 24,
    fontWeight: '600',
  },
  body: {
    color: Palette.stoneMuted,
    fontSize: 16,
    textAlign: 'center',
  },
});
