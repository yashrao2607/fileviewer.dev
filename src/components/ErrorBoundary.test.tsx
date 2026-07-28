import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appEvents } from '@/lib/events/eventBus';
import { ErrorBoundary } from './ErrorBoundary';

function Boom({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('component exploded');
  return <p>Recovered content</p>;
}

beforeEach(() => {
  // React logs the caught error; silence it so the test output stays readable.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

describe('ErrorBoundary', () => {
  it('renders children when nothing throws', () => {
    render(
      <ErrorBoundary name="Test">
        <p>All good</p>
      </ErrorBoundary>,
    );
    expect(screen.getByText('All good')).toBeInTheDocument();
  });

  it('shows a recoverable fallback when a child throws', () => {
    render(
      <ErrorBoundary name="Editor">
        <Boom shouldThrow />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText(/Editor stopped responding/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /try again/i })).toBeInTheDocument();
  });

  it('renders a custom fallback when one is supplied', () => {
    render(
      <ErrorBoundary name="Sidebar" fallback={<p>custom fallback</p>}>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );

    expect(screen.getByText('custom fallback')).toBeInTheDocument();
  });

  it('emits error:boundary with the component name', () => {
    const listener = vi.fn();
    const unsubscribe = appEvents.on('error:boundary', listener);

    render(
      <ErrorBoundary name="Palette">
        <Boom shouldThrow />
      </ErrorBoundary>,
    );

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'error:boundary', component: 'Palette' }),
    );
    unsubscribe();
  });

  it('recovers when Try again is pressed and the child no longer throws', async () => {
    const user = userEvent.setup();

    function Harness() {
      return (
        <ErrorBoundary name="Editor">
          <Boom shouldThrow={false} />
        </ErrorBoundary>
      );
    }

    const { rerender } = render(
      <ErrorBoundary name="Editor">
        <Boom shouldThrow />
      </ErrorBoundary>,
    );

    expect(screen.getByRole('alert')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /try again/i }));
    rerender(<Harness />);

    expect(screen.getByText('Recovered content')).toBeInTheDocument();
  });

  it('calls onReset', async () => {
    const user = userEvent.setup();
    const onReset = vi.fn();

    render(
      <ErrorBoundary name="Editor" onReset={onReset}>
        <Boom shouldThrow />
      </ErrorBoundary>,
    );

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});
