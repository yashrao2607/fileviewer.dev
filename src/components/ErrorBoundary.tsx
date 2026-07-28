import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { appEvents } from '@/lib/events/eventBus';
import { reportError } from '@/lib/monitoring/monitoring';
import { Button } from './ui/Button';

interface Props {
  /** Identifies the boundary in logs and error reports. */
  name: string;
  fallback?: ReactNode;
  /** Rendered instead of `fallback` when a reset handler is useful. */
  onReset?: () => void;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/**
 * Isolates a subtree so one component's failure cannot blank the app.
 *
 * Boundaries are nested per the hierarchy in plan 1.1.5: a crash in the editor
 * leaves the shell, tabs and command palette usable.
 */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[ErrorBoundary:${this.props.name}]`, error, info.componentStack);
    appEvents.emit({ type: 'error:boundary', component: this.props.name, error });
    reportError(error, {
      component: this.props.name,
      componentStack: info.componentStack ?? undefined,
    });
  }

  private reset = (): void => {
    this.setState({ error: null });
    this.props.onReset?.();
  };

  override render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    if (this.props.fallback !== undefined) return this.props.fallback;

    return (
      <div
        role="alert"
        className="flex h-full w-full flex-col items-center justify-center gap-3 p-8 text-center"
      >
        <AlertTriangle className="h-8 w-8 text-warning" aria-hidden="true" />
        <div>
          <p className="text-sm font-medium text-primary">{this.props.name} stopped responding.</p>
          <p className="mt-1 max-w-sm text-xs text-secondary">
            The rest of the app is still working. Your file content was not sent anywhere.
          </p>
        </div>
        <Button size="sm" onClick={this.reset}>
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          Try again
        </Button>
        {import.meta.env.DEV && (
          <pre className="mt-2 max-w-lg overflow-auto rounded-md bg-elevated p-3 text-left font-mono text-[0.6875rem] text-tertiary">
            {error.stack ?? error.message}
          </pre>
        )}
      </div>
    );
  }
}
