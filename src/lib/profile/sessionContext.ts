import type { PracticeProfile } from './types';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export interface SessionContext {
  now: number;
  lastVisitAt: number | null;
  hoursSinceLastVisit: number | null;
  daysSinceLastVisit: number | null;
  isFirstVisit: boolean;
  isNewUser: boolean;
  isReturningSameDay: boolean;
  isReturningAfterGap: boolean;
}

export function buildSessionContext(
  profile: PracticeProfile,
  now = Date.now(),
): SessionContext {
  const lastVisitAt = profile.lastSessionAt ?? null;
  const isFirstVisit = lastVisitAt === null;

  const isNewUser =
    isFirstVisit &&
    profile.guideMemory.trim().length === 0 &&
    Object.keys(profile.milestones).length === 0 &&
    profile.experience === undefined;

  let hoursSinceLastVisit: number | null = null;
  let daysSinceLastVisit: number | null = null;
  let isReturningSameDay = false;
  let isReturningAfterGap = false;

  if (lastVisitAt !== null) {
    const elapsed = now - lastVisitAt;
    hoursSinceLastVisit = Math.round((elapsed / MS_PER_HOUR) * 10) / 10;
    daysSinceLastVisit = Math.round((elapsed / MS_PER_DAY) * 10) / 10;
    isReturningSameDay = elapsed < MS_PER_DAY;
    isReturningAfterGap = elapsed >= MS_PER_DAY;
  }

  return {
    now,
    lastVisitAt,
    hoursSinceLastVisit,
    daysSinceLastVisit,
    isFirstVisit,
    isNewUser,
    isReturningSameDay,
    isReturningAfterGap,
  };
}

export function recordAppOpen(profile: PracticeProfile, now = Date.now()): PracticeProfile {
  return {
    ...profile,
    lastSessionAt: now,
    updatedAt: now,
  };
}
