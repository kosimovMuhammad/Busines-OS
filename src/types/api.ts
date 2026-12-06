import type {
  BillingCycle,
  CommChannel,
  ConditionLogicOperator,
  ConditionOperator,
  ContractStatus,
  DealStage,
  InvoiceStatus,
  MeetingStatus,
  NotificationChannel,
  NotificationType,
  OnboardingRole,
  PaymentMethod,
  Plan,
  ProductUnit,
  PurchaseOrderStatus,
  SubscriptionStatus,
  TaskPriority,
  TaskStatus,
  TemplateType,
  UserRole,
  UserStatus,
  WorkflowActionType,
  WorkflowTriggerType,
} from "./enums";

export type Paginated<T> = {
  data: T[];
  page: number;
  limit: number;
  total: number;
};

// ---- Auth ----

export type RegisterRequest = {
  companyName: string;
  name: string;
  email: string;
  password: string;
  phone: string;
  /** Optional onboarding survey answer; the registrant is always the company Owner. */
  role?: OnboardingRole;
};

export type LoginRequest = {
  email: string;
  password: string;
};

export type AuthResponse = {
  accessToken: string;
  user: User;
};

export type RegistrationPendingResponse = {
  email: string;
  requiresVerification: true;
};

export type VerifyEmailRequest = {
  email: string;
  code: string;
};

export type ResendVerificationRequest = {
  email: string;
};

export type LoginWithCodeRequest = {
  email: string;
  code: string;
};

export type ResendInviteCodeRequest = {
  email: string;
};

export type ForgotPasswordRequest = {
  email: string;
};

export type ResetPasswordRequest = {
  email: string;
  code: string;
  newPassword: string;
};

export type DeleteCompanyRequest = {
  currentPassword: string;
  companyName: string;
};

export type SetPasswordRequest = {
  newPassword: string;
};

export type ChangePasswordRequest = {
  currentPassword: string;
  newPassword: string;
};

// ---- Users ----

export type User = {
  id: string;
  companyId: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
  coverUrl: string | null;
  status: UserStatus;
  hasPassword: boolean;
  isPlatformAdmin: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** false = invited user who still has to fill in their profile (/welcome). Missing = treat as done. */
  profileCompleted?: boolean;
  branchId?: string | null;
  phone?: string | null;
  /** yyyy-MM-dd */
  birthDate?: string | null;
  address?: string | null;
};

/** The inviter sets email, role and branch; the invited person fills in the rest on /welcome. */
export type InviteUserRequest = {
  name?: string;
  email: string;
  role?: UserRole;
  rbacRoleId?: string;
  branchId?: string;
};

export type CompleteProfileRequest = {
  name: string;
  phone: string;
  /** yyyy-MM-dd */
  birthDate: string;
  address: string;
  password: string;
};

export type UpdateUserRequest = {
  name?: string;
  avatarUrl?: string;
  status?: UserStatus;
};

export type UpdateRoleRequest = { role: UserRole; rbacRoleId?: string | null };

// ---- Profile media & email change ----

export type ProfileMediaTarget = "Avatar" | "Cover";

export type PresignProfileMediaRequest = {
  filename: string;
  mimeType: string;
  target: ProfileMediaTarget;
};

export type PresignProfileMediaResponse = {
  uploadUrl: string;
  s3Key: string;
};

export type ConfirmProfileMediaRequest = {
  s3Key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  target: ProfileMediaTarget;
};

export type DeleteProfileMediaRequest = {
  target: ProfileMediaTarget;
};

export type RequestEmailChangeRequest = {
  newEmail: string;
};

export type ConfirmEmailChangeRequest = {
  code: string;
};

// ---- RBAC: Roles & Permissions ----

export type Permission = {
  id: string;
  key: string;
  module: string;
  description: string;
};

export type RbacRole = {
  id: string;
  name: string;
  description: string | null;
  isSystemRole: boolean;
  permissions: Permission[];
  createdAt: string;
  updatedAt: string;
};

export type CreateRoleRequest = {
  name: string;
  description?: string;
  permissionIds?: string[];
};

export type UpdateRoleDetailsRequest = {
  name?: string;
  description?: string;
};

export type AttachPermissionRequest = { permissionId: string };

export type CreatePermissionRequest = {
  key: string;
  module: string;
  description?: string;
};

export type UpdatePermissionRequest = { description?: string };

// ---- Departments ----

