import type { FileFormat } from '@/types/file';
import type { ResolvedTheme } from '@/types/settings';
import type { ViewMode } from '@/types/view';

/**
 * Application-wide event bus.
 *
 * Used for cross-cutting concerns (monitoring, analytics, debugging) that must
 * not create import cycles between stores. Feature code should prefer direct
 * store subscriptions; this is for observers, not for control flow.
 */
export type AppEvent =
  | { type: 'file:loaded'; tabId: string; format: FileFormat; size: number; parseTime: number }
  | { type: 'file:closed'; tabId: string }
  | { type: 'file:error'; tabId?: string; reason: string }
  | { type: 'view:switched'; view: ViewMode }
  | { type: 'theme:changed'; theme: ResolvedTheme }
  | { type: 'palette:opened' }
  | { type: 'palette:action'; actionId: string }
  | { type: 'error:boundary'; component: string; error: Error };

export type AppEventType = AppEvent['type'];
type Listener = (event: AppEvent) => void;

class EventBus {
  #listeners = new Set<Listener>();

  /** Subscribe to every event. Returns an unsubscribe function. */
  subscribe(listener: Listener): () => void {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  }

  /** Subscribe to a single event type with a narrowed payload. */
  on<T extends AppEventType>(
    type: T,
    listener: (event: Extract<AppEvent, { type: T }>) => void,
  ): () => void {
    return this.subscribe((event) => {
      if (event.type === type) listener(event as Extract<AppEvent, { type: T }>);
    });
  }

  emit(event: AppEvent): void {
    for (const listener of this.#listeners) {
      try {
        listener(event);
      } catch (error) {
        // An observer must never break the emitter.
        console.error('[eventBus] listener threw', error);
      }
    }
  }

  /** Test helper — drops every listener. */
  clear(): void {
    this.#listeners.clear();
  }
}

export const appEvents = new EventBus();
