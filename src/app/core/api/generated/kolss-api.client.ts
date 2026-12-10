// Generated contract adapter for api/openapi.yaml v2.48.0. Keep API_CONTRACT_VERSION in sync.
import { HttpClient, HttpErrorResponse, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { environment } from '@env/environment';
import type {
  AddProjectCommentRequest,
  AddProjectPaymentRequest,
  CancelProjectRequest,
  ChangeProjectStatusRequest,
  Client,
  ClientFacetsResponse,
  ClientListQuery,
  ClientListResponse,
  ClientMatchQuery,
  ClientMatchResponse,
  ConfirmLeadDocumentRequest,
  CreateLeadDocumentUploadRequest,
  CreateManagerTaskRequest,
  CreateProjectFileUploadRequest,
  CreateProjectRequest,
  FinishProjectRequest,
  CreateTaskListRequest,
  CreateHrEmployeeRequest,
  HrAbsenceRequest,
  HrAccount,
  HrCalendar,
  HrCalendarQuery,
  HrEmployeeDetail,
  HrEntriesQuery,
  HrEntry,
  HrHoliday,
  HrHolidayRequest,
  HrMe,
  HrMutation,
  HrOffice,
  HrPattern,
  HrPatternRequest,
  HrReport,
  HrReportQuery,
  HrSettingsRequest,
  HrShiftDay,
  HrTeam,
  HrTeamQuery,
  HrWeekShifts,
  UpdateHrEmployeeRequest,
  LeadDocument,
  LeadDocumentUpload,
  LeadEventCorrectionRequest,
  LeadEventCorrectionResponse,
  ManagerTaskQuery,
  ManagerTaskListResponse,
  ManagerTaskMutationResponse,
  ManagerTaskStatus,
  MergeClientsRequest,
  Project,
  ProjectBoard,
  ProjectBoardQuery,
  ProjectActivities,
  ProjectEvent,
  ProjectFacetsResponse,
  ProjectFileUpload,
  ProjectListQuery,
  ProjectListResponse,
  TaskCounts,
  TaskFeedItem,
  TaskFeedQuery,
  TaskFeedResponse,
  TaskList,
  UpdateClientRequest,
  UpdateManagerTaskRequest,
  UpdateProjectDetailsRequest,
  UpdateProjectEstimateRequest,
  UpdateProjectPaymentRequest,
  UpdateTaskListRequest,
  AnswerLeadQuestionResponse,
  AppointmentListResponse,
  AppointmentMutationResponse,
  CreateAppointmentRequest,
  CurrencyRateSet,
  LeadDetailResponse,
  LeadEventTranslationResponse,
  LeadFacetsResponse,
  LeadMarkerResponse,
  LeadReactionResponse,
  LeadListResponse,
  LeadReportQuery,
  MeResponse,
  SalesFunnelReportQuery,
  SalesFunnelReportResponse,
  TextTranslationRequest,
  TextTranslationResponse,
  TranslateLeadQuestionAnswerResponse,
  UpdateLeadQuestionAnswerResponse,
  UpdateAppointmentRequest,
  UpdateCurrencyRatesRequest,
  UpdateLeadInfoRequest,
  UsersResponse,
} from './kolss-api.types';

export class KolssApiError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly status: number,
    readonly requestId?: string,
    options?: ErrorOptions,
    /** Per-field codes from `ApiErrorResponse.fieldErrors` (e.g. `days.2026-11-24`). */
    readonly fieldErrors: Readonly<Record<string, string>> = {},
  ) {
    super(message, options);
    this.name = 'KolssApiError';
  }
}

@Injectable({ providedIn: 'root' })
export class KolssApiClient {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl.replace(/\/$/, '');

  me(): Promise<MeResponse> {
    return this.get('/v1/me');
  }

  offices(): Promise<{ readonly items: MeResponse['offices'] }> {
    return this.get('/v1/offices');
  }

  lossReasons<T>(): Promise<{ readonly items: readonly T[] }> {
    return this.get('/v1/loss-reasons');
  }

  listLeads(
    query: Readonly<Record<string, string | number | readonly string[] | null | undefined>>,
  ): Promise<LeadListResponse> {
    return this.get('/v1/leads', query);
  }

