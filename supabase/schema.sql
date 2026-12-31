-- ============================================================================
-- EduPulse LMS (Supabase Full-Stack) — PostgreSQL Schema & RLS Policies
-- ============================================================================

create extension if not exists "pgcrypto";

-- 1. PROFILES (extends auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  role text not null check (role in ('admin', 'teacher', 'student')),
  nip_nis text,
  phone text,
  avatar_url text,
  is_active boolean not null default true,
  theme_pref text not null default 'light' check (theme_pref in ('light', 'dark', 'compact')),
  notify_deadline boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. ACADEMIC YEARS & SEMESTERS
create table if not exists public.academic_years (
  id uuid primary key default gen_random_uuid(),
  name text not null, -- e.g. '2026/2027'
  semester text not null check (semester in ('Ganjil', 'Genap')),
  is_active boolean not null default false,
  is_archived boolean not null default false,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

-- 3. CLASSES (Rombongan Belajar)
create table if not exists public.classes (
  id uuid primary key default gen_random_uuid(),
  academic_year_id uuid not null references public.academic_years(id) on delete cascade,
  name text not null, -- e.g. 'X-IPA-1'
  grade_level text not null, -- e.g. '10', '11', '12'
  join_code text not null unique,
  homeroom_teacher_id uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

-- 4. SUBJECTS (Mata Pelajaran)
create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  kkm integer not null default 75,
  created_at timestamptz not null default now()
);

-- 5. CLASS_SUBJECTS (Teaching Assignments: Class + Subject + Teacher)
create table if not exists public.class_subjects (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  weight_assignment integer not null default 30,
  weight_quiz integer not null default 30,
  weight_midterm integer not null default 20,
  weight_final integer not null default 20,
  unique (class_id, subject_id)
);

-- 6. CLASS_ENROLLMENTS (Students in Classes)
create table if not exists public.class_enrollments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.classes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  enrolled_at timestamptz not null default now(),
  unique (class_id, student_id)
);

-- 7. MATERIALS (Repositori Materi)
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  title text not null,
  content_html text,
  embed_url text, -- Google Slides / Docs / YouTube / PDF URL
  storage_path text, -- Supabase Storage path
  attachment_name text,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. ASSIGNMENTS (Tugas)
create table if not exists public.assignments (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  instructions text not null,
  attachment_path text,
  attachment_name text,
  publish_at timestamptz not null default now(),
  due_at timestamptz not null,
  max_score integer not null default 100,
  allow_late boolean not null default true,
  rubric_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 9. SUBMISSIONS (Pengumpulan Tugas Siswa)
create table if not exists public.submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  status text not null check (status in ('draft', 'submitted', 'late', 'revision_needed', 'graded')),
  text_answer text,
  link_url text,
  storage_path text,
  file_name text,
  score numeric(5,2),
  rubric_scores jsonb not null default '{}'::jsonb,
  feedback text,
  submitted_at timestamptz,
  graded_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

-- 10. QUESTION BANK (Bank Soal)
create table if not exists public.question_bank (
  id uuid primary key default gen_random_uuid(),
  subject_id uuid not null references public.subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  topic text not null,
  difficulty text not null check (difficulty in ('Mudah', 'Sedang', 'Sulit')),
  q_type text not null check (q_type in ('mcq', 'true_false', 'short_answer', 'essay')),
  prompt text not null, -- supports KaTeX $...$
  options_json jsonb not null default '[]'::jsonb,
  correct_answer text,
  explanation text,
  points integer not null default 10,
  created_at timestamptz not null default now()
);

-- 11. QUIZZES (Ulangan / Kuis Online)
create table if not exists public.quizzes (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  category text not null default 'UH' check (category in ('UH', 'UTS', 'UAS', 'Kuis')),
  description text,
  open_at timestamptz not null,
  close_at timestamptz not null,
  duration_minutes integer not null default 60,
  max_attempts integer not null default 1,
  shuffle_questions boolean not null default true,
  shuffle_options boolean not null default true,
  require_fullscreen boolean not null default true,
  disable_copy_paste boolean not null default true,
  hold_grades boolean not null default false,
  question_ids jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 12. QUIZ_ATTEMPTS (Sesi Pengerjaan & Anti-Cheating)
create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  quiz_id uuid not null references public.quizzes(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  attempt_number integer not null default 1,
  status text not null check (status in ('not_started', 'in_progress', 'flagged', 'submitted', 'graded')),
  answers_json jsonb not null default '{}'::jsonb,
  essay_scores_json jsonb not null default '{}'::jsonb,
  auto_score numeric(6,2) default 0,
  total_score numeric(6,2) default 0,
  violation_count integer not null default 0,
  violation_logs jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 13. SCHEDULES (Jadwal Pelajaran Mingguan)
create table if not exists public.schedules (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  day_of_week integer not null check (day_of_week between 1 and 7), -- 1=Mon .. 7=Sun
  period_number integer not null,
  start_time time not null,
  end_time time not null,
  room text
);

-- 14. ATTENDANCE (Absensi Siswa)
create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  session_date date not null,
  status text not null check (status in ('Hadir', 'Sakit', 'Izin', 'Alpa')),
  note text,
  recorded_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (class_subject_id, student_id, session_date)
);

-- 15. TEACHING_JOURNALS (Jurnal Mengajar Guru)
create table if not exists public.teaching_journals (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  session_date date not null,
  period_number integer not null,
  topic text not null,
  activity_summary text not null,
  obstacles text,
  follow_up text,
  teacher_present boolean not null default true,
  created_at timestamptz not null default now()
);

-- 16. ANNOUNCEMENTS (Papan Pengumuman)
create table if not exists public.announcements (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  class_id uuid references public.classes(id) on delete cascade, -- NULL = school-wide
  title text not null,
  body text not null,
  is_pinned boolean not null default false,
  created_at timestamptz not null default now()
);

-- 17. DISCUSSIONS (Diskusi Materi / Tugas + Tanya Anonim)
create table if not exists public.discussions (
  id uuid primary key default gen_random_uuid(),
  class_subject_id uuid not null references public.class_subjects(id) on delete cascade,
  ref_type text not null check (ref_type in ('material', 'assignment')),
  ref_id uuid not null,
  author_id uuid not null references public.profiles(id) on delete cascade,
  parent_id uuid references public.discussions(id) on delete cascade,
  is_anonymous boolean not null default false,
  body text not null,
  created_at timestamptz not null default now()
);

-- 18. ACTIVITY_LOGS (Audit Log)
create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text,
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- HELPER FUNCTIONS & ROW LEVEL SECURITY (RLS)
-- ============================================================================

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
as $$
  select role from public.profiles where id = auth.uid() and is_active = true;
$$;

create or replace function public.is_enrolled_in_class(p_class_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.class_enrollments
    where class_id = p_class_id and student_id = auth.uid()
  );
$$;

create or replace function public.teaches_class_subject(p_cs_id uuid)
returns boolean
language sql
stable
security definer
as $$
  select exists (
    select 1 from public.class_subjects
    where id = p_cs_id and teacher_id = auth.uid()
  );
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.academic_years enable row level security;
alter table public.classes enable row level security;
alter table public.subjects enable row level security;
alter table public.class_subjects enable row level security;
alter table public.class_enrollments enable row level security;
alter table public.materials enable row level security;
alter table public.assignments enable row level security;
alter table public.submissions enable row level security;
alter table public.question_bank enable row level security;
alter table public.quizzes enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.schedules enable row level security;
alter table public.attendance enable row level security;
alter table public.teaching_journals enable row level security;
alter table public.announcements enable row level security;
alter table public.discussions enable row level security;
alter table public.activity_logs enable row level security;

-- Basic RLS Policies (Admin full access, Teacher own classes, Student enrolled classes)
create policy "profiles_select_authenticated" on public.profiles
  for select to authenticated using (true);
create policy "profiles_insert_self_or_admin" on public.profiles
  for insert to authenticated with check (id = auth.uid() or public.current_user_role() = 'admin');
create policy "profiles_update_self_or_admin" on public.profiles
  for update to authenticated using (id = auth.uid() or public.current_user_role() = 'admin');

-- Auto-create profile row when a new user is added in Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, role, is_active)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    coalesce(nullif(new.raw_user_meta_data->>'role', ''), 'student'),
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

create policy "academic_years_read" on public.academic_years for select to authenticated using (true);
create policy "academic_years_admin" on public.academic_years for all to authenticated using (public.current_user_role() = 'admin');

create policy "classes_read" on public.classes for select to authenticated using (true);
create policy "classes_admin" on public.classes for all to authenticated using (public.current_user_role() = 'admin');

create policy "subjects_read" on public.subjects for select to authenticated using (true);
create policy "subjects_admin" on public.subjects for all to authenticated using (public.current_user_role() = 'admin');

create policy "class_subjects_read" on public.class_subjects for select to authenticated using (true);
create policy "class_subjects_admin" on public.class_subjects for all to authenticated using (public.current_user_role() = 'admin');

create policy "enrollments_read" on public.class_enrollments for select to authenticated using (
  public.current_user_role() in ('admin', 'teacher') or student_id = auth.uid()
);
create policy "enrollments_insert_self_or_admin" on public.class_enrollments for insert to authenticated with check (
  public.current_user_role() = 'admin' or student_id = auth.uid()
);

create policy "materials_read" on public.materials for select to authenticated using (
  public.current_user_role() = 'admin'
  or public.teaches_class_subject(class_subject_id)
  or exists (
    select 1 from public.class_subjects cs
    where cs.id = class_subject_id and public.is_enrolled_in_class(cs.class_id)
  )
);
create policy "materials_write" on public.materials for all to authenticated using (
  public.current_user_role() = 'admin' or public.teaches_class_subject(class_subject_id)
);

create policy "assignments_read" on public.assignments for select to authenticated using (
  public.current_user_role() = 'admin'
  or public.teaches_class_subject(class_subject_id)
  or exists (
    select 1 from public.class_subjects cs
    where cs.id = class_subject_id and public.is_enrolled_in_class(cs.class_id)
  )
);
create policy "assignments_write" on public.assignments for all to authenticated using (
  public.current_user_role() = 'admin' or public.teaches_class_subject(class_subject_id)
);

create policy "submissions_read" on public.submissions for select to authenticated using (
  student_id = auth.uid()
  or public.current_user_role() = 'admin'
  or exists (
    select 1 from public.assignments a
    where a.id = assignment_id and public.teaches_class_subject(a.class_subject_id)
  )
);
create policy "submissions_student_upsert" on public.submissions for all to authenticated using (
  student_id = auth.uid()
  or public.current_user_role() = 'admin'
  or exists (
    select 1 from public.assignments a
    where a.id = assignment_id and public.teaches_class_subject(a.class_subject_id)
  )
);

create policy "question_bank_teacher_admin" on public.question_bank for all to authenticated using (
  public.current_user_role() in ('admin', 'teacher')
);

create policy "quizzes_read" on public.quizzes for select to authenticated using (
  public.current_user_role() = 'admin'
  or public.teaches_class_subject(class_subject_id)
  or exists (
    select 1 from public.class_subjects cs
    where cs.id = class_subject_id and public.is_enrolled_in_class(cs.class_id)
  )
);
create policy "quizzes_write" on public.quizzes for all to authenticated using (
  public.current_user_role() = 'admin' or public.teaches_class_subject(class_subject_id)
);

create policy "quiz_attempts_access" on public.quiz_attempts for all to authenticated using (
  student_id = auth.uid()
  or public.current_user_role() = 'admin'
  or exists (
    select 1 from public.quizzes q
    where q.id = quiz_id and public.teaches_class_subject(q.class_subject_id)
  )
);

create policy "schedules_read" on public.schedules for select to authenticated using (true);
create policy "schedules_admin_teacher" on public.schedules for all to authenticated using (
  public.current_user_role() in ('admin', 'teacher')
);

create policy "attendance_access" on public.attendance for all to authenticated using (
  student_id = auth.uid()
  or public.current_user_role() = 'admin'
  or public.teaches_class_subject(class_subject_id)
);

create policy "journals_access" on public.teaching_journals for all to authenticated using (
  public.current_user_role() = 'admin' or public.teaches_class_subject(class_subject_id)
);

create policy "announcements_read" on public.announcements for select to authenticated using (
  class_id is null
  or public.current_user_role() in ('admin', 'teacher')
  or public.is_enrolled_in_class(class_id)
);
create policy "announcements_write" on public.announcements for all to authenticated using (
  public.current_user_role() in ('admin', 'teacher')
);

create policy "discussions_access" on public.discussions for all to authenticated using (
  public.current_user_role() = 'admin'
  or public.teaches_class_subject(class_subject_id)
  or exists (
    select 1 from public.class_subjects cs
    where cs.id = class_subject_id and public.is_enrolled_in_class(cs.class_id)
  )
);

create policy "activity_logs_admin_read" on public.activity_logs for select to authenticated using (
  public.current_user_role() = 'admin' or actor_id = auth.uid()
);
create policy "activity_logs_insert" on public.activity_logs for insert to authenticated with check (true);

-- 19. CALENDAR_EVENTS (Kalender Pendidikan)
create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date timestamptz not null,
  category text not null default 'Kegiatan' check (category in ('Libur', 'Ujian', 'Kegiatan', 'Rapat', 'Lainnya')),
  description text,
  author_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.calendar_events enable row level security;
create policy "calendar_events_read" on public.calendar_events for select to authenticated using (true);
create policy "calendar_events_write" on public.calendar_events for all to authenticated using (
  public.current_user_role() in ('admin', 'teacher')
);

-- Explicit schema & table privileges for Supabase API roles
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;
