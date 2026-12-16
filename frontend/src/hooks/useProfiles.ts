import { useState, useEffect } from 'react';
import type { Profile, ApiResponse } from '../types';

interface UseProfilesResult {
  profiles: Profile[];
  loading: boolean;
  error: string;
}

export const useProfiles = (): UseProfilesResult => {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError('');

      try {
        const res = await fetch('/api/profiles');
        const json: ApiResponse<Profile[]> = await res.json();

        if (cancelled) return;

        if (json.success) {
          setProfiles(json.data);
        } else {
          setError(json.error || 'Ошибка загрузки профилей');
        }
      } catch (err: unknown) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Нет связи с сервером');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  return { profiles, loading, error };
};
