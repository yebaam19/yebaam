'use client';

/** The durable call row drives status. CallEngine owns ephemeral WebRTC media and signaling. */
import { useRef, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { useTranslations } from 'next-intl';
import { useAuthStore } from '@/features/auth/store/auth.store';
import { loadConversationDisplay } from '@/features/chat/lib/conversationDisplay';
import { subscribeToTable, unsubscribe } from '@/utils/supabase/realtime';
import { callService } from './call.service';
import { CallEngine } from './call-engine';
import {
  mapCallRow, type CallPeer, type CallPhase, type CallSession, type DbCallSessionRow,
} from './types';
import CallOverlays from './CallProvider/CallOverlays';
import { createCallEngine } from './CallProvider/createCallEngine';
import { createLifecycleSubscription } from './CallProvider/createLifecycleSubscription';
import { CallContext, type CallContextValue, type StartCallArgs } from './CallProvider/CallContext';
import { useIncomingCalls } from './CallProvider/useIncomingCalls';
export { useCalls } from './CallProvider/CallContext';

const RING_TIMEOUT_MS = 30_000;

export function CallProvider({ children }: { children: ReactNode }) {
  const t = useTranslations('chat.call');
  const myId = useAuthStore((s) => s.user?.id) ?? null;

  const [phase, setPhase] = useState<CallPhase>('idle');
  const [call, setCall] = useState<CallSession | null>(null);
  const [peer, setPeer] = useState<CallPeer | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);

  // Refs mirror state for use inside long-lived subscription callbacks.
  const phaseRef = useRef<CallPhase>('idle');
  const callRef = useRef<CallSession | null>(null);
  const engineRef = useRef<CallEngine | null>(null);
  const lifecycleRef = useRef<ReturnType<typeof subscribeToTable> | null>(null);
  const ringTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const setPhaseBoth = (p: CallPhase) => {
    phaseRef.current = p;
    setPhase(p);
  };
  const setCallBoth = (c: CallSession | null) => {
    callRef.current = c;
    setCall(c);
  };
  const resetState = () => {
    if (lifecycleRef.current) unsubscribe(lifecycleRef.current);
    lifecycleRef.current = null;
    if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
    ringTimerRef.current = null;
    engineRef.current = null;
    setCallBoth(null);
    setPeer(null);
    setPhaseBoth('idle');
    setLocalStream(null);
    setRemoteStream(null);
    setMicOn(true);
    setCamOn(true);
  };

  /** We end/cancel the call: notify the peer, mark the row ended, tear down. */
  const end = async () => {
    const c = callRef.current;
    const engine = engineRef.current;
    if (engine) await engine.close(true);
    if (c) callService.updateCall(c.conversationId, c.id, 'end').catch(() => {});
    resetState();
  };

  /** Peer/connection ended it: stop media (no bye), toast, tear down. */
  const peerEnded = async (toastKey: 'ended' | 'declined' | 'noAnswer' | null) => {
    const engine = engineRef.current;
    if (engine) await engine.close(false);
    if (toastKey) toast(t(toastKey));
    resetState();
  };

  const subscribeLifecycle = (callId: string) => {
    if (lifecycleRef.current) unsubscribe(lifecycleRef.current);
    lifecycleRef.current = createLifecycleSubscription(callId, onLifecycle);
  };

  const onLifecycle = (row: DbCallSessionRow) => {
    const c = callRef.current;
    if (!c || !row?.id || row.id !== c.id) return;
    if (row.status === 'active') {
      setCallBoth(mapCallRow(row));
      if (phaseRef.current === 'outgoing') {
        if (ringTimerRef.current) clearTimeout(ringTimerRef.current);
        setPhaseBoth('connecting');
      }
    } else if (row.status === 'declined') {
      void peerEnded('declined');
    } else if (row.status === 'ended' || row.status === 'missed') {
      void peerEnded(row.status === 'missed' ? 'noAnswer' : 'ended');
    }
  };

  const startEngine = async (session: CallSession, role: 'caller' | 'callee') => {
    try {
      const iceServers = await callService.getIceServers();
      const engine = createCallEngine(session, role, {
        myId: myId as string,
        iceServers,
        onLocalStream: setLocalStream,
        onRemoteStream: setRemoteStream,
        setPhase: setPhaseBoth,
        end,
        peerEnded,
        onMediaDenied: () => toast.error(t('mediaDenied')),
        onUnsupported: () => toast.error(t('unsupported')),
      });
      engineRef.current = engine;
      await engine.start();
    } catch {
      // onError already surfaced + ended; ensure teardown if not already.
      if (callRef.current) await end();
    }
  };

  const startCall = async ({ conversationId, peer: target, callType }: StartCallArgs) => {
    if (!myId) return;
    if (phaseRef.current !== 'idle') {
      toast.error(t('alreadyInCall'));
      return;
    }
    if (!CallEngine.isSupported()) {
      toast.error(t('unsupported'));
      return;
    }
    let session: CallSession;
    try {
      session = await callService.startCall(conversationId, target.id, callType);
    } catch (e) {
      const msg = e instanceof Error ? e.message : '';
      toast.error(msg === 'busy' ? t('busy', { name: target.name }) : t('startFailed'));
      return;
    }
    setCallBoth(session);
    setPeer(target);
    setMicOn(true);
    setCamOn(callType === 'video');
    setPhaseBoth('outgoing');
    subscribeLifecycle(session.id);
    ringTimerRef.current = setTimeout(() => {
      if (phaseRef.current === 'outgoing') {
        const c = callRef.current;
        if (c) callService.updateCall(c.conversationId, c.id, 'end', 'timeout').catch(() => {});
        void peerEnded('noAnswer');
      }
    }, RING_TIMEOUT_MS);
    await startEngine(session, 'caller');
  };

  const accept = async () => {
    const c = callRef.current;
    if (!c || phaseRef.current !== 'incoming') return;
    try {
      const updated = await callService.updateCall(c.conversationId, c.id, 'accept');
      setCallBoth(updated);
    } catch {
      toast.error(t('startFailed'));
      void peerEnded(null);
      return;
    }
    setPhaseBoth('connecting');
    await startEngine(c, 'callee');
  };

  const decline = async () => {
    const c = callRef.current;
    if (c) callService.updateCall(c.conversationId, c.id, 'decline').catch(() => {});
    await peerEnded(null);
  };

  const onIncoming = async (row: DbCallSessionRow) => {
    if (!myId || !row?.id || row.status !== 'ringing') return;
    if (row.callee_id !== myId || row.caller_id === myId) return;
    if (phaseRef.current !== 'idle') {
      callService.updateCall(row.conversation_id, row.id, 'decline', 'busy').catch(() => {});
      return;
    }
    const session = mapCallRow(row);
    setCallBoth(session);
    setPeer({ id: session.callerId, name: t('incomingVideoCall'), avatar: '' });
    setMicOn(true);
    setCamOn(session.callType === 'video');
    setPhaseBoth('incoming');
    subscribeLifecycle(session.id);
    try {
      const d = await loadConversationDisplay(session.conversationId, myId, null);
      if (callRef.current?.id === session.id) {
        setPeer({ id: session.callerId, name: d.name, avatar: d.avatar });
      }
    } catch {
      /* keep fallback label */
    }
  };

  useIncomingCalls(myId, onIncoming, () => {
    void engineRef.current?.close(false);
    resetState();
  });

  const toggleMic = () => {
    setMicOn((prev) => {
      const next = !prev;
      engineRef.current?.setAudioEnabled(next);
      return next;
    });
  };
  const toggleCam = () => {
    setCamOn((prev) => {
      const next = !prev;
      engineRef.current?.setVideoEnabled(next);
      return next;
    });
  };

  const value: CallContextValue = { phase, isBusy: phase !== 'idle', startCall };

  return (
    <CallContext.Provider value={value}>
      {children}
      <CallOverlays
        phase={phase}
        call={call}
        peer={peer}
        localStream={localStream}
        remoteStream={remoteStream}
        micOn={micOn}
        camOn={camOn}
        onAccept={accept}
        onDecline={decline}
        onToggleMic={toggleMic}
        onToggleCam={toggleCam}
        onEnd={end}
      />
    </CallContext.Provider>
  );
}
