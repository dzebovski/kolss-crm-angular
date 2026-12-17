import type { MessageKey } from '@core/i18n/messages';
import type { LocaleCode } from '@domain/i18n.types';

// v2 side menu from the "KOLSS CRM v2" canvas (Main.dc.html, SIDE MENU). The menu markup
// (N2) renders these arrays; it never hardcodes items. Order here is the order on screen.

export type V2Workspace = 'CRM' | 'HR' | 'FINANCE';

export type V2NavSectionId =
  | 'sales'
  | 'planning'
  | 'reports'
  | 'team-time'
  | 'hr-admin'
  | 'fin-money'
  | 'fin-reports'
  | 'fin-admin'
  | 'settings';

/** Icon names for the 18px stroke icons drawn next to each item in the design. */
export type V2NavIcon =
  | 'leads'
  | 'projects'
  | 'clients'
  | 'meetings-calendar'
  | 'tasks'
  | 'lead-reports'
  | 'funnel-reports'
  | 'accounts'
  | 'platform-settings'
  | 'language'
  | 'impersonate'
  | 'design-system'
  | 'logout'
  | 'hr-calendar'
  | 'hr-me'
  | 'hr-team'
  | 'hr-reports'
  | 'hr-settings'
  | 'fin-overview'
  | 'fin-entries'
  | 'fin-projects'
  | 'fin-owners'
  | 'fin-spending'
  | 'fin-salaries'
  | 'fin-projects-pl'
  | 'fin-import'
  | 'fin-catalog'
  | 'fin-month-close';

/** Menu actions that are not navigation. Their behaviour is N3. */
export type V2NavAction = 'language' | 'impersonate' | 'stop-impersonation' | 'logout';

/**
 * What the menu may know about the viewer to decide visibility. The shell fills it from
 * `/v1/me` permissions (`canManageUsers`, as `superAdminGuard`), `isSuperAdminRole` for
 * impersonation (as v1) and `ImpersonationService.isActive`.
 */
export interface V2NavAccess {
  readonly canManageUsers: boolean;
  readonly canImpersonate: boolean;
  readonly isImpersonating: boolean;
  /** `/v1/me` `permissions.canManageHr` (HR Admin section). Omitted = false. */
  readonly canManageHr?: boolean;
  /** `/v1/me` `permissions.canManageFinance` (Finance Admin section). Omitted = false. */
  readonly canManageFinance?: boolean;
}

interface V2NavItemBase {
  readonly id: string;
  readonly labelKey: MessageKey;
  readonly icon: V2NavIcon;
  /** `null` for the item below the divider at the end of the menu (Log out). */
  readonly section: V2NavSectionId | null;
  /** Omitted = visible to every authenticated user. */
  readonly visible?: (access: V2NavAccess) => boolean;
}

export interface V2NavLinkItem extends V2NavItemBase {
  readonly kind: 'link';
  /** Absolute router path. */
  readonly route: string;
  /** `true` while the v2 screen isn't built yet and the item opens the v1 screen. */
  readonly v1: boolean;
}

export interface V2NavActionItem extends V2NavItemBase {
  readonly kind: 'action';
  readonly action: V2NavAction;
}

export type V2NavItem = V2NavLinkItem | V2NavActionItem;

export interface V2NavSection {
  readonly id: V2NavSectionId;
  readonly labelKey: MessageKey;
}

const canManageUsers = (access: V2NavAccess): boolean => access.canManageUsers;

export const V2_NAV_SECTIONS: readonly V2NavSection[] = [
  { id: 'sales', labelKey: 'v2.nav.section.sales' },
  { id: 'planning', labelKey: 'v2.nav.section.planning' },
  { id: 'reports', labelKey: 'v2.nav.section.reports' },
  { id: 'settings', labelKey: 'v2.nav.section.settings' },
];

