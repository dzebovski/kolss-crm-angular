// Finance portal messages (fin.*): one file per area, spread into the main catalogue.
import { finCoreMessagesPl } from './messages.fin-core.pl';
import { finProjectsMessagesPl } from './messages.fin-projects.pl';
import { finReportsMessagesPl } from './messages.fin-reports.pl';
import { finAdminMessagesPl } from './messages.fin-admin.pl';
import { finMobileMessagesPl } from './messages.fin-mobile.pl';
import type { FinMessageKey } from './messages.fin.uk';

export const finMessagesPl: Record<FinMessageKey, string> = {
  ...finCoreMessagesPl,
  ...finProjectsMessagesPl,
  ...finReportsMessagesPl,
  ...finAdminMessagesPl,
  ...finMobileMessagesPl,
};
