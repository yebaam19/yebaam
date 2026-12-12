'use client'

import { Turnstile, type TurnstileInstance } from '@marsidev/react-turnstile'
import { useTranslations } from 'next-intl'
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void
  onExpire?: () => void
  onError?: (error: string) => void
  action?: string
  className?: string
}

export interface TurnstileWidgetHandle {
  reset: () => void
}

export const TurnstileWidget = forwardRef<TurnstileWidgetHandle, TurnstileWidgetProps>(
  function TurnstileWidget({ onSuccess, onExpire, onError, action, className }, ref) {
    const t = useTranslations('auth')
    const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
    const innerRef = useRef<TurnstileInstance | null>(null)

    const [status, setStatus] = useState<'loading' | 'ready' | 'blocked' | 'failed'>('loading')

    useEffect(() => {
      if (!siteKey?.trim() || status !== 'loading') return
      const timer = window.setTimeout(() => setStatus('blocked'), 15000)
      return () => window.clearTimeout(timer)
    }, [siteKey, status])

    function reset() {
      setStatus('ready')
      innerRef.current?.reset()
    }

    function fail(reason: string) {
      setStatus('failed')
      onError?.(reason)
    }

    useImperativeHandle(ref, () => ({ reset }))

    if (!siteKey?.trim()) {
      return (
        <p role="alert" className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800">
          {process.env.NODE_ENV === 'development'
            ? 'Turnstile site key no configurado (NEXT_PUBLIC_TURNSTILE_SITE_KEY).'
            : t('errors.turnstileUnavailable')}
        </p>
      )
    }

    return (
      <div className={className}>
        <Turnstile
          ref={innerRef}
          siteKey={siteKey}
          onWidgetLoad={() => setStatus('ready')}
          onSuccess={(token) => {
            setStatus('ready')
            onSuccess(token)
          }}
          onExpire={onExpire}
          onError={fail}
          onTimeout={() => fail('timeout')}
          onUnsupported={() => fail('unsupported')}
          options={{
            action,
            theme: 'light',
            size: 'flexible',
          }}
        />
        {(status === 'blocked' || status === 'failed') && (
          <div role="alert" className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
            <p>{status === 'blocked' ? t('errors.verificationBlocked') : t('errors.turnstileRequired')}</p>
            <button
              type="button"
              className="mt-1 font-semibold underline"
              onClick={status === 'blocked' ? () => window.location.reload() : reset}
            >
              {status === 'blocked' ? t('errors.reloadPage') : t('errors.retryVerification')}
            </button>
          </div>
        )}
      </div>
    )
  },
)
