// Finance portal messages (fin.*): one file per area, spread into the main catalogue.
import { finCoreMessagesUk } from './messages.fin-core.uk';
import { finProjectsMessagesUk } from './messages.fin-projects.uk';
import { finReportsMessagesUk } from './messages.fin-reports.uk';
import { finAdminMessagesUk } from './messages.fin-admin.uk';
import { finMobileMessagesUk } from './messages.fin-mobile.uk';

export const finMessagesUk = {
  ...finCoreMessagesUk,
  ...finProjectsMessagesUk,
  ...finReportsMessagesUk,
  ...finAdminMessagesUk,
  ...finMobileMessagesUk,
} as const;

export type FinMessageKey = keyof typeof finMessagesUk;
