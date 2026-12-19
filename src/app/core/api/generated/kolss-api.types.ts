import type { Office, Profile } from '@models/database';
import type {
  ContactAttemptRow,
  ContractRow,
  LeadEventRow,
  LeadListRow,
  ShowroomVisitRow,
} from '@services/leads.mapper';

export const API_CONTRACT_VERSION = '2.50.0' as const;

/** CRM v2 lead rating (`leads.rating`, OpenAPI `LeadRating`, 2.20.0). */
export type LeadRating = 'cold' | 'medium' | 'hot';

/** CRM v2 lead channel (`leads.channel`, OpenAPI `LeadChannel`, 2.21.0). */
export type LeadChannel =
  'referral' | 'phone' | 'office' | 'website' | 'meta_ads' | 'google_ads' | 'other';

/** CRM v2 lead status (`leads.v2_status`, OpenAPI `V2LeadStatus`, 2.23.0). */
export type ApiV2LeadStatus =
  'new' | 'later' | 'noanswer' | 'success' | 'thinking' | 'invited' | 'lost' | 'project';

/** Lead products (`leads.products`, OpenAPI `LeadProduct`, 2.23.0). */
export type LeadProduct = 'kitchen' | 'wardrobe' | 'furniture' | 'bathroom' | 'hallway' | 'other';

/** v2 Lost reasons (`V2StatusActivityRequest.lossReason`, 2.24.0). */
export type V2LossReason =
  'bought_elsewhere' | 'out_of_budget' | 'not_relevant' | 'cant_reach_client' | 'other';

/**
 * Planned project type (`leads.project_type`, OpenAPI `ProjectType`, 2.28.0). "Fill lead info" /
 * "Create project" boards: express (paid express evaluation), measure (paid measurement and
 * project design), contract (contract signing).
 */
export type ProjectType = 'express' | 'measure' | 'contract';

/**
 * `GET /v1/loss-reasons` row (`public.loss_reasons`, OpenAPI `LossReason`). `is_v2` (2.29.0, task
 * W10, decision D12) gates whether the CRM v2 "Lost" popup may offer/accept this code —
 * data-driven so the list can grow without a deploy; not every row is a v1 code either.
 */
export interface LossReason {
  readonly code: string;
  readonly label_uk: string;
  readonly label_pl: string;
  /** Set for the codes of the CRM v2 Lost list. */
  readonly label_en: string | null;
  readonly is_v2: boolean;
}

/** `GET /v1/leads/facets` (2.24.0): chip counts; missing keys mean 0. */
export interface LeadFacetsResponse {
  readonly total: number;
  readonly v2Status: Readonly<Partial<Record<ApiV2LeadStatus, number>>>;
  readonly rating: Readonly<Partial<Record<LeadRating, number>>>;
}

/** `POST /v1/leads/{leadId}/activities` with `type: v2_status` (2.24.0). */
export interface V2StatusActivityRequest {
  readonly type: 'v2_status';
  readonly status: 'success' | 'later' | 'noanswer' | 'thinking' | 'invited' | 'lost';
  readonly comment?: string;
  /** later / noanswer / thinking / invited: required; success: optional; lost: not allowed. */
  readonly dueAt?: string;
  /** success only: one number or a range, e.g. `20 000 – 25 000`. */
  readonly estimatedBudgetText?: string;
  readonly estimatedBudgetCurrency?: MoneyCurrency;
  readonly cityRegion?: string;
  readonly products?: readonly LeadProduct[];
  readonly nextAction?: string;
  /** invited only, required: an active member of the lead's office. */
  readonly designerId?: string;
  /** lost only. Required unless `lossReasons` is sent instead (send exactly one of the two). */
  readonly lossReason?: V2LossReason;
  /**
   * lost only (2.29.0, task W10, decision D12): an alternative to `lossReason` for several
   * reasons; not allowed together with it. `minItems: 1`. Each code must be a
   * `public.loss_reasons` row with `is_v2 = true`. `comment` is required only when `'other'` is
   * among the reasons.
   */
  readonly lossReasons?: readonly string[];
}

/**
 * `PATCH /v1/leads/{leadId}/info` (2.25.0; extended 2.28.0, task W9), the "Lead info" popup /
 * "Fill lead info" / "Create project" boards. Omitted = unchanged; `''` clears a text or (W9)
 * `projectType`/`responsibleManagerId`, `[]` clears products and `null` clears the measurement
 * date.
 */
export interface UpdateLeadInfoRequest {
  /** One number or a range, e.g. `20 000 – 25 000`; `''` clears the budget. */
  readonly estimatedBudgetText?: string;
  readonly estimatedBudgetCurrency?: MoneyCurrency;
  readonly cityRegion?: string;
  readonly products?: readonly LeadProduct[];
  readonly materialFronts?: string;
  readonly materialWorktop?: string;
  readonly materialAppliances?: string;
  readonly expectedLeadTime?: string;
  /** ISO date-time. */
  readonly preferredMeasurementAt?: string | null;
  /** W9; reuses the W8 "Create lead" column. */
  readonly aboutClient?: string;
  /** W9; reuses the W8 "Create lead" column. */
  readonly referredBy?: string;
  /** W9 clarification checklist: approximate budget discussed. */
  readonly checklistBudget?: boolean;
  /** W9 clarification checklist: project location discussed. */
  readonly checklistLocation?: boolean;
  /** W9 clarification checklist: production and installation period discussed. */
  readonly checklistPeriod?: boolean;
  /** W9 clarification checklist: materials discussed. */
  readonly checklistMaterials?: boolean;
  /** W9 clarification checklist: product type discussed. */
  readonly checklistProduct?: boolean;
  /** W9; "Client is informed about the next steps". The popup shows it as required; the API never requires it. */
  readonly clientInformed?: boolean;
  /** W9; `''` clears it. Not accepted by the "Successful call" activity — info popup only. */
  readonly projectType?: ProjectType | '';
  /**
   * W9; `''` clears it. Must be an active, non-super_admin member of the lead's office (same rule
   * as `assignedToId`, task G4) — distinct from the lead's `assignedToId`.
   */
  readonly responsibleManagerId?: string;
}

/**
 * `POST /v1/leads` body. `channel`, `referredBy`, `products`, `estimatedBudgetText` and
 * `aboutClient` are CRM v2 "Create lead" popup fields (2.26.0), all optional; v1 keeps working
 * unchanged when they are omitted.
 */
