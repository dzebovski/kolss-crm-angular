import { inject, Service } from '@angular/core';

import { KolssApiClient } from '@core/api/generated/kolss-api.client';
import type {
  AddProjectCommentRequest,
  AddProjectPaymentRequest,
  CancelProjectRequest,
  ChangeProjectStatusRequest,
  CreateProjectRequest,
  FinishProjectRequest,
  ProjectBoardQuery,
  ProjectFileKind,
  ProjectListQuery,
  UpdateLeadInfoRequest,
  UpdateProjectDetailsRequest,
  UpdateProjectEstimateRequest,
  UpdateAppointmentRequest,
  UpdateProjectPaymentRequest,
} from '@core/api/generated/kolss-api.types';
import {
  toV2ProjectActivities,
  toV2ProjectMeeting,
  v2MeetingStartsAtLocal,
  type V2MeetingDraft,
  type V2ProjectActivities,
  type V2ProjectMeeting,
} from '@domain/v2/project-meetings';
import {
  toV2Project,
  toV2ProjectBoard,
  toV2ProjectFacets,
  toV2ProjectListItem,
  toV2ProjectTimelineEntry,
} from '@domain/v2/project.mapper';
import type {
  V2Project,
  V2ProjectBoard,
  V2ProjectFacets,
  V2ProjectListItem,
  V2ProjectTimelineEntry,
} from '@domain/v2/project.types';
import { putV2File } from './v2-file-upload';
import { V2LeadDocumentsService } from './v2-lead-documents.service';

export interface V2ProjectListPage {
  readonly items: readonly V2ProjectListItem[];
  /** Pass to the next `list` call; null on the last page. */
  readonly nextCursor: string | null;
}

/**
 * Data service of CRM v2 projects: every `/v1/projects*` endpoint and the lead → project
 * transition, returning view models. Mutations return the updated project.
 */
@Service()
export class V2ProjectsService {
  private readonly api = inject(KolssApiClient);
  private readonly documents = inject(V2LeadDocumentsService);

  async list(query: ProjectListQuery): Promise<V2ProjectListPage> {
    const page = await this.api.listProjects(query);
    return { items: page.items.map(toV2ProjectListItem), nextCursor: page.nextCursor || null };
  }

  async facets(query: Omit<ProjectListQuery, 'limit' | 'cursor'>): Promise<V2ProjectFacets> {
    return toV2ProjectFacets(await this.api.projectFacets(query));
  }

  /** Kanban: all 12 columns with counts and the first `limit` (default 20) cards of each. */
  async board(query: ProjectBoardQuery): Promise<V2ProjectBoard> {
    return toV2ProjectBoard(await this.api.projectBoard(query));
  }

  async get(id: string): Promise<V2Project> {
    return toV2Project(await this.api.project(id));
  }

  /** Newest first. */
  async timeline(id: string, limit?: number): Promise<readonly V2ProjectTimelineEntry[]> {
    return (await this.api.projectTimeline(id, limit)).items.map(toV2ProjectTimelineEntry);
  }

  /** The lead's single project; the lead moves to status Project (409 `project_exists` if it has one). */
  async createFromLead(
    leadId: string,
    body: CreateProjectRequest = {},
    idempotencyKey?: string,
  ): Promise<V2Project> {
    return toV2Project(await this.api.createProjectFromLead(leadId, body, idempotencyKey));
  }

  /** Moves to any of the six stages (both directions), or updates the current stage's event. */
  async changeStatus(id: string, body: ChangeProjectStatusRequest): Promise<V2Project> {
    return toV2Project(await this.api.changeProjectStatus(id, body));
  }

  async cancel(id: string, body: CancelProjectRequest): Promise<V2Project> {
    return toV2Project(await this.api.cancelProject(id, body));
  }

  /** Project finished: Installation → Completed. */
  async finish(id: string, body: FinishProjectRequest = {}): Promise<V2Project> {
    return toV2Project(await this.api.finishProject(id, body));
  }

  /** Reopens a completed or closed project. */
  async restore(id: string): Promise<V2Project> {
    return toV2Project(await this.api.restoreProject(id));
  }

  /** Edit details: manager and designer (`designerId: null` clears it). */
  async updateDetails(id: string, body: UpdateProjectDetailsRequest): Promise<V2Project> {
    return toV2Project(await this.api.updateProjectDetails(id, body));
  }

