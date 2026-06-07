import { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';

export interface Comment {
  id: string;
  recipe_id: string;
  user_id: string;
  body: string;
  created_at: string;
  username: string;
}

export const useComments = (recipeId: string) => {
  const [comments, setComments] = useState<Comment[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data: rows, error } = await supabase
      .from('recipe_comments')
      .select('id, recipe_id, user_id, body, created_at')
      .eq('recipe_id', recipeId)
      .order('created_at', { ascending: true });

    if (error || !rows) { setLoading(false); return; }

    // Usernames separat laden (FK zeigt auf auth.users, nicht profiles)
    const userIds = [...new Set(rows.map(r => r.user_id))];
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, username')
      .in('id', userIds);

    const usernameMap = new Map((profiles ?? []).map(p => [p.id, p.username]));

    setComments(rows.map(r => ({
      ...r,
      username: usernameMap.get(r.user_id) ?? 'Unbekannt',
    })));
    setLoading(false);
  }, [recipeId]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setCurrentUserId(session?.user?.id ?? null);
    });
    load();
  }, [load]);

  const submit = async (body: string): Promise<boolean> => {
    if (!currentUserId || !body.trim()) return false;
    const { error } = await supabase
      .from('recipe_comments')
      .insert({ recipe_id: recipeId, user_id: currentUserId, body: body.trim() });
    if (error) return false;
    await load();
    return true;
  };

  const remove = async (commentId: string) => {
    await supabase.from('recipe_comments').delete().eq('id', commentId);
    setComments(prev => prev.filter(c => c.id !== commentId));
  };

  const report = async (commentId: string): Promise<'ok' | 'already' | 'error'> => {
    if (!currentUserId) return 'error';
    const { error } = await supabase
      .from('comment_reports')
      .insert({ comment_id: commentId, reporter_id: currentUserId });
    if (error?.code === '23505') return 'already';
    if (error) return 'error';
    return 'ok';
  };

  return { comments, loading, currentUserId, submit, remove, report };
};
