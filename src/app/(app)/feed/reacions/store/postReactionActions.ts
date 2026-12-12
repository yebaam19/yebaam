import type { StoreApi } from 'zustand';
import { toast } from 'sonner';
import { useAuthStore } from '@/features/auth/store/auth.store';
import type { ReactionType } from '../interfaces/reaction.interfaces';
import { reactionService } from '../services/reaction.service';
import type { ReactionState } from './reaction-store.types';
import { bumpCount } from './reaction.counts';
import { bumpPostReactionsCountInCache } from './reaction.postCache';

export function postReactionActions(
  set: StoreApi<ReactionState>['setState'],
  get: StoreApi<ReactionState>['getState'],
) {
  async function change(postId: string, type: ReactionType | null) {
    const viewer = useAuthStore.getState().user?.id;
    const previous = get().myReactionsByPost[postId]?.type ?? null;
    if (previous === type) return;

    try {
      const reaction = type
        ? await (previous ? reactionService.updateReaction(postId, { type }) : reactionService.react({ postId, type }))
        : null;
      if (!type) await reactionService.unreact(postId);
      if (viewer !== useAuthStore.getState().user?.id) return;
      set(state => ({
        countsByPost: bumpCount(state.countsByPost, postId, type, previous),
        myReactionsByPost: { ...state.myReactionsByPost, [postId]: reaction },
      }));
      bumpPostReactionsCountInCache(postId, type, previous);
    } catch (error) {
      if (viewer !== useAuthStore.getState().user?.id) return;
      const message = error instanceof Error ? error.message : 'Error al actualizar la reacción';
      set({ error: message });
      toast.error(message);
      throw error;
    }
  }

  return {
    reactToPost: change,
    unreactToPost: (postId: string) => change(postId, null),
    updateReaction: change,
  };
}