export type Department = {
  id: string;
  name: string;
  description: string | null;
  parentDepartmentId: string | null;
  managerId: string | null;
  managerName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DepartmentTreeNode = {
  id: string;
  name: string;
  description: string | null;
  managerId: string | null;
  managerName: string | null;
  createdAt: string;
  updatedAt: string;
  children: DepartmentTreeNode[];
};

export type CreateDepartmentRequest = {
  name: string;
  description?: string;
  parentDepartmentId?: string;
  managerId?: string;
};

export type UpdateDepartmentRequest = Partial<CreateDepartmentRequest>;

// ---- Teams ----

export type Team = {
  id: string;
  departmentId: string | null;
  name: string;
  description: string | null;
  teamLeadId: string | null;
  teamLeadName: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TeamMember = {
  userId: string;
  userName: string;
  joinedAt: string;
};

export type CreateTeamRequest = {
  name: string;
  departmentId?: string;
  description?: string;
  teamLeadId?: string;
};

export type UpdateTeamRequest = Partial<CreateTeamRequest>;

export type AddTeamMemberRequest = { userId: string };

// ---- Branches ----

export type Branch = {
  id: string;
  name: string;
  address: string | null;
  city: string | null;
  country: string | null;
  timezone: string | null;
  isHeadquarters: boolean;
  createdAt: string;
  updatedAt: string;
  /** Monthly revenue plan for the dashboard; null = no plan. */
  monthlyRevenueTarget?: number | null;
};

export type CreateBranchRequest = {
  name: string;
  address?: string;
  city?: string;
  country?: string;
  timezone?: string;
  isHeadquarters?: boolean;
  /** 0 removes the plan. */
  monthlyRevenueTarget?: number;
};

export type UpdateBranchRequest = Partial<CreateBranchRequest>;

// ---- Org Chart ----

export type OrgChartPerson = {
  id: string;
  name: string;
  avatarUrl: string | null;
  managerId?: string | null;
};

export type OrgChartDepartmentNode = {
  id: string;
  name: string;
  managerId: string | null;
  managerName: string | null;
  employees: OrgChartPerson[];
  children: OrgChartDepartmentNode[];
};

export type OrgChart = {
  departments: OrgChartDepartmentNode[];
  unassignedEmployees: OrgChartPerson[];
};

export type OrgChartForUser = {
  user: { id: string; name: string; avatarUrl: string | null };
  managementChain: OrgChartPerson[];
  directReports: OrgChartPerson[];
};

// ---- User permission overrides ----

export type UserPermissionOverrideItem = {
  permissionId: string;
  allow: boolean;
};

export type UserPermissions = {
  userId: string;
  roleId: string;
  roleName: string;
  permissionKeys: string[];
  overrides: UserPermissionOverrideItem[];
};

export type UpdateUserPermissionsRequest = {
  overrides: UserPermissionOverrideItem[];
};

// ---- Contracts ----

export type Contract = {
  id: string;
  title: string;
  counterpartyName: string | null;
  contactId: string | null;
  contactName: string | null;
  dealId: string | null;
  dealTitle: string | null;
  content: string | null;
  status: ContractStatus;
  effectiveDate: string | null;
  expiryDate: string | null;
  templateId: string | null;
  signedAt: string | null;
  signedByUserId: string | null;
  signedByUserName: string | null;
  signedIpAddress: string | null;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
};

export type ContractsQueryArgs = {
  status?: ContractStatus;
  contactId?: string;
  dealId?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
};

export type CreateContractRequest = {
  title: string;
  counterpartyName?: string;
  contactId?: string;
  dealId?: string;
  content?: string;
  templateId?: string;
  effectiveDate?: string;
  expiryDate?: string;
};

export type UpdateContractRequest = Partial<Omit<CreateContractRequest, "templateId">> & {
  status?: ContractStatus;
};

// ---- Templates ----

export type Template = {
  id: string;
  name: string;
  type: TemplateType;
  content: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateTemplateRequest = {
  name: string;
  type: TemplateType;
  content?: string;
  isActive?: boolean;
};

export type UpdateTemplateRequest = Partial<CreateTemplateRequest>;

// ---- Search ----

export type SearchResultType =
  | "contacts"
  | "deals"
  | "tasks"
  | "users"
  | "files"
  | "emails"
  | "messages";

export type SearchResultItem = {
  id: string;
  type: SearchResultType;
  title: string;
  subtitle: string | null;
  link: string;
  score: number;
};

export type SearchGroup = {
  type: SearchResultType;
  items: SearchResultItem[];
  total: number;
  page: number;
  limit: number;
  allowed: boolean;
};

export type GlobalSearchResponse = {
  query: string;
  groups: SearchGroup[];
};

export type GlobalSearchArgs = {
  q: string;
  types?: SearchResultType[];
  page?: number;
  limit?: number;
};

// ---- Reports ----

export type ReportDateRangeArgs = { from?: string; to?: string };

export type SalesReport = {
  totalDeals: number;
  wonCount: number;
  wonValue: number;
  lostCount: number;
  lostValue: number;
  openCount: number;
  openValue: number;
  winRatePercent: number | null;
  averageDealValue: number;
  byStage: { stage: string; count: number; value: number }[];
};

export type RevenueReportArgs = ReportDateRangeArgs & { groupBy?: "day" | "week" | "month" };

export type RevenueReport = {
  totalRevenue: number;
  forecastedRevenue: number;
  byPeriod: { periodLabel: string; revenue: number }[];
  byStage: { stage: string; value: number; count: number }[];
  previousPeriodRevenue: number;
  percentChange: number | null;
};

export type TasksReport = {
  totalTasks: number;
  completedCount: number;
  overdueCount: number;
  completionRatePercent: number | null;
  byStatus: { status: string; count: number }[];
  byPriority: { priority: string; count: number }[];
};

export type CustomersReport = {
  totalContacts: number;
  newContactsInRange: number;
  topCustomers: {
    contactId: string;
    contactName: string;
    wonRevenue: number;
    wonDealsCount: number;
  }[];
};

export type EmployeePerformanceArgs = ReportDateRangeArgs & { userId?: string };

export type EmployeePerformanceEntry = {
  userId: string;
  userName: string;
  dealsWonCount: number;
  dealsWonValue: number;
  dealsLostCount: number;
  dealsLostValue: number;
  tasksCompleted: number;
  tasksOverdue: number;
  avgDealCycleDays: number | null;
  activityCount: number;
};

// Field/groupBy/metric names are validated server-side against a strict
// per-entity whitelist (discovered live via the 422 error messages, since
// the schema doesn't document it): Deals -> groupBy day/week/month/Stage/
// OwnerId, metrics count + sum:value/avg:value; Contacts -> groupBy day/
// week/month/OwnerId, metrics count only; Tasks -> groupBy day/week/month/
// Status/Priority/AssignedTo, metrics count only.
export type ReportEntityType = "Deals" | "Contacts" | "Tasks";

export type ReportFilter = { field: string; operator: string; value: string };

export type SavedReport = {
  id: string;
  name: string;
  entityType: string;
  filters: ReportFilter[] | null;
  groupBy: string | null;
  metrics: string[] | null;
  createdBy: string;
  createdAt: string;
};

export type CreateReportRequest = {
  name: string;
  entityType: ReportEntityType;
  filters?: ReportFilter[];
  groupBy?: string;
  metrics?: string[];
};

export type ReportRunResult = {
  rows: { groupKey: string; metrics: Record<string, number> }[];
};

// ---- Workflows ----

export type WorkflowSummary = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkflowTrigger = {
  id: string;
  type: WorkflowTriggerType;
  configJson: string | null;
  cronExpression: string | null;
  nextRunAtUtc: string | null;
};

export type WorkflowCondition = {
  id: string;
  field: string;
  operator: ConditionOperator;
  value: string;
};

export type WorkflowConditionGroup = {
  id: string;
  logicOperator: ConditionLogicOperator;
  conditions: WorkflowCondition[];
  // The API supports arbitrarily nested childGroups, but the builder UI
  // only edits a single flat group for now (see workflow-form-sheet.tsx) -
  // kept here so reading back a workflow created elsewhere doesn't lose data.
  childGroups: WorkflowConditionGroup[];
};

export type WorkflowAction = {
  id: string;
  type: WorkflowActionType;
  configJson: string | null;
  orderIndex: number;
};

export type Workflow = WorkflowSummary & {
  trigger: WorkflowTrigger;
  conditionGroups: WorkflowConditionGroup[];
  actions: WorkflowAction[];
};

/** A workflow that runs when a deal enters stageId (the deals board "robots"). */
export type StageRobot = {
  id: string;
  stageId: string;
  name: string;
  isActive: boolean;
  actions: WorkflowAction[];
  createdAt: string;
  runsLast30Days: number;
  lastRunAt: string | null;
  lastRunStatus: WorkflowExecutionStatus | null;
};

export type CreateWorkflowTriggerRequest = {
  type: WorkflowTriggerType;
  configJson?: string;
  cronExpression?: string;
};

export type CreateConditionRequest = {
  field: string;
  operator: ConditionOperator;
  value: string;
};

export type CreateConditionGroupRequest = {
  logicOperator: ConditionLogicOperator;
  conditions?: CreateConditionRequest[];
  childGroups?: CreateConditionGroupRequest[];
};

export type CreateWorkflowActionRequest = {
  type: WorkflowActionType;
  configJson?: string;
  orderIndex: number;
};

export type CreateWorkflowRequest = {
  name: string;
  description?: string;
  isActive?: boolean;
  trigger: CreateWorkflowTriggerRequest;
  conditionGroups?: CreateConditionGroupRequest[];
  actions?: CreateWorkflowActionRequest[];
};

export type UpdateWorkflowRequest = Partial<CreateWorkflowRequest>;

/** status/days narrow the run history ("errors in the last 7 days"). */
export type WorkflowExecutionsArgs = {
  id: string;
  page?: number;
  limit?: number;
  status?: WorkflowExecutionStatus;
  days?: number;
};

// Inferred from domain convention and the confirmed {data,page,limit,total}
// pagination envelope - no workflow ever produced a real execution in this
// environment (the automation engine doesn't appear to be wired up yet),
// so the exact field set here is a best-effort guess, not verified live.
export type WorkflowExecutionStatus = "Success" | "PartialFailure" | "Failed" | "Skipped";

/** error: the first failed step's message (or why the run was skipped); entityType/entityId: the record that started it. */
export type WorkflowExecution = {
  id: string;
  workflowId: string;
  triggeredBy: "System" | "User" | "Schedule";
  status: WorkflowExecutionStatus;
  startedAt: string;
  completedAt: string | null;
  error?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  stepCount?: number;
};

// GET /workflows/overview: headline numbers + every workflow with its run stats.
export type WorkflowOverviewStats = {
  active: number;
  total: number;
  runs7d: number;
  runsPrev7d: number;
  successRate: number | null;
  errors7d: number;
  workflowsWithErrors: number;
};

export type WorkflowOverviewItem = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  createdBy: string;
  createdByName: string | null;
  createdAt: string;
  updatedAt: string;
  triggerType: WorkflowTriggerType | null;
  entityType: string | null;
  cronExpression: string | null;
  nextRunAtUtc: string | null;
  conditionCount: number;
  actionTypes: WorkflowActionType[];
  runCount: number;
  runs7d: number;
  failed7d: number;
  lastRunAt: string | null;
  lastStatus: WorkflowExecutionStatus | null;
};

export type WorkflowOverview = { stats: WorkflowOverviewStats; items: WorkflowOverviewItem[] };

/** POST /workflows/{id}/test - a dry run, nothing is sent. problem: no_contact | needs_record | missing_user | missing_field. */
export type WorkflowTestResult = {
  entityType: string | null;
  recordId: string | null;
  recordLabel: string | null;
  conditionsPassed: boolean;
  actions: { type: WorkflowActionType; summary: string | null; problem: string | null }[];
};

// ---- Webhooks ----

export type Webhook = {
  id: string;
  url: string;
  subscribedEvents: string[];
  isActive: boolean;
  hasSecret: boolean;
  createdAt: string;
  updatedAt: string;
};

// POST /webhooks is the only response that ever includes the raw secret -
// it is shown once and never retrievable again afterwards (same pattern
// as API keys, see apiKeys.api.ts).
export type CreatedWebhook = Webhook & { secret: string };

export type CreateWebhookRequest = {
  url: string;
  subscribedEvents?: string[];
  isActive?: boolean;
};

export type UpdateWebhookRequest = Partial<CreateWebhookRequest>;

export type WebhookLogsArgs = {
  webhookId?: string;
  success?: boolean;
  page?: number;
  limit?: number;
};

// Inferred (see WorkflowExecution comment above - logs were always empty
// in this environment since no webhook ever fired).
export type WebhookLog = {
  id: string;
  webhookId: string;
  event: string;
  success: boolean;
  statusCode: number | null;
  responseBody: string | null;
  createdAt: string;
};

// ---- Company ----

export type Company = {
  id: string;
  name: string;
  industry: string | null;
  plan: Plan;
  timezone: string;
  createdAt: string;
  updatedAt: string;
};

export type UpdateCompanyRequest = {
  name?: string;
  industry?: string;
  timezone?: string;
};

// GET/PATCH /settings/company (separate from /company): name, locale, currency and automation flags.
export type CompanySettings = {
  name: string;
  timezone: string;
  locale: string;
  currency: string;
  // Open a Lead deal (round-robin to Sales) for every contact created by a first inbound message.
  autoCreateLeadDeals: boolean;
};

export type UpdateCompanySettingsRequest = Partial<Omit<CompanySettings, "name" | "timezone">> & {
  name?: string;
  timezone?: string;
};

export type PlanInfo = { plan: Plan };

export type UpdatePlanRequest = { plan: Plan };

// ---- Contacts ----

export type Contact = {
  id: string;
  companyId: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  position: string | null;
  companyName: string | null;
  /** the client company this person belongs to (B2B) */
  clientCompanyId?: string | null;
  notes: string | null;
  ownerId: string | null;
  ownerName?: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  isArchived?: boolean;
  branchId?: string | null;
  branchName?: string | null;
  rowVersion?: string;
};

export type ContactDealSummary = {
  id: string;
  title: string;
  stage: string;
  value: number;
  currency: string;
};

export type ContactTaskSummary = {
  id: string;
  title: string;
  status: string;
  dueDate: string | null;
};

export type ContactCommunicationSummary = {
  id: string;
  channel: string;
  direction: string;
  content: string;
  status: string;
  timestamp: string;
  aiSummary: string | null;
};

export type ContactDetail = Contact & {
  deals: ContactDealSummary[];
  tasks: ContactTaskSummary[];
  communications: ContactCommunicationSummary[];
};

export type CreateContactRequest = {
  firstName: string;
  lastName?: string;
  email?: string;
  phone?: string;
  position?: string;
  companyName?: string;
  notes?: string;
  ownerId?: string;
  tags?: string[];
  branchId?: string;
};

// Result of the bulk-update / bulk-delete endpoints: per-record outcome. error "record_modified" = the record
// changed after the client loaded it (stale rowVersion) and was not written.
export type BulkOperationResult = {
  successCount: number;
  failureCount: number;
  results: { id: string; success: boolean; error: string | null }[];
};

export type UpdateContactRequest = Partial<CreateContactRequest> & { rowVersion?: string };

// ---- Deals ----

export type Deal = {
  id: string;
  companyId: string;
  contactId: string;
  title: string;
  value: number;
  currency: string;
  stage: DealStage;
  probability: number | null;
  expectedCloseDate: string | null;
  ownerId: string | null;
  createdAt: string;
  updatedAt: string;
  // Pipelines. `stage` above is the legacy six-value enum kept for reports;
  // render with stageName/stageColor.
  pipelineId?: string | null;
  stageId?: string | null;
  stageName?: string | null;
  stageType?: PipelineStageType | null;
  stageColor?: string | null;
  lostReason?: string | null;
  // Opaque optimistic-concurrency token; send it back on update/move (409 record_modified if stale).
  rowVersion?: string;
  /** earliest open task of the deal (list and detail only) */
  nextStep?: NextStep | null;
  nextStepState?: NextStepState | null;
};

// ---- Client companies (B2B buyers; GET /client-companies) ----

export type ClientCompany = {
  id: string;
  name: string;
  taxId: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  industry: string | null;
  notes: string | null;
  ownerId: string | null;
  ownerName: string | null;
  contactCount: number;
  openDeals: number;
  openDealsValue: number;
  wonValue: number;
  /** unpaid invoices of its people */
  debt: number;
  /** the part of the debt past its due date */
  overdue: number;
  isArchived: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ClientCompanyDetail = {
  company: ClientCompany;
  contacts: { id: string; firstName: string; lastName: string | null; position: string | null; phone: string | null; email: string | null }[];
  deals: { id: string; title: string; stageName: string | null; stageType: string | null; value: number; currency: string; contactId: string }[];
  invoices: { id: string; invoiceNumber: string; status: string; amount: number; paid: number; currency: string; dueDate: string; contactId: string }[];
};

export type ClientCompanyInput = {
  name: string;
  taxId?: string;
  phone?: string;
  email?: string;
  address?: string;
  industry?: string;
  notes?: string;
  ownerId?: string;
};

export type ImportClientCompaniesResult = { created: number; linked: number };

export type NextStep = { taskId: string; title: string; dueDate: string | null };
/** none: open deal without a task; overdue / today / planned: by the task due date; closed: won or lost */
export type NextStepState = "none" | "overdue" | "today" | "planned" | "closed";

export type PipelineStageType = "Open" | "Won" | "Lost";

export type PipelineStage = {
  id: string;
  pipelineId: string;
  name: string;
  order: number;
  defaultProbability: number;
  color: string;
  type: PipelineStageType;
  dealCount: number;
};

export type Pipeline = {
  id: string;
  name: string;
  isDefault: boolean;
  order: number;
  stages: PipelineStage[];
};

export type DealStageHistoryEntry = {
  id: string;
  dealId: string;
  fromStageId: string | null;
  fromStageName: string | null;
  toStageId: string;
  toStageName: string;
  changedById: string | null;
  changedByName: string | null;
  lostReason: string | null;
  changedAt: string;
};

export type CreateDealRequest = {
  contactId: string;
  title: string;
  value?: number;
  currency?: string;
  stage?: DealStage;
  pipelineId?: string;
  stageId?: string;
  probability?: number;
  expectedCloseDate?: string;
  ownerId?: string;
};

// PATCH /deals/:id rejects `stage` (422 "property stage should not exist") -
// stage changes only go through PATCH /deals/:id/stage (see updateDealStage).
export type UpdateDealRequest = Partial<
  Omit<CreateDealRequest, "contactId" | "stage" | "pipelineId" | "stageId">
> & {
  contactId?: string;
  rowVersion?: string;
};

// ---- Tasks & Time Tracking ----

export type TaskAssignee = {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
};

export type Task = {
  id: string;
  companyId: string;
  title: string;
  description: string | null;
  priority: TaskPriority;
  status: TaskStatus;
  assignedTo: string | null;
  dueDate: string | null;
  dealId: string | null;
  contactId: string | null;
  createdAt: string;
  updatedAt: string;
  assignee: TaskAssignee | null;
  assigneeName?: string | null;
  dealTitle?: string | null;
  contactName?: string | null;
  isArchived?: boolean;
};

/** GET /contacts/{id}/timeline: activity-log changes and messages merged, newest first. */
export type TimelineEvent = {
  source: "ActivityLog" | "Communication";
  entityType: string;
  entityId: string;
  /** "Created" / "Updated" … for changes; "Whatsapp Inbound" … for messages */
  action: string;
  description: string | null;
  userId: string | null;
  userName: string | null;
  timestamp: string;
};

export type TaskTimelineEvent = {
  source: string;
  entityType: string;
  entityId: string;
  action: string;
  description: string | null;
  userId: string | null;
  userName: string | null;
  timestamp: string;
};

export type BulkTaskResult = {
  successCount: number;
  failureCount: number;
  results: { id: string; success: boolean; error: string | null }[];
};

export type TaskImportResult = {
  importedCount: number;
  skippedCount: number;
  errors: unknown[];
};

export type CreateTaskRequest = {
  title: string;
  description?: string;
  priority?: TaskPriority;
  status?: TaskStatus;
  assignedTo?: string;
  dueDate?: string;
  dealId?: string;
  contactId?: string;
};

export type UpdateTaskRequest = Partial<Omit<CreateTaskRequest, "status">>;

export type TimeEntry = {
  id: string;
  taskId: string;
  taskTitle: string;
  userId: string;
  userName: string;
  note: string | null;
  startedAt: string;
  stoppedAt: string | null;
  durationSec: number | null;
};

export type ActiveTimeEntry = TimeEntry;

// ---- Communications ----

export type Communication = {
  id: string;
  companyId: string;
  // null when the contact was later deleted.
  contactId: string | null;
  contactName?: string | null;
  channel: CommChannel;
  content: string;
  direction: "INBOUND" | "OUTBOUND";
  attachments: string[] | null;
  providerMessageId: string | null;
  status: string;
  aiSummary: string | null;
  timestamp: string;
};

export type CreateNoteRequest = {
  contactId: string;
  content: string;
  direction?: "INBOUND" | "OUTBOUND";
};

// ---- WhatsApp ----

export type WhatsappAccount = {
  id: string;
  companyId: string;
  phoneNumberId: string;
  wabaId: string;
  verifiedName: string | null;
  displayPhoneNumber: string | null;
  isActive: boolean;
  isOnBizApp: boolean;
  connectionStatus: "Active" | "NeedsAttention";
  historySyncStatus: string;
  onboardedAt: string | null;
  tokenExpiresAt: string | null;
  createdAt: string;
};

export type WhatsappSignupConfig = {
  appId: string;
  configurationId: string;
  graphVersion: string;
  signupVersion: string;
  state: string;
};

export type WhatsappSignupSession = {
  event?: string;
  phoneNumberId?: string;
  wabaId?: string;
  messagingAccountIds?: string[];
  businessId?: string;
  isOnBizApp?: boolean;
};

export type CompleteWhatsappSignupRequest = {
  code: string;
  state: string;
  session?: WhatsappSignupSession;
};

export type WhatsappClientEventRequest = {
  event: "CANCEL" | "ERROR";
  currentStep?: string;
  errorCode?: string;
  errorMessage?: string;
  sessionId?: string;
};

export type WhatsappConnectResult = {
  account: WhatsappAccount;
  issues: string[];
};

export type SendWhatsappRequest = {
  contactId: string;
  message: string;
};

export type SendPlatformWhatsAppTextRequest = {
  to: string;
  message: string;
};

export type SendPlatformWhatsAppTemplateRequest = {
  to: string;
  templateName: string;
  languageCode: string;
};

export type WhatsAppSendResult = {
  success: boolean;
  messageId: string | null;
};

// ---- Telegram ----

export type TelegramAccount = {
  id: string;
  botUsername: string;
  isActive: boolean;
  createdAt: string;
};

export type TelegramChatLink = {
  id: string;
  chatId: string;
  telegramUsername: string | null;
  telegramFirstName: string | null;
  telegramLastName: string | null;
  phoneNumber: string | null;
  linkMethod: "AutoMatchedByPhone" | "AutoCreated" | "ManuallyLinked" | "Unlinked";
  contactId: string | null;
  linkedAt: string | null;
  createdAt: string;
};

export type ConnectTelegramAccountRequest = {
  botToken: string;
};

export type SendTelegramRequest = {
  contactId: string;
  message: string;
};

export type LinkTelegramChatToContactRequest = {
  contactId: string;
};

// ---- Instagram ----

export type InstagramAccount = {
  id: string;
  instagramBusinessAccountId: string;
  username: string;
  name?: string | null;
  isActive: boolean;
  tokenExpiresAt?: string | null;
  createdAt: string;
};

export type InstagramConnectResponse = { url: string };

export type SendInstagramRequest = {
  contactId: string;
  message: string;
};

export type InstagramConversationLink = {
  id: string;
  instagramUsername: string | null;
  contactId: string | null;
  linkedAt: string | null;
  createdAt: string;
};

export type LinkInstagramConversationToContactRequest = {
  contactId: string;
};

// ---- Email ----

export type SendEmailRequest = {
  contactId: string;
  subject: string;
  body: string;
};

export type EmailConnectResponse = { url: string };

// ---- Company Integrations ----

/** needsReconnect: stored, but the provider no longer accepts it (show "Reconnect", not "Active"). */
export type IntegrationStatus = { connected: boolean; comingSoon?: boolean; needsReconnect?: boolean };

export type CompanyIntegrations = {
  whatsapp: IntegrationStatus;
  gmail: IntegrationStatus;
  outlook: IntegrationStatus;
  telegram: IntegrationStatus;
  stripe: IntegrationStatus;
  paypal: IntegrationStatus;
};

// ---- AI ----

export type AiQueryRequest = { question: string };
export type AiDraftEmailRequest = { contactId: string; context?: string };
export type QuotationItem = { description: string; quantity: number; unitPrice: number };
export type AiGenerateQuotationRequest = { dealId: string; items: QuotationItem[] };

export type SummarizeRequest = { communicationId: string };

// Verified live once GEMINI_API_KEY was provisioned: /ai/query,
// /ai/draft-email and /ai/generate-quotation all return {queued:true, id}
// from their POST. /ai/summarize is the one exception - it echoes back
// {queued:true, communicationId} instead of an `id` (see
// AiSummarizeQueued below), since its result is looked up by
// communicationId, not a separate job id.
export type AiJobQueued = { queued: true; id: string };

export type AiSummarizeQueued = { queued: true; communicationId: string };

// Every AI "result" endpoint follows the same real, verified envelope:
// 200 = done (shape below, per endpoint), 404 = not ready yet (poll again),
// 422 = failed (standard Nest error body, e.g. verified real
// "AWS S3 not configured" for quotations, or "couldn't understand the
// question" for an unclassifiable query) - there is no embedded
// PENDING/FAILED status field in a 200 body as TZ's generic description
// might suggest.
export type AiSummaryRecord = {
  id: string;
  communicationId: string;
  summary: string;
  sentiment: "POSITIVE" | "NEUTRAL" | "NEGATIVE";
  actionItems: {
    tasks: string[];
    dealStage: string | null;
    importantDates: string[];
  };
  nextFollowUp: string | null;
  generatedAt: string;
};

// GET /ai/query/result/{id}: 200 = done, 404 = still working, 422 = failed. resultRowsJson holds an
// AiDataAnswer (camelCase JSON) computed from the database; answer is the model's 1-2 sentence comment.
export type AiQueryResult = {
  id: string;
  question: string;
  intent: string | null;
  resultType: string;
  status: "Pending" | "Completed" | "Failed";
  resultRowsJson: string | null;
  answer: string | null;
  errorMessage: string | null;
};

export type AiDataPoint = { label: string; value: number };

/** unit: "money" | "count" | ... ; series drives the chart, columns/rows the table. */
export type AiDataAnswer = {
  report: string;
  metric: string;
  period: string | null;
  grouping: string | null;
  headline: number | null;
  headlineLabel: string | null;
  unit: string;
  series: AiDataPoint[];
  columns: string[];
  rows: string[][];
};

export type AiQueryHistoryItem = { id: string; question: string; status: string; createdAt: string };

export type AiAssistantConversationSummary = { id: string; title: string; updatedAt: string };

export type AiConversationSummary = {
  conversationId: string;
  contactId: string | null;
  contactName: string;
  channel: string;
  messageCount: number;
  summary: string;
  sentiment: "Positive" | "Neutral" | "Negative";
  tasks: string[];
  followUpDate: string | null;
};

export type AiDraftEmailResult = {
  id: string;
  companyId: string;
  contactId: string;
  context: string | null;
  status: "COMPLETED";
  subject: string;
  body: string;
  errorMessage: string | null;
  createdAt: string;
  completedAt: string;
};

// Verified live 2026-08-10 (uploads are now configured, unlike the earlier
// "AWS S3 not configured" 422 this was originally inferred against) - the
// real shape has neither `subtotal`/`total` nor a nested `file`, just a
// flat `totalAmount` + `downloadUrl`. See docs/BACKEND_ISSUES.md.
export type AiQuotationResult = {
  id: string;
  dealId: string;
  itemsJson: string;
  totalAmount: number;
  status: "Pending" | "Completed" | "Failed";
  downloadUrl: string | null;
  errorMessage: string | null;
};

/** period: week | month | quarter | year (rolling from today) or yyyy-MM. */
export type AiForecastRequest = { period?: string };

export type AiForecastPoint = { label: string; amount: number };

// Response shape inferred from the feature spec, not yet observed as a live
// 200 (swagger has no response schema for /ai/forecast - request body only).
// Revisit once live-tested; see docs/BACKEND_ISSUES.md if the shape drifts.
export type AiForecastPayment = {
  contactId: string;
  contactName: string;
  amount: number;
};

export type AiForecastResult = {
  estimatedAmount: number;
  currency: string;
  confidencePercent: number;
  period: string;
  topExpectedPayments: AiForecastPayment[];
  /** Money received in the previous periods, oldest first. */
  history?: AiForecastPoint[] | null;
  low?: number | null;
  high?: number | null;
  /** Forecast vs the last finished period; null when that period had no revenue. */
  changePercent?: number | null;
  periodKind?: string | null;
};

export type AiAssistantMessageRequest = { conversationId?: string; message: string };

// Verified live 2026-08-10 against POST /ai/assistant/message: it does NOT
// return the conversation/messages, just three ids - the assistant's reply
// is generated in the background and only shows up via a subsequent GET
// /ai/assistant/conversations/{conversationId} poll.
export type AiAssistantMessageResponse = {
  conversationId: string;
  userMessageId: string;
  assistantMessageId: string;
};

// Verified live 2026-08-10 against GET /ai/assistant/conversations/{id}.
// Note role is PascalCase ("User"/"Assistant"), not lowercase - and each
// message carries its own generation `status`, since the assistant's row
// is created upfront (empty content) and filled in - or marked Failed -
// once generation finishes. In this dev environment (no AI provider
// configured) assistant messages consistently come back
// {content: "", status: "Failed"} - see docs/BACKEND_ISSUES.md.
export type AiAssistantMessage = {
  id: string;
  role: "User" | "Assistant";
  content: string;
  status: "Pending" | "Completed" | "Failed";
  createdAt: string;
};

export type AiAssistantConversation = {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: AiAssistantMessage[];
};

// Verified live 2026-08-10 against GET /company/ai-usage. `endpoint` is a
// short feature slug ("assistant", "forecast", ...), not the URL path.
export type AiUsageBreakdownEntry = {
  endpoint: string;
  requestCount: number;
  tokensUsed: number;
  cost: number;
};

export type AiUsageResponse = {
  periodStart: string;
  periodEnd: string;
  totalRequests: number;
  totalTokensUsed: number;
  estimatedCost: number;
  byEndpoint: AiUsageBreakdownEntry[];
};

// ---- Files ----

export type FileAsset = {
  id: string;
  companyId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  downloadUrl: string;
  contactId: string | null;
  dealId: string | null;
  invoiceId: string | null;
  createdAt: string;
};

export type PresignUploadRequest = {
  filename: string;
  mimeType: string;
  contactId?: string;
  dealId?: string;
  invoiceId?: string;
};

export type PresignUploadResponse = {
  uploadUrl: string;
  s3Key: string;
};

export type ConfirmFileRequest = {
  s3Key: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  contactId?: string;
  dealId?: string;
  invoiceId?: string;
};

// ---- Invoicing ----

export type Invoice = {
  id: string;
  companyId: string;
  dealId: string | null;
  contactId: string;
  invoiceNumber: string;
  /** client's full name, as the list returns it */
  contactName?: string;
  amount: number;
  currency: string;
  status: InvoiceStatus;
  issueDate: string;
  dueDate: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  rowVersion?: string;
};

// GET /invoices/:id (and create/update responses) embed the related
// contact/deal/payments directly - GET /invoices (list) does not.
export type InvoiceDetail = Invoice & {
  contact: Contact;
  deal: Deal | null;
  payments: Payment[];
  /** goods/services rows (older invoices have none: only an amount) */
  items?: LineItem[];
  totals?: LineTotals;
  /** when the goods left the warehouse (POST /invoices/{id}/ship); null = not yet */
  shippedAt?: string | null;
  shippedFromBranchId?: string | null;
  shippedFromBranchName?: string | null;
};

// ---- Goods on a deal / invoice rows (GET|PUT /deals/{id}/products, POST /invoices/from-deal/{dealId}) ----

/** A row as sent: a catalogue product (name/price default to the catalogue) or a free-text service. */
export type LineItemInput = {
  productId?: string | null;
  name?: string | null;
  quantity: number;
  unitPrice?: number | null;
  discountPercent?: number;
  taxPercent?: number;
  unit?: string | null;
};

export type LineItem = {
  id: string;
  productId: string | null;
  name: string;
  sku: string | null;
  quantity: number;
  unit: string | null;
  unitPrice: number;
  discountPercent: number;
  taxPercent: number;
  /** after discount, before tax */
  net: number;
  tax: number;
  total: number;
};

export type LineTotals = { gross: number; discount: number; net: number; tax: number; total: number };

export type DealProducts = { rows: LineItem[]; totals: LineTotals; currency: string };

export type CreateInvoiceFromDealRequest = { dueDate?: string; notes?: string };

export type CreateInvoiceRequest = {
  dealId?: string;
  contactId: string;
  amount: number;
  currency?: string;
  dueDate: string;
  notes?: string;
  items?: LineItemInput[];
};

export type UpdateInvoiceRequest = Partial<Omit<CreateInvoiceRequest, "contactId">> & { rowVersion?: string };

export type UpdateInvoiceStatusRequest = { status: InvoiceStatus };

export type Payment = {
  id: string;
  invoiceId: string;
  amount: number;
  method: PaymentMethod;
  paidAt: string;
  notes: string | null;
  createdAt: string;
};

export type CreatePaymentRequest = {
  amount: number;
  method: PaymentMethod;
  paidAt?: string;
  notes?: string;
};

// ---- Calendar ----

// Verified live: GET /meetings (list), the single-meeting GET, and
// /dashboard/upcoming-meetings all return this same shape - contact/deal
// are always populated (never omitted on the list like Invoicing does),
// and Google Calendar sync metadata is present on every record even when
// never connected (all null/NOT_SYNCED).
export type CalendarSyncStatus = "NOT_SYNCED" | "SYNCED" | "ERROR";

export type Meeting = {
  id: string;
  companyId: string;
  title: string;
  contactId: string | null;
  dealId: string | null;
  organizerId: string;
  attendeeUserIds: string[];
  startAt: string;
  endAt: string;
  location: string | null;
  description: string | null;
  status: MeetingStatus;
  googleEventId: string | null;
  googleCalendarId: string | null;
  syncStatus: CalendarSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  contact: Contact | null;
  deal: Deal | null;
};

export type CreateMeetingRequest = {
  title: string;
  contactId?: string;
  dealId?: string;
  startAt: string;
  endAt: string;
  location?: string;
  description?: string;
  attendeeUserIds?: string[];
};

export type UpdateMeetingRequest = Partial<CreateMeetingRequest>;

export type UpdateMeetingStatusRequest = { status: MeetingStatus };

// GET /calendar/status - `connected: false` verified live; the shape of
// additional fields once connected is inferred from the endpoint's
// "connection status and sync health" description.
export type CalendarConnectionStatus = {
  connected: boolean;
  lastSyncedAt?: string | null;
  syncError?: string | null;
};

export type CalendarConnectResponse = { url: string };

// ---- Analytics / Dashboard ----

// GET /dashboard/home: the whole home dashboard in one response (company currency and time zone).
export type DashboardKpiKey = "revenue" | "received" | "outstanding" | "overdue";
export type DashboardKpi = {
  key: DashboardKpiKey;
  value: number;
  /** vs the previous month; null when there is nothing to compare with */
  changePercent: number | null;
  count: number;
  /** last 8 weeks, oldest first */
  trend: number[];
};
export type DashboardMonth = { period: string; revenue: number; paid: number };
export type DashboardFunnelDeal = { id: string; title: string; client: string | null; value: number };
export type DashboardFunnelStage = { stage: string; value: number; count: number; topDeals: DashboardFunnelDeal[] };
export type DashboardBranch = { id: string; name: string; revenue: number; target: number | null; percent: number | null };
export type DashboardMeeting = {
  id: string;
  title: string;
  startAt: string;
  endAt: string;
  client: string | null;
  contactName: string | null;
  ownerName: string | null;
  location: string | null;
  description: string | null;
  dealId: string | null;
  branchName: string | null;
  status: string;
};
export type DashboardMyTask = { id: string; title: string; dueDate: string | null; priority: string; overdue: boolean };
export type DashboardOverdueInvoice = {
  id: string;
  number: string;
  client: string;
  amount: number;
  daysOverdue: number;
  lastRemindedAt: string | null;
};
export type DashboardActivityKind = "payment" | "deal" | "task" | "message" | "contract";
export type DashboardActivity = {
  kind: DashboardActivityKind;
  group: "money" | "deals" | "team";
  title: string;
  subtitle: string | null;
  amount: number | null;
  channel: string | null;
  entityId: string;
  at: string;
};
export type DashboardHome = {
  currency: string;
  timeZone: string;
  greeting: { meetingsToday: number; overdueInvoices: number; forecast: number };
  kpis: DashboardKpi[];
  revenue: { total: number; changePercent: number | null; months: DashboardMonth[] };
  forecast: {
    amount: number;
    growthPercent: number | null;
    confidencePercent: number;
    dealsCount: number;
    finalStageDeals: number;
    repeatClients: number;
    topClient: string | null;
  };
  funnel: { openValue: number; conversionPercent: number; stages: DashboardFunnelStage[] };
  branches: DashboardBranch[];
  meetings: DashboardMeeting[];
  tasks: {
    total: number;
    byStatus: Record<string, number>;
    byPriority: Record<string, number>;
    overdue: number;
    myToday: DashboardMyTask[];
  };
  finance: { paid: number; outstanding: number; overdue: number; overdueInvoices: DashboardOverdueInvoice[] };
  activity: DashboardActivity[];
  footer: { contacts: number; openTasks: number; timeTodaySec: number };
};
export type InvoiceRemindResult = { channel: "email" | "whatsapp"; remindedAt: string };

export type DashboardOverview = {
  contactsCount: number;
  openTasksCount: number;
  dealsByStage: Partial<Record<DealStage, number>>;
  todayTimeTrackedSec: number;
};

export type SalesAnalytics = {
  pipelineByStage: Partial<Record<DealStage, number>>;
  winRate: number;
};

export type MonthlyValue = { period: string; revenue: number };

export type RevenueAnalytics = {
  totalWonValue: number;
  revenueByMonth: MonthlyValue[];
};

export type TaskAnalytics = {
  byStatus: Partial<Record<TaskStatus, number>>;
  byPriority: Partial<Record<TaskPriority, number>>;
  overdueCount: number;
};

export type ActivityFeedItem = {
  type: string;
  timestamp: string;
  data: {
    id: string;
    title?: string;
    status?: string;
    stage?: string;
    updatedAt?: string;
    [key: string]: unknown;
  };
};

export type FinanceAnalytics = {
  totalOutstanding: number;
  paidThisMonth: number;
  overdue: number;
  revenueByMonth: MonthlyValue[];
};

// Note: the backend returns only these three fields for /dashboard/forecast -
// no per-deal/invoice breakdown is available, and `summary` is a raw,
// untranslated English sentence not meant for direct display (see
// ForecastCard, which builds its own localized caption instead).
export type ForecastAnalytics = {
  weightedForecast30Days: number;
  confidencePercentage: number;
  summary: string;
};

// contact/deal are already part of Meeting itself (verified always
// populated) - this alias just documents intent at dashboard call sites.
export type UpcomingMeeting = Meeting;

// ---- Activity Log ----

export type ActivityLogEntry = {
  id: string;
  entityType: string;
  entityId: string;
  userId: string;
  userName: string | null;
  action: string;
  changesJson: string | null;
  createdAt: string;
};

// ---- Audit Log ----

export type AuditLogEntry = {
  id: string;
  userId: string;
  userName: string;
  action: string;
  targetType: string;
  targetId: string;
  metadataJson: string | null;
  ipAddress: string | null;
  createdAt: string;
};

export type AuditLogQueryArgs = {
  action?: string;
  userId?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

export type LoginHistoryEntry = {
  id: string;
  loginAt: string;
  ipAddress: string | null;
  userAgent: string | null;
  deviceInfo: string | null;
  success: boolean;
  failureReason: string | null;
  isNewDevice: boolean;
};

// ---- Sessions ----

export type Session = {
  id: string;
  deviceInfo: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
};

// ---- API Keys ----

export type ApiKey = {
  id: string;
  name: string;
  keyPrefix: string;
  isActive: boolean;
  createdByUserId: string;
  createdByUserName: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  createdAt: string;
};

// POST /api-keys is the only response that ever includes the raw secret -
// it is shown once and never retrievable again afterwards.
export type CreatedApiKey = ApiKey & { rawKey: string };

export type CreateApiKeyRequest = { name: string; expiresAt?: string };
export type UpdateApiKeyRequest = { name?: string; isActive?: boolean };

// ---- Notifications ----

export type Notification = {
  id: string;
  type: NotificationType;
  title: string;
  body: string | null;
  relatedEntityType: string | null;
  relatedEntityId: string | null;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
  // Notifications for every incoming event (FRONTEND_HANDOFF section 13). Older rows: null / 1.
  /** "Telegram" | "Whatsapp" | "Instagram" | "Email" | "Sms" for chat messages, else null. */
  channel?: string | null;
  /** Presigned, may be null / expired: refetch the list. */
  avatarUrl?: string | null;
  updatedAt?: string;
  /** Messages this (per-chat) row stands for. */
  count?: number;
  /** Newest message of the chat. */
  messageId?: string | null;
  deepLink?: string | null;
};

export type NotificationsQueryArgs = {
  isRead?: boolean;
  page?: number;
  limit?: number;
};

export type NotificationPreferenceItem = {
  type: NotificationType;
  channel: NotificationChannel;
  enabled: boolean;
};

export type UpdateNotificationPreferencesRequest = {
  preferences: NotificationPreferenceItem[];
};

// ---- Subscription & Billing ----

export type SubscriptionPlanFeature = {
  featureKey: string;
  limit: number | null;
  enabled: boolean;
};

export type SubscriptionPlan = {
  id: string;
  name: string;
  description: string | null;
  priceMonthly: number;
  priceYearly: number;
  currency: string;
  isActive: boolean;
  sortOrder: number;
  features: SubscriptionPlanFeature[];
};

export type Subscription = {
  id: string;
  planId: string;
  planName: string;
  status: SubscriptionStatus;
  billingCycle: BillingCycle;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  trialEndsAt: string | null;
  canceledAt: string | null;
  pendingPlanId: string | null;
  cancelAtPeriodEnd: boolean;
};

export type UsageMetric = {
  metricKey: string;
  currentValue: number;
  limit: number | null;
  isUnlimited: boolean;
};

// GET /company/features returns a flat map of feature key -> enabled;
// the known keys observed live are whatsapp_integration, email_integration,
// ai_features, advanced_analytics, custom_branding, api_access.
export type CompanyFeatures = Record<string, boolean>;

export type RequestUpgradeRequest = {
  planId: string | null;
  billingCycle: BillingCycle;
};

// POST /company/subscription/change-plan - unlike requestUpgrade (which
// only ever comes back "pending" until a payment provider is wired up),
// this applies the new plan immediately and is reflected on the very next
// GET /company/features call.
export type ChangePlanRequest = {
  planId: string;
  billingCycle: BillingCycle;
};

// Payment provider (Payme/Click/Alif) integration is not implemented yet -
// every upgrade request comes back "pending" and the plan only actually
// changes once a payment provider confirms the charge server-side.
export type UpgradeResult = {
  status: string;
  message: string;
  requestedPlanId: string;
  requestedPlanName: string;
  billingCycle: BillingCycle;
  amount: number;
  currency: string;
  paymentTransactionId: string;
};

export type CancelSubscriptionRequest = {
  immediate: boolean;
};

// GET /company/invoices never returned a populated row in live testing (no
// billing cycle has completed for the probe company), so this shape is a
// best-effort guess based on the billing-invoice conventions used
// elsewhere in the API and is not verified against a real response.
export type CompanyInvoice = {
  id: string;
  amount: number;
  currency: string;
  status: string;
  issuedAt: string;
  paidAt: string | null;
  pdfUrl: string | null;
};

export type CompanyInvoicesQueryArgs = {
  page?: number;
  limit?: number;
};

// ---- Inventory Suite ----

export type Category = {
  id: string;
  name: string;
  description: string | null;
  parentCategoryId: string | null;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
};

export type CreateCategoryRequest = {
  name: string;
  description?: string;
  parentCategoryId?: string;
};

export type UpdateCategoryRequest = Partial<CreateCategoryRequest>;

export type Product = {
  id: string;
  name: string;
  sku: string | null;
  description: string | null;
  price: number;
  cost: number;
  currency: string;
  categoryId: string | null;
  categoryName: string | null;
  unit: ProductUnit;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
};

export type CreateProductRequest = {
  name: string;
  sku?: string;
  description?: string;
  price: number;
  cost: number;
  currency?: string;
  categoryId?: string;
  unit: ProductUnit;
  isActive: boolean;
};

export type UpdateProductRequest = Partial<CreateProductRequest>;

export type ProductsQueryArgs = {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
};

export type Supplier = {
  id: string;
  name: string;
  contactName: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  notes: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
};

export type CreateSupplierRequest = {
  name: string;
  contactName?: string;
  email?: string;
  phone?: string;
  address?: string;
  notes?: string;
  isActive: boolean;
};

export type UpdateSupplierRequest = Partial<CreateSupplierRequest>;

export type SuppliersQueryArgs = {
  search?: string;
  isActive?: boolean;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
};

export type CreatePurchaseOrderLineItemRequest = {
  productId: string;
  quantity: number;
  unitCost: number;
};

export type PurchaseOrderLineItem = CreatePurchaseOrderLineItemRequest & {
  id: string;
  productName: string;
  productSku: string | null;
  lineTotal: number;
};

// GET /purchase-orders (list) omits lineItems; GET /purchase-orders/{id}
// (detail) includes them - mirrors the WorkflowSummary/Workflow split.
export type PurchaseOrderSummary = {
  id: string;
  supplierId: string | null;
  supplierName: string | null;
  orderNumber: string;
  status: PurchaseOrderStatus;
  orderDate: string;
  expectedDate: string | null;
  receivedDate: string | null;
  currency: string;
  notes: string | null;
  totalAmount: number;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
};

export type PurchaseOrder = PurchaseOrderSummary & {
  lineItems: PurchaseOrderLineItem[];
};

export type CreatePurchaseOrderRequest = {
  supplierId?: string;
  expectedDate?: string;
  currency?: string;
  notes?: string;
  lineItems?: CreatePurchaseOrderLineItemRequest[];
};

export type UpdatePurchaseOrderRequest = {
  supplierId?: string;
  status?: PurchaseOrderStatus;
  expectedDate?: string;
  currency?: string;
  notes?: string;
  lineItems?: CreatePurchaseOrderLineItemRequest[];
};

export type PurchaseOrdersQueryArgs = {
  status?: PurchaseOrderStatus;
  supplierId?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
};

export type InventoryRecord = {
  id: string;
  productId: string;
  productName: string;
  productSku: string | null;
  branchId: string | null;
  branchName: string | null;
  quantity: number;
  createdAt: string;
  updatedAt: string;
};

export type CreateInventoryRequest = {
  productId: string;
  branchId?: string;
  quantity: number;
};

export type UpdateInventoryRequest = {
  quantity?: number;
};

export type InventoryMovement = {
  id: string;
  direction: "In" | "Out";
  quantity: number;
  /** a code (sale, write_off, transfer_in, purchase_order_received...) or older free text */
  reason: string;
  reference: string | null;
  userId: string | null;
  userName: string | null;
  createdAt: string;
};

export type InventoryDetail = InventoryRecord & { recentMovements: InventoryMovement[] };

export type TransferStockRequest = {
  productId: string;
  fromBranchId?: string | null;
  toBranchId?: string | null;
  quantity: number;
  note?: string;
};

export type ShipInvoiceResult = {
  invoiceId: string;
  shippedAt: string;
  branchId: string | null;
  lines: { productId: string; name: string; quantity: number; remaining: number }[];
};

export type StockMovementRequest = {
  productId: string;
  branchId?: string;
  quantity: number;
  reason?: string;
  reference?: string;
};

export type InventoryQueryArgs = {
  productId?: string;
  branchId?: string;
  page?: number;
  limit?: number;
};

export type Expense = {
  id: string;
  description: string | null;
  amount: number;
  currency: string;
  category: string | null;
  date: string;
  paidById: string;
  paidByName: string;
  branchId: string | null;
  branchName: string | null;
  receiptFileId: string | null;
  createdAt: string;
  updatedAt: string;
  isArchived: boolean;
};

// The OpenAPI schema marks paidById as nullable, but the backend 400s
// without it ("The PaidById field is required.") - confirmed live.
export type CreateExpenseRequest = {
  description?: string;
  amount: number;
  currency?: string;
  category?: string;
  date: string;
  paidById: string;
  branchId?: string;
  receiptFileId?: string;
};

export type UpdateExpenseRequest = Partial<CreateExpenseRequest>;

/** GET /invoices/summary: the Finance page header. */
export type InvoiceSummary = {
  currency: string;
  outstandingAmount: number;
  outstandingCount: number;
  overdueAmount: number;
  overdueCount: number;
  paidThisMonth: number;
  totalCount: number;
  countByStatus: Record<string, number>;
  byMonth: { month: string; paid: number }[];
};

/** GET /expenses/summary: spent money per category in a period. */
export type ExpenseSummary = {
  currency: string;
  total: number;
  count: number;
  byCategory: { category: string; amount: number; count: number }[];
  /** every category ever used */
  categories: string[];
};

export type ExpensesQueryArgs = {
  search?: string;
  category?: string;
  paidById?: string;
  branchId?: string;
  from?: string;
  to?: string;
  includeArchived?: boolean;
  page?: number;
  limit?: number;
};

// ---- Attendance ----

/** Company work schedule; times "HH:mm" in the company zone, workDays ISO weekdays (1 = Monday ... 7 = Sunday). */
export type WorkSchedule = {
  workStart: string;
  workEnd: string;
  workDays: number[];
  lateGraceMinutes: number;
  timezone: string;
};

export type WorkDayStatus = "working" | "paused" | "finished";

export type WorkDay = {
  id: string;
  userId: string;
  userName: string;
  branchId: string | null;
  /** yyyy-MM-dd, local to the company */
  date: string;
  startedAt: string;
  endedAt: string | null;
  pausedAt: string | null;
  breakMinutes: number;
  /** Excludes breaks; counts up to now while the day is open. */
  workedMinutes: number;
  lateMinutes: number;
  autoClosed: boolean;
  status: WorkDayStatus;
  startLatitude: number | null;
  startLongitude: number | null;
  startAccuracy: number | null;
  report: string | null;
};

export type MyWorkDay = { today: WorkDay | null; schedule: WorkSchedule; isWorkday: boolean };

export type AttendanceSummary = {
  userId: string;
  userName: string;
  avatarUrl: string | null;
  daysWorked: number;
  expectedDays: number;
  missedDays: number;
  workedMinutes: number;
  lateDays: number;
  lateMinutes: number;
  averageStart: string | null;
  autoClosedDays: number;
  workingNow: boolean;
};

export type AttendanceReport = { from: string; to: string; people: AttendanceSummary[]; days: WorkDay[] };

export type SalesRatingRow = {
  rank: number;
  userId: string;
  userName: string;
  avatarUrl: string | null;
  role: UserRole;
  wonCount: number;
  wonValue: number;
  lostCount: number;
  newDeals: number;
  conversionPercent: number | null;
  averageDeal: number;
  tasksDone: number;
  tasksOverdue: number;
  messagesSent: number;
  workedMinutes: number;
  lateDays: number;
};

export type SalesRating = { from: string; to: string; currency: string; rows: SalesRatingRow[] };

// ---- Campaigns and website forms ----

export type CampaignChannel = "Sms" | "Whatsapp" | "Telegram" | "Email";
export type CampaignStatus = "Sending" | "Completed" | "Cancelled";
export type CampaignRecipientStatus = "Pending" | "Sent" | "Failed" | "Skipped";

export type CampaignAudience = {
  tags?: string[];
  branchId?: string;
  ownerId?: string;
  clientCompanyId?: string;
  contactIds?: string[];
};

export type CampaignPreview = {
  matched: number;
  reachable: number;
  unreachable: number;
  sample: string[];
  /** no_sms_account | no_whatsapp_account | no_email_account | no_telegram_account | channel_not_supported */
  channelProblem: string | null;
};

export type Campaign = {
  id: string;
  name: string;
  channel: CampaignChannel;
  subject: string | null;
  text: string;
  status: CampaignStatus;
  createdById: string;
  createdByName: string | null;
  total: number;
  sent: number;
  failed: number;
  skipped: number;
  pending: number;
  createdAt: string;
  completedAt: string | null;
};

export type CampaignRecipient = {
  id: string;
  contactId: string;
  contactName: string;
  status: CampaignRecipientStatus;
  error: string | null;
  sentAt: string | null;
};

export type CampaignDetail = { campaign: Campaign; recipients: CampaignRecipient[] };

export type CreateCampaignRequest = {
  name: string;
  channel: CampaignChannel;
  subject?: string;
  text: string;
  audience: CampaignAudience;
};

export type WebFormInput = {
  name: string;
  title: string;
  description: string | null;
  buttonText: string;
  successMessage: string;
  askEmail: boolean;
  askPhone: boolean;
  askCompany: boolean;
  askMessage: boolean;
  createDeal: boolean;
  pipelineId: string | null;
  stageId: string | null;
  /** null: the next Sales user in turn */
  ownerId: string | null;
  tag: string | null;
  color: string;
  isActive: boolean;
};

export type WebForm = WebFormInput & {
  id: string;
  publicKey: string;
  submissions: number;
  lastSubmissionAt: string | null;
  createdAt: string;
};

export type PublicWebForm = {
  title: string;
  description: string | null;
  buttonText: string;
  successMessage: string;
  askEmail: boolean;
  askPhone: boolean;
  askCompany: boolean;
  askMessage: boolean;
  color: string;
  companyName: string;
};

// ---- Client analytics (ABC, lost clients) ----

export type AbcClass = "A" | "B" | "C";

export type AbcClassSummary = { class: AbcClass; count: number; revenue: number; sharePercent: number };

/** kind: "company" | "contact" | "product"; id is null for a product sold by name only. */
export type AbcRow = {
  rank: number;
  kind: "company" | "contact" | "product";
  id: string | null;
  name: string;
  revenue: number;
  sharePercent: number;
  cumulativePercent: number;
  class: AbcClass;
  purchases: number;
  quantity: number | null;
  lastPurchaseAt: string | null;
};

export type AbcReport = { from: string; to: string; currency: string; total: number; classes: AbcClassSummary[]; rows: AbcRow[] };

export type LostClient = {
  kind: "company" | "contact";
  id: string;
  name: string;
  contactId: string;
  contactName: string;
  phone: string | null;
  ownerId: string | null;
  ownerName: string | null;
  lastPurchaseAt: string;
  daysSince: number;
  purchases: number;
  lifetimeRevenue: number;
  averageIntervalDays: number | null;
  status: "lost" | "sleeping";
  hasOpenTask: boolean;
};

export type LostClients = { minDays: number; currency: string; revenueAtRisk: number; rows: LostClient[] };

// ---- Online booking ----

export type BookingServiceItem = { id: string; name: string; durationMinutes: number; price: number | null };

export type BookingPageInput = {
  name: string;
  title: string;
  description: string | null;
  location: string | null;
  color: string;
  staffUserIds: string[];
  services: { id: string | null; name: string; durationMinutes: number; price: number | null }[];
  slotMinutes: number;
  minNoticeMinutes: number;
  maxDaysAhead: number;
  /** "HH:mm"; null keeps the company work hours */
  dayStart: string | null;
  dayEnd: string | null;
  createDeal: boolean;
  tag: string | null;
  isActive: boolean;
};

export type BookingPage = Omit<BookingPageInput, "services"> & {
  id: string;
  publicKey: string;
  services: BookingServiceItem[];
  upcomingBookings: number;
  createdAt: string;
};

export type Booking = {
  meetingId: string;
  title: string;
  startAt: string;
  endAt: string;
  staffId: string;
  staffName: string | null;
  contactId: string | null;
  contactName: string | null;
  phone: string | null;
  status: string;
};

export type PublicBookingPage = {
  title: string;
  description: string | null;
  location: string | null;
  color: string;
  companyName: string;
  timezone: string;
  services: BookingServiceItem[];
  staff: { id: string; name: string }[];
  /** yyyy-MM-dd, working days within the booking window */
  days: string[];
};

export type BookingSlot = { start: string; time: string; staffIds: string[] };

export type BookingConfirmation = { start: string; end: string; service: string; staff: string; location: string | null };
