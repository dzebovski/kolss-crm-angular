// Finance portal messages (fin.*): one file per area, spread into the main catalogue.
import { finCoreMessagesEn } from './messages.fin-core.en';
import { finProjectsMessagesEn } from './messages.fin-projects.en';
import { finReportsMessagesEn } from './messages.fin-reports.en';
import { finAdminMessagesEn } from './messages.fin-admin.en';
import { finMobileMessagesEn } from './messages.fin-mobile.en';
import type { FinMessageKey } from './messages.fin.uk';

export const finMessagesEn: Record<FinMessageKey, string> = {
  ...finCoreMessagesEn,
  ...finProjectsMessagesEn,
  ...finReportsMessagesEn,
  ...finAdminMessagesEn,
  ...finMobileMessagesEn,
};
