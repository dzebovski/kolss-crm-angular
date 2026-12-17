import { inject, Service } from '@angular/core';

import { FinanceHttp } from './finance-http';
import type { FinReportByKind, FinReportKind, FinReportQuery } from './fin-reports.types';

/** Finance reports (F7): JSON for the screens, CSV export straight from the API. */
@Service()
export class FinReportsService {
  private readonly http = inject(FinanceHttp);

  /** Ticks after every saved finance change. */
  readonly changes = this.http.changes;

  report<K extends FinReportKind>(kind: K, query: FinReportQuery): Promise<FinReportByKind[K]> {
    return this.http.get(`/v1/finance/reports/${kind}`, { from: query.from, to: query.to });
  }

  /** UTF-8 CSV with BOM, built by the API. XLSX is not available yet (API answers 400). */
  exportCsv(kind: FinReportKind, query: FinReportQuery): Promise<Blob> {
    return this.http.getBlob(`/v1/finance/reports/${kind}`, {
      from: query.from,
      to: query.to,
      format: 'csv',
    });
  }
}
