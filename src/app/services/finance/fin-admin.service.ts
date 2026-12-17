import { inject, Service } from '@angular/core';

import { finListItems } from '@domain/finance/fin-admin';
import { FinanceHttp } from './finance-http';
import type {
  FinCashflowReport,
  FinCategoryInput,
  FinImport,
  FinImportPreview,
  FinImportPreviewRequest,
  FinImportRequest,
  FinListBody,
  FinPersonInput,
} from './fin-admin.types';
import type { FinCategory, FinMonthClose, FinPerson } from './finance.types';

/**
 * Finance Admin (F8, manager+): bank import, categories, people, month close. Brief §4 paths;
 * every write goes through `FinanceHttp.send` (Idempotency-Key, `changes` tick).
 */
@Service()
export class FinAdminService {
  private readonly http = inject(FinanceHttp);

  readonly changes = this.http.changes;

  // ---- Bank import ----

  preview(body: FinImportPreviewRequest): Promise<FinImportPreview> {
    // A preview changes nothing: plain POST without the `changes` tick would be nicer, but
    // `send` is the only write helper; the extra reload is harmless.
    return this.http.send('POST', '/v1/finance/imports/preview', body);
  }

  commitImport(body: FinImportRequest): Promise<FinImport> {
    return this.http.send('POST', '/v1/finance/imports', body);
  }

  async imports(): Promise<readonly FinImport[]> {
    return finListItems(await this.http.get<FinListBody<FinImport>>('/v1/finance/imports'));
  }

  undoImport(id: string): Promise<FinImport> {
    return this.http.send('POST', `/v1/finance/imports/${encodeURIComponent(id)}/undo`);
  }

  // ---- Categories ----

  async categories(): Promise<readonly FinCategory[]> {
    return finListItems(await this.http.get<FinListBody<FinCategory>>('/v1/finance/categories'));
  }

  createCategory(body: FinCategoryInput): Promise<FinCategory> {
    return this.http.send('POST', '/v1/finance/categories', body);
  }

  updateCategory(id: string, body: Partial<FinCategoryInput>): Promise<FinCategory> {
    return this.http.send('PATCH', `/v1/finance/categories/${encodeURIComponent(id)}`, body);
  }

  // ---- People ----

  async people(): Promise<readonly FinPerson[]> {
    return finListItems(await this.http.get<FinListBody<FinPerson>>('/v1/finance/people'));
  }

  createPerson(body: FinPersonInput): Promise<FinPerson> {
    return this.http.send('POST', '/v1/finance/people', body);
  }

  updatePerson(id: string, body: Partial<FinPersonInput>): Promise<FinPerson> {
    return this.http.send('PATCH', `/v1/finance/people/${encodeURIComponent(id)}`, body);
  }

  // ---- Month close ----

  async monthCloses(): Promise<readonly FinMonthClose[]> {
    return finListItems(
      await this.http.get<FinListBody<FinMonthClose>>('/v1/finance/month-closes'),
    );
  }

  /** `month` is `YYYY-MM`. */
  closeMonth(month: string): Promise<FinMonthClose> {
    return this.http.send('POST', `/v1/finance/month-closes/${encodeURIComponent(month)}/close`);
  }

  reopenMonth(month: string): Promise<FinMonthClose> {
    return this.http.send('POST', `/v1/finance/month-closes/${encodeURIComponent(month)}/reopen`);
  }

  /** Closing balances per account and month (handler `finReportCashflow`). */
  cashflow(from: string, to: string): Promise<FinCashflowReport> {
    return this.http.get('/v1/finance/reports/cashflow', { from, to });
  }
}
