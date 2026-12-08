export const POLAR_ORGANIZATION_ID = "72a6eaf3-66b1-4f2a-aa01-a299d40b95db";
export const POLAR_API_BASE = "https://api.polar.sh/v1/customer-portal/license-keys";
export const LICENSE_PREFIX = "CMPF-";
export const QUARTET_LICENSE_PREFIX = "ORIQ-";
export const ACCEPTED_LICENSE_PREFIXES = [LICENSE_PREFIX, QUARTET_LICENSE_PREFIX] as const;
export const OFFLINE_GRACE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

export interface StoredLicenseState {
  key: string;
  activationId?: string;
  status: "active" | "granted" | "revoked" | "disabled";
  lastVerifiedAt: number;
  expiresAt?: string | null;
  tier?: "solo" | "agency";
  label?: string;
}

export interface LicenseValidationResult {
  valid: boolean;
  statusCode: number;
  status?: string;
  expiresAt?: string | null;
  offlineGrace?: boolean;
  reason: string;
}

export type FetchLike = (
  input: string,
  init?: { method?: string; headers?: Record<string, string>; body?: string },
) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

function isActiveStatus(status: unknown): boolean {
  return status === "granted" || status === "active";
}

export function maskLicenseKey(key: string): string {
  const clean = key.trim();
  const prefix = clean.toUpperCase().startsWith(QUARTET_LICENSE_PREFIX)
    ? QUARTET_LICENSE_PREFIX
    : LICENSE_PREFIX;
  if (clean.length <= 10) return `${prefix}****`;
  return `${clean.slice(0, 9)}****${clean.slice(-4)}`;
}

export function isValidKeyFormat(key: string): boolean {
  return /^(?:CMPF|ORIQ)-[A-Z0-9-]{6,}$/i.test(key.trim());
}

/**
 * Client-side Polar.sh Customer Portal validation (0 backend, 0 secret).
 * Calls POST https://api.polar.sh/v1/customer-portal/license-keys/validate
 */
export async function validatePolarLicenseKey(
  licenseKey: string,
  options?: {
    activationId?: string;
    organizationId?: string;
    fetchFn?: FetchLike;
    nowMs?: number;
  },
): Promise<LicenseValidationResult> {
  const key = licenseKey.trim();
  if (!key) {
    return { valid: false, statusCode: 400, reason: "License key cannot be empty." };
  }
  if (!isValidKeyFormat(key)) {
    return {
      valid: false,
      statusCode: 400,
      reason: `Invalid license key format. Expected a Polar.sh key starting with ${LICENSE_PREFIX} or ${QUARTET_LICENSE_PREFIX}`,
    };
  }

  const fetchFn = options?.fetchFn ?? (fetch as unknown as FetchLike);
  const organizationId = options?.organizationId ?? POLAR_ORGANIZATION_ID;
  const now = options?.nowMs ?? Date.now();

  const payload: Record<string, string> = {
    key,
    organization_id: organizationId,
  };
  if (options?.activationId) {
    payload.activation_id = options.activationId;
  }

  const res = await fetchFn(`${POLAR_API_BASE}/validate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    return {
      valid: false,
      statusCode: res.status,
      reason: `Polar.sh license validation failed (HTTP ${res.status}).`,
    };
  }

  const data = (await res.json()) as {
    status?: string;
    expires_at?: string | null;
    license_key?: { status?: string; expires_at?: string | null };
  };

  const status = data.status ?? data.license_key?.status;
  const expiresAt = data.expires_at ?? data.license_key?.expires_at ?? null;
  const expired = expiresAt ? Date.parse(expiresAt) < now : false;

  if (!isActiveStatus(status) || expired) {
    return {
      valid: false,
      statusCode: res.status,
      status,
      expiresAt,
      reason: expired
        ? "License key has expired."
        : `License key is not active (status: ${String(status ?? "unknown")}).`,
    };
  }

  return {
    valid: true,
    statusCode: res.status,
    status,
    expiresAt,
    reason: "ComplyProof Pro license validated via Polar.sh.",
  };
}

export async function activatePolarLicenseKey(
  licenseKey: string,
  label: string,
  options?: {
    organizationId?: string;
    fetchFn?: FetchLike;
    nowMs?: number;
  },
): Promise<StoredLicenseState> {
  const key = licenseKey.trim();
  if (!isValidKeyFormat(key)) {
    throw new Error(
      `Invalid license key format. Expected prefix ${LICENSE_PREFIX} or ${QUARTET_LICENSE_PREFIX}`,
    );
  }
  const fetchFn = options?.fetchFn ?? (fetch as unknown as FetchLike);
  const organizationId = options?.organizationId ?? POLAR_ORGANIZATION_ID;
  const now = options?.nowMs ?? Date.now();

  const res = await fetchFn(`${POLAR_API_BASE}/activate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      key,
      organization_id: organizationId,
      label,
    }),
  });

  if (!res.ok) {
    throw new Error(`Polar.sh license activation failed (HTTP ${res.status}). Check seat limit or key.`);
  }

  const data = (await res.json()) as {
    id?: string;
    status?: string;
    expires_at?: string | null;
    license_key?: { status?: string; expires_at?: string | null };
  };

  const status = data.license_key?.status ?? data.status ?? "granted";
  if (!isActiveStatus(status)) {
    throw new Error(`License key is not active (status: ${String(status)}).`);
  }

  return {
    key,
    activationId: data.id,
    status: status === "active" ? "active" : "granted",
    lastVerifiedAt: now,
    expiresAt: data.license_key?.expires_at ?? data.expires_at ?? null,
    label,
  };
}

