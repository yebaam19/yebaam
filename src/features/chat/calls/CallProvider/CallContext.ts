import { createContext, useContext } from 'react';
import type { CallPeer, CallPhase, CallType } from '../types';

export interface StartCallArgs {
  conversationId: string;
  peer: CallPeer;
  callType: CallType;
}

export interface CallContextValue {
  phase: CallPhase;
  isBusy: boolean;
  startCall: (args: StartCallArgs) => void;
}

export const CallContext = createContext<CallContextValue | null>(null);

export function useCalls(): CallContextValue {
  return useContext(CallContext) ?? { phase: 'idle', isBusy: false, startCall: () => {} };
}
