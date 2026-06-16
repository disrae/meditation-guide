import {
  CURRENT_SCHEMA_VERSION,
  type PracticeProfile,
  type ProfilePreferences,
} from './types';
import { DEFAULT_SIT_SECONDS, sanitizeSitCap } from './sitProgression';

type Migration = (profile: PracticeProfile) => PracticeProfile;

const migrations: Record<number, Migration> = {};

function defaultPreferences(): ProfilePreferences {
  return { sitSounds: 'bookends' };
}

export function migrateProfile(profile: PracticeProfile): PracticeProfile {
  let current = { ...profile };

  while (current.schemaVersion < CURRENT_SCHEMA_VERSION) {
    const migrate = migrations[current.schemaVersion];
    if (migrate) {
      current = migrate(current);
    }
    current = {
      ...current,
      schemaVersion: current.schemaVersion + 1,
    };
  }

  return normalizeProfile(current);
}

export function normalizeProfile(profile: PracticeProfile): PracticeProfile {
  const normalized: PracticeProfile = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    deviceId: profile.deviceId,
    experience: profile.experience,
    intentions: profile.intentions,
    constraints: profile.constraints,
    preferences: {
      ...defaultPreferences(),
      ...profile.preferences,
    },
    milestones: profile.milestones ?? {},
    lastSessionAt: profile.lastSessionAt,
    currentSitSeconds: profile.currentSitSeconds ?? DEFAULT_SIT_SECONDS,
    guideMemory: profile.guideMemory ?? '',
    updatedAt: profile.updatedAt ?? Date.now(),
  };

  return sanitizeSitCap(normalized);
}