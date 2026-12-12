import { getErrorMessage } from '@/features/friendships/store/friendships.helpers';
import { useState, useCallback, useEffect } from 'react';
import {
  friendRequestService,
  type FriendSuggestion,
  type FriendRequest,
} from '../services/friend-request.service';
import { FriendRequestBlockedError } from '@/features/friendships/services/friendships.service';
import { useFriendshipsStore } from '@/features/friendships/store/friendships.store';
import { toast } from 'sonner';
import { useLocalQuery } from '@/lib/hooks/useFetch';
import { useFriendRequestEvents } from './useFriendRequestEvents';

export function useFriendRequests() {
  const [receivedRequests, setReceivedRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<FriendRequest[]>([]);
  const [totalRequests, setTotalRequests] = useState(0);

  // Suggestions come from the shared friendships store (one friend_suggestions
  // RPC per session, limit 10, fired by useFriendships()); consumers slice to
  // the count they need. Issuing our own RPC here bypassed the store's
  // in-flight guard and tripled the call on /feed.
  const suggestions: FriendSuggestion[] = useFriendshipsStore((s) => s.suggestions);
  const storeLoading = useFriendshipsStore((s) => s.isLoading);
  const storeFetchSuggestions = useFriendshipsStore((s) => s.fetchSuggestions);
  const isLoadingSuggestions = storeLoading && suggestions.length === 0;
  const suggestionsError: Error | null = null;

  const [isSending, setIsSending] = useState(false);
  const [isAccepting, setIsAccepting] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);
  const [isCanceling, setIsCanceling] = useState(false);
  
  const { refetch: fetchRequests, isLoading: isLoadingRequests, error: requestsError } =
    useLocalQuery('friend-requests', () => friendRequestService.getFriendRequests(), {
      onSuccess(data) {
        setReceivedRequests(data.received);
        setSentRequests(data.sent);
        setTotalRequests(data.total);
      },
    });

  // Cargar sugerencias de amigos (delegado al store; el guard in-flight dedupe)
  const fetchSuggestions = useCallback(async () => {
    await storeFetchSuggestions();
  }, [storeFetchSuggestions]);

  // Enviar solicitud de amistad
  const sendRequest = useCallback(async (recipientId: string) => {
    try {
      setIsSending(true);

      const response = await friendRequestService.sendFriendRequest(recipientId);
      toast.success('Solicitud de amistad enviada');

      // Remover de las sugerencias compartidas del store
      useFriendshipsStore.setState((state) => ({
        suggestions: state.suggestions.filter((s) => s.id !== recipientId),
        suggestionsCount: Math.max(0, state.suggestionsCount - 1),
      }));
      
      await fetchRequests();
      
      // RETORNAR la respuesta con requestId
      return response;
    } catch (error) {
      if (error instanceof FriendRequestBlockedError) {
        const isQuota =
          error.reason === 'hourly_limit' ||
          error.reason === 'daily_limit' ||
          error.reason === 'weekly_limit' ||
          error.reason === 'new_account_daily_limit';
        if (isQuota) {
          toast.warning(error.message, { duration: 6000 });
        } else if (error.reason === 'frozen') {
          toast.error(error.message, { duration: 8000 });
        } else if (error.reason === 'already_pending') {
          toast.warning('Ya enviaste una solicitud a este usuario');
        } else if (error.reason === 'already_friends') {
          toast.info('Ya son amigos');
        } else {
          toast.error(error.message);
        }
      } else {
        const message = getErrorMessage(error, 'Error al enviar solicitud');
        toast.error(message);
      }

      throw error;
    } finally {
      setIsSending(false);
    }
  }, [fetchRequests]);

  // Aceptar solicitud
  const acceptRequest = useCallback(async (requestId: string) => {
    try {
      setIsAccepting(true);

      await friendRequestService.acceptFriendRequest(requestId);
   
      await fetchRequests();
    } catch (error) {
     
      const message = getErrorMessage(error, 'Error al aceptar solicitud');
      toast.error(message);
      throw error;
    } finally {
      setIsAccepting(false);
      
    }
  }, [fetchRequests]);

  // Rechazar solicitud
  const rejectRequest = useCallback(async (requestId: string) => {
    try {
      setIsRejecting(true);
      await friendRequestService.rejectFriendRequest(requestId);
      toast.success('Solicitud rechazada');
      
      await fetchRequests();
    } catch (error) {
      const message = getErrorMessage(error, 'Error al rechazar solicitud');
      toast.error(message);
      throw error;
    } finally {
      setIsRejecting(false);
    }
  }, [fetchRequests]);

  // Cancelar solicitud enviada
  const cancelRequest = useCallback(async (requestId: string) => {
    try {
      setIsCanceling(true);
      await friendRequestService.cancelFriendRequest(requestId);
      toast.success('Solicitud cancelada');
      
      await fetchRequests();
      
      // The cancelled person may become a suggestion again
      await storeFetchSuggestions();
    } catch (error) {
      const message = getErrorMessage(error, 'Error al cancelar solicitud');
      toast.error(message);
      throw error;
    } finally {
      setIsCanceling(false);
    }
  }, [storeFetchSuggestions, fetchRequests]);

  useFriendRequestEvents({ setReceivedRequests, setSentRequests, setTotalRequests });

  // Cargar datos iniciales. Suggestions only if the store hasn't got them yet
  // (useFriendships() in the app-shell rail normally loads them first; a
  // concurrent call collapses into the store's in-flight promise).
  useEffect(() => {
    if (useFriendshipsStore.getState().suggestions.length === 0) {
      fetchSuggestions();
    }
  }, [fetchSuggestions]);

  return {
    // Solicitudes recibidas
    receivedRequests,
    
    // Solicitudes enviadas
    sentRequests,
    
    // Total de solicitudes
    totalRequests,
    
    // Sugerencias de amigos
    suggestions,
    
    // Estados de carga
    isLoadingRequests,
    isLoadingSuggestions,
    
    // Errores
    requestsError,
    suggestionsError,
    
    // Acciones
    sendRequest,
    acceptRequest,
    rejectRequest,
    cancelRequest,
    
    // Recargar datos
    refetchRequests: fetchRequests,
    refetchSuggestions: fetchSuggestions,
    
    // Estados de carga de mutaciones
    isSending,
    isAccepting,
    isRejecting,
    isCanceling,
  };
}