export interface CreateLeadRequest {
  readonly officeId: string;
  readonly source: 'website' | 'facebook' | 'office' | 'promo_expo' | 'other';
  readonly name: string;
  readonly phone: string;
  readonly email?: string | null;
  readonly cityRegion: string;
  readonly productInterest: string;
  readonly estimatedBudget?: number | null;
  readonly estimatedBudgetCurrency?: MoneyCurrency;
  readonly initialMessage: string;
  /** Lead source date/time in the selected office's local timezone, e.g. `2026-07-20T12:00`. */
  readonly sourceCreatedAtLocal: string;
  /** "other" is not accepted here; omitted defaults the channel from `source` as before. */
  readonly channel?: LeadChannel;
  readonly referredBy?: string;
  readonly products?: readonly LeadProduct[];
  /** One number or a range, e.g. `20 000 – 25 000`; its lower bound overrides `estimatedBudget`. */
  readonly estimatedBudgetText?: string;
  readonly aboutClient?: string;
}

/** `POST /v1/leads/{leadId}/activities` with `type: rating` (2.20.0). */
export interface RatingActivityRequest {
  readonly type: 'rating';
  readonly rating: LeadRating;
}

export type MoneyCurrency = 'UAH' | 'USD' | 'EUR' | 'PLN';

export type LeadReportCohort = 'activity' | 'calendar';

export interface LeadReportQuery {
  readonly officeId: string | null;
  readonly cohort?: LeadReportCohort;
  readonly from?: string | null;
  readonly to?: string | null;
  readonly callStatus?: string | null;
  readonly clientStatus?: string | null;
}

export interface SalesFunnelReportQuery {
  readonly officeId: string | null;
  readonly from: string;
  readonly to: string;
}

export interface SalesFunnelStage {
  readonly count: number;
  readonly percent: number;
}

export interface SalesFunnelReportResponse {
  readonly generatedAt: string;
  readonly period: {
    readonly from: string;
    readonly to: string;
  };
  readonly stages: {
    readonly leads: SalesFunnelStage;
    readonly calls: SalesFunnelStage;
    readonly reached: SalesFunnelStage;
    readonly notReached: SalesFunnelStage;
    readonly showroomInvited: SalesFunnelStage;
    readonly showroomVisited: SalesFunnelStage;
    readonly measurementScheduled: SalesFunnelStage;
    readonly measurementCompleted: SalesFunnelStage;
    readonly calculationStarted: SalesFunnelStage;
  };
  readonly potential: {
    readonly currency: 'EUR';
    readonly total: number;
  };
  readonly contractTotals: readonly {
    readonly currency: MoneyCurrency;
    readonly total: number;
  }[];
  readonly financialComparisons: readonly SalesFunnelFinancialComparison[];
}

export interface SalesFunnelFinancialComparison {
  readonly officeCode: 'kyiv' | 'warsaw';
  readonly currency: 'UAH' | 'PLN';
  readonly estimatedTotal: number;
  readonly actualTotal: number;
  readonly difference: number;
  readonly realizationPercent: number | null;
}

export interface CurrencyRateSet {
  readonly version: number;
  readonly effectiveFrom: string;
  readonly plnPerEur: number;
  readonly uahPerEur: number;
  readonly uahPerUsd: number;
}

export interface UpdateCurrencyRatesRequest {
  readonly plnPerEur: number;
  readonly uahPerEur: number;
  readonly uahPerUsd: number;
}

export interface ApiErrorResponse {
  readonly code: string;
  readonly message: string;
  readonly fieldErrors?: Readonly<Record<string, string>>;
  readonly requestId: string;
}

export interface MeResponse {
  readonly user: { readonly id: string; readonly email?: string };
  readonly profile: Profile;
  readonly offices: readonly Office[];
  readonly userOffices: readonly Office[];
  readonly permissions: {
    readonly canManageUsers: boolean;
    readonly canManageTasks: boolean;
    readonly canEditLeadFields: boolean;
    readonly canArchiveLeads: boolean;
    readonly canRestoreLeads: boolean;
    readonly canAskLeadQuestions: boolean;
    /**
     * Same office scope as `canEditLeadFields`; the actual gate is `PATCH /v1/leads/{leadId}`
     * (2.27.0, task G4). v1's "Assign manager" dialog does not read this flag — only CRM v2 UI
     * is meant to use it. Not consumed anywhere yet.
     */
    readonly canChangeLeadManager: boolean;
    /** HR portal admin (super admin), 2.45.0. Optional: an older API omits it (read as false). */
    readonly canManageHr?: boolean;
    /** Finance portal (2.49.0): owner (super admin) or a finance member. Optional on an older API. */
    readonly canViewFinance?: boolean;
    /** Finance manager rights: owner or manager (2.49.0). */
    readonly canManageFinance?: boolean;
    /** `owner` | `manager` | `basic` | `null` (2.49.0). */
    readonly financeRole?: 'owner' | 'manager' | 'basic' | null;
  };
}

export interface LeadListResponse {
  readonly items: readonly LeadListRow[];
  readonly nextCursor: string;
}

export interface LeadMarkerResponse {
  readonly kind: 'reviewed' | 'manager_aware';
  readonly actor_id: string;
  readonly actor_name: string;
  readonly marked_at: string;
}

export interface LeadReactionResponse {
  readonly kind: 'like' | 'star' | 'question' | 'cross';
  readonly count: number;
  readonly user_ids: readonly string[];
  readonly user_names: readonly string[];
}

export interface LeadDetailResponse {
  readonly lead: LeadListRow;
  readonly relations: {
    readonly contactAttempts: readonly ContactAttemptRow[];
    readonly showroomVisits: readonly ShowroomVisitRow[];
    readonly contracts: readonly ContractRow[];
    readonly events: readonly LeadEventRow[];
  };
}

export interface LeadEventTranslationResponse {
  readonly translation: string;
  readonly sourceLanguage: 'UK' | 'PL';
  readonly translatedAt: string;
}

export interface TextTranslationRequest {
  readonly text: string;
  readonly sourceLanguage?: 'UK' | 'PL' | 'EN';
  readonly targetLanguage: 'UK' | 'PL' | 'EN';
}

export interface TextTranslationResponse {
  readonly translation: string;
  readonly sourceLanguage?: 'UK' | 'PL' | 'EN';
  readonly targetLanguage: 'UK' | 'PL' | 'EN';
}

export interface AnswerLeadQuestionRequest {
  readonly answer: string;
}

export interface AnswerLeadQuestionResponse {
  readonly ok: boolean;
  readonly eventId: string;
  readonly leadId: string;
  readonly answer: {
    readonly text: string;
    readonly actor_id: string;
    readonly actor_name: string;
    readonly answered_at: string;
    readonly translations: Readonly<Partial<Record<'UK' | 'PL' | 'EN', string>>>;
  };
}

