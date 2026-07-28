import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  AlignLeft,
  Braces,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Lock,
  Minimize2,
  MoreHorizontal,
  Redo2,
  Undo2,
  Unlock,
  Wrench,
} from 'lucide-react';
import {
  canFormat,
  canMinify,
  canRepair,
  copyContent,
  copyFormatted,
  downloadActive,
  formatDocument,
  generateSchemaTab,
  generateTypesTab,
  minifyDocument,
  redoEdit,
  repairDocument,
  revertActive,
  toggleReadonly,
  undoEdit,
  validateDocument,
} from '@/lib/actions/editorActions';
import { CODEGEN_LABELS, CODEGEN_TARGETS } from '@/lib/formats/codegen';
import { cn, truncateMiddle } from '@/lib/utils';
import { useEditorStore } from '@/stores/editorStore';
import { useActiveTab } from '@/stores/fileStore';
import { Kbd } from '../ui/Kbd';
import { Tooltip } from '../ui/Tooltip';
import { ViewSwitcher } from '../views/ViewSwitcher';

function ToolbarButton({
  label,
  shortcut,
  onClick,
  disabled,
  active,
  children,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  active?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Tooltip content={label} {...(shortcut ? { shortcut } : {})}>
      <button
        type="button"
        aria-label={label}
        onClick={onClick}
        disabled={disabled}
        {...(active !== undefined ? { 'aria-pressed': active } : {})}
        className={cn(
          'flex h-6 w-6 items-center justify-center rounded transition-colors',
          'text-tertiary hover:bg-hover hover:text-primary',
          'disabled:pointer-events-none disabled:opacity-40',
          active && 'bg-accent-muted text-accent',
        )}
      >
        {children}
      </button>
    </Tooltip>
  );
}

const MENU_ITEM_CLASS = cn(
  'flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-xs outline-none',
  'text-secondary data-[highlighted]:bg-hover data-[highlighted]:text-primary',
  'data-[disabled]:pointer-events-none data-[disabled]:opacity-40',
);

function MoreMenu() {
  const tab = useActiveTab();
  if (!tab) return null;

  const isJson = tab.format === 'json';

  return (
    <DropdownMenu.Root>
      <Tooltip content="More actions">
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label="More actions"
            className="flex h-6 w-6 items-center justify-center rounded text-tertiary transition-colors hover:bg-hover hover:text-primary"
          >
            <MoreHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </DropdownMenu.Trigger>
      </Tooltip>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={6}
          className="z-[60] min-w-[13rem] rounded-lg border border-prominent bg-elevated p-1 shadow-xl"
        >
          <DropdownMenu.Item
            onSelect={repairDocument}
            disabled={!canRepair(tab)}
            className={MENU_ITEM_CLASS}
          >
            <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
            Auto-repair
          </DropdownMenu.Item>

          <DropdownMenu.Item
            onSelect={minifyDocument}
            disabled={!canMinify(tab)}
            className={MENU_ITEM_CLASS}
          >
            <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
            Minify
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-subtle" />

          <DropdownMenu.Item onSelect={() => void copyFormatted()} className={MENU_ITEM_CLASS}>
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            Copy formatted
          </DropdownMenu.Item>

          <DropdownMenu.Item onSelect={downloadActive} className={MENU_ITEM_CLASS}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download file
          </DropdownMenu.Item>

          <DropdownMenu.Separator className="my-1 h-px bg-subtle" />

          <DropdownMenu.Item
            onSelect={generateSchemaTab}
            disabled={!isJson}
            className={MENU_ITEM_CLASS}
          >
            <Braces className="h-3.5 w-3.5" aria-hidden="true" />
            Generate JSON Schema
          </DropdownMenu.Item>

          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger disabled={!isJson} className={MENU_ITEM_CLASS}>
              <FileCode2 className="h-3.5 w-3.5" aria-hidden="true" />
              Generate types
              <span className="ml-auto text-tertiary">›</span>
            </DropdownMenu.SubTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.SubContent
                sideOffset={4}
                className="z-[60] min-w-[9rem] rounded-lg border border-prominent bg-elevated p-1 shadow-xl"
              >
                {CODEGEN_TARGETS.map((target) => (
                  <DropdownMenu.Item
                    key={target}
                    onSelect={() => generateTypesTab(target)}
                    className={MENU_ITEM_CLASS}
                  >
                    {CODEGEN_LABELS[target]}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function EditorToolbar() {
  const tab = useActiveTab();
  const isReadonly = useEditorStore((state) => state.isReadonly);
  const canUndo = useEditorStore((state) => state.canUndo);
  const canRedo = useEditorStore((state) => state.canRedo);

  if (!tab) return null;

  return (
    <div className="flex h-9 shrink-0 items-center gap-2 border-b border-subtle bg-deepest px-3">
      {/*
        The filename is the first thing to give up width: on a narrow screen the
        controls are what the user came for, and the name is already in the tab.
      */}
      <span
        className="hidden min-w-0 truncate text-xs text-secondary sm:block"
        title={tab.path ?? tab.name}
      >
        {truncateMiddle(tab.name, 36)}
      </span>

      {/*
        Scrolls rather than overflows. `scrollbar-none` keeps the strip clean;
        the controls stay reachable by swiping, and every one of them is also in
        the command palette.
      */}
      <div className="ml-auto flex min-w-0 items-center gap-2 overflow-x-auto scrollbar-none">
        <ViewSwitcher />

        <div className="flex items-center gap-0.5">
          <ToolbarButton label="Undo" shortcut="mod+z" onClick={undoEdit} disabled={!canUndo}>
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton label="Redo" shortcut="mod+shift+z" onClick={redoEdit} disabled={!canRedo}>
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
          </ToolbarButton>

          <span aria-hidden="true" className="mx-1 h-4 w-px bg-subtle" />

          <ToolbarButton
            label="Format document"
            shortcut="mod+shift+f"
            onClick={formatDocument}
            disabled={!canFormat(tab)}
          >
            <AlignLeft className="h-3.5 w-3.5" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton label="Validate" shortcut="mod+shift+v" onClick={validateDocument}>
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label={isReadonly ? 'Enable editing' : 'Enable read-only'}
            shortcut="mod+shift+e"
            onClick={toggleReadonly}
            active={isReadonly}
          >
            {isReadonly ? (
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </ToolbarButton>

          <ToolbarButton label="Revert changes" onClick={revertActive} disabled={!tab.isDirty}>
            <Undo2 className="h-3.5 w-3.5 rotate-180" aria-hidden="true" />
          </ToolbarButton>

          <ToolbarButton
            label="Copy to clipboard"
            shortcut="mod+shift+c"
            onClick={() => void copyContent()}
          >
            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
          </ToolbarButton>

          <MoreMenu />
        </div>
      </div>
    </div>
  );
}

/**
 * Banner shown while the document is read-only.
 *
 * Editing is off by default in a *viewer*, so the state needs an explanation
 * and a one-click way out — otherwise a user types, nothing happens, and the
 * app looks broken.
 */
export function ReadOnlyBanner() {
  const isReadonly = useEditorStore((state) => state.isReadonly);
  if (!isReadonly) return null;

  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-subtle bg-accent-muted/40 px-3 py-1.5 text-xs text-secondary">
      <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Read-only. Your edits are disabled so a file cannot be changed by accident.</span>
      <button
        type="button"
        onClick={toggleReadonly}
        className="ml-auto shrink-0 font-medium text-link hover:underline"
      >
        Enable editing
      </button>
      <Kbd shortcut="mod+shift+e" className="shrink-0" />
    </div>
  );
}
