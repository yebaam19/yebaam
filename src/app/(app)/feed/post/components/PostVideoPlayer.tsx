'use client';

import { useFeedPlayback } from '@/components/media/useFeedPlayback';
import { StreamVideo } from '@/components/media/StreamVideo';
import type { MediaFile } from '../interfaces/post.interfaces';

interface PostVideoPlayerProps {
  video: MediaFile;
  isLiveStream?: boolean;
  preload?: 'metadata' | 'none';
}

export default function PostVideoPlayer({ video, isLiveStream = false, preload = 'metadata' }: PostVideoPlayerProps) {
  const startPlayback = useFeedPlayback();
  const isHLS = video.mimeType === 'application/x-mpegURL' || video.url.includes('.m3u8');

  // Cloudflare Stream path — iframe player handles HLS, captions, analytics.
  if (video.streamUid) {
    return (
      <div className="relative bg-black">
        <StreamVideo feedPlayback uid={video.streamUid} aspectRatio="16 / 9" />
        {isLiveStream && (
          <div className="absolute top-4 left-4 bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1 pointer-events-none">
            <span className="h-2 w-2 bg-white rounded-full animate-pulse" />
            GRABACIÓN
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="relative bg-black aspect-video max-h-[600px]">
      <video
        controls
        className="w-full h-full max-h-[600px] object-contain"
        preload={preload}
        poster={video.thumbnailUrl || undefined}
        playsInline
        onPlay={({ currentTarget }) => startPlayback(currentTarget, () => currentTarget.pause())}
        src={isHLS ? undefined : video.url}
      >
        {isHLS && <source src={video.url} type="application/x-mpegURL" />}
        Tu navegador no soporta el formato de video.
      </video>
      {isHLS && isLiveStream && (
        <div className="absolute top-4 left-4 bg-red-600 text-white text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
          <span className="h-2 w-2 bg-white rounded-full animate-pulse" />
          GRABACIÓN
        </div>
      )}
      {video.duration && (
        <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-2 py-1 rounded">
          {formatDuration(video.duration)}
        </div>
      )}
    </div>
  );
}

/**
 * Formatea duración de segundos a MM:SS
 */
function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
