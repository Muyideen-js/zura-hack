'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase/browser.js';

// Current signed-in participant and their profile. `onboarded` is true once the profile form is done
// (including a username, which older accounts may still need to pick).
export function useParticipant() {
  const [state, setState] = useState({ loading: true, user: null, profile: null });

  const load = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) { setState({ loading: false, user: null, profile: null }); return; }
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name,username,email,phone,craft,level,skills,bio,onboarded_at')
      .eq('id', data.user.id)
      .maybeSingle();
    setState({ loading: false, user: data.user, profile });
  }, []);

  useEffect(() => {
    load();
    const { data: listener } = supabase.auth.onAuthStateChange((event) => {
      // Defer so we don't call Supabase from inside the auth callback.
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') setTimeout(load, 0);
    });
    return () => listener.subscription.unsubscribe();
  }, [load]);

  return { ...state, onboarded: Boolean(state.profile?.onboarded_at && state.profile?.username), refresh: load };
}

// Only allow same-site relative paths as post-login destinations.
export function safeNext(value, fallback = '/dashboard') {
  return typeof value === 'string' && value.startsWith('/') && !value.startsWith('//') ? value : fallback;
}
