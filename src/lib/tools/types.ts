import type { UpdateProfileArgs } from '@/lib/profile';

export type ShowTimerArgs = {
  seconds: number;
  label?: string;
};

export type ShowChipsArgs = {
  options: string[];
};

export type EndSessionArgs = {
  finalSummary?: string;
};

export type ToolCall = {
  id: string;
  name: string;
  input: Record<string, unknown>;
};

export type ToolExecutionResult = {
  toolUseId: string;
  content: string;
  sideEffects: ToolSideEffect[];
};

export type ToolSideEffect =
  | { type: 'show_timer'; args: ShowTimerArgs }
  | { type: 'show_chips'; args: ShowChipsArgs }
  | { type: 'clear_chips' }
  | { type: 'end_session'; args: EndSessionArgs }
  | { type: 'profile_updated' };

export function parseShowTimerArgs(input: Record<string, unknown>): ShowTimerArgs | null {
  const seconds = input.seconds;
  if (typeof seconds !== 'number' || seconds <= 0) return null;
  const label = typeof input.label === 'string' ? input.label : undefined;
  return { seconds, label };
}

export function parseShowChipsArgs(input: Record<string, unknown>): ShowChipsArgs | null {
  const options = input.options;
  if (!Array.isArray(options)) return null;
  const strings = options.filter((item): item is string => typeof item === 'string');
  if (strings.length === 0) return null;
  return { options: strings };
}

export function parseUpdateProfileArgs(input: Record<string, unknown>): UpdateProfileArgs {
  const args: UpdateProfileArgs = {};

  if (
    input.experience === 'never' ||
    input.experience === 'tried' ||
    input.experience === 'lapsed' ||
    input.experience === 'active'
  ) {
    args.experience = input.experience;
  }

  if (Array.isArray(input.intentions)) {
    args.intentions = input.intentions.filter((item): item is string => typeof item === 'string');
  }

  if (Array.isArray(input.constraints)) {
    args.constraints = input.constraints.filter((item): item is string => typeof item === 'string');
  }

  if (input.preferences && typeof input.preferences === 'object') {
    const prefs = input.preferences as Record<string, unknown>;
    args.preferences = {};
    if (prefs.tone === 'warm' || prefs.tone === 'minimal') {
      args.preferences.tone = prefs.tone;
    }
    if (prefs.sitSounds === 'bookends' || prefs.sitSounds === 'silent') {
      args.preferences.sitSounds = prefs.sitSounds;
    }
    if (typeof prefs.voiceGuidance === 'boolean') {
      args.preferences.voiceGuidance = prefs.voiceGuidance;
    }
  }

  if (typeof input.guideMemory === 'string') {
    args.guideMemory = input.guideMemory;
  }

  if (typeof input.currentSitSeconds === 'number') {
    args.currentSitSeconds = input.currentSitSeconds;
  }

  return args;
}

export function parseEndSessionArgs(input: Record<string, unknown>): EndSessionArgs {
  return {
    finalSummary: typeof input.finalSummary === 'string' ? input.finalSummary : undefined,
  };
}