import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { Group, GroupMember } from '../types';

const generateCode = () =>
  Math.random().toString(36).substring(2, 10).toUpperCase();

export const useGroups = () => {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const userId = session?.user?.id ?? null;
    setCurrentUserId(userId);
    if (!userId) { setGroups([]); setLoading(false); return; }

    const { data: memberships } = await supabase
      .from('group_members')
      .select('group_id')
      .eq('user_id', userId);

    if (!memberships?.length) { setGroups([]); setLoading(false); return; }

    const groupIds = memberships.map((m: { group_id: string }) => m.group_id);

    const { data: groupRows } = await supabase
      .from('groups')
      .select('*')
      .in('id', groupIds)
      .is('archived_at', null)
      .order('created_at', { ascending: false });

    const { data: memberRows } = await supabase
      .from('group_members')
      .select('group_id, user_id, joined_at, suspended_at')
      .in('group_id', groupIds);

    const memberUserIds = [...new Set((memberRows ?? []).map((m: GroupMember) => m.user_id))];
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username')
      .in('id', memberUserIds);

    const profileMap = new Map((profiles ?? []).map((p: { id: string; username: string }) => [p.id, p.username]));

    setGroups(
      (groupRows ?? []).map((g: Group) => ({
        ...g,
        members: (memberRows ?? [])
          .filter((m: GroupMember) => m.group_id === g.id)
          .map((m: GroupMember) => ({ ...m, username: profileMap.get(m.user_id) ?? 'Unbekannt' })),
      }))
    );
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const createGroup = async (
    name: string,
    type: 'temporary' | 'permanent',
  ): Promise<Group | null> => {
    if (!currentUserId) { console.error('createGroup: kein currentUserId'); return null; }
    const invite_code = generateCode();

    // INSERT ohne .select() – RLS-SELECT-Policy würde direkt nach dem Insert fehlschlagen,
    // da der User noch nicht in group_members ist.
    const { error: insertError } = await supabase
      .from('groups')
      .insert({ name: name.trim(), type, invite_code, created_by: currentUserId, leader_id: currentUserId });
    if (insertError) { console.error('createGroup insert:', insertError); return null; }

    // Gruppe per invite_code (unique) lesen – funktioniert wenn SELECT-Policy
    // "created_by = auth.uid()" enthält (SQL-Fix oben nötig).
    const { data: group, error: selectError } = await supabase
      .from('groups')
      .select('*')
      .eq('invite_code', invite_code)
      .single();
    if (selectError || !group) { console.error('createGroup select:', selectError); return null; }

    // Jetzt Mitglied eintragen
    await supabase.from('group_members').insert({ group_id: group.id, user_id: currentUserId });
    await load();
    return group;
  };

  const joinByCode = async (code: string): Promise<'ok' | 'not_found' | 'already' | 'error'> => {
    if (!currentUserId) return 'error';
    const { data: group } = await supabase
      .from('groups')
      .select('id')
      .eq('invite_code', code.trim().toUpperCase())
      .single();
    if (!group) return 'not_found';
    const { error } = await supabase
      .from('group_members')
      .insert({ group_id: group.id, user_id: currentUserId });
    if (error?.code === '23505') return 'already';
    if (error) return 'error';
    await load();
    return 'ok';
  };

  const leaveGroup = async (groupId: string) => {
    if (!currentUserId) return;
    await supabase
      .from('group_members')
      .delete()
      .eq('group_id', groupId)
      .eq('user_id', currentUserId);
    setGroups(prev => prev.filter(g => g.id !== groupId));
  };

  const deleteGroup = async (groupId: string) => {
    await supabase.from('group_swipes').delete().eq('group_id', groupId);
    await supabase.from('group_preferences').delete().eq('group_id', groupId);
    await supabase.from('group_members').delete().eq('group_id', groupId);
    await supabase.from('groups').delete().eq('id', groupId);
    setGroups(prev => prev.filter(g => g.id !== groupId));
  };

  return { groups, loading, currentUserId, createGroup, joinByCode, leaveGroup, deleteGroup, reload: load };
};
