import { inject, Service } from '@angular/core';

import { FinanceHttp } from './finance-http';
import type { FinProjectStatus } from './finance.types';
import type {
  FinProjectDetail,
  FinProjectInput,
  FinProjectLineInput,
  FinProjectLinePatch,
  FinProjectPatch,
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
