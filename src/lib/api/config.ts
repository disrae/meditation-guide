import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

const LOCAL_HOST_PATTERN = /localhost|127\.0\.0\.1/;

function getDevServerHost(): string | null {
  const hostUri =
    Constants.expoConfig?.hostUri ??
    Constants.expoGoConfig?.debuggerHost ??
    Constants.manifest2?.extra?.expoClient?.hostUri;

  if (!hostUri) {
    return null;
  }

  return hostUri.split(':')[0] ?? null;
}

export function getApiUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url) {
    throw new Error('EXPO_PUBLIC_API_URL is not configured');
  }

  const normalized = url.replace(/\/$/, '');

  if (!LOCAL_HOST_PATTERN.test(normalized)) {
    return normalized;
  }

  if (Platform.OS === 'android' && !Device.isDevice) {
    return normalized.replace(LOCAL_HOST_PATTERN, '10.0.2.2');
  }

  if (Device.isDevice) {
    const devHost = getDevServerHost();
    if (!devHost) {
      throw new Error(
        'EXPO_PUBLIC_API_URL uses localhost but the dev server host is unavailable. Set EXPO_PUBLIC_API_URL to your machine LAN IP (e.g. http://192.168.1.5:8787).',
      );
    }
    return normalized.replace(LOCAL_HOST_PATTERN, devHost);
  }

  return normalized;
}
