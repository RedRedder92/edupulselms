export type UserRole = 'admin' | 'teacher' | 'student';
export type ThemePref = 'light' | 'dark' | 'compact';
export type SyncState = 'online' | 'offline' | 'syncing';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  nip_nis?: string;
  phone?: string;
  avatar_url?: string;
  is_active: boolean;
  theme_pref: ThemePref;
  notify_deadline: boolean;
  password_demo?: string; // only used in Demo Mode
  created_at: string;
}

export interface AcademicYear {
  id: string;
  name: string;
  semester: 'Ganjil' | 'Genap';
  is_active: boolean;
  is_archived: boolean;
  start_date?: string;
  end_date?: string;
}

export interface SchoolClass {
  id: string;
  academic_year_id: string;
  name: string;
  grade_level: string;
  join_code: string;
  homeroom_teacher_id?: string;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  kkm: number;
}

export interface ClassSubject {
  id: string;
  class_id: string;
  subject_id: string;
  teacher_id: string;
  weight_assignment: number;
  weight_quiz: number;
  weight_midterm: number;
  weight_final: number;
}

export interface ClassEnrollment {
  id: string;
  class_id: string;
  student_id: string;
  enrolled_at: string;
}

export interface Material {
  id: string;
  class_subject_id: string;
  teacher_id: string;
  topic: string;
  title: string;
  content_html: string;
  embed_url?: string;
  storage_path?: string;
  attachment_name?: string;
  attachment_data_url?: string; // offline/demo preview fallback
  is_published: boolean;
  created_at: string;
}

export interface RubricCriterion {
  id: string;
  name: string;
  max_points: number;
  description?: string;
}

export interface Assignment {
  id: string;
  class_subject_id: string;
  teacher_id: string;
  title: string;
  instructions: string;
  attachment_name?: string;
  publish_at: string;
  due_at: string;
  max_score: number;
  allow_late: boolean;
  rubric_json: RubricCriterion[];
  created_at: string;
}

export type SubmissionStatus =
  | 'not_started'
  | 'draft'
  | 'submitted'
  | 'late'
  | 'revision_needed'
  | 'graded';

export interface Submission {
  id: string;
  assignment_id: string;
  student_id: string;
  status: Exclude<SubmissionStatus, 'not_started'>;
  text_answer?: string;
  link_url?: string;
  storage_path?: string;
  file_name?: string;
  file_data_url?: string;
  score?: number;
  rubric_scores?: Record<string, number>;
  feedback?: string;
  submitted_at?: string;
  graded_at?: string;
  updated_at: string;
}

export type QuestionType = 'mcq' | 'true_false' | 'short_answer' | 'essay';
export type DifficultyLevel = 'Mudah' | 'Sedang' | 'Sulit';

export interface QuestionItem {
  id: string;
  subject_id: string;
  teacher_id: string;
  topic: string;
  difficulty: DifficultyLevel;
  q_type: QuestionType;
  prompt: string;
  options_json: string[];
  correct_answer: string;
  explanation?: string;
  points: number;
}

export type QuizCategory = 'UH' | 'UTS' | 'UAS' | 'Kuis';

export interface Quiz {
  id: string;
  class_subject_id: string;
  teacher_id: string;
  title: string;
  category: QuizCategory;
  description?: string;
  open_at: string;
  close_at: string;
  duration_minutes: number;
  max_attempts: number;
  shuffle_questions: boolean;
  shuffle_options: boolean;
  require_fullscreen: boolean;
  disable_copy_paste: boolean;
  hold_grades: boolean;
  question_ids: string[];
  created_at: string;
}

export interface ViolationLog {
  type: 'fullscreen_exit' | 'tab_switch' | 'window_blur' | 'copy_attempt';
  timestamp: string;
  detail?: string;
}

export type AttemptStatus = 'not_started' | 'in_progress' | 'flagged' | 'submitted' | 'graded';

export interface QuizAttempt {
  id: string;
  quiz_id: string;
  student_id: string;
  attempt_number: number;
  status: AttemptStatus;
  answers_json: Record<string, string>;
  essay_scores_json: Record<string, number>;
  auto_score: number;
  total_score: number;
  violation_count: number;
  violation_logs: ViolationLog[];
  started_at: string;
  submitted_at?: string;
  updated_at: string;
}

export interface ScheduleItem {
  id: string;
  class_subject_id: string;
  day_of_week: number; // 1=Senin .. 7=Minggu
  period_number: number;
  start_time: string;
  end_time: string;
  room?: string;
}

export type AttendanceStatus = 'Hadir' | 'Sakit' | 'Izin' | 'Alpa';

export interface AttendanceRecord {
  id: string;
  class_subject_id: string;
  student_id: string;
  session_date: string;
  status: AttendanceStatus;
  note?: string;
  recorded_by: string;
}

export interface TeachingJournal {
  id: string;
  class_subject_id: string;
  teacher_id: string;
  session_date: string;
  period_number: number;
  topic: string;
  activity_summary: string;
  obstacles?: string;
  follow_up?: string;
  teacher_present: boolean;
  created_at: string;
}

export interface Announcement {
  id: string;
  author_id: string;
  class_id?: string | null;
  title: string;
  body: string;
  is_pinned: boolean;
  created_at: string;
}

export interface DiscussionPost {
  id: string;
  class_subject_id: string;
  ref_type: 'material' | 'assignment';
  ref_id: string;
  author_id: string;
  parent_id?: string | null;
  is_anonymous: boolean;
  body: string;
  created_at: string;
}

export type CalendarCategory = 'Libur' | 'Ujian' | 'Kegiatan' | 'Rapat' | 'Lainnya';

export interface CalendarEvent {
  id: string;
  title: string;
  event_date: string;
  category: CalendarCategory;
  description?: string;
  author_id: string;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  actor_id?: string;
  actor_name: string;
  action: string;
  entity_type: string;
  entity_id?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

export interface SyncQueueItem {
  id: string;
  table: keyof LmsStoreData;
  operation: 'upsert' | 'delete';
  payload: Record<string, unknown>;
  created_at: string;
}

export interface LmsStoreData {
  profiles: Profile[];
  academic_years: AcademicYear[];
  classes: SchoolClass[];
  subjects: Subject[];
  class_subjects: ClassSubject[];
  class_enrollments: ClassEnrollment[];
  materials: Material[];
  assignments: Assignment[];
  submissions: Submission[];
  question_bank: QuestionItem[];
  quizzes: Quiz[];
  quiz_attempts: QuizAttempt[];
  schedules: ScheduleItem[];
  attendance: AttendanceRecord[];
  teaching_journals: TeachingJournal[];
  announcements: Announcement[];
  calendar_events: CalendarEvent[];
  discussions: DiscussionPost[];
  activity_logs: ActivityLog[];
}
