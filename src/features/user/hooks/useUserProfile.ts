'use client';

import { useState } from 'react';
import { useLocalQuery } from '@/lib/hooks/useFetch';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { userProfileService, type UserProfile } from '../services/user-profile.service';
import { toast } from 'sonner';

/**
 * Hook para manejar el perfil del usuario autenticado
 */
export function useMyProfile(enabled = true) {
  const viewer = useAuthStore(state => state.user?.id);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const query = useLocalQuery(enabled && viewer ? viewer : null, () => userProfileService.getMyProfile(), {
    onSuccess: () => setSaveError(null),
  });

  const updateProfile = async (data: Partial<UserProfile>) => {
    try {
      setIsSaving(true);
      setSaveError(null);
      const updatedProfile = await userProfileService.updateMyProfile(data);
      if (updatedProfile.userId === viewer) query.replace?.(updatedProfile);
      toast.success('Perfil actualizado exitosamente');
      return updatedProfile;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Error al actualizar perfil';
      setSaveError(errorMessage);
      toast.error(errorMessage);
      throw err;
    } finally {
      setIsSaving(false);
    }
  };

  return {
    profile: query.data ?? null,
    isLoading: isSaving || query.isLoading,
    error: saveError ?? query.error?.message ?? null,
    updateProfile,
    refetch: query.refetch,
  };
}

/**
 * Hook para obtener el perfil de cualquier usuario por username
 */
export function useUserProfile(username: string) {
  const query = useLocalQuery(username || null, () => userProfileService.getUserProfileByUsername(username));
  return {
    profile: query.data ?? null,
    isLoading: query.isLoading,
    error: query.error?.message ?? null,
  };
}