export const V2_NAV_ITEMS: readonly V2NavItem[] = [
  {
    id: 'leads',
    kind: 'link',
    section: 'sales',
    labelKey: 'v2.nav.leads',
    icon: 'leads',
    route: '/v2/leads',
    v1: false,
  },
  {
    id: 'projects',
    kind: 'link',
    section: 'sales',
    labelKey: 'v2.nav.projects',
    icon: 'projects',
    route: '/v2/projects',
    v1: false,
  },
  {
    id: 'clients',
    kind: 'link',
    section: 'sales',
    labelKey: 'v2.nav.clients',
    icon: 'clients',
    route: '/v2/clients',
    v1: false,
  },
  {
    id: 'meetings-calendar',
    kind: 'link',
    section: 'planning',
    labelKey: 'v2.nav.meetingsCalendar',
    icon: 'meetings-calendar',
    route: '/calendar',
    v1: true,
  },
  {
    id: 'tasks',
    kind: 'link',
    section: 'planning',
    labelKey: 'v2.nav.tasks',
    icon: 'tasks',
    route: '/v2/tasks',
    v1: false,
  },
  {
    id: 'lead-reports',
    kind: 'link',
    section: 'reports',
    labelKey: 'v2.nav.leadReports',
    icon: 'lead-reports',
    route: '/reports/leads-status',
    v1: true,
  },
  {
    id: 'financial-funnel-reports',
    kind: 'link',
    section: 'reports',
    labelKey: 'v2.nav.financialFunnelReports',
    icon: 'funnel-reports',
    route: '/reports/sales-funnel',
    v1: true,
  },
  {
    id: 'accounts',
    kind: 'link',
    section: 'settings',
    labelKey: 'v2.nav.accounts',
    icon: 'accounts',
    route: '/accounts/users',
    v1: true,
    visible: canManageUsers,
  },
  {
    id: 'platform-settings',
    kind: 'link',
    section: 'settings',
    labelKey: 'v2.nav.platformSettings',
    icon: 'platform-settings',
    route: '/accounts/settings',
    v1: true,
    visible: canManageUsers,
  },
  {
    id: 'language',
    kind: 'action',
    section: 'settings',
    labelKey: 'v2.nav.language',
    icon: 'language',
    action: 'language',
  },
  {
    id: 'impersonate',
    kind: 'action',
    section: 'settings',
    labelKey: 'v2.nav.impersonate',
    icon: 'impersonate',
    action: 'impersonate',
    visible: (access) => access.canImpersonate && !access.isImpersonating,
  },
  {
    // Replaces "Log in as another user" while impersonating, as in v1. Not drawn in the
    // design; styled like the other items (user, 2026-09-24).
    id: 'stop-impersonation',
    kind: 'action',
    section: 'settings',
    labelKey: 'v2.nav.returnToAdmin',
    icon: 'impersonate',
    action: 'stop-impersonation',
    visible: (access) => access.isImpersonating,
  },
  {
    id: 'design-system',
    kind: 'link',
    section: 'settings',
    labelKey: 'v2.nav.designSystem',
    icon: 'design-system',
    route: '/v2/design',
    v1: false,
    visible: canManageUsers,
  },
  {
    id: 'logout',
    kind: 'action',
    section: null,
    labelKey: 'v2.nav.logout',
    icon: 'logout',
    action: 'logout',
  },
];

/** HR side menu sections (HR-side.dc.html): Team time, Admin (HR admins only), Settings. */
export const HR_NAV_SECTIONS: readonly V2NavSection[] = [
  { id: 'team-time', labelKey: 'hr.nav.section.teamTime' },
  { id: 'hr-admin', labelKey: 'hr.nav.section.admin' },
  { id: 'settings', labelKey: 'v2.nav.section.settings' },
];

const canManageHr = (access: V2NavAccess): boolean => access.canManageHr ?? false;

export const HR_NAV_ITEMS: readonly V2NavItem[] = [
  {
    id: 'hr-calendar',
    kind: 'link',
    section: 'team-time',
    labelKey: 'hr.nav.calendar',
    icon: 'hr-calendar',
    route: '/hr/calendar',
    v1: false,
  },
  {
    id: 'hr-me',
    kind: 'link',
    section: 'team-time',
    labelKey: 'hr.nav.me',
    icon: 'hr-me',
    route: '/hr/me',
    v1: false,
  },
  {
    id: 'hr-team',
    kind: 'link',
    section: 'hr-admin',
    labelKey: 'hr.nav.team',
    icon: 'hr-team',
    route: '/hr/employees',
    v1: false,
    visible: canManageHr,
  },
  {
    id: 'hr-reports',
    kind: 'link',
    section: 'hr-admin',
    labelKey: 'hr.nav.reports',
    icon: 'hr-reports',
    route: '/hr/reports',
    v1: false,
    visible: canManageHr,
  },
  {
    id: 'hr-settings',
    kind: 'link',
    section: 'hr-admin',
    labelKey: 'hr.nav.settings',
    icon: 'hr-settings',
    route: '/hr/settings',
    v1: false,
    visible: canManageHr,
  },
  ...V2_NAV_ITEMS.filter(
    (item) => item.section === null || (item.section === 'settings' && item.id !== 'design-system'),
  ),
];