export async function verifyStoredLicenseWithGrace(
  stored: StoredLicenseState | null,
  options?: {
    forceOnline?: boolean;
    fetchFn?: FetchLike;
    nowMs?: number;
  },
): Promise<LicenseValidationResult> {
  if (!stored) {
    return { valid: false, statusCode: 0, reason: "No Pro license activated." };
  }
  const now = options?.nowMs ?? Date.now();
  if (stored.expiresAt && Date.parse(stored.expiresAt) < now) {
    return { valid: false, statusCode: 200, status: "expired", reason: "Stored license has expired." };
  }

  const ageMs = now - stored.lastVerifiedAt;
  if (!options?.forceOnline && ageMs >= 0 && ageMs < 24 * 60 * 60 * 1000 && isActiveStatus(stored.status)) {
    return { valid: true, statusCode: 200, status: stored.status, reason: "License active (verified within 24h)." };
  }

  try {
    const remote = await validatePolarLicenseKey(stored.key, {
      activationId: stored.activationId,
      fetchFn: options?.fetchFn,
      nowMs: now,
    });
    if (remote.valid) {
      return remote;
    }
    // Hard rejection from Polar (400/404/422 or revoked 200)
    if (remote.statusCode === 200 || remote.statusCode === 400 || remote.statusCode === 404 || remote.statusCode === 422) {
      return remote;
    }
    // Transient 5xx -> offline grace
    if (ageMs >= 0 && ageMs <= OFFLINE_GRACE_MS && isActiveStatus(stored.status)) {
      return {
        valid: true,
        statusCode: remote.statusCode,
        status: stored.status,
        offlineGrace: true,
        reason: "Offline grace period active (Polar API temporarily unreachable).",
      };
    }
    return remote;
  } catch {
    if (ageMs >= 0 && ageMs <= OFFLINE_GRACE_MS && isActiveStatus(stored.status)) {
      return {
        valid: true,
        statusCode: 0,
        status: stored.status,
        offlineGrace: true,
        reason: "Offline grace period active (14-day window).",
      };
    }
    return {
      valid: false,
      statusCode: 0,
      reason: "Offline grace window expired; reconnect to verify license with Polar.sh.",
    };
  }
}