export interface UpdateLeadQuestionAnswerRequest {
  readonly answer: string;
}

export interface TranslateLeadQuestionAnswerRequest {
  readonly targetLanguage: 'UK' | 'PL' | 'EN';
}

export interface UpdateLeadQuestionAnswerResponse {
  readonly changedFields: readonly string[];
}

export interface TranslateLeadQuestionAnswerResponse {
  readonly translation: string;
  readonly targetLanguage: 'UK' | 'PL' | 'EN';
}

export interface UsersResponse {
  readonly items: readonly AdminUserRow[];
}

export interface AdminUserRow {
  readonly id: string;
  readonly email: string;
  readonly profile: Profile;
  readonly offices: readonly Office[];
  /** Finance portal role; `owner` for super admins, `null` = no access (2.49.0). */
  readonly financeRole?: 'owner' | 'manager' | 'basic' | null;
}

export type AppointmentStatus = 'scheduled' | 'visited' | 'no_show' | 'canceled' | 'rescheduled';
export type AppointmentKind = 'showroom' | 'measurement' | 'office_work';
export type AppointmentWarning = 'manager_overlap' | 'outside_working_hours';
/** Why a showroom meeting takes place (2.42.0): getting to know the client or a project presentation. */
export type AppointmentPurpose = 'intro' | 'presentation';

