export interface DemoUser {
  id: string;
  company_id: string;
  company_name: string;
  company_slug: string;
  full_name: string;
  phone: string;
  system_role: "ADMIN" | "TRAINER" | "EMPLOYEE";
  job_role_name: string | null;
}

export interface SessionInfo {
  id: string;
  companyId: string;
  companyName: string;
  companySlug: string;
  fullName: string;
  phone: string;
  systemRole: "ADMIN" | "TRAINER" | "EMPLOYEE";
  jobRoleId: string | null;
  jobRoleName: string | null;
  status: "ACTIVE" | "DEPARTED";
  startedAt: string;
}

export interface RoleRow {
  id: string;
  name_az: string;
  name_ru: string;
  target_autonomy_days: number;
}

export interface UserRow {
  id: string;
  full_name: string;
  phone: string;
  system_role: "ADMIN" | "TRAINER" | "EMPLOYEE";
  job_role_id: string | null;
  job_role_name: string | null;
  status: "ACTIVE" | "DEPARTED";
  started_at: string;
  departed_at: string | null;
  autonomy_achieved_at: string | null;
  daysSinceStart: number;
  currentPhase: 30 | 60 | 90;
  autonomyDays: number | null;
}

export interface LessonStep {
  id: string;
  lesson_id: string;
  step_order: number;
  timestamp_label: string;
  title: string;
  instruction: string;
  is_unclear: number;
  unclear_note: string | null;
  is_safety_hygiene: number;
  safety_confirmed: number;
  safety_confirmed_by: string | null;
  safety_confirmed_at: string | null;
}

export interface QuizQuestion {
  id: string;
  lesson_id: string;
  question_order: number;
  question: string;
  options: string[];
  correct_index: number;
  is_safety_related: number;
}

export interface LessonRow {
  id: string;
  company_id: string;
  job_role_id: string;
  job_role_name: string;
  onboarding_phase: 30 | 60 | 90;
  title: string;
  description: string;
  author_user_id: string;
  author_name_snapshot: string;
  author_current_status: "ACTIVE" | "DEPARTED" | null;
  video_path: string | null;
  video_deleted: number;
  video_deleted_at: string | null;
  video_deleted_reason: string | null;
  duration_seconds: number;
  consent_given: number;
  consent_person_name: string;
  consent_given_at: string;
  status: "DRAFT" | "AI_PROCESSED" | "PUBLISHED";
  ai_provider: string | null;
  ai_error: string | null;
  transcript: string | null;
  pass_score: number;
  approved_by_user_id: string | null;
  approved_at: string | null;
  created_at: string;
  steps: LessonStep[];
  quiz: QuizQuestion[];
  unclearCount: number;
  safetyTotal: number;
  safetyConfirmed: number;
}

export interface ProgressRow {
  id: string;
  user_id: string;
  lesson_id: string;
  video_watched: number;
  quiz_attempts: number;
  best_score: number;
  quiz_passed: number;
  quiz_passed_at: string | null;
  practical_confirmed: number;
  practical_confirmed_by: string | null;
  practical_confirmed_at: string | null;
  practical_note: string | null;
}

export interface BootstrapData {
  session: SessionInfo;
  company: {
    id: string;
    name: string;
    slug: string;
    industry: string;
  };
  roles: RoleRow[];
  users: UserRow[];
  lessons: LessonRow[];
  progress: ProgressRow[];
  kpis: {
    avgAutonomyDays: number;
    turnover90Rate: number;
    quizPassRate: number;
    totalPublishedLessons: number;
    pendingReviewLessons: number;
    retainedFromDeparted: number;
  };
  qrLoginUrl: string;
  qrDataUrl: string;
}
