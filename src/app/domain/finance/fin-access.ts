import type { FinRole } from '@services/finance/finance.types';

/** Finance capabilities from `/v1/me` `permissions` (API 2.49.0, server-issued). */
export interface FinAccess {
  readonly canViewFinance: boolean;
  readonly canManageFinance: boolean;
  readonly financeRole: FinRole | null;
}

const ROLES: readonly FinRole[] = ['owner', 'manager', 'basic'];

/**
 * Reads the finance flags from `/v1/me` permissions. The generated `MeResponse` type has no
 * finance fields until the lead syncs the client to 2.49.0, so they are read defensively;
 * anything missing means "no access" (never fail open).
 */
export function finAccessFrom(permissions: object | null | undefined): FinAccess {
  const p = (permissions ?? {}) as Readonly<Record<string, unknown>>;
  const role = ROLES.find((r) => r === p['financeRole']) ?? null;
  return {
    canViewFinance: p['canViewFinance'] === true,
    canManageFinance: p['canManageFinance'] === true,
    financeRole: role,
  };
}

/** Manager rights (edit / verify / import / close months / catalogues): manager or owner. */
export function finIsManager(role: FinRole | null | undefined): boolean {
  return role === 'manager' || role === 'owner';
}
