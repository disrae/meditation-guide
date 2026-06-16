export const CURRENT_SCHEMA_VERSION = 1;

export type Experience = 'never' | 'tried' | 'lapsed' | 'active';

export interface ProfilePreferences {
  tone?: 'warm' | 'minimal';
  sitSounds?: 'bookends' | 'silent';
  voiceGuidance?: boolean;
}

export interface MilestoneRecord {
  completedAt: number;
  sessions?: number;
}

export interface PracticeProfile {
  schemaVersion: number;
  deviceId: string;
  experience?: Experience;
  intentions?: string[];
  constraints?: string[];
  preferences: ProfilePreferences;
  milestones: Record<string, MilestoneRecord>;
  lastSessionAt?: number;
  currentSitSeconds?: number;
  guideMemory: string;
  updatedAt: number;
}

export type UpdateProfileArgs = {
  experience?: Experience;
  intentions?: string[];
  constraints?: string[];
  preferences?: Partial<ProfilePreferences>;
  guideMemory?: string;
  currentSitSeconds?: number;
};