import { permissionGuard } from '@core/auth/role.guard';
import { finAccessFrom } from '@domain/finance/fin-access';

/** `/finance`: viewers with `/v1/me` `permissions.canViewFinance` (basic, manager, owner). */
export const financeGuard = permissionGuard(
  (me) => finAccessFrom(me?.permissions).canViewFinance,
  ['/v2'],
);

/** Finance Admin screens (import, categorise, catalogues, month close): manager or owner. */
export const financeManagerGuard = permissionGuard(
  (me) => finAccessFrom(me?.permissions).canManageFinance,
  ['/finance'],
);