export interface Appointment {
  readonly id: string;
  readonly lead: {
    readonly id: string;
    readonly referenceId: string;
    readonly name: string;
    readonly phone: string;
  };
  /** Set for a project meeting (2.44.0); it never changes the lead's statuses. */
  readonly projectId: string | null;
  readonly office: {
    readonly id: string;
    readonly code: string;
    readonly name: string;
    readonly timezoneName: string;
  };
  readonly responsibleManager: {
    readonly id: string;
    readonly displayName: string;
  } | null;
  readonly kind: AppointmentKind;
  readonly startsAt: string;
  readonly endsAt: string;
  readonly status: AppointmentStatus;
  readonly comment: string | null;
  /** Showroom meetings only (2.42.0). */
  readonly purpose: AppointmentPurpose | null;
  readonly version: number;
  readonly hasConflict: boolean;
  readonly isOutsideWorkingHours: boolean;
  readonly warnings: readonly AppointmentWarning[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface AppointmentListResponse {
  readonly items: readonly Appointment[];
  readonly timezone: string;
  readonly from: string;
  readonly to: string;
}

export interface AppointmentMutationResponse {
  readonly appointment: Appointment;
  readonly warnings: readonly AppointmentWarning[];
}

/** Exactly one of `leadId` and `projectId` (a project meeting, 2.44.0). */
export interface CreateAppointmentRequest {
  readonly leadId?: string;
  readonly projectId?: string;
  readonly kind?: AppointmentKind;
  readonly startsAtLocal: string;
  readonly durationMinutes: number;
  readonly responsibleManagerId: string;
  readonly comment?: string;
  /** Showroom meetings only (2.42.0). */
  readonly purpose?: AppointmentPurpose | '';
}

export interface UpdateAppointmentRequest {
  readonly startsAtLocal?: string;
  readonly durationMinutes?: number;
  readonly responsibleManagerId?: string;
  readonly comment?: string;
  /** Showroom meetings only (2.42.0); `''` clears it. */
  readonly purpose?: AppointmentPurpose | '';
  readonly status?: 'visited' | 'no_show' | 'canceled';
}

export type ManagerTaskSection = 'important' | 'current' | 'future' | 'done' | 'canceled';
export type ManagerTaskStatus = 'open' | 'done' | 'canceled';

export interface DashboardTask {
  readonly id: string;
  readonly sourceId: string;
  readonly source: 'manual' | 'reminder' | 'appointment' | 'lead';
  readonly kind: string;
  readonly title: string;
  readonly comment: string | null;
  readonly dueAt: string | null;
  readonly localDate: string | null;
  readonly office: {
    readonly id: string;
    readonly code: string;
    readonly nameUk: string;
    readonly namePl: string;
    readonly timezoneName: string;
  };
  readonly managerId: string | null;
  readonly leadId: string | null;
  readonly leadName: string | null;
  readonly phone: string | null;
  readonly status: ManagerTaskStatus;
  readonly version: number | null;
  readonly updatedAt: string;
}

export interface ManagerTaskQuery {
  readonly officeId: string | null;
  readonly managerId: string;
  readonly section: ManagerTaskSection;
  readonly cursor?: string | null;
}

export interface ManagerTaskListResponse {
  readonly items: readonly DashboardTask[];
  readonly nextCursor: string | null;
}

export interface CreateManagerTaskRequest {
  readonly officeId: string;
  readonly assigneeId: string;
  readonly title: string;
  readonly dueDate: string | null;
  /** Office-local `HH:MM`; needs `dueDate` (2.33.0). */
  readonly dueTime?: string | null;
  readonly note?: string | null;
  /** Puts the task on a task list; exclusive with `link` (2.33.0). */
  readonly listId?: string | null;
  /** `lead` and (2.44.0) `project`; `client` is reserved (2.33.0). */
  readonly link?: TaskLinkRequest | null;
}

export interface TaskLinkRequest {
  readonly type: 'lead' | 'project' | 'client';
  readonly id: string;
}

/** `PATCH /v1/tasks/{taskId}` (2.33.0): partial, at least one field. */
export interface UpdateManagerTaskRequest {
  readonly status?: ManagerTaskStatus;
  /** Only an open task can be in progress. */
  readonly inProgress?: boolean;
  readonly assigneeId?: string;
  readonly title?: string;
  readonly note?: string | null;
  /** `null` clears the date and the time. */
  readonly dueDate?: string | null;
  /** `HH:MM`, needs a due date; `null` clears it. */
  readonly dueTime?: string | null;
}

export interface ManagerTaskMutationResponse {
  readonly id: string;
  readonly version: number;
  readonly status: ManagerTaskStatus;
  readonly inProgress?: boolean;
}

export type TaskFeedView = 'my_day' | 'upcoming' | 'all' | 'done' | 'list';
export type TaskFeedKind = 'call' | 'visit' | 'comment' | 'nonext' | 'list' | 'personal';

/** `GET /v1/tasks` query (2.33.0). */
export interface TaskFeedQuery {
  readonly view: TaskFeedView;
  /** Required for view `list`. */
  readonly listId?: string;
  /** Only for view `all`. */
  readonly assigneeId?: string;
  readonly officeId?: string;
  readonly kinds?: readonly TaskFeedKind[];
  readonly q?: string;
}

export interface TaskFeedLink {
  readonly type: 'lead' | 'project' | 'client';
  readonly id: string;
  readonly name: string | null;
  readonly code: string | null;
  readonly phone: string | null;
}

export interface TaskFeedList {
  readonly id: string;
  readonly name: string;
  readonly color: string;
}

export interface TaskFeedItem {
  readonly id: string;
  readonly sourceId: string;
  readonly source: 'manual' | 'reminder' | 'appointment' | 'lead';
  readonly kind: TaskFeedKind;
  readonly subKind?: string;
  readonly title: string | null;
  readonly note: string | null;
  readonly status: 'open' | 'done';
  readonly inProgress: boolean;
  readonly dueDate: string | null;
  readonly dueTime: string | null;
  readonly dueAt: string | null;
  readonly overdueDays: number;
  readonly office: DashboardTask['office'];
  readonly assigneeId: string | null;
  readonly assigneeName: string | null;
  readonly createdById: string | null;
  readonly createdByName: string | null;
  readonly link: TaskFeedLink | null;
  readonly list: TaskFeedList | null;
  /** `If-Match` value for `updateManagerTask`; manual tasks only. */
  readonly version: number | null;
  readonly canManage: boolean;
  readonly canEdit: boolean;
  readonly updatedAt: string;
}

export interface TaskFeedResponse {
  readonly items: readonly TaskFeedItem[];
  /** True when more than 500 items matched and the rest were dropped. */
  readonly truncated: boolean;
}

/** `GET /v1/tasks/counts`: sidebar badges of the Tasks page. */
export interface TaskCounts {
  readonly myDay: number;
  readonly upcoming: number;
  /** Everyone's overdue items; null unless super admin or office admin. */
  readonly overdue: number | null;
}

export interface TaskListMember {
  readonly id: string;
  readonly displayName: string;
}

export interface TaskList {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly datesText: string | null;
  readonly ownerId: string | null;
  readonly ownerName: string | null;
  /** `#rrggbb`. */
  readonly color: string;
  readonly version: number;
  readonly taskCount: number;
  readonly doneCount: number;
  readonly overdueCount: number;
  readonly members: readonly TaskListMember[];
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface CreateTaskListRequest {
  readonly name: string;
  readonly description?: string | null;
  readonly datesText?: string | null;
  readonly ownerId?: string;
  readonly color?: string;
}

export interface UpdateTaskListRequest {
  readonly name?: string;
  readonly description?: string | null;
  readonly datesText?: string | null;
  readonly ownerId?: string;
  readonly color?: string;
}

/** Add documents board file type tag (2.30.0, task W11). */
export type LeadDocumentTag = 'plan' | 'photo' | 'drawing' | 'estimate' | 'other';

/** Step 1 of a document upload: the file name decides the type (pdf, jpg, jpeg, png, heic, dwg). */
export interface CreateLeadDocumentUploadRequest {
  readonly fileName: string;
  /** At most 25 MB (26 214 400 bytes). */
  readonly sizeBytes: number;
}

/** Presigned direct-to-storage upload: send the bytes with `method`, `uploadUrl` and exactly `headers`. */
export interface LeadDocumentUpload {
  readonly attachmentId: string;
  readonly uploadUrl: string;
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly expiresAt: string;
}

/** Step 2: confirm the uploaded file; writes one `attachment` timeline event. */
export interface ConfirmLeadDocumentRequest {
  readonly attachmentId: string;
  readonly tag?: LeadDocumentTag | '';
  /** Optional timeline note, at most 1000 characters. */
  readonly note?: string;
}

/** A confirmed lead document; download with `createFileDownloadURL(id)`. */
export interface LeadDocument {
  readonly id: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly tag: LeadDocumentTag | null;
  readonly uploadedBy: string;
  readonly uploadedByName: string;
  readonly createdAt: string;
}

/** Edit timeline entry board (2.31.0, task W12). */
export type LeadEventCorrectionType = 'success' | 'later' | 'noanswer' | 'thinking' | 'comment';

export interface LeadEventCorrectionRequest {
  /** New type; must differ from the current one. */
  readonly type?: LeadEventCorrectionType;
  /** Required when the type becomes later / noanswer / thinking. */
  readonly dueAt?: string;
  readonly comment?: string;
  /** Required; kept in the entry's edit history. */
  readonly reason: string;
}

export interface LeadEventCorrectionResponse {
  readonly ok: boolean;
  readonly version: number;
  /** True when the entry was the latest status entry and the lead's status followed. */
  readonly leadStatusChanged: boolean;
}

/**
 * CRM v2 projects (2.32.0, task P1; pipeline 4 since 2.43.0, P8). Six stages in order:
 * preliminary_estimate → measurement_design → factory_approval → contract_signing →
 * production_delivery → installation; then the finals `completed` (finishProject) and `cancelled`
 * (cancelProject, "Close project"). Stages move only by hand (backwards allowed).
 */
export type ProjectStatus =
  | 'preliminary_estimate'
  | 'measurement_design'
  | 'factory_approval'
  | 'contract_signing'
  | 'production_delivery'
  | 'installation'
  | 'completed'
  | 'cancelled';

export type ProjectCancelReason =
  | 'chose_another_supplier'
  | 'price_too_high'
  | 'postponed_renovation'
  | 'disagreed_design'
  | 'not_relevant'
  | 'other';

export type ProjectCurrency = 'PLN' | 'UAH' | 'EUR' | 'USD';

export interface ProjectPerson {
  readonly id: string;
  readonly name: string;
}

/** Download with `fileDownloadURL(id)`. */
export interface ProjectFileRef {
  readonly id: string;
  readonly fileName: string;
  readonly sizeBytes: number;
}

/** An amount in major units (at most 2 decimals). */
export interface ProjectMoney {
  readonly amount: number;
  readonly currency: ProjectCurrency;
}

/** What a payment is recorded against (2.43.0). */
export type ProjectPaymentBasis = 'receipt' | 'invoice' | 'contract' | 'other';

/** A standalone payment (2.43.0): no contract, any amount. */
export interface ProjectPayment {
  readonly id: string;
  /** Major units, at most 2 decimals. */
  readonly amount: number;
  readonly currency: ProjectCurrency;
  /** `YYYY-MM-DD`. */
  readonly paidOn: string;
  readonly basis: ProjectPaymentBasis;
  readonly note: string | null;
  readonly createdAt: string;
  readonly createdByName: string;
  readonly file: ProjectFileRef | null;
}

/** A file of the Documents tab (2.43.0); download with `fileDownloadURL(id)`. */
export interface ProjectDocument {
  readonly id: string;
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly createdAt: string;
  readonly uploadedBy: ProjectPerson | null;
}

export interface ProjectCancellation {
  readonly cancelledAt: string;
  readonly cancelledBy: string | null;
  readonly cancelledByName: string;
  readonly reasons: readonly ProjectCancelReason[];
  readonly comment: string | null;
  /** The stage Restore returns to. */
  readonly statusBeforeCancel: string | null;
}

/** `GET /v1/projects/{projectId}` and every project mutation response. */
export interface Project {
  readonly id: string;
  readonly leadId: string;
  /** The client (2.35.0); open it with `client(id)`. */
  readonly clientId: string | null;
  readonly officeId: string;
  /** The lead's reference id (client code). */
  readonly code: string;
  /** The project's own name (2.47.0); `null` = not set, show the client's name. */
  readonly name: string | null;
  readonly status: ProjectStatus;
  readonly projectType: ProjectType | null;
  /** Next event of the current status, office-local date. */
  readonly eventDate: string | null;
  /** `HH:MM`. */
  readonly eventTime: string | null;
  readonly manager: ProjectPerson | null;
  /** Optional, chosen in Edit details (2.36.0). */
  readonly designer: ProjectPerson | null;
  /** Contacts of the linked client, each falling back to the lead (2.43.0). */
  readonly client: {
    readonly name: string;
    readonly phone: string | null;
    readonly email: string | null;
    /** The client's address ("Client location"), else the lead's city / region. */
    readonly cityRegion: string | null;
  };
  /** The lead's "About the client" (2.43.0). */
  readonly description: string | null;
  readonly createdAt: string;
  readonly createdByName: string;
  readonly statusChangedAt: string;
  readonly lastActivityAt: string;
  readonly cancellation: ProjectCancellation | null;
  /** The preliminary estimate total; null when not set (2.43.0). */
  readonly estimate: ProjectMoney | null;
  /** Payments summed per currency (2.43.0). */
  readonly paidTotals: readonly ProjectMoney[];
  /** Oldest first. */
  readonly payments: readonly ProjectPayment[];
  /** Documents tab, newest first (2.43.0). */
  readonly documents: readonly ProjectDocument[];
  readonly permissions: {
    /** The responsible manager and admins can change the project; others can only view. */
    readonly canEdit: boolean;
  };
}

export interface ProjectListItem {
  readonly id: string;
  readonly leadId: string;
  /** Added in 2.35.0. */
  readonly clientId: string | null;
  readonly code: string;
  /** The project's own name (2.47.0); `null` = not set, show the client's name. */
  readonly name: string | null;
  readonly clientName: string;
  /** Product tags of the lead. */
  readonly products: readonly string[];
  readonly status: ProjectStatus;
  readonly projectType: ProjectType | null;
  readonly eventDate: string | null;
  readonly eventTime: string | null;
  readonly manager: ProjectPerson | null;
  readonly designer: ProjectPerson | null;
  /** The preliminary estimate total (2.43.0). */
  readonly estimate: ProjectMoney | null;
  /** Payments summed per currency (2.43.0). */
  readonly paidTotals: readonly ProjectMoney[];
  readonly createdAt: string;
  /** Added in 2.46.0. */
  readonly lastActivityAt: string;
  readonly lastComment: { readonly text: string; readonly at: string } | null;
}

export interface ProjectListResponse {
  readonly items: readonly ProjectListItem[];
  /** Empty when there is no next page. */
  readonly nextCursor: string;
}

/**
 * `sort` of `GET /v1/leads`, `/v1/leads/facets` and `GET /v1/projects` (2.46.0). For leads,
 * `activity` also makes the period filters bound the last activity instead of the arrival.
 */
export type ListSort = 'created' | 'activity';

/** `GET /v1/projects` filters; `status` is sent comma-separated. */
export interface ProjectListQuery {
  /** Matches the client name, phone or code. */
  readonly q?: string;
  readonly managerId?: string;
  readonly officeId?: string;
  readonly status?: readonly ProjectStatus[];
  /** 2.46.0: `activity` = most recently active first; default `created` (newest first). */
  readonly sort?: ListSort;
  /** 1–100, default 30. */
  readonly limit?: number;
  readonly cursor?: string;
}

/** `GET /v1/projects/facets`: `total` with every filter, `status` counts without the status filter. */
export interface ProjectFacetsResponse {
  readonly total: number;
  /** Statuses without projects are absent. */
  readonly status: Readonly<Partial<Record<ProjectStatus, number>>>;
}

export type ProjectEventType =
  | 'created'
  | 'status_changed'
  | 'status_updated'
  | 'cancelled'
  | 'restored'
  | 'finished'
  | 'estimate_updated'
  /** History only: no longer written since 2.43.0. */
  | 'contract_added'
  | 'contract_updated'
  | 'contract_deleted'
  | 'payment_added'
  | 'payment_updated'
  | 'payment_deleted'
  | 'file_added'
  | 'file_deleted'
  | 'details_updated'
  | 'lead_info_updated'
  | 'comment'
  | 'measurement_visit'
  /** 2.44.0: project meetings and tasks. */
  | 'meeting_scheduled'
  | 'meeting_rescheduled'
  | 'meeting_updated'
  | 'meeting_status_changed'
  | 'task_added';

/** `GET /v1/projects/{id}/activities` (2.44.0). */
export interface ProjectActivities {
  readonly tasks: readonly TaskFeedItem[];
  readonly meetings: readonly Appointment[];
}

export interface ProjectEvent {
  readonly id: string;
  readonly type: ProjectEventType;
  readonly actor: ProjectPerson | null;
  readonly oldValue: Readonly<Record<string, unknown>> | null;
  readonly newValue: Readonly<Record<string, unknown>> | null;
  readonly comment: string | null;
  readonly createdAt: string;
}

/** `POST /v1/leads/{leadId}/project`: send `{}` to take everything from the lead. */
export interface CreateProjectRequest {
  /** (2.47.0) The project's own name; blank or `null` = none. The lead's name is not changed. */
  readonly name?: string | null;
  readonly projectType?: ProjectType | null;
  /** Must be an active member of the lead's office. */
  readonly managerId?: string | null;
}

/**
 * `POST /v1/projects/{projectId}/status`: any of the six stages, both directions (2.43.0);
 * `completed` comes from `finishProject`, `cancelled` from `cancelProject`.
 */
export interface ChangeProjectStatusRequest {
  readonly status: ProjectStatus;
  readonly eventDate?: string | null;
  /** `HH:MM`. */
  readonly eventTime?: string | null;
  /** @deprecated Accepted and ignored since 2.42.0. */
  readonly responsibleId?: string | null;
  /** @deprecated Accepted and ignored since 2.42.0. */
  readonly address?: string | null;
  /** @deprecated Accepted and ignored since 2.42.0. */
  readonly done?: boolean | null;
  /** @deprecated Accepted and ignored since 2.42.0. */
  readonly result?: string | null;
  /** Optional, goes to the timeline. */
  readonly comment?: string | null;
}

export interface CancelProjectRequest {
  /** At least one. */
  readonly reasons: readonly ProjectCancelReason[];
  /** Required for every reason since 2.42.0. */
  readonly comment: string;
  readonly cancelFutureEvents?: boolean;
}

/** `POST /v1/projects/{projectId}/payments` (2.43.0). */
export interface AddProjectPaymentRequest {
  /** Major units, at most 2 decimals. */
  readonly amount: number;
  readonly currency: ProjectCurrency;
  readonly paidOn: string;
  readonly basis: ProjectPaymentBasis;
  readonly note?: string | null;
  /** A file uploaded with kind `receipt`. */
  readonly fileId?: string | null;
}

/** `POST /v1/projects/{projectId}/finish`: installation → completed (2.43.0). */
export interface FinishProjectRequest {
  readonly comment?: string | null;
}

/** `PATCH /v1/projects/{projectId}`: send at least one. */
export interface UpdateProjectDetailsRequest {
  /** (2.47.0) The project's own name; `null` or blank clears it. */
  readonly name?: string | null;
  /** Cannot be cleared. */
  readonly managerId?: string;
  /** `null` clears the designer. */
  readonly designerId?: string | null;
}

/** `PUT /v1/projects/{projectId}/estimate`: `{amount: null}` clears it (2.43.0). */
export interface UpdateProjectEstimateRequest {
  readonly amount: number | null;
  readonly currency?: ProjectCurrency | null;
}

export interface AddProjectCommentRequest {
  /** 1–1000 characters. */
  readonly text: string;
}

/** `PATCH /v1/projects/{projectId}/payments/{paymentId}`: partial, send at least one. */
export interface UpdateProjectPaymentRequest {
  readonly amount?: number;
  readonly currency?: ProjectCurrency;
  readonly paidOn?: string;
  readonly basis?: ProjectPaymentBasis;
  /** An empty string clears the note. */
  readonly note?: string;
  /** Replaces the receipt; it cannot be cleared yet. */
  readonly fileId?: string;
}

export interface ProjectBoardColumn {
  readonly status: ProjectStatus;
  /** All matching projects in this status. */
  readonly count: number;
  readonly items: readonly ProjectListItem[];
  /** Empty when all cards are shown; else the cursor for `listProjects` with `status=<column>`. */
  readonly nextCursor: string;
}

/** `GET /v1/projects/board`: the 6 stages in order; completed and cancelled only as counts (2.43.0). */
export interface ProjectBoard {
  /** Matching projects in the columns (completed and cancelled excluded). */
  readonly total: number;
  readonly completedCount: number;
  readonly cancelledCount: number;
  readonly columns: readonly ProjectBoardColumn[];
}

/** `GET /v1/projects/board` takes the `listProjects` filters; `limit` is cards per column (1–50, default 20). */
export type ProjectBoardQuery = ProjectListQuery;

export type ProjectFileKind = 'document' | 'receipt';

export interface CreateProjectFileUploadRequest {
  readonly kind: ProjectFileKind;
  readonly fileName: string;
  /** 1 – 26 214 400 bytes (25 MB); PDF, JPG, PNG or HEIC. */
  readonly sizeBytes: number;
}

/** Presigned direct upload; confirm a document with `confirmProjectDocument`, pass a receipt to `addProjectPayment`. */
export interface ProjectFileUpload {
  readonly fileId: string;
  readonly uploadUrl: string;
  readonly method: string;
  readonly headers: Readonly<Record<string, string>>;
  readonly expiresAt: string;
}

/**
 * CRM v2 clients (2.35.0, task CL1). A client is created by the database when a lead arrives
 * (matched by phone, then email, inside the office) and links the client's leads and projects.
 */
export type ClientListFilter = 'all' | 'with_projects' | 'leads_only';

/** `GET /v1/clients` and `GET /v1/clients/facets` query; facets ignore `limit` and `cursor`. */
export interface ClientListQuery {
  /** Name, code or phone (digits are compared without formatting). */
  readonly q?: string;
  readonly officeId?: string;
  readonly filter?: ClientListFilter;
  readonly limit?: number;
  readonly cursor?: string;
}

export interface ClientOffice {
  readonly id: string;
  readonly code: string;
  readonly nameUk: string;
  readonly namePl: string;
}

/** Shared by the list, the match hint and duplicate candidates; the card (`Client`) extends it. */
export interface ClientSummary {
  readonly id: string;
  /** The code of the client's first lead (`leads.reference_id`). */
  readonly code: string;
  readonly name: string;
  readonly phone: string | null;
  readonly secondPhone: string | null;
  readonly email: string | null;
  readonly officeId: string;
  readonly office: ClientOffice;
  /** "Client since". */
  readonly createdAt: string;
  /** Channel of the client's first lead (read-only). */
  readonly firstChannel: string | null;
  /** Active (not archived) leads. */
  readonly leadsCount: number;
  readonly projectsCount: number;
  /** Manager of the latest project, otherwise of the latest lead. */
  readonly manager: ProjectPerson | null;
}

export interface ClientListResponse {
  readonly items: readonly ClientSummary[];
  /** Empty when there is no next page. */
  readonly nextCursor: string;
}

export interface ClientFacetsResponse {
  readonly total: number;
  readonly filter: {
    readonly all: number;
    readonly with_projects: number;
    readonly leads_only: number;
  };
}

export interface ClientMatchQuery {
  readonly officeId?: string;
  readonly phone?: string;
  readonly email?: string;
}

/** Returning-client hint for Create lead; `match` is null when nothing was found. */
export interface ClientMatchResponse {
  readonly match: {
    readonly matchedBy: 'phone' | 'email';
    readonly client: ClientSummary;
  } | null;
}

export interface ClientDuplicate extends ClientSummary {
  /** Why it is a candidate. Compare `createdAt`; the older client survives a merge. */
  readonly matchedBy: readonly ('phone' | 'email')[];
}

export interface ClientContractValue {
  readonly currency: ProjectCurrency;
  readonly total: number;
  readonly paid: number;
  readonly remaining: number;
}

export interface ClientLeadRow {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly createdAt: string;
  readonly channel: string | null;
  readonly v2Status: string | null;
  readonly rating: string | null;
  readonly products: readonly string[];
  readonly manager: ProjectPerson | null;
  /** The lead's project, if it became one. */
  readonly projectId: string | null;
}

export interface ClientProjectRow {
  readonly id: string;
  readonly leadId: string;
  /** The lead's code. */
  readonly code: string;
  /** The project's own name (2.47.0); `null` = not set, show the client's name. */
  readonly name: string | null;
  /** Product tags of the lead. */
  readonly title: readonly string[];
  readonly status: ProjectStatus;
  readonly projectType: ProjectType | null;
  readonly createdAt: string;
  readonly manager: ProjectPerson | null;
  readonly contract: {
    readonly currency: ProjectCurrency;
    readonly totalAmount: number;
    readonly paidAmount: number;
  } | null;
}

export type ClientLanguage = 'pl' | 'uk' | 'en' | 'ru';

/** `GET /v1/clients/{clientId}`. */
export interface Client extends ClientSummary {
  readonly address: string | null;
  readonly language: ClientLanguage | null;
  /** The note about the client. */
  readonly about: string | null;
  /** Optimistic-lock counter for `updateClient`. */
  readonly version: number;
  readonly firstLeadId: string | null;
  readonly stats: {
    readonly leadsCount: number;
    readonly projectsCount: number;
    /** Summed per currency over the projects that have a contract (cancelled ones left out). */
    readonly contractValue: readonly ClientContractValue[];
  };
  /** Active leads, newest first (up to 200). */
  readonly leads: readonly ClientLeadRow[];
  /** Newest first (up to 200). */
  readonly projects: readonly ClientProjectRow[];
  readonly duplicates: readonly ClientDuplicate[];
  /** Set when the requested client was merged into this one. */
  readonly redirectedFrom: { readonly id: string; readonly code: string } | null;
  readonly permissions: {
    /** Any user with access to the office. */
    readonly canEdit: boolean;
    /** Super admin and office admin of the client's office. */
    readonly canMerge: boolean;
  };
}

/** `PATCH /v1/clients/{clientId}`: partial; `null` or empty text clears an optional field. */
export interface UpdateClientRequest {
  readonly name?: string;
  /** +48 or +380 with 9 digits after the country code. */
  readonly phone?: string;
  readonly secondPhone?: string | null;
  readonly email?: string | null;
  readonly address?: string | null;
  readonly language?: ClientLanguage | null;
  readonly about?: string | null;
}

/** `POST /v1/clients/{clientId}/merge` (irreversible; super admin and office admin). */
export interface MergeClientsRequest {
  /** The other client (same office). */
  readonly duplicateId: string;
  /** Which client's value survives per field; the default is `older`. */
  readonly keep?: {
    readonly email?: 'older' | 'newer';
    readonly address?: 'older' | 'newer';
    readonly about?: 'older' | 'newer';
  };
}

// ---- HR portal (OpenAPI 2.45.0, tag HR, docs/HR-CONTRACT.md) ----

/** Stored absence types plus `makeup_day` (a make-up shift). */
export type HrEntryType =
  | 'vacation'
  | 'sick'
  | 'day_off_unpaid'
  | 'day_off_makeup'
  | 'remote'
  | 'occasional'
  | 'other'
  | 'makeup_day';

/** `absent` replaces `sick` for colleagues (D8). */
export type HrCellAbsenceType = Exclude<HrEntryType, 'makeup_day'> | 'absent';

export type HrDayPart = 'full_day' | 'first_half' | 'second_half';
export type HrPatternKind = 'fixed' | 'flexible';
export type HrHolidayKind = 'public_holiday' | 'office_closed';

export interface HrOfficeHours {
  /** ISO weekday, 1 = Monday … 7 = Sunday. */
  readonly weekday: number;
  /** `HH:MM`; `null` when the office is closed that day. */
  readonly opens: string | null;
  readonly closes: string | null;
}

export interface HrOffice {
  readonly id: string;
  readonly code: string;
  readonly nameUk: string;
  readonly namePl: string;
  readonly timeZone: string;
  readonly defaultVacationDays: number;
  readonly hours: readonly HrOfficeHours[];
}

export interface HrPattern {
  readonly id: string;
  readonly validFrom: string;
  readonly validTo: string | null;
  readonly kind: HrPatternKind;
  readonly weekdays: readonly number[];
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly daysPerWeek: number;
  readonly hoursPerDay: number;
  readonly note: string | null;
  readonly createdAt: string;
  readonly createdBy: string | null;
  readonly createdByName: string | null;
}

export interface HrPatternRequest {
  readonly kind: HrPatternKind;
  readonly weekdays?: readonly number[];
  readonly startTime?: string | null;
  readonly endTime?: string | null;
  readonly daysPerWeek?: number | null;
  readonly hoursPerDay?: number | null;
  /** Required except on employee create (defaults to `startedOn`). */
  readonly validFrom?: string;
  readonly note?: string | null;
}

export interface HrEmployee {
  readonly id: string;
  readonly profileId: string;
  readonly displayName: string | null;
  /** Super admin only. */
  readonly email?: string | null;
  readonly officeId: string;
  readonly officeCode: string;
  readonly position: string | null;
  readonly startedOn: string;
  readonly endedOn: string | null;
  readonly trackedUntil: string | null;
  readonly isTracked: boolean;
  readonly pattern: HrPattern | null;
}

export interface HrTotals {
  readonly normDays: number;
  readonly plannedDays: number;
  readonly plannedHours: number;
  readonly vacation: number;
  readonly sick: number;
  readonly dayOffUnpaid: number;
  readonly dayOffMakeup: number;
  readonly makeupDone: number;
  readonly remote: number;
  readonly occasional: number;
  readonly other: number;
}

export interface HrVacationBalance {
  readonly year: number;
  readonly limit: number;
  readonly used: number;
  readonly left: number;
  readonly over: number;
}

export interface HrBalances {
  readonly vacation: HrVacationBalance;
  readonly makeupOwed: number;
}

export interface HrMe {
  readonly tracked: boolean;
  readonly canManageHr: boolean;
  readonly today: string;
  readonly month: string;
  readonly employee: HrEmployee | null;
  readonly office: HrOffice | null;
  readonly editableHoursFrom: string | null;
  readonly editableAbsencesFrom: string | null;
  readonly monthTotals: HrTotals | null;
  readonly vacation: HrVacationBalance | null;
  readonly makeupOwed: number;
  readonly nextWorkingDay: {
    readonly date: string;
    readonly start: string;
    readonly end: string;
    readonly minutes: number;
  } | null;
}

export interface HrCellAbsence {
  /** Own entries and super admin only. */
  readonly id?: string;
  readonly type: HrCellAbsenceType;
  readonly part: HrDayPart;
  readonly dateFrom: string;
  readonly dateTo: string;
  /** Own entries and super admin only. */
  readonly comment?: string | null;
  readonly createdAt?: string;
  readonly createdByName?: string | null;
}

export interface HrCell {
  readonly employeeId: string;
  readonly date: string;
  readonly isWorkday: boolean;
  readonly isPatternDay: boolean;
  readonly plannedStart: string | null;
  readonly plannedEnd: string | null;
  readonly plannedMinutes: number;
  readonly shiftKind: 'planned' | 'makeup' | null;
  readonly isMakeup: boolean;
  readonly officeDays: number;
  readonly absence: HrCellAbsence | null;
}

export interface HrHoliday {
  readonly id: string;
  readonly officeId: string;
  readonly day: string;
  readonly kind: HrHolidayKind;
  readonly name: string;
}

export interface HrHolidayRequest {
  readonly officeId: string;
  readonly day: string;
  readonly kind: HrHolidayKind;
  readonly name: string;
}

export interface HrDayTotal {
  readonly date: string;
  readonly isOpen: boolean;
  readonly holidayKind: HrHolidayKind | null;
  readonly holidayName: string | null;
  readonly inOffice: number;
  readonly nobodyIn: boolean;
}

export interface HrCalendar {
  readonly office: HrOffice;
  readonly from: string;
  readonly to: string;
  readonly today: string;
  readonly holidays: readonly HrHoliday[];
  readonly people: readonly HrEmployee[];
  readonly cells: readonly HrCell[];
  readonly days: readonly HrDayTotal[];
}

export interface HrCalendarQuery {
  readonly officeId?: string;
  readonly from: string;
  readonly to: string;
  readonly employeeId?: string;
}

export interface HrEntry {
  readonly id: string;
  readonly kind: 'absence' | 'makeup';
  readonly employeeId: string;
  readonly type: HrEntryType;
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly part: HrDayPart;
  readonly startTime: string | null;
  readonly endTime: string | null;
  readonly days: number;
  readonly comment: string | null;
  readonly createdAt: string;
  readonly createdBy: string | null;
  readonly createdByName: string | null;
  readonly updatedAt: string;
  readonly closedMonth: boolean;
  readonly editable: boolean;
  readonly lockReason: 'hr_past_date' | 'hr_closed_month' | null;
}

export interface HrEntriesQuery {
  readonly employeeId?: string;
  readonly from?: string;
  readonly to?: string;
  readonly type?: HrEntryType;
}

export interface HrAbsenceRequest {
  /** Super admin only; default is the caller. */
  readonly employeeId?: string;
  readonly type: HrEntryType;
  readonly dateFrom: string;
  readonly dateTo: string;
  readonly part?: HrDayPart;
  readonly comment?: string | null;
}

export interface HrMutation {
  readonly entry: HrEntry | null;
  readonly entries?: readonly HrEntry[];
  readonly balances: HrBalances;
}

export interface HrShiftDay {
  readonly date: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly kind?: 'planned' | 'makeup';
}

export interface HrWeekSummary {
  readonly plannedMinutes: number;
  readonly plannedDays: number;
  readonly normMinutes: number;
  readonly normDays: number;
  readonly warning: 'under' | 'over' | null;
}

export interface HrWeekShifts {
  readonly weekStart: string;
  readonly cells: readonly HrCell[];
  readonly summary: HrWeekSummary;
}

export type HrNextWeekState = 'fixed' | 'planned' | 'missing' | 'none';

export interface HrTeamRow {
  readonly employee: HrEmployee;
  readonly today: HrCell | null;
  readonly month: HrTotals;
  readonly absences: readonly { readonly type: HrEntryType; readonly days: number }[];
  readonly vacation: HrVacationBalance;
  readonly makeupOwed: number;
  readonly nextWeek: HrNextWeekState;
}

export interface HrTeam {
  readonly month: string;
  readonly today: string;
  readonly items: readonly HrTeamRow[];
  readonly untrackedAccounts: number;
}

export interface HrTeamQuery {
  readonly officeId?: string;
  readonly month?: string;
  readonly includeUntracked?: boolean;
}

export interface HrAccount {
  readonly profileId: string;
  readonly displayName: string | null;
  readonly email: string | null;
  readonly role: string;
  readonly officeCodes: readonly string[];
  readonly employeeId: string | null;
  readonly isTracked: boolean;
}

export interface HrLeaveYear {
  readonly year: number;
  readonly days: number;
  readonly isSet: boolean;
  readonly balance: HrVacationBalance;
}

export interface HrEmployeeDetail {
  readonly employee: HrEmployee;
  readonly office: HrOffice;
  readonly today: string;
  readonly patterns: readonly HrPattern[];
  readonly leave: readonly HrLeaveYear[];
  readonly makeupOwed: number;
}

export interface CreateHrEmployeeRequest {
  readonly profileId: string;
  readonly officeId: string;
  readonly position?: string | null;
  readonly startedOn: string;
  readonly pattern: HrPatternRequest;
  readonly vacationDays?: number | null;
}

export interface UpdateHrEmployeeRequest {
  readonly officeId?: string;
  readonly position?: string | null;
  readonly startedOn?: string;
  readonly endedOn?: string | null;
  readonly tracked?: boolean;
}

export interface HrSettingsRequest {
  readonly defaultVacationDays: number;
  readonly hours: readonly HrOfficeHours[];
}

export type HrReportPeriod = 'month' | 'year';

export interface HrReportPerson {
  readonly employeeId: string;
  readonly displayName: string | null;
  readonly position: string | null;
  readonly isTracked: boolean;
}

export interface HrReportRow {
  readonly person: HrReportPerson;
  readonly totals: HrTotals;
  readonly makeupOwed: number;
  readonly vacationLeft: number;
  readonly vacationOver: number;
}

export interface HrReportYearRow {
  readonly person: HrReportPerson;
  readonly months: readonly {
    readonly month: string;
    readonly plannedDays: number;
    readonly absenceDays: number;
    readonly isFuture: boolean;
  }[];
  readonly totals: HrTotals;
  readonly vacation: HrVacationBalance;
}

export interface HrReport {
  readonly office: HrOffice;
  readonly period: HrReportPeriod;
  readonly month?: string;
  readonly year: number;
  readonly today: string;
  readonly rows?: readonly HrReportRow[];
  readonly yearRows?: readonly HrReportYearRow[];
}

export interface HrReportQuery {
  readonly officeId: string;
  readonly period: HrReportPeriod;
  readonly month?: string;
  readonly year?: number;
}