  lead(id: string): Promise<LeadDetailResponse> {
    return this.get(`/v1/leads/${encodeURIComponent(id)}`);
  }

  /** CRM v2 leads list chip counts and total (2.24.0); takes the `listLeads` filters. */
  leadFacets(
    query: Readonly<Record<string, string | number | readonly string[] | null | undefined>>,
  ): Promise<LeadFacetsResponse> {
    return this.get('/v1/leads/facets', query);
  }

  createLead<T>(body: unknown): Promise<T> {
    return this.post('/v1/leads', body);
  }

  updateLead(id: string, version: number, body: unknown): Promise<{ readonly version: number }> {
    return this.patch(`/v1/leads/${encodeURIComponent(id)}`, body, { 'If-Match': String(version) });
  }

  /** CRM v2 "Lead info" popup: partial update; omitted fields stay as they are (2.25.0). */
  updateLeadInfo(
    id: string,
    version: number,
    body: UpdateLeadInfoRequest,
  ): Promise<{ readonly version: number }> {
    return this.patch(`/v1/leads/${encodeURIComponent(id)}/info`, body, {
      'If-Match': String(version),
    });
  }

  setLeadMarker(id: string, kind: 'reviewed' | 'manager_aware'): Promise<LeadMarkerResponse> {
    return this.put(`/v1/leads/${encodeURIComponent(id)}/markers/${encodeURIComponent(kind)}`, {});
  }

  deleteLeadMarker(id: string, kind: 'reviewed' | 'manager_aware'): Promise<void> {
    return this.delete(
      `/v1/leads/${encodeURIComponent(id)}/markers/${encodeURIComponent(kind)}`,
    ).then(() => undefined);
  }

  setLeadReaction(
    id: string,
    kind: 'like' | 'star' | 'question' | 'cross',
  ): Promise<LeadReactionResponse> {
    return this.put(
      `/v1/leads/${encodeURIComponent(id)}/reactions/${encodeURIComponent(kind)}`,
      {},
    );
  }

  deleteLeadReaction(id: string, kind: 'like' | 'star' | 'question' | 'cross'): Promise<void> {
    return this.delete(
      `/v1/leads/${encodeURIComponent(id)}/reactions/${encodeURIComponent(kind)}`,
    ).then(() => undefined);
  }

  updateEvent(
    id: string,
    eventId: string,
    body: unknown,
  ): Promise<{ readonly changedFields: readonly string[] }> {
    return this.patch(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`,
      body,
    );
  }

  /** CRM v2 Edit timeline entry: type and/or comment with a reason (2.31.0). */
  correctEvent(
    id: string,
    eventId: string,
    body: LeadEventCorrectionRequest,
  ): Promise<LeadEventCorrectionResponse> {
    return this.patch(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/correction`,
      body,
    );
  }

