'use client';

import type { MediaFile } from '../interfaces/post.interfaces';
import PostImageGallery from './PostImageGallery';
import PostVideoPlayer from './PostVideoPlayer';

interface PostMediaProps {
  mediaFiles: MediaFile[];
  isLiveStream?: boolean;
  /** Solo el primer post del timeline debe precargar su primera imagen (LCP). */
  lcpCandidate?: boolean;
}

export default function PostMedia({ mediaFiles, isLiveStream = false, lcpCandidate = false }: PostMediaProps) {
  if (!mediaFiles || mediaFiles.length === 0) return null;

  // Filtrar por tipo (case-insensitive)
  const images = mediaFiles.filter((file) => file.type?.toUpperCase() === 'IMAGE');
  const videos = mediaFiles.filter((file) => file.type?.toUpperCase() === 'VIDEO');


  return (
    <div className="space-y-2">
      {/* Videos */}
      {videos.length > 0 && (
        <div className="space-y-2">
          {videos.map((video) => (
            <PostVideoPlayer 
              key={video.id || video.url} 
              video={video} 
              isLiveStream={isLiveStream}
              preload="none"
            />
          ))}
        </div>
      )}

      {/* Imágenes */}
      {images.length > 0 && (
        <PostImageGallery images={images} lcpCandidate={lcpCandidate} />
      )}
    </div>
  );
}
