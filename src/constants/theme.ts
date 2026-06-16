/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import { Platform } from 'react-native';

export const Palette = {
  ink: '#0a0b0f',
  inkElevated: '#14161c',
  stone: '#c4b5a0',
  stoneMuted: '#8a7f72',
  accent: '#b8956b',
  accentMuted: '#9a7d5c',
} as const;

export const Colors = {
  light: {
    text: Palette.stone,
    background: Palette.ink,
    backgroundElement: Palette.inkElevated,
    backgroundSelected: Palette.accentMuted,
    textSecondary: Palette.stoneMuted,
  },
  dark: {
    text: Palette.stone,
    background: Palette.ink,
    backgroundElement: Palette.inkElevated,
    backgroundSelected: Palette.accentMuted,
    textSecondary: Palette.stoneMuted,
  },
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