  /** CRM v2 Add documents, step 1: presigned direct upload (2.30.0). */
  createLeadDocumentUpload(
    id: string,
    body: CreateLeadDocumentUploadRequest,
  ): Promise<LeadDocumentUpload> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/documents/uploads`, body);
  }

  /** Step 2: confirm the uploaded file (writes one timeline event). */
  confirmLeadDocument(id: string, body: ConfirmLeadDocumentRequest): Promise<LeadDocument> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/documents`, body);
  }

  listLeadDocuments(id: string): Promise<{ readonly items: readonly LeadDocument[] }> {
    return this.get(`/v1/leads/${encodeURIComponent(id)}/documents`);
  }

  deleteEvent(id: string, eventId: string): Promise<void> {
    return this.delete(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}`,
    ).then(() => undefined);
  }

  translateEvent(id: string, eventId: string): Promise<LeadEventTranslationResponse> {
    return this.post(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/translate`,
      {},
    );
  }

  translateText(body: TextTranslationRequest): Promise<TextTranslationResponse> {
    return this.post('/v1/translate', body);
  }

  answerLeadQuestion(
    id: string,
    eventId: string,
    answer: string,
  ): Promise<AnswerLeadQuestionResponse> {
    return this.post(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/answer`,
      { answer },
    );
  }

  updateLeadQuestionAnswer(
    id: string,
    eventId: string,
    body: { readonly answer: string },
  ): Promise<UpdateLeadQuestionAnswerResponse> {
    return this.patch(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/answer`,
      body,
    );
  }

  translateLeadQuestionAnswer(
    id: string,
    eventId: string,
    body: { readonly targetLanguage: 'UK' | 'PL' | 'EN' },
  ): Promise<TranslateLeadQuestionAnswerResponse> {
    return this.post(
      `/v1/leads/${encodeURIComponent(id)}/events/${encodeURIComponent(eventId)}/answer/translate`,
      body,
    );
  }

  leadAction<T = { readonly ok: boolean; readonly version: number }>(
    id: string,
    action: string,
    body: unknown = {},
  ): Promise<T> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/actions/${action}`, body);
  }

  leadActivity<T = { readonly ok: boolean; readonly version: number }>(
    id: string,
    body: unknown,
  ): Promise<T> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/activities`, body);
  }

  archiveLead(id: string): Promise<void> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/archive`, {}).then(() => undefined);
  }

  restoreLead(id: string): Promise<void> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/restore`, {}).then(() => undefined);
  }

  deleteLead(id: string): Promise<void> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/delete`, {}).then(() => undefined);
  }

  markLeadDuplicate(id: string, originalLeadId: string): Promise<void> {
    return this.post(`/v1/leads/${encodeURIComponent(id)}/duplicate`, { originalLeadId }).then(
      () => undefined,
    );
  }

  appointments(query: {
    readonly officeId: string;
    readonly from: string;
    readonly to: string;
    readonly managerId?: string;
    readonly status?: string;
    readonly kind?: string;
  }): Promise<AppointmentListResponse> {
    return this.get('/v1/appointments', query);
  }

  createAppointment(
    body: CreateAppointmentRequest,
    idempotencyKey?: string,
  ): Promise<AppointmentMutationResponse> {
    return this.post('/v1/appointments', body, idempotencyKey);
  }

  updateAppointment(
    id: string,
    version: number,
    body: UpdateAppointmentRequest,
  ): Promise<AppointmentMutationResponse> {
    return this.patch(`/v1/appointments/${encodeURIComponent(id)}`, body, {
      'If-Match': String(version),
    });
  }

  users(active?: boolean): Promise<UsersResponse> {
    return this.get('/v1/users', { active: active == null ? undefined : String(active) });
  }

  managers<T>(): Promise<{ readonly items: readonly T[] }> {
    return this.get('/v1/managers');
  }

  user<T>(id: string): Promise<T> {
    return this.get(`/v1/users/${encodeURIComponent(id)}`);
  }

  createUser(body: unknown): Promise<{ readonly userId: string }> {
    return this.post('/v1/users', body);
  }

  updateUser(id: string, body: unknown): Promise<void> {
    return this.patch(`/v1/users/${encodeURIComponent(id)}`, body).then(() => undefined);
  }

  userAction(
    id: string,
    action: 'deactivate' | 'reactivate' | 'delete',
    body: unknown = {},
  ): Promise<void> {
    return this.post(`/v1/users/${encodeURIComponent(id)}/${action}`, body).then(() => undefined);
  }

  managerTasks(query: ManagerTaskQuery): Promise<ManagerTaskListResponse> {
    return this.get('/v1/dashboard/manager-tasks', { ...query });
  }

  createManagerTask(
    body: CreateManagerTaskRequest,
    idempotencyKey: string,
  ): Promise<ManagerTaskMutationResponse> {
    return this.post('/v1/tasks', body, idempotencyKey);
  }

  updateManagerTask(
    id: string,
    version: number,
    status: ManagerTaskStatus,
  ): Promise<ManagerTaskMutationResponse> {
    return this.patch(
      `/v1/tasks/${encodeURIComponent(id)}`,
      { status },
      { 'If-Match': String(version) },
    );
  }

  /** Partial task update (2.33.0): progress, assignee, title, note, date and time. */
  patchManagerTask(
    id: string,
    version: number,
    body: UpdateManagerTaskRequest,
  ): Promise<ManagerTaskMutationResponse> {
    return this.patch(`/v1/tasks/${encodeURIComponent(id)}`, body, {
      'If-Match': String(version),
    });
  }

  /** CRM v2 Tasks page feed (2.33.0). */
  listTasks(query: TaskFeedQuery): Promise<TaskFeedResponse> {
    return this.get('/v1/tasks', { ...query });
  }

  task(id: string): Promise<TaskFeedItem> {
    return this.get(`/v1/tasks/${encodeURIComponent(id)}`);
  }

  taskCounts(officeId?: string): Promise<TaskCounts> {
    return this.get('/v1/tasks/counts', { officeId });
  }

  taskLists(): Promise<{ readonly items: readonly TaskList[] }> {
    return this.get('/v1/task-lists');
  }

  createTaskList(body: CreateTaskListRequest, idempotencyKey?: string): Promise<TaskList> {
    return this.post('/v1/task-lists', body, idempotencyKey);
  }

  taskList(id: string): Promise<TaskList> {
    return this.get(`/v1/task-lists/${encodeURIComponent(id)}`);
  }

  updateTaskList(id: string, version: number, body: UpdateTaskListRequest): Promise<TaskList> {
    return this.patch(`/v1/task-lists/${encodeURIComponent(id)}`, body, {
      'If-Match': String(version),
    });
  }

  /** CRM v2 clients list, newest first (2.35.0). */
  listClients(query: ClientListQuery): Promise<ClientListResponse> {
    return this.get('/v1/clients', { ...query });
  }

  /** Chip counts and total; takes the `listClients` filters, ignores `limit` and `cursor`. */
  clientFacets(query: Omit<ClientListQuery, 'limit' | 'cursor'>): Promise<ClientFacetsResponse> {
    return this.get('/v1/clients/facets', { ...query });
  }

  /** Returning-client hint for Create lead. */
  matchClient(query: ClientMatchQuery): Promise<ClientMatchResponse> {
    return this.get('/v1/clients/match', { ...query });
  }

  client(id: string): Promise<Client> {
    return this.get(`/v1/clients/${encodeURIComponent(id)}`);
  }

  /** `If-Match` (the client `version`) is optional; a stale value returns 409 `version_conflict`. */
  updateClient(id: string, body: UpdateClientRequest, version?: number): Promise<Client> {
    return this.patch(
      `/v1/clients/${encodeURIComponent(id)}`,
      body,
      version === undefined ? {} : { 'If-Match': String(version) },
    );
  }

  /** Irreversible; the older client survives. Returns the survivor's card. */
  mergeClients(id: string, body: MergeClientsRequest, idempotencyKey?: string): Promise<Client> {
    return this.post(`/v1/clients/${encodeURIComponent(id)}/merge`, body, idempotencyKey);
  }

  /** CRM v2 Create project (2.32.0): the lead's single project; the lead moves to status `project`. */
  createProjectFromLead(
    leadId: string,
    body: CreateProjectRequest,
    idempotencyKey?: string,
  ): Promise<Project> {
    return this.post(`/v1/leads/${encodeURIComponent(leadId)}/project`, body, idempotencyKey);
  }

  /** CRM v2 Projects list, newest first (2.32.0). */
  listProjects(query: ProjectListQuery): Promise<ProjectListResponse> {
    return this.get('/v1/projects', { ...query });
  }

  /** Chip counts and total; takes the `listProjects` filters, ignores `limit` and `cursor`. */
  projectFacets(query: Omit<ProjectListQuery, 'limit' | 'cursor'>): Promise<ProjectFacetsResponse> {
    return this.get('/v1/projects/facets', { ...query });
  }

  /** Projects kanban (2.36.0): all 12 statuses with counts and the first `limit` cards of each. */
  projectBoard(query: ProjectBoardQuery): Promise<ProjectBoard> {
    return this.get('/v1/projects/board', { ...query });
  }

  project(id: string): Promise<Project> {
    return this.get(`/v1/projects/${encodeURIComponent(id)}`);
  }

  /** Edit details: manager and designer (2.36.0). */
  updateProjectDetails(id: string, body: UpdateProjectDetailsRequest): Promise<Project> {
    return this.patch(`/v1/projects/${encodeURIComponent(id)}`, body);
  }

  /**
   * Edit the linked lead's info from the project card (2.36.0): the body of `updateLeadInfo`.
   * `If-Match` (the lead version) is optional here.
   */
  updateProjectLeadInfo(
    id: string,
    body: UpdateLeadInfoRequest,
    leadVersion?: number,
  ): Promise<Project> {
    return this.patch(
      `/v1/projects/${encodeURIComponent(id)}/lead-info`,
      body,
      leadVersion === undefined ? {} : { 'If-Match': String(leadVersion) },
    );
  }

  /** Four estimate lines; allowed until a main contract exists (409 `estimate_locked`). */
  updateProjectEstimate(id: string, body: UpdateProjectEstimateRequest): Promise<Project> {
    return this.put(`/v1/projects/${encodeURIComponent(id)}/estimate`, body);
  }

  /** Any user with access to the project's office (2.36.0). */
  addProjectComment(
    id: string,
    body: AddProjectCommentRequest,
    idempotencyKey?: string,
  ): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/comments`, body, idempotencyKey);
  }

  /** The comment's author or super admin (2.48.0). */
  updateProjectComment(
    id: string,
    eventId: string,
    body: AddProjectCommentRequest,
  ): Promise<Project> {
    return this.patch(
      `/v1/projects/${encodeURIComponent(id)}/comments/${encodeURIComponent(eventId)}`,
      body,
    );
  }

  /** Newest first, up to 200 entries. */
  projectTimeline(
    id: string,
    limit?: number,
  ): Promise<{ readonly items: readonly ProjectEvent[] }> {
    return this.get(`/v1/projects/${encodeURIComponent(id)}/timeline`, { limit });
  }

  /** Tasks and meetings of a project (2.44.0). */
  projectActivities(id: string): Promise<ProjectActivities> {
    return this.get(`/v1/projects/${encodeURIComponent(id)}/activities`);
  }

  /** Changes the status, or updates the details of the current one (2.32.0). */
  changeProjectStatus(id: string, body: ChangeProjectStatusRequest): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/status`, body);
  }

  cancelProject(id: string, body: CancelProjectRequest): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/cancel`, body);
  }

  restoreProject(id: string): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/restore`, {});
  }

  /** Project finished (2.43.0): installation → completed. */
  finishProject(id: string, body: FinishProjectRequest = {}): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/finish`, body);
  }

  addProjectPayment(
    id: string,
    body: AddProjectPaymentRequest,
    idempotencyKey?: string,
  ): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/payments`, body, idempotencyKey);
  }

  updateProjectPayment(
    id: string,
    paymentId: string,
    body: UpdateProjectPaymentRequest,
  ): Promise<Project> {
    return this.patch(
      `/v1/projects/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}`,
      body,
    );
  }

  deleteProjectPayment(id: string, paymentId: string): Promise<Project> {
    return this.delete(
      `/v1/projects/${encodeURIComponent(id)}/payments/${encodeURIComponent(paymentId)}`,
    );
  }

  /** Step 1 of a document / receipt upload: presigned direct upload (2.32.0). */
  createProjectFileUpload(
    id: string,
    body: CreateProjectFileUploadRequest,
  ): Promise<ProjectFileUpload> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/files/uploads`, body);
  }

  /** Step 2 for a document: verifies the upload and adds it to the Documents tab (2.43.0). */
  confirmProjectDocument(id: string, fileId: string): Promise<Project> {
    return this.post(`/v1/projects/${encodeURIComponent(id)}/files`, { fileId });
  }

  /** The uploader, the project manager and admins (2.43.0). */
  deleteProjectDocument(id: string, fileId: string): Promise<Project> {
    return this.delete(
      `/v1/projects/${encodeURIComponent(id)}/files/${encodeURIComponent(fileId)}`,
    );
  }

  dashboard(query: Readonly<Record<string, string | null | undefined>> = {}): Promise<{
    readonly totalLeads: number;
    readonly activeLeads: number;
    readonly successfulLeads: number;
    readonly employees: number;
  }> {
    return this.get('/v1/dashboard/overview', query);
  }

  report<T>(query: LeadReportQuery): Promise<T> {
    return this.get('/v1/reports/leads', {
      officeId: query.officeId,
      cohort: query.cohort,
      from: query.from,
      to: query.to,
      callStatus: query.callStatus,
      clientStatus: query.clientStatus,
    });
  }

  salesFunnelReport(query: SalesFunnelReportQuery): Promise<SalesFunnelReportResponse> {
    return this.get('/v1/reports/sales-funnel', {
      officeId: query.officeId,
      from: query.from,
      to: query.to,
    });
  }

  currencyRates(): Promise<CurrencyRateSet> {
    return this.get('/v1/settings/currency-rates');
  }

  updateCurrencyRates(version: number, body: UpdateCurrencyRatesRequest): Promise<CurrencyRateSet> {
    return this.put('/v1/settings/currency-rates', body, { 'If-Match': String(version) });
  }

  fileDownloadURL(fileId: string): Promise<{ readonly url: string; readonly expiresAt: string }> {
    return this.get(`/v1/files/${encodeURIComponent(fileId)}/download-url`);
  }

  // ---- HR portal (2.45.0). Every HR mutation needs Idempotency-Key, PUT/PATCH/DELETE too. ----

  hrMe(): Promise<HrMe> {
    return this.get('/v1/hr/me');
  }

  hrCalendar(query: HrCalendarQuery): Promise<HrCalendar> {
    return this.get('/v1/hr/calendar', { ...query });
  }

  hrEntries(query: HrEntriesQuery): Promise<{ readonly items: readonly HrEntry[] }> {
    return this.get('/v1/hr/entries', { ...query });
  }

  createHrAbsence(body: HrAbsenceRequest): Promise<HrMutation> {
    return this.post('/v1/hr/absences', body);
  }

  updateHrAbsence(id: string, body: HrAbsenceRequest): Promise<HrMutation> {
    return this.hrSend('PATCH', `/v1/hr/absences/${encodeURIComponent(id)}`, body);
  }

  deleteHrAbsence(id: string): Promise<HrMutation> {
    return this.hrSend('DELETE', `/v1/hr/absences/${encodeURIComponent(id)}`);
  }

  /** Replaces the planned shifts of the week that starts on `weekStart` (a Monday). */
  putHrWeekShifts(
    weekStart: string,
    days: readonly HrShiftDay[],
    employeeId?: string,
  ): Promise<HrWeekShifts> {
    const query = new HttpParams({
      fromObject: { weekStart, ...(employeeId ? { employeeId } : {}) },
    });
    return this.hrSend('PUT', `/v1/hr/shifts?${query.toString()}`, { days });
  }

  /** Deletes one planned or make-up shift (a make-up entry's id is its shift id). */
  deleteHrShift(id: string): Promise<HrMutation> {
    return this.hrSend('DELETE', `/v1/hr/shifts/${encodeURIComponent(id)}`);
  }

  hrTeam(query: HrTeamQuery): Promise<HrTeam> {
    return this.get('/v1/hr/employees', {
      officeId: query.officeId,
      month: query.month,
      includeUntracked: query.includeUntracked ? 'true' : undefined,
    });
  }

  hrAccounts(): Promise<{ readonly items: readonly HrAccount[] }> {
    return this.get('/v1/hr/accounts');
  }

  createHrEmployee(body: CreateHrEmployeeRequest): Promise<HrEmployeeDetail> {
    return this.post('/v1/hr/employees', body);
  }

  hrEmployee(id: string): Promise<HrEmployeeDetail> {
    return this.get(`/v1/hr/employees/${encodeURIComponent(id)}`);
  }

  updateHrEmployee(id: string, body: UpdateHrEmployeeRequest): Promise<HrEmployeeDetail> {
    return this.hrSend('PATCH', `/v1/hr/employees/${encodeURIComponent(id)}`, body);
  }

  hrPatterns(employeeId: string): Promise<{ readonly items: readonly HrPattern[] }> {
    return this.get(`/v1/hr/employees/${encodeURIComponent(employeeId)}/patterns`);
  }

  createHrPattern(
    employeeId: string,
    body: HrPatternRequest,
  ): Promise<{ readonly items: readonly HrPattern[] }> {
    return this.post(`/v1/hr/employees/${encodeURIComponent(employeeId)}/patterns`, body);
  }

  putHrLeaveLimit(employeeId: string, year: number, days: number): Promise<HrEmployeeDetail> {
    return this.hrSend(
      'PUT',
      `/v1/hr/employees/${encodeURIComponent(employeeId)}/leave-limits/${year}`,
      { days },
    );
  }

  hrSettings(officeId: string): Promise<HrOffice> {
    return this.get(`/v1/hr/settings/${encodeURIComponent(officeId)}`);
  }

  putHrSettings(officeId: string, body: HrSettingsRequest): Promise<HrOffice> {
    return this.hrSend('PUT', `/v1/hr/settings/${encodeURIComponent(officeId)}`, body);
  }

  hrHolidays(officeId: string, year: number): Promise<{ readonly items: readonly HrHoliday[] }> {
    return this.get('/v1/hr/holidays', { officeId, year });
  }

  createHrHoliday(body: HrHolidayRequest): Promise<HrHoliday> {
    return this.post('/v1/hr/holidays', body);
  }

  updateHrHoliday(id: string, body: HrHolidayRequest): Promise<HrHoliday> {
    return this.hrSend('PATCH', `/v1/hr/holidays/${encodeURIComponent(id)}`, body);
  }

  deleteHrHoliday(id: string): Promise<void> {
    return this.hrSend('DELETE', `/v1/hr/holidays/${encodeURIComponent(id)}`);
  }

  hrReport(query: HrReportQuery): Promise<HrReport> {
    return this.get('/v1/hr/reports', { ...query });
  }

  /** CSV (UTF-8 with BOM); headers in `lang`. */
  async exportHrReport(query: HrReportQuery, lang: string): Promise<Blob> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries({ ...query, format: 'csv', lang })) {
      if (value != null && value !== '') params = params.set(key, String(value));
    }
    const blob = await this.unwrap(
      firstValueFrom(
        this.http.get(this.baseUrl + '/v1/hr/reports/export', { params, responseType: 'blob' }),
      ),
    );
    return blob;
  }

  private async hrSend<T>(
    method: 'PUT' | 'PATCH' | 'DELETE',
    path: string,
    body?: unknown,
  ): Promise<T> {
    const headers = new HttpHeaders({ 'Idempotency-Key': crypto.randomUUID() });
    return this.unwrap(
      firstValueFrom(this.http.request<T>(method, this.baseUrl + path, { body, headers })),
    );
  }

  private async get<T>(
    path: string,
    query: Readonly<Record<string, string | number | readonly string[] | null | undefined>> = {},
  ): Promise<T> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value == null) continue;
      if (Array.isArray(value)) {
        if (value.length > 0) params = params.set(key, value.join(','));
        continue;
      }
      if (value !== '') params = params.set(key, String(value));
    }
    return this.unwrap(firstValueFrom(this.http.get<T>(this.baseUrl + path, { params })));
  }

  private async post<T>(
    path: string,
    body: unknown,
    idempotencyKey: string = crypto.randomUUID(),
  ): Promise<T> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return this.unwrap(firstValueFrom(this.http.post<T>(this.baseUrl + path, body, { headers })));
  }

  private async patch<T>(
    path: string,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>> = {},
  ): Promise<T> {
    return this.unwrap(
      firstValueFrom(
        this.http.patch<T>(this.baseUrl + path, body, { headers: new HttpHeaders(extraHeaders) }),
      ),
    );
  }

  private async put<T>(
    path: string,
    body: unknown,
    extraHeaders: Readonly<Record<string, string>> = {},
  ): Promise<T> {
    return this.unwrap(
      firstValueFrom(
        this.http.put<T>(this.baseUrl + path, body, { headers: new HttpHeaders(extraHeaders) }),
      ),
    );
  }

  private async delete<T>(path: string): Promise<T> {
    return this.unwrap(firstValueFrom(this.http.delete<T>(this.baseUrl + path)));
  }

  private async unwrap<T>(promise: Promise<T>): Promise<T> {
    try {
      return await promise;
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        const body = error.error as {
          message?: unknown;
          code?: unknown;
          requestId?: unknown;
          fieldErrors?: unknown;
        } | null;
        const message = typeof body?.message === 'string' ? body.message : error.message;
        const requestId = typeof body?.requestId === 'string' ? ` (${body.requestId})` : '';
        throw new KolssApiError(
          message + requestId,
          typeof body?.code === 'string' ? body.code : 'http_error',
          error.status,
          typeof body?.requestId === 'string' ? body.requestId : undefined,
          { cause: error },
          body?.fieldErrors && typeof body.fieldErrors === 'object'
            ? (body.fieldErrors as Record<string, string>)
            : {},
        );
      }
      throw error;
    }
  }
}
