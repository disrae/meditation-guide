import { migrateProfile, normalizeProfile } from './migrations';
import { CURRENT_SCHEMA_VERSION, type PracticeProfile } from './types';

const STORAGE_KEY = 'look-inside-profile.json';

function generateDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function createDefaultProfile(): PracticeProfile {
  const now = Date.now();
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    deviceId: generateDeviceId(),
    preferences: { sitSounds: 'bookends' },
    milestones: {},
    currentSitSeconds: 5,
    guideMemory: '',
    updatedAt: now,
  };
}

function parseProfile(raw: string): PracticeProfile | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;

    const record = parsed as Record<string, unknown>;
    if (typeof record.deviceId !== 'string' || record.deviceId.length === 0) {
      return null;
    }

    const profile = record as unknown as PracticeProfile;
    return migrateProfile(normalizeProfile(profile));
  } catch {
    return null;
  }
}

export async function loadProfile(): Promise<PracticeProfile> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const profile = createDefaultProfile();
      await saveProfile(profile);
      return profile;
    }

    const profile = parseProfile(raw);
    if (!profile) {
      const fresh = createDefaultProfile();
      await saveProfile(fresh);
      return fresh;
    }

    if (profile.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      await saveProfile(profile);
    }

    return profile;
  } catch {
    const fresh = createDefaultProfile();
    await saveProfile(fresh);
    return fresh;
  }
}

export async function saveProfile(profile: PracticeProfile): Promise<void> {
  const toWrite: PracticeProfile = {
    ...profile,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: Date.now(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(toWrite, null, 2));
}