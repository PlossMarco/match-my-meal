import { useEffect, useState, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Profile } from '../types';

interface UseProfileResult {
  profile: Profile | null;
  loading: boolean;
  updateUsername: (username: string) => Promise<void>;
}

export const useProfile = (): UseProfileResult => {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadProfile = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoading(false); return; }

      const { data } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', user.id)
        .single();

      if (active) {
        setProfile(data ?? null);
        setLoading(false);
      }
    };

    loadProfile();
    return () => { active = false; };
  }, []);

  const updateUsername = useCallback(async (username: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Nicht eingeloggt');

    const trimmed = username.trim();
    const { data, error } = await supabase
      .from('profiles')
      .upsert({ id: user.id, username: trimmed }, { onConflict: 'id' })
      .select()
      .single();

    if (error) throw error;
    setProfile(data);
  }, []);

  return { profile, loading, updateUsername };
};
