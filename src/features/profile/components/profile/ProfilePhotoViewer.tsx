'use client';

import { Dialog, DialogPanel, DialogTitle } from '@headlessui/react';
import { useTranslations } from 'next-intl';
import { useCallback, useRef, useState, type Ref } from 'react';
import { ArrowPathIcon, ChevronLeftIcon, ChevronRightIcon, XMarkIcon } from '@/components/icons/heroicons-shim';
import { withImageVariant } from '@/lib/media/urls';

interface ViewerProps {
  url: string;
  title: string;
  caption?: string | null;
  onClose: () => void;
  onMove?: (step: number) => void;
}

interface FullPhotoProps {
  url: string;
  alt: string;
  retryRef: Ref<HTMLButtonElement>;
}

function FullPhoto({ url, alt, retryRef }: FullPhotoProps) {
  const t = useTranslations('common');
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');

  if (status === 'failed') {
    return (
      <div className="space-y-4 text-center">
        <p role="alert">{t('photoViewer.failed')}</p>
        <button
          type="button"
          ref={retryRef}
          onClick={() => setStatus('loading')}
          className="rounded-full bg-white px-5 py-3 text-sm font-semibold text-neutral-950 hover:bg-neutral-200"
        >
          {t('retry')}
        </button>
      </div>
    );
  }

  return (
    <>
      {status === 'loading' && (
        <span role="status" className="absolute">
          <ArrowPathIcon className="size-6 motion-safe:animate-spin" aria-hidden />
          <span className="sr-only">{t('loading')}</span>
        </span>
      )}
      <img
        src={withImageVariant(url, 'public')}
        alt={alt}
        draggable={false}
        className="max-h-[calc(100dvh-8.5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] max-w-full object-contain select-none"
        onLoad={() => setStatus('ready')}
        onError={() => setStatus('failed')}
      />
    </>
  );
}

const control = 'fixed z-10 grid size-11 cursor-pointer place-items-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';
const arrow = `${control} bottom-[max(0.75rem,env(safe-area-inset-bottom))] sm:top-1/2 sm:bottom-auto sm:-translate-y-1/2`;

export default function ProfilePhotoViewer({ url, title, caption, onClose, onMove }: ViewerProps) {
  const t = useTranslations('common');
  const start = useRef<{ x: number; y: number } | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // Retrying or navigating away removes the retry button while it may still own focus.
  const retryRef = useCallback((button: HTMLButtonElement | null) => {
    if (!button) return;
    return () => {
      if (document.activeElement === button) closeButton.current?.focus();
    };
  }, []);

  return (
    <Dialog
      open
      onClose={onClose}
      className="fixed inset-0 z-[250] flex items-center justify-center bg-neutral-950/95 pt-[calc(4rem+env(safe-area-inset-top))] pb-[calc(4.5rem+env(safe-area-inset-bottom))] text-white sm:px-20"
      onKeyDown={(event) => {
        if (!onMove || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        onMove(event.key === 'ArrowRight' ? 1 : -1);
      }}
      onTouchStart={({ touches }) => {
        start.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
      }}
      onTouchCancel={() => { start.current = null; }}
      onTouchEnd={({ changedTouches }) => {
        const origin = start.current;
        start.current = null;
        if (!origin || !onMove) return;
        const dx = changedTouches[0].clientX - origin.x;
        const dy = changedTouches[0].clientY - origin.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy)) onMove(dx < 0 ? 1 : -1);
      }}
    >
      <DialogPanel className="flex min-h-12 min-w-12 max-w-full items-center justify-center">
        <DialogTitle aria-live="polite" className="fixed top-[calc(1.25rem+env(safe-area-inset-top))] text-sm font-medium tabular-nums">
          {title}
        </DialogTitle>
        <button
          type="button"
          ref={closeButton}
          data-autofocus
          aria-label={t('close')}
          onClick={onClose}
          className={`${control} top-[calc(0.625rem+env(safe-area-inset-top))] right-3 sm:right-5`}
        >
          <XMarkIcon className="size-6" aria-hidden />
        </button>
        <FullPhoto key={url} url={url} alt={caption || title} retryRef={retryRef} />
        {caption && (
          <p className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] line-clamp-2 max-w-[calc(100vw-8rem)] text-center text-sm wrap-anywhere whitespace-pre-line sm:max-w-2xl">
            {caption}
          </p>
        )}
        {onMove && (
          <>
            <button type="button" aria-label={t('photoViewer.previous')} onClick={() => onMove(-1)} className={`${arrow} left-3 sm:left-5`}>
              <ChevronLeftIcon className="size-6" aria-hidden />
            </button>
            <button type="button" aria-label={t('photoViewer.next')} onClick={() => onMove(1)} className={`${arrow} right-3 sm:right-5`}>
              <ChevronRightIcon className="size-6" aria-hidden />
            </button>
          </>
        )}
      </DialogPanel>
    </Dialog>
  );
}
