import { ROLE_SUPER_ADMIN } from '@core/roles/roles';
import type { UserRole } from '@models/database';

/**
 * Can the current user edit this project comment (API 2.48.0). Like lead timeline events there
 * is no server capability for it: super admin edits any comment, everyone else only their own.
 */
export function canEditProjectComment(
  user: { readonly id: string; readonly role: UserRole } | null | undefined,
  comment: { readonly actorId: string | null },
): boolean {
  if (!user) return false;
  return user.role === ROLE_SUPER_ADMIN || (!!comment.actorId && comment.actorId === user.id);
}