/** Finance side menu (KOLSS Finance canvas, Menu.dc.html): Money, Reports, Admin, Settings. */
export const FIN_NAV_SECTIONS: readonly V2NavSection[] = [
  { id: 'fin-money', labelKey: 'fin.nav.section.money' },
  { id: 'fin-reports', labelKey: 'fin.nav.section.reports' },
  { id: 'fin-admin', labelKey: 'fin.nav.section.admin' },
  { id: 'settings', labelKey: 'v2.nav.section.settings' },
];

const canManageFinance = (access: V2NavAccess): boolean => access.canManageFinance ?? false;

const finLink = (
  id: string,
  section: V2NavSectionId,
  labelKey: MessageKey,
  icon: V2NavIcon,
  route: string,
  visible?: (access: V2NavAccess) => boolean,
): V2NavLinkItem => ({ id, kind: 'link', section, labelKey, icon, route, v1: false, visible });

export const FIN_NAV_ITEMS: readonly V2NavItem[] = [
  finLink('fin-overview', 'fin-money', 'fin.nav.overview', 'fin-overview', '/finance/overview'),
  finLink('fin-entries', 'fin-money', 'fin.nav.entries', 'fin-entries', '/finance/entries'),
  finLink('fin-projects', 'fin-money', 'fin.nav.projects', 'fin-projects', '/finance/projects'),
  finLink('fin-owners', 'fin-reports', 'fin.nav.owners', 'fin-owners', '/finance/reports/owners'),
  finLink(
    'fin-spending',
    'fin-reports',
    'fin.nav.spending',
    'fin-spending',
    '/finance/reports/spending',
  ),
  finLink(
    'fin-salaries',
    'fin-reports',
    'fin.nav.salaries',
    'fin-salaries',
    '/finance/reports/salaries',
  ),
  finLink(
    'fin-projects-pl',
    'fin-reports',
    'fin.nav.projectsPl',
    'fin-projects-pl',
    '/finance/reports/projects',
  ),
  finLink(
    'fin-import',
    'fin-admin',
    'fin.nav.bankImport',
    'fin-import',
    '/finance/admin/import',
    canManageFinance,
  ),
  finLink(
    'fin-catalog',
    'fin-admin',
    'fin.nav.catalog',
    'fin-catalog',
    '/finance/admin/catalog',
    canManageFinance,
  ),
  finLink(
    'fin-month-close',
    'fin-admin',
    'fin.nav.monthClose',
    'fin-month-close',
    '/finance/admin/month-close',
    canManageFinance,
  ),
  ...V2_NAV_ITEMS.filter(
    (item) => item.section === null || (item.section === 'settings' && item.id !== 'design-system'),
  ),
];

export interface V2NavGroup {
  readonly section: V2NavSection | null;
  readonly items: readonly V2NavItem[];
}

/**
 * Visible items grouped by section in menu order; sections with no visible item are dropped.
 * The trailing group with `section: null` holds the items below the divider.
 */
export function buildV2Nav(
  access: V2NavAccess,
  items: readonly V2NavItem[] = V2_NAV_ITEMS,
  sections: readonly V2NavSection[] = V2_NAV_SECTIONS,
): readonly V2NavGroup[] {
  const visible = items.filter((item) => item.visible?.(access) ?? true);
  const groups: V2NavGroup[] = sections
    .map((section) => ({
      section,
      items: visible.filter((item) => item.section === section.id),
    }))
    .filter((group) => group.items.length > 0);
  const footer = visible.filter((item) => item.section === null);
  if (footer.length > 0) groups.push({ section: null, items: footer });
  return groups;
}

/**
 * Languages of the Language item, in list order (user, 2026-09-24: uk / pl / en). Names are
 * autonyms, the same in every UI language, as in the v1 user menu.
 */
export const V2_LANGUAGES: readonly { readonly code: LocaleCode; readonly name: string }[] = [
  { code: 'uk', name: 'Українська' },
  { code: 'pl', name: 'Polski' },
  { code: 'en', name: 'English' },
];
