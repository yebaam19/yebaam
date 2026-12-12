import { useCallback, useEffect, useEffectEvent, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';

export function useCameraPreview(open: boolean) {
  const t = useTranslations('feed');
  const showError = useEffectEvent(() => toast.error(t('liveVideo.cameraError')));
  const videoRef = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const generation = useRef(0);
  const stopCamera = useCallback(() => {
    generation.current++;
    stream.current?.getTracks().forEach(track => track.stop());
    stream.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    if (!open) return;
    const current = generation.current;
    async function start() {
      try {
        const media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: 1280, height: 720 },
          audio: true,
        });
        if (!videoRef.current || current !== generation.current) {
          media.getTracks().forEach(track => track.stop());
          return;
        }
        stream.current = media;
        videoRef.current.srcObject = media;
      } catch {
        if (current === generation.current) showError();
      }
    }
    void start();
    return stopCamera;
  }, [open, stopCamera]);

  return { videoRef, stopCamera };
}
