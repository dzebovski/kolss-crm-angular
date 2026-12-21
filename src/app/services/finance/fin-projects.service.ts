import { inject, Service } from '@angular/core';

import { FinanceHttp } from './finance-http';
import type { FinProjectStatus } from './finance.types';
import type {
  FinCrmLead,
  FinProjectDetail,
  FinProjectInput,
  FinProjectLineInput,
  FinProjectLinePatch,
  FinProjectPatch,
  FinProjectSuggestions,
  FinProjectsList,
} from './fin-projects.types';

const BASE = '/v1/finance/projects';

/** Finance projects and their budget lines. Reads: everyone with finance access; writes: manager+. */
@Service()
export class FinProjectsService {
  private readonly http = inject(FinanceHttp);

  readonly changes = this.http.changes;

  /** All projects of the office (no `status` = every status). */
  list(status: readonly FinProjectStatus[] = []): Promise<FinProjectsList> {
    return this.http.get(BASE, { status });
  }

  /** CRM leads by code prefix or client name (min 3 characters, manager+). */
  crmLeads(q: string): Promise<{ readonly items: readonly FinCrmLead[] }> {
    return this.http.get('/v1/finance/crm-leads', { q });
  }

  /** Unlinked entries that mention the project, its code or client (manager+). */
  suggestions(id: string, skipped = false): Promise<FinProjectSuggestions> {
    return this.http.get(
      `${BASE}/${encodeURIComponent(id)}/suggestions`,
      skipped ? { skipped: '1' } : {},
    );
  }

  /** Skip entries from this project's suggestions for everyone, or restore them (manager+). */
  setSuggestionSkips(
    id: string,
    entryIds: readonly string[],
    skipped: boolean,
  ): Promise<{ readonly changed: number }> {
    return this.http.send('PUT', `${BASE}/${encodeURIComponent(id)}/suggestions/skips`, {
      entryIds,
      skipped,
    });
  }

  get(id: string): Promise<FinProjectDetail> {
    return this.http.get(`${BASE}/${encodeURIComponent(id)}`);
  }

  create(body: FinProjectInput): Promise<FinProjectDetail> {
    return this.http.send('POST', BASE, body);
  }

  update(id: string, body: FinProjectPatch): Promise<FinProjectDetail> {
    return this.http.send('PATCH', `${BASE}/${encodeURIComponent(id)}`, body);
  }

  createLine(projectId: string, body: FinProjectLineInput): Promise<FinProjectDetail> {
    return this.http.send('POST', `${BASE}/${encodeURIComponent(projectId)}/lines`, body);
  }

  updateLine(
    projectId: string,
    lineId: string,
    body: FinProjectLinePatch,
  ): Promise<FinProjectDetail> {
    return this.http.send(
      'PATCH',
      `${BASE}/${encodeURIComponent(projectId)}/lines/${encodeURIComponent(lineId)}`,
      body,
    );
  }

  deleteLine(projectId: string, lineId: string): Promise<FinProjectDetail> {
    return this.http.send(
      'DELETE',
      `${BASE}/${encodeURIComponent(projectId)}/lines/${encodeURIComponent(lineId)}`,
    );
  }
}
