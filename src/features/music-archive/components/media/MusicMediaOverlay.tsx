'use client';

import dynamic from 'next/dynamic';
import { useMediaPlayerStore } from './mediaPlayerStore';

const Lightbox = dynamic(() => import('./MusicMediaLightbox').then(module => module.MusicMediaLightbox));
const MiniPlayer = dynamic(() => import('./MusicMediaMiniPlayer').then(module => module.MusicMediaMiniPlayer));

export function MusicMediaOverlay() {
  const mode = useMediaPlayerStore(state => state.mode);
  if (mode === 'lightbox') return <Lightbox />;
  if (mode === 'mini') return <MiniPlayer />;
  return null;
}
