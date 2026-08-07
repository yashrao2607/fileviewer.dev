import { useState } from 'react';
import { APP_VERSION, SETTINGS_BOUNDS } from '@/lib/constants';
import { TIER_LABELS } from '@/lib/premium/tiers';
import { cn } from '@/lib/utils';
import { usePremiumStore } from '@/stores/premiumStore';
import { useSettingsStore } from '@/stores/settingsStore';
import { useUiStore } from '@/stores/uiStore';
import type { ThemeMode } from '@/types/settings';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { StorageSection } from './StorageSection';

function Row({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div className="min-w-0">
        <p className="text-xs font-medium text-primary">{label}</p>
        {hint && <p className="mt-0.5 text-[0.6875rem] text-tertiary">{hint}</p>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cn(
        'relative h-5 w-9 rounded-full transition-colors',
        checked ? 'bg-accent' : 'bg-active',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'absolute top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform',
          checked ? 'translate-x-[1.125rem]' : 'translate-x-0.5',
        )}
      />
    </button>
  );
}

const SELECT_CLASS =
  'rounded-md border border-subtle bg-elevated px-2 py-1 text-xs text-primary outline-none focus:border-accent';

export function SettingsDialog() {
  const openDialog = useUiStore((state) => state.openDialog);
  const setDialog = useUiStore((state) => state.setDialog);
  const settings = useSettingsStore();

  return (
    <Modal
      open={openDialog === 'settings'}
      onOpenChange={(next) => !next && setDialog(null)}
      title="Settings"
      description="Preferences are stored in this browser only."
      footer={
        <>
          <span className="mr-auto text-[0.6875rem] text-tertiary">v{APP_VERSION}</span>
          <Button variant="ghost" size="sm" onClick={() => settings.resetAll()}>
            Reset all
          </Button>
          <Button variant="primary" size="sm" onClick={() => setDialog(null)}>
            Done
          </Button>
        </>
      }
    >
      <div className="divide-y divide-subtle">
        <section>
          <h3 className="pb-1 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
            Appearance
          </h3>

          <Row label="Theme">
            <select
              value={settings.theme}
              onChange={(event) => settings.updateSetting('theme', event.target.value as ThemeMode)}
              aria-label="Theme"
              className={SELECT_CLASS}
            >
              <option value="system">System</option>
              <option value="dark">Dark</option>
              <option value="light">Light</option>
            </select>
          </Row>

          <Row
            label="Reduce motion"
            hint="Overrides your operating system preference for this site."
          >
            <select
              value={settings.reducedMotion === null ? 'system' : String(settings.reducedMotion)}
              onChange={(event) => {
                const value = event.target.value;
                settings.updateSetting(
                  'reducedMotion',
                  value === 'system' ? null : value === 'true',
                );
              }}
              aria-label="Reduce motion"
              className={SELECT_CLASS}
            >
              <option value="system">Follow system</option>
              <option value="true">Always reduce</option>
              <option value="false">Never reduce</option>
            </select>
          </Row>

          <Row label="Custom themes" hint="Build, import and share full colour themes.">
            <Button size="sm" variant="secondary" onClick={() => setDialog('themes')}>
              Open theme editor
            </Button>
          </Row>
        </section>

        <section className="pt-2">
          <h3 className="pb-1 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
            Editor
          </h3>

          <Row
            label="Font size"
            hint={`${SETTINGS_BOUNDS.fontSize.min}–${SETTINGS_BOUNDS.fontSize.max} px`}
          >
            <input
              type="number"
              min={SETTINGS_BOUNDS.fontSize.min}
              max={SETTINGS_BOUNDS.fontSize.max}
              value={settings.fontSize}
              onChange={(event) => settings.updateSetting('fontSize', Number(event.target.value))}
              aria-label="Editor font size"
              className={cn(SELECT_CLASS, 'w-16')}
            />
          </Row>

          <Row label="Line height">
            <input
              type="number"
              step={0.1}
              min={SETTINGS_BOUNDS.lineHeight.min}
              max={SETTINGS_BOUNDS.lineHeight.max}
              value={settings.lineHeight}
              onChange={(event) => settings.updateSetting('lineHeight', Number(event.target.value))}
              aria-label="Editor line height"
              className={cn(SELECT_CLASS, 'w-16')}
            />
          </Row>

          <Row label="Indent size">
            <select
              value={settings.tabSize}
              onChange={(event) =>
                settings.updateSetting('tabSize', Number(event.target.value) === 4 ? 4 : 2)
              }
              aria-label="Indent size"
              className={SELECT_CLASS}
            >
              <option value={2}>2 spaces</option>
              <option value={4}>4 spaces</option>
            </select>
          </Row>

          <Row label="Word wrap">
            <Toggle
              label="Word wrap"
              checked={settings.wordWrap}
              onChange={(value) => settings.updateSetting('wordWrap', value)}
            />
          </Row>

          <Row label="Line numbers">
            <Toggle
              label="Line numbers"
              checked={settings.lineNumbers}
              onChange={(value) => settings.updateSetting('lineNumbers', value)}
            />
          </Row>

          <Row label="Minimap">
            <Toggle
              label="Minimap"
              checked={settings.minimap}
              onChange={(value) => settings.updateSetting('minimap', value)}
            />
          </Row>
        </section>

        <section className="pt-2">
          <h3 className="pb-1 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
            Files
          </h3>

          <Row label="Maximum file size" hint="Larger files stay responsive but use more memory.">
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={SETTINGS_BOUNDS.maxFileSizeMb.min}
                max={SETTINGS_BOUNDS.maxFileSizeMb.max}
                value={settings.maxFileSizeMb}
                onChange={(event) =>
                  settings.updateSetting('maxFileSizeMb', Number(event.target.value))
                }
                aria-label="Maximum file size in megabytes"
                className={cn(SELECT_CLASS, 'w-20')}
              />
              <span className="text-xs text-tertiary">MB</span>
            </div>
          </Row>

          <Row label="Auto-detect format" hint="Inspect file content as well as the extension.">
            <Toggle
              label="Auto-detect format"
              checked={settings.autoDetectFormat}
              onChange={(value) => settings.updateSetting('autoDetectFormat', value)}
            />
          </Row>
        </section>

        <section className="pt-2">
          <h3 className="pb-1 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
            Validation
          </h3>

          <div className="py-2.5">
            <label className="block">
              <span className="text-xs font-medium text-primary">JSON Schema</span>
              <span className="mt-0.5 block text-[0.6875rem] text-tertiary">
                Validated against every JSON file you open. Leave empty to turn schema checking off.
                Stored in this browser and never uploaded.
              </span>
              <textarea
                value={settings.jsonSchema}
                onChange={(event) => settings.updateSetting('jsonSchema', event.target.value)}
                rows={6}
                spellCheck={false}
                placeholder={'{\n  "type": "object",\n  "required": ["name"]\n}'}
                className="mt-2 w-full resize-y rounded-lg border border-subtle bg-elevated px-3 py-2 font-mono text-[0.6875rem] leading-relaxed text-primary outline-none transition-colors focus:border-accent placeholder:text-tertiary"
              />
            </label>
          </div>
        </section>

        <StorageSection />

        <PrivacySection />
      </div>
    </Modal>
  );
}

