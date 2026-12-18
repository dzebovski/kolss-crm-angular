import { inject, Service } from '@angular/core';

import { putV2File } from '@services/v2/v2-file-upload';
import { FinanceHttp } from './finance-http';
import type {
  FinAccessRequest,
  FinBulkRequest,
  FinBulkResult,
  FinCashCountRequest,
  FinCashCountResult,
  FinDownloadUrl,
  FinEntriesPage,
  FinEntriesQuery,
  FinEntryDetail,
  FinEntryInput,
  FinEntryPatch,
  FinFile,
  FinFilePurpose,
  FinFileUpload,
  FinMutation,
  FinLookups,
  FinOverview,
  FinSettings,
} from './finance.types';

/**
 * Core data service of the Finance portal: lookups, overview, entries, receipts, cash count,
 * settings and the Accounts access switch. Projects, reports and admin have their own services
 * on the same `FinanceHttp`. Components never call the HTTP layer directly.
 */
@Service()
export class FinanceService {
  private readonly http = inject(FinanceHttp);

  /** Ticks after every saved finance change (any finance service). */
  readonly changes = this.http.changes;

  lookups(): Promise<FinLookups> {
    return this.http.get('/v1/finance/lookups');
  }

  overview(): Promise<FinOverview> {
    return this.http.get('/v1/finance/overview');
  }

  entries(query: FinEntriesQuery): Promise<FinEntriesPage> {
    return this.http.get('/v1/finance/entries', { ...query });
  }

  entry(id: string): Promise<FinEntryDetail> {
    return this.http.get(`/v1/finance/entries/${encodeURIComponent(id)}`);
  }

  /** `idempotencyKey` stays the same across retries of one save (mobile double tap). */
  createEntry(body: FinEntryInput, idempotencyKey?: string): Promise<FinMutation> {
    return this.http.send('POST', '/v1/finance/entries', body, idempotencyKey);
  }

  updateEntry(id: string, body: FinEntryPatch): Promise<FinMutation> {
    return this.http.send('PATCH', `/v1/finance/entries/${encodeURIComponent(id)}`, body);
  }

  deleteEntry(id: string): Promise<FinMutation> {
    return this.http.send('DELETE', `/v1/finance/entries/${encodeURIComponent(id)}`);
  }

  bulk(body: FinBulkRequest): Promise<FinBulkResult> {
    return this.http.send('POST', '/v1/finance/entries/bulk', body);
  }

  /** Two-step upload: register → presigned PUT → confirm. `file` is already ≤ 1 MB. */
  async uploadFile(
    file: File,
    purpose: FinFilePurpose,
    entryId: string | null,
    progress: (value: number) => void = () => undefined,
  ): Promise<FinFile> {
    const signed = await this.http.send<FinFileUpload>('POST', '/v1/finance/files', {
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      entryId,
      purpose,
    });
    await putV2File(signed.method || 'PUT', signed.uploadUrl, signed.headers, file, progress);
    return this.http.send<FinFile>(
      'POST',
      `/v1/finance/files/${encodeURIComponent(signed.id)}/confirm`,
    );
  }

  async downloadUrl(fileId: string): Promise<string> {
    const result = await this.http.get<FinDownloadUrl>(
      `/v1/finance/files/${encodeURIComponent(fileId)}/download-url`,
    );
    return result.url;
  }

  deleteFile(fileId: string): Promise<void> {
    return this.http.send('DELETE', `/v1/finance/files/${encodeURIComponent(fileId)}`);
  }

  countCash(body: FinCashCountRequest): Promise<FinCashCountResult> {
    return this.http.send('POST', '/v1/finance/cash-count', body);
  }

  settings(): Promise<FinSettings> {
    return this.http.get('/v1/finance/settings');
  }

  putSettings(body: FinSettings): Promise<FinSettings> {
    return this.http.send('PUT', '/v1/finance/settings', body);
  }

  // ---- Accounts admin (super admin only) ----

  grantAccess(userId: string, body: FinAccessRequest): Promise<void> {
    return this.http.send('PUT', `/v1/users/${encodeURIComponent(userId)}/finance-access`, body);
  }

  revokeAccess(userId: string): Promise<void> {
    return this.http.send('DELETE', `/v1/users/${encodeURIComponent(userId)}/finance-access`);
  }
}
