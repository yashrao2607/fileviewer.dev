export type Tier = 'free' | 'pro' | 'team';

export interface TierFeatures {
  /** Megabytes. */
  maxFileSize: number;
  maxConcurrentFiles: number;
  maxSchemaCount: number;
  maxQueryCount: number;
  maxThemeCount: number;
  batchConversion: boolean;
  graphExport: boolean;
  diffExport: boolean;
  analyticsDashboard: boolean;
  noBranding: boolean;
}

export const TIERS: Record<Tier, TierFeatures> = {
  free: {
    maxFileSize: 50,
    maxConcurrentFiles: 10,
    maxSchemaCount: 5,
    maxQueryCount: 10,
    maxThemeCount: 5,
    batchConversion: false,
    graphExport: true,
    diffExport: true,
    analyticsDashboard: true,
    noBranding: false,
  },
  pro: {
    maxFileSize: 200,
    maxConcurrentFiles: 30,
    maxSchemaCount: 20,
    maxQueryCount: 50,
    maxThemeCount: 20,
    batchConversion: true,
    graphExport: true,
    diffExport: true,
    analyticsDashboard: true,
    noBranding: true,
  },
  team: {
    maxFileSize: 500,
    maxConcurrentFiles: 50,
    maxSchemaCount: 100,
    maxQueryCount: 200,
    maxThemeCount: 100,
    batchConversion: true,
    graphExport: true,
    diffExport: true,
    analyticsDashboard: true,
    noBranding: true,
  },
};

export const TIER_LABELS: Record<Tier, string> = {
  free: 'Free',
  pro: 'Pro',
  team: 'Team',
};

/**
 * Whether `tier` may use `feature`.
 *
 * The gating is deliberately shallow. With no server there is nothing to verify
 * a licence against, so every check is advisory — anyone can edit localStorage.
 * Gating anything that touches a user's own file behind that would be
 * dishonest, so the free tier keeps every viewing, validating and exporting
 * capability, and paid tiers raise limits and remove branding instead.
 */
export function allows(tier: Tier, feature: keyof TierFeatures): boolean {
  const value = TIERS[tier][feature];
  return typeof value === 'boolean' ? value : true;
}

export function limitFor(tier: Tier, feature: keyof TierFeatures): number {
  const value = TIERS[tier][feature];
  return typeof value === 'number' ? value : 0;
}

/** Features `tier` does not have that a higher one does. */
export function upgradesFrom(tier: Tier): (keyof TierFeatures)[] {
  if (tier === 'team') return [];

  const current = TIERS[tier];
  const next = TIERS[tier === 'free' ? 'pro' : 'team'];

  return (Object.keys(current) as (keyof TierFeatures)[]).filter((key) => {
    const mine = current[key];
    const theirs = next[key];
    return typeof mine === 'boolean' ? !mine && theirs : (theirs as number) > (mine as number);
  });
}

/** Shape of a licence key: `FV-<TIER>-<8 chars>-<4-char checksum>`. */
const LICENCE_PATTERN = /^FV-(FREE|PRO|TEAM)-([A-Z0-9]{8})-([A-Z0-9]{4})$/;

/**
 * Read the tier out of a licence key.
 *
 * The checksum catches a mistyped key, not a forged one — a client-side app
 * cannot verify a signature it also ships the public key for, and pretending
 * otherwise would be security theatre. Returns null when the key is malformed.
 */
export function tierFromLicence(key: string): Tier | null {
  const match = LICENCE_PATTERN.exec(key.trim().toUpperCase());
  if (!match) return null;

  const [, tierPart, body, checksum] = match;
  if (!tierPart || !body || !checksum) return null;
  if (checksumOf(`${tierPart}-${body}`) !== checksum) return null;

  return tierPart.toLowerCase() as Tier;
}

/** Deterministic four-character checksum over the key body. */
export function checksumOf(value: string): string {
  let hash = 0x811c9dc5;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(36).toUpperCase().padStart(4, '0').slice(-4);
}

/** Build a well-formed key. Used by tests and by the licence issuer. */
export function makeLicence(tier: Tier, body: string): string {
  const normalised = body
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .padEnd(8, 'X')
    .slice(0, 8);
  const tierPart = tier.toUpperCase();
  return `FV-${tierPart}-${normalised}-${checksumOf(`${tierPart}-${normalised}`)}`;
}
