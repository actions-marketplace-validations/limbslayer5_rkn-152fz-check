import { createPublicKey, verify } from 'node:crypto';

// Public SPKI DER key (base64) — safe to publish in MIT source. Private signing key never leaves the operator environment.
export const DEFAULT_PUBLIC_KEY_SPKI_B64 = 'MCowBQYDK2VwAyEAau61L9+ZygCT9P0lSxwBu8rbtJbNuMfJkfLt+A0U7y0=';
export const FREE_MAX_PAGES = 5;
export const LICENSED_MAX_PAGES = 100;
export const FREE_FIX_PREVIEW_LIMIT = 2;

export const SITE_PRICING_URL = 'https://audit152fz.ru/#pricing';
export const Q1_MIGRATION_URL = 'https://audit152fz.ru/q1-2027-migration/';
export const BOT_CLI_URL = 'https://t.me/audit152fz_ru_bot?start=oss_cli';

const VALID_TIERS = new Set(['pro', 'agency', 'enterprise']);

function fromBase64Url(str) {
  const normalized = String(str || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + pad, 'base64');
}

export function verifyLicenseKey(token, options = {}) {
  const raw = String(token || '').trim();
  if (!raw) return { valid: false, reason: 'missing', payload: null };

  const parts = raw.split('.');
  if (parts.length !== 3 || parts[0] !== 'RKN1' || !parts[1] || !parts[2]) {
    return { valid: false, reason: 'invalid_format', payload: null };
  }

  try {
    const pubKey = createPublicKey({
      key: Buffer.from(options.publicKeySpkiB64 || DEFAULT_PUBLIC_KEY_SPKI_B64, 'base64'),
      format: 'der',
      type: 'spki',
    });
    const sigBuf = fromBase64Url(parts[2]);
    if (sigBuf.length !== 64) return { valid: false, reason: 'invalid_signature_length', payload: null };

    const ok = verify(null, Buffer.from(`RKN1.${parts[1]}`, 'utf8'), pubKey, sigBuf);
    if (!ok) return { valid: false, reason: 'invalid_signature', payload: null };

    const payload = JSON.parse(fromBase64Url(parts[1]).toString('utf8'));
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      return { valid: false, reason: 'invalid_payload', payload: null };
    }

    const tier = String(payload.tier || '').toLowerCase();
    if (!VALID_TIERS.has(tier)) return { valid: false, reason: 'invalid_tier', payload: null };

    const now = typeof options.now === 'number' ? options.now : Date.now();
    if (typeof payload.nbf === 'number' && payload.nbf * 1000 > now) {
      return { valid: false, reason: 'not_yet_valid', payload: { ...payload, tier } };
    }
    if (typeof payload.exp === 'number' && payload.exp * 1000 < now) {
      return { valid: false, reason: 'expired', payload: { ...payload, tier } };
    }

    return { valid: true, reason: 'ok', payload: { ...payload, tier } };
  } catch {
    return { valid: false, reason: 'verification_error', payload: null };
  }
}

export function isLicensedOptions(options = {}) {
  if (options.licensed === true) return true;
  if (options.licenseKey) {
    return verifyLicenseKey(options.licenseKey, { publicKeySpkiB64: options.publicKeySpkiB64 }).valid;
  }
  return false;
}

export function describeLicense(token, options = {}) {
  const check = verifyLicenseKey(token, options);
  const valid = check.valid;
  const expiredAt = check.reason === 'expired' && typeof check.payload?.exp === 'number'
    ? new Date(check.payload.exp * 1000).toISOString()
    : null;
  return {
    valid,
    reason: check.reason,
    tier: valid ? check.payload.tier : 'community',
    holder: check.payload?.org ? String(check.payload.org) : null,
    expiresAt: valid && typeof check.payload.exp === 'number'
      ? new Date(check.payload.exp * 1000).toISOString()
      : (valid ? 'perpetual' : null),
    ...(expiredAt ? { expiredAt, renewalUrl: SITE_PRICING_URL } : {}),
    capabilities: valid
      ? {
          maxPages: LICENSED_MAX_PAGES,
          whiteLabelAgencyReports: true,
          fullRuleFixPreviews: true,
          sarif21Export: true,
        }
      : {
          maxPages: FREE_MAX_PAGES,
          whiteLabelAgencyReports: false,
          fullRuleFixPreviews: false,
          sarif21Export: true,
        },
  };
}
