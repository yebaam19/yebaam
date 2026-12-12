import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { TurnstileProps } from '@marsidev/react-turnstile';
import { TurnstileWidget } from './TurnstileWidget';

const reset = vi.fn();
vi.mock('next-intl', () => ({ useTranslations: () => (key: string) => key }));
vi.mock('@marsidev/react-turnstile', async () => {
  const { useImperativeHandle } = await import('react');
  return {
    Turnstile({ ref, onSuccess, onTimeout }: TurnstileProps & { ref: React.Ref<{ reset: () => void }> }) {
      useImperativeHandle(ref, () => ({ reset }));
      return <>
        <button onClick={() => onTimeout?.()}>timeout</button>
        <button onClick={() => onSuccess?.('fresh')}>success</button>
      </>;
    },
  };
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it('reports a blocked script and removes the notice if verification arrives late', () => {
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'test');
  vi.useFakeTimers();
  const success = vi.fn();
  render(<TurnstileWidget onSuccess={success} />);
  act(() => vi.advanceTimersByTime(15000));
  expect(screen.getByRole('alert')).toHaveTextContent('errors.reloadPage');
  expect(success).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('success'));
  expect(screen.queryByRole('alert')).toBeNull();
  expect(success).toHaveBeenCalledWith('fresh');
});

it('invalidates a timed out challenge and retries without submitting the form', () => {
  vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'test');
  const error = vi.fn();
  render(<TurnstileWidget onSuccess={vi.fn()} onError={error} />);
  fireEvent.click(screen.getByText('timeout'));
  expect(error).toHaveBeenCalledWith('timeout');
  const retry = screen.getByText('errors.retryVerification');
  expect(retry).toHaveAttribute('type', 'button');
  fireEvent.click(retry);
  expect(reset).toHaveBeenCalledOnce();
  expect(screen.queryByRole('alert')).toBeNull();
});
