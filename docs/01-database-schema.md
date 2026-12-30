# Desain Skema Database (Supabase PostgreSQL) & Struktur Storage

## 1. Gambaran Umum Relasi Tabel

Seluruh tabel menggunakan `UUID` sebagai Primary Key (`gen_random_uuid()`), timestamps berbasis `timestamptz`, dan dilindungi **Row Level Security (RLS)** agar setiap peran (`admin`, `teacher`, `student`) hanya mengakses data sesuai hak kepemilikan kelasnya.

| Tabel | Fungsi Utama | Relasi Kunci |
|---|---|---|
| `profiles` | Profil pengguna, peran (`admin`/`teacher`/`student`), status `is_active`, preferensi tema & notifikasi | `id` -> `auth.users(id)` |
| `academic_years` | Tahun ajaran & semester aktif, status arsip | - |
| `classes` | Rombongan belajar, kode gabung kelas (`join_code`), wali kelas | `academic_year_id` -> `academic_years(id)` |
| `subjects` | Daftar mata pelajaran & KKM | - |
| `class_subjects` | Pemetaan Guru + Kelas + Mata Pelajaran + bobot nilai | `class_id`, `subject_id`, `teacher_id` |
| `class_enrollments` | Keanggotaan siswa pada kelas | `class_id`, `student_id` |
| `materials` | Repositori materi ajar (rich text, embed Slides/Docs/PDF, file) | `class_subject_id`, `teacher_id` |
| `assignments` | Penugasan, jadwal publikasi, tenggat, rubrik JSON | `class_subject_id`, `teacher_id` |
| `submissions` | Pengumpulan tugas siswa (`draft`, `submitted`, `late`, `revision_needed`, `graded`) | `assignment_id`, `student_id` |
| `question_bank` | Bank soal (PG, Benar/Salah, Isian, Esai) + KaTeX + tingkat kesulitan | `subject_id`, `teacher_id` |
| `quizzes` | Konfigurasi ulangan/kuis, timer, acak soal/opsi, anti-cheat | `class_subject_id`, `teacher_id` |
| `quiz_attempts` | Sesi pengerjaan, autosave jawaban, skor objektif/esai, log pelanggaran | `quiz_id`, `student_id` |
| `schedules` | Jadwal pelajaran mingguan (hari, jam ke-, waktu mulai/selesai) | `class_subject_id` |
| `attendance` | Kehadiran siswa (`Hadir`, `Sakit`, `Izin`, `Alpa`) per sesi | `class_subject_id`, `student_id` |
| `teaching_journals` | Jurnal mengajar guru & catatan kendala/tindak lanjut | `class_subject_id`, `teacher_id` |
| `announcements` | Pengumuman sekolah (global) atau per kelas | `author_id`, `class_id` |
| `discussions` | Diskusi materi/tugas dengan opsi **Tanya Anonim** (`is_anonymous`) | `class_subject_id`, `author_id`, `parent_id` |
| `activity_logs` | Audit log aktivitas penting (login, ubah nilai, pelanggaran ujian, reset sesi) | `actor_id` |

Skrip SQL lengkap siap eksekusi tersedia di [`supabase/schema.sql`](file:///c:/Users/Dafi/OneDrive/Dokumen/Aplikasi/Baru/supabase/schema.sql).

---

## 2. Struktur Hierarki Supabase Storage

Bucket utama: **`lms-files`** (Private bucket, diakses melalui Signed URL / sesi terautentikasi).

```text
lms-files/
└── {tahun_ajaran}/                  # contoh: 2026-2027_Ganjil
    └── {nama_kelas}/                # contoh: X-IPA-1
        └── {mata_pelajaran}/        # contoh: Matematika
            ├── Materi/
            │   └── {material_id}_{filename}
            ├── Tugas/
            │   └── {assignment_id}_{filename}
            ├── Pengumpulan_Siswa/
            │   └── {assignment_id}/{student_id}_{filename}
            └── Laporan/
                └── {report_type}_{timestamp}.pdf
```

### Aturan Akses Storage:
- **Admin & Guru pengampu `class_subject`**: Dapat mengunggah ke `Materi/`, `Tugas/`, `Laporan/` dan membaca seluruh file di `Pengumpulan_Siswa/` kelasnya.
- **Siswa terdaftar (`class_enrollments`)**: Hanya dapat membaca `Materi/` dan `Tugas/` kelasnya, serta mengunggah/membaca foldernya sendiri di `Pengumpulan_Siswa/{assignment_id}/{auth.uid()}_*`.
