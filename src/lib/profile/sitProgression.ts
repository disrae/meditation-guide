import type { PracticeProfile, UpdateProfileArgs } from './types';

export const SIT_LADDER = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300] as const;

export const DEFAULT_SIT_SECONDS = 5;

export function getSitCap(profile: PracticeProfile): number {
  return profile.currentSitSeconds ?? DEFAULT_SIT_SECONDS;
}

export function clampSitSeconds(profile: PracticeProfile, requested: number): number {
  const cap = getSitCap(profile);
  return Math.min(Math.max(requested, 1), cap);
}

export function nextSitCapAfterCompletion(profile: PracticeProfile): number {
  const cap = getSitCap(profile);
  let ladderIndex = SIT_LADDER.length - 1;

  for (let i = 0; i < SIT_LADDER.length; i++) {
    if (SIT_LADDER[i] >= cap) {
      ladderIndex = i;
      break;
    }
  }

  return SIT_LADDER[Math.min(ladderIndex + 1, SIT_LADDER.length - 1)];
}

export function resolveCurrentSitSeconds(
  profile: PracticeProfile,
  args: UpdateProfileArgs,
): number | undefined {
  const discoveringExperience =
    args.experience !== undefined && profile.experience === undefined;

  let currentSitSeconds = profile.currentSitSeconds;

  if (discoveringExperience) {
    currentSitSeconds = currentSitSeconds ?? DEFAULT_SIT_SECONDS;
  }

  if (args.currentSitSeconds !== undefined) {
    const cap = currentSitSeconds ?? DEFAULT_SIT_SECONDS;
    const maxOptIn = nextSitCapAfterCompletion({ ...profile, currentSitSeconds: cap });

    if (args.currentSitSeconds > cap) {
      // Allow one ladder-step opt-in after user chooses a longer sit via chips.
      currentSitSeconds = Math.min(args.currentSitSeconds, maxOptIn);
    } else {
      currentSitSeconds = args.currentSitSeconds;
    }
  }

  return currentSitSeconds;
}

export function hasSitHistory(profile: PracticeProfile): boolean {
  return (
    profile.milestones.sit_completed !== undefined ||
    profile.milestones.five_seconds !== undefined
  );
}

export function sanitizeSitCap(profile: PracticeProfile): PracticeProfile {
  if (!hasSitHistory(profile) && getSitCap(profile) > 15) {
    return { ...profile, currentSitSeconds: DEFAULT_SIT_SECONDS };
  }
  return profile;
}

export function recordSitCompletion(
  profile: PracticeProfile,
  completed: boolean,
  secondsPracticed: number,
): PracticeProfile {
  const now = Date.now();

  if (!completed) {
    return { ...profile, updatedAt: now };
  }

  const cap = getSitCap(profile);
  const completedFullSit = secondsPracticed >= cap - 1;
  if (!completedFullSit) {
    return { ...profile, updatedAt: now };
  }

  const nextCap = nextSitCapAfterCompletion(profile);
  const milestones = { ...profile.milestones };
  const sitCount = (milestones.sit_completed?.sessions ?? 0) + 1;
  milestones.sit_completed = { completedAt: now, sessions: sitCount };

  if (cap <= 5 && !milestones.five_seconds) {
    milestones.five_seconds = { completedAt: now };
  }
  if (nextCap >= 60 && !milestones.one_minute) {
    milestones.one_minute = { completedAt: now };
  }

  return {
    ...profile,
    milestones,
    currentSitSeconds: nextCap,
    updatedAt: now,
  };
}
