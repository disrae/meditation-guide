import { File, Paths } from 'expo-file-system';

import { migrateProfile, normalizeProfile } from './migrations';
import { CURRENT_SCHEMA_VERSION, type PracticeProfile } from './types';

const PROFILE_FILENAME = 'profile.json';

function getProfileFile(): File {
  return new File(Paths.document, PROFILE_FILENAME);
}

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

function readProfileText(file: File): string {
  return file.textSync();
}

export async function loadProfile(): Promise<PracticeProfile> {
  const file = getProfileFile();

  try {
    if (!file.exists) {
      const profile = createDefaultProfile();
      await saveProfile(profile);
      return profile;
    }

    const raw = readProfileText(file);
    if (raw.trim().length === 0) {
      throw new Error('Profile file is empty');
    }

    const profile = parseProfile(raw);
    if (!profile) {
      throw new Error('Profile file is invalid');
    }

    if (profile.schemaVersion !== CURRENT_SCHEMA_VERSION) {
      await saveProfile(profile);
    }

    return profile;
  } catch (error) {
    console.warn('Failed to load profile, creating a fresh profile:', error);
    const fresh = createDefaultProfile();
    await saveProfile(fresh);
    return fresh;
  }
}

export async function saveProfile(profile: PracticeProfile): Promise<void> {
  const file = getProfileFile();
  const toWrite: PracticeProfile = {
    ...profile,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    updatedAt: Date.now(),
  };
  const content = JSON.stringify(toWrite, null, 2);

  if (file.exists) {
    file.write(content);
    return;
  }

  file.create();
  file.write(content);
}
