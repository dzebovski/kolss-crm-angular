import { Routes } from '@angular/router';

import { financeManagerGuard } from './finance.guards';

// Finance portal (/finance, KOLSS Finance canvas): the v2 shell in the FINANCE workspace.
// `financeGuard` (app.routes.ts) lets in basic, manager and owner; Admin needs manager+.
const FINANCE_ROUTES: Routes = [
  {
    path: '',
    data: { workspace: 'FINANCE' },
    loadComponent: () => import('../v2/shell/v2-shell').then((page) => page.V2Shell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        loadComponent: () =>
          import('./overview/fin-overview-page').then((page) => page.FinOverviewPage),
      },
      {
        path: 'entries',
        loadComponent: () =>
          import('./entries/fin-entries-page').then((page) => page.FinEntriesPage),
      },
      {
        path: 'cash',
        loadComponent: () => import('./cash/fin-cash-page').then((page) => page.FinCashPage),
      },
      {
        path: 'projects',
        loadComponent: () =>
          import('./projects/fin-projects-page').then((page) => page.FinProjectsPage),
      },
      {
        path: 'projects/:projectId',
        loadComponent: () =>
          import('./projects/fin-project-page').then((page) => page.FinProjectPage),
      },
      {
        path: 'reports/:kind',
        loadComponent: () => import('./reports/fin-report-page').then((page) => page.FinReportPage),
      },
      {
        path: 'admin/import',
        canActivate: [financeManagerGuard],
        loadComponent: () => import('./admin/fin-import-page').then((page) => page.FinImportPage),
      },
      {
        path: 'admin/categorise',
        canActivate: [financeManagerGuard],
        loadComponent: () =>
          import('./admin/fin-categorise-page').then((page) => page.FinCategorisePage),
      },
      {
        path: 'admin/catalog',
        canActivate: [financeManagerGuard],
        loadComponent: () => import('./admin/fin-catalog-page').then((page) => page.FinCatalogPage),
      },
      {
        path: 'admin/month-close',
        canActivate: [financeManagerGuard],
        loadComponent: () =>
          import('./admin/fin-month-close-page').then((page) => page.FinMonthClosePage),
      },
      { path: '**', redirectTo: 'overview' },
    ],
  },
];

export default FINANCE_ROUTES;