  /** Edits the linked lead's info from the project (same body as the lead's Fill lead info). */
  async updateLeadInfo(
    id: string,
    body: UpdateLeadInfoRequest,
    leadVersion?: number,
  ): Promise<V2Project> {
    return toV2Project(await this.api.updateProjectLeadInfo(id, body, leadVersion));
  }

  /** Sets the preliminary estimate total; `{amount: null}` clears it. */
  async updateEstimate(id: string, body: UpdateProjectEstimateRequest): Promise<V2Project> {
    return toV2Project(await this.api.updateProjectEstimate(id, body));
  }

  /** Any user with office access may comment; a completed or closed project answers 409. */
  async addComment(
    id: string,
    body: AddProjectCommentRequest,
    idempotencyKey?: string,
  ): Promise<V2Project> {
    return toV2Project(await this.api.addProjectComment(id, body, idempotencyKey));
  }

  /** Rewrites a comment's text; only its author and super admin (403 otherwise). */
  async updateComment(
    id: string,
    commentId: string,
    body: AddProjectCommentRequest,
  ): Promise<V2Project> {
    return toV2Project(await this.api.updateProjectComment(id, commentId, body));
  }

  /** A standalone payment; payments never move the stage. */
  async addPayment(
    id: string,
    body: AddProjectPaymentRequest,
    idempotencyKey?: string,
  ): Promise<V2Project> {
    return toV2Project(await this.api.addProjectPayment(id, body, idempotencyKey));
  }

  async updatePayment(
    id: string,
    paymentId: string,
    body: UpdateProjectPaymentRequest,
  ): Promise<V2Project> {
    return toV2Project(await this.api.updateProjectPayment(id, paymentId, body));
  }

  async deletePayment(id: string, paymentId: string): Promise<V2Project> {
    return toV2Project(await this.api.deleteProjectPayment(id, paymentId));
  }

  /**
   * Document / receipt: presigned upload straight to storage. Returns the file id for
   * `addDocument` / `addPayment`, which verify the object and mark it ready.
   */
  async uploadFile(
    projectId: string,
    kind: ProjectFileKind,
    file: File,
    progress: (value: number) => void = () => undefined,
  ): Promise<string> {
    const signed = await this.api.createProjectFileUpload(projectId, {
      kind,
      fileName: file.name,
      sizeBytes: file.size,
    });
    await putV2File(signed.method, signed.uploadUrl, signed.headers, file, progress);
    return signed.fileId;
  }

  /** Confirms an uploaded `document` file: it appears in the Documents tab. */
  async addDocument(id: string, fileId: string): Promise<V2Project> {
    return toV2Project(await this.api.confirmProjectDocument(id, fileId));
  }

  /** The uploader, the project manager and admins. */
  async deleteDocument(id: string, fileId: string): Promise<V2Project> {
    return toV2Project(await this.api.deleteProjectDocument(id, fileId));
  }

  /** Tasks and meetings of the Statuses & tasks tab (P12). */
  async activities(id: string): Promise<V2ProjectActivities> {
    return toV2ProjectActivities(await this.api.projectActivities(id));
  }

  /** Books a project meeting; it never changes the lead's statuses (API 2.44.0). */
  async createMeeting(
    projectId: string,
    draft: V2MeetingDraft,
    idempotencyKey: string,
  ): Promise<V2ProjectMeeting> {
    const comment = draft.comment.trim();
    const response = await this.api.createAppointment(
      {
        projectId,
        kind: draft.kind,
        startsAtLocal: v2MeetingStartsAtLocal(draft),
        durationMinutes: draft.duration,
        responsibleManagerId: draft.managerId,
        ...(comment && { comment }),
      },
      idempotencyKey,
    );
    return toV2ProjectMeeting(response.appointment);
  }

  /** Reschedule (date, time, duration, manager, comment) or record the outcome. */
  async updateMeeting(
    meeting: V2ProjectMeeting,
    body: UpdateAppointmentRequest,
  ): Promise<V2ProjectMeeting> {
    const response = await this.api.updateAppointment(meeting.id, meeting.version, body);
    return toV2ProjectMeeting(response.appointment);
  }

  /** Opens a document / receipt through its signed download URL. */
  openFile(fileId: string): Promise<void> {
    return this.documents.download(fileId);
  }
}
