import { supabase } from '@/utils/supabase/client';
import { getCurrentUserId } from '@/utils/supabase/current-user';
import type { Reaction, ReactionType } from '../interfaces/reaction.interfaces';
import { rowToReaction, toDbType, type DbReaction } from './reaction.mappers';

export const reactionFields = '*,profile:reaction_user_profile(id,username,first_name,last_name,avatar_url)';

export async function saveReaction(
  target: { postId: string } | { commentId: string },
  type: ReactionType,
): Promise<Reaction> {
  if (!await getCurrentUserId()) throw new Error('Not authenticated');

  const { data, error } = await supabase.rpc('save_social_reaction', {
    p_type: toDbType(type),
    p_post_id: 'postId' in target ? target.postId : null,
    p_comment_id: 'commentId' in target ? target.commentId : null,
  }).select(reactionFields).single();
  if (error || !data) throw new Error(error?.message || 'Error al reaccionar');
  return rowToReaction(data as DbReaction);
}