/**
 * Privacy and licence.
 *
 * Both live here rather than behind a separate screen because they are the two
 * settings a user is most likely to look for and least likely to find: what is
 * being counted, and what plan they are on.
 */
function PrivacySection() {
  const setDialog = useUiStore((state) => state.setDialog);

  const tier = usePremiumStore((state) => state.tier);
  const licenceKey = usePremiumStore((state) => state.licenceKey);
  const analyticsEnabled = usePremiumStore((state) => state.analyticsEnabled);
  const setAnalyticsEnabled = usePremiumStore((state) => state.setAnalyticsEnabled);
  const activate = usePremiumStore((state) => state.activate);
  const deactivate = usePremiumStore((state) => state.deactivate);

  const [draft, setDraft] = useState('');
  const [rejected, setRejected] = useState(false);

  return (
    <section className="pt-2">
      <h3 className="pb-1 text-[0.6875rem] font-semibold tracking-wider text-tertiary uppercase">
        Privacy &amp; plan
      </h3>

      <Row
        label="Count my usage"
        hint="Formats, views and timings, stored on this device. Never filenames, never contents, never uploaded."
      >
        <Toggle checked={analyticsEnabled} onChange={setAnalyticsEnabled} label="Count my usage" />
      </Row>

      <Row label="Usage dashboard" hint="See and clear what has been counted.">
        <Button size="sm" variant="secondary" onClick={() => setDialog('usage')}>
          Open
        </Button>
      </Row>

      <Row label="Plan" hint={`You are on the ${TIER_LABELS[tier]} plan.`}>
        {licenceKey ? (
          <Button size="sm" variant="ghost" onClick={deactivate}>
            Remove licence
          </Button>
        ) : (
          <div className="flex items-center gap-1.5">
            <label className="sr-only" htmlFor="licence-key">
              Licence key
            </label>
            <input
              id="licence-key"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                setRejected(false);
              }}
              placeholder="FV-PRO-XXXXXXXX-XXXX"
              spellCheck={false}
              className={cn(
                'h-8 w-48 rounded-md border bg-elevated px-2 font-mono text-xs text-primary outline-none',
                rejected ? 'border-error' : 'border-subtle focus:border-accent',
              )}
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const ok = activate(draft);
                setRejected(!ok);
                if (ok) setDraft('');
              }}
            >
              Activate
            </Button>
          </div>
        )}
      </Row>

      {rejected && (
        <p className="pb-2 text-[0.6875rem] text-error">
          That key is not in the right shape. Check it for a typo.
        </p>
      )}
    </section>
  );
}
