import { useActiveTab } from '@/stores/fileStore';
import { useViewStore } from '@/stores/viewStore';
import { ErrorBoundary } from '../ErrorBoundary';
import { SearchBar } from '../search/SearchBar';
import { SearchResultsPanel } from '../search/SearchResultsPanel';
import { ViewWorkspace } from '../views/ViewWorkspace';
import { EditorToolbar, ReadOnlyBanner } from './EditorToolbar';
import { ErrorPanel } from './ErrorPanel';

/**
 * The document workspace.
 *
 * Chrome that belongs to the *file* — toolbar, read-only banner, search,
 * problems — wraps the view area, so it stays put while the representation
 * inside it changes.
 */
export function EditorView() {
  const tab = useActiveTab();

  const isCodeVisible = useViewStore((state) => {
    if (!tab) return false;
    const primary = state.getActiveView(tab.id, tab.format);
    return primary === 'code' || state.secondaryView[tab.id] === 'code';
  });

  if (!tab) return null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <EditorToolbar />
      {/* Read-only applies to the editor, so the banner only earns its space
          when an editor is actually on screen. */}
      {isCodeVisible && <ReadOnlyBanner />}

      <ErrorBoundary name="Search" fallback={null}>
        <SearchBar />
      </ErrorBoundary>

      <ViewWorkspace tab={tab} />

      <ErrorBoundary name="Search results" fallback={null}>
        <SearchResultsPanel />
      </ErrorBoundary>

      <ErrorBoundary name="Problems" fallback={null}>
        <ErrorPanel />
      </ErrorBoundary>
    </div>
  );
}
