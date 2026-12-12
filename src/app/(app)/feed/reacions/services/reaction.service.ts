import { supabase } from '@/utils/supabase/client';
import { getCurrentUserId } from '@/utils/supabase/current-user';
import {
  ReactionType,
  type CreateReactionDTO,
  type GetReactionsFilters,
  type Reaction,
  type ReactionCounts,
  type ReactionsResponse,
  type UpdateReactionDTO,
} from '../interfaces/reaction.interfaces';
import {
  type DbReaction,
  type DbReactionType,
  emptyCounts,
  rowToReaction,
  toClientType,
  toDbType,
} from './reaction.mappers';
import { reactionFields, saveReaction } from './reaction.queries';
import {
  getCountsForComments as getCountsForCommentsImpl,
  getMyReactionsForComments as getMyReactionsForCommentsImpl,
  reactToComment as reactToCommentImpl,
  unreactComment as unreactCommentImpl,
} from './reaction.comments';

export class ReactionService {
  react(data: CreateReactionDTO): Promise<Reaction> {
    return saveReaction({ postId: data.postId }, data.type);
  }

  async updateReaction(postId: string, data: UpdateReactionDTO): Promise<Reaction> {
    const userId = await getCurrentUserId();
    if (!userId) throw new Error('Not authenticated');

    const { data: updated, error } = await supabase
      .from('reactions')
      .update({ type: toDbType(data.type) })
      .eq('user_id', userId)
      .eq('post_id', postId)
      .select(reactionFields)
      .single();
    if (error || !updated) throw new Error(error?.message || 'Error al actualizar reacción');
    const row = updated as DbReaction;
    return rowToReaction(row);
  }

  async unreact(postId: string): Promise<void> {
    const userId = await getCurrentUserId();
    if (!userId) return;
    const { error } = await supabase
      .from('reactions')
      .delete()
      .eq('user_id', userId)
      .eq('post_id', postId);
    if (error) throw new Error(error.message || 'Error al quitar reacción');
  }

  async getByPost(postId: string, filters?: GetReactionsFilters): Promise<ReactionsResponse> {
    const page = filters?.page ?? 1;
    const limit = filters?.limit ?? 50;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = supabase
      .from('reactions')
      .select(reactionFields, { count: 'exact' })
      .eq('post_id', postId)
      .order('created_at', { ascending: false })
      .range(from, to);

    if (filters?.type) query = query.eq('type', toDbType(filters.type));

    const [{ data, error, count }, counts, currentUserReaction] = await Promise.all([
      query, this.getCounts(postId), this.getMyReaction(postId),
    ]);
    if (error) throw new Error(error.message || 'Error al obtener reacciones');

    const reactions = ((data ?? []) as DbReaction[]).map(rowToReaction);

    return {
      reactions,
      counts,
      currentUserReaction,
      total: count ?? reactions.length,
    };
  }

  async getMyReaction(postId: string): Promise<Reaction | null> {
    const userId = await getCurrentUserId();
    if (!userId) return null;

    const { data, error } = await supabase
      .from('reactions')
      .select('*')
      .eq('user_id', userId)
      .eq('post_id', postId)
      .maybeSingle();
    if (error || !data) return null;
    const row = data as DbReaction;
    return rowToReaction(row);
  }

  async getMyReactionsForPosts(postIds: string[]): Promise<Record<string, Reaction | null>> {
    const result: Record<string, Reaction | null> = {};
    for (const id of postIds) result[id] = null;

    if (postIds.length === 0) return result;

    const userId = await getCurrentUserId();
    if (!userId) return result;

    const { data, error } = await supabase
      .from('reactions')
      .select('*')
      .eq('user_id', userId)
      .in('post_id', postIds);
    if (error || !data) return result;

    for (const row of data as DbReaction[]) {
      const postId = row.post_id;
      if (postId) result[postId] = rowToReaction(row);
    }
    return result;
  }

  async getCounts(postId: string): Promise<ReactionCounts> {
    const { data, error } = await supabase
      .from('reactions')
      .select('type')
      .eq('post_id', postId);
    if (error || !data) return emptyCounts();

    const counts = emptyCounts();
    for (const row of data as { type: DbReactionType }[]) {
      const key = toClientType(row.type);
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  }

  // ===========================================================
  // Comment reactions — same `reactions` table; schema enforces
  // post_id XOR comment_id via CHECK constraint. Implementations live in
  // `./reaction.comments`; exposed here so `reactionService` stays the single
  // entry point for both post and comment reactions.
  // ===========================================================

  async reactToComment(commentId: string, type: ReactionType): Promise<Reaction> {
    return reactToCommentImpl(commentId, type);
  }

  async unreactComment(commentId: string): Promise<void> {
    return unreactCommentImpl(commentId);
  }

  async getMyReactionsForComments(commentIds: string[]): Promise<Record<string, Reaction | null>> {
    return getMyReactionsForCommentsImpl(commentIds);
  }

  async getCountsForComments(commentIds: string[]): Promise<Record<string, ReactionCounts>> {
    return getCountsForCommentsImpl(commentIds);
  }
}

export const reactionService = new ReactionService();
