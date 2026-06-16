import { useCallback, useEffect, useState } from 'react';

import { createDefaultProfile, loadProfile, saveProfile, type PracticeProfile } from '@/lib/profile';

const PROFILE_LOAD_TIMEOUT_MS = 8_000;

async function loadProfileWithFallback(): Promise<PracticeProfile> {
  try {
    return await Promise.race([
      loadProfile(),
      new Promise<PracticeProfile>((_, reject) => {
        setTimeout(() => reject(new Error('Profile load timed out')), PROFILE_LOAD_TIMEOUT_MS);
      }),
    ]);
  } catch (error) {
    console.warn('Profile load failed, using a fresh profile:', error);
    const fresh = createDefaultProfile();
    await saveProfile(fresh);
    return fresh;
  }
}

export function useProfile() {
  const [profile, setProfile] = useState<PracticeProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const loaded = await loadProfileWithFallback();
      setProfile(loaded);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load profile';
      setError(message);
      setProfile(createDefaultProfile());
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return {
    profile,
    setProfile,
    isLoading,
    error,
    refresh,
  };
}
