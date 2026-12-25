export interface AdminUser {
  id: string;
  _id?: string;
  email: string;
  name: string;
  phone?: string;
  role: string; // Internal organizational role (e.g. "Operations Lead", "Community Manager")
  isSuperAdmin?: boolean;
  isBlocked?: boolean;
  accountStatus?: 'pending' | 'active';
  invitationStatus?: 'queued' | 'sending' | 'accepted' | 'failed' | 'unknown' | 'simulated';
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminsResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  pages: number;
  data: AdminUser[];
}

export interface AdminsQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  role?: string;
  sort?: string;
}

export interface CreateAdminPayload {
  name: string;
  email: string;
  phone?: string;
  role: string;
}

export interface UpdateAdminPayload {
  name?: string;
  phone?: string;
  role?: string;
  isBlocked?: boolean;
}

export type SheetSyncStatus = 'pending' | 'synced' | 'failed';

export type EnquiryLifecycleStatus =
  | 'ENQUIRED'
  | 'CONNECTED'
  | 'FOLLOW_UP_REQUIRED'
  | 'PREPARATION'
  | 'FORGE'
  | 'SCHEDULED'
  | 'REJECTED'
  | 'REJECTED_ON_CALL'
  | 'SELECTED'
  | 'ONBOARDED';

export interface StatusHistoryItem {
  _id?: string;
  status: EnquiryLifecycleStatus;
  previousStatus?: EnquiryLifecycleStatus | null;
  changedBy?: string;
  changedByName?: string;
  changedByEmail?: string;
  changedAt: string;
  feedback?: string;
  notes?: string;
  scheduledAt?: string | null;
  meetLink?: string;
}

export interface ContactSubmission {
  _id: string;
  name: string;
  email: string;
  phone: string;
  isBrototypeStudent: 'yes' | 'no';
  batchNumber?: string;
  domain?: string;
  counsellorName?: string;
  message?: string;
  status: EnquiryLifecycleStatus;
  scheduledAt?: string | null;
  meetLink?: string;
  feedback?: string;
  statusHistory?: StatusHistoryItem[];
  sheetSyncStatus: SheetSyncStatus;
  sheetSyncError?: string | null;
  sheetSyncedAt?: string | null;
  sheetSyncAttempts: number;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateEnquiryStatusPayload {
  status: EnquiryLifecycleStatus;
  scheduledAt?: string;
  meetLink?: string;
  feedback?: string;
  notes?: string;
  adminOverride?: boolean;
}

export interface SubmissionsStats {
  total: number;
  brototype: number;
  general: number;
  byStatus: Record<EnquiryLifecycleStatus, number>;
}

export interface SubmissionsResponse {
  success: boolean;
  count: number;
  total: number;
  page: number;
  pages: number;
  stats?: SubmissionsStats;
  data: ContactSubmission[];
}

export interface SubmissionDates {
  mode: 'calendar' | 'range';
  year: string;
  month: string;
  startDate: string;
  endDate: string;
}

export interface SubmissionsQueryParams {
  page?: number;
  limit?: number;
  status?: string;
  lifecycleStatus?: string;
  isBrototypeStudent?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
  sort?: string;
}

export type LoginResponse =
  | { success: true; token: string; data: AdminUser }
  | { success: true; nextStep: 'SET_PASSWORD'; grant: string };
