# Arsitektur API, Keamanan & Offline-First Sync

## 1. Arsitektur Sistem (Full Supabase + Dual-Mode Offline-First PWA)

```text
[React + Vite PWA]
   ├── UI & State (React Context + Tailwind CSS + KaTeX)
   ├── Data Gateway (src/services/dataService.ts)
   │      ├── Mode Live: Supabase JS Client (Auth + PostgREST + Storage)
   │      └── Mode Demo/Offline: IndexedDB Local Store (src/services/offlineDb.ts)
   └── Sync Engine (IndexedDB Sync Queue)
          ├── Online  -> Kirim langsung ke Supabase + update cache lokal
          └── Offline -> Simpan ke queue -> Auto-sync saat event 'online'
```

## 2. Modul Layanan & Endpoint Operasional

1. **Auth & Session (`authService`)**
   - `signInWithEmail(email, password)` / `signInWithDemoRole(role)`
   - `signOut()`, `changePassword(newPassword)`
   - Validasi status `profiles.is_active === true` sebelum masuk dashboard.
2. **Organization & Class Management (`orgService`)**
   - CRUD Tahun Ajaran, Kelas, Mata Pelajaran, Pemetaan Guru (`class_subjects`).
   - Enroll siswa via **Kode Kelas (`join_code`)**, tautan undangan (`?join=KODE`), dan **Impor Massal CSV / Copy-Paste Tabel**.
   - Manajemen status akun (`Aktif` / `Nonaktif`) & reset kredensial oleh Admin.
3. **Materials & Storage (`materialService`)**
   - Upload berkas ke path terstruktur di bucket `lms-files` + embed **Google Slides / Docs / PDF**.
4. **Assignments & Submissions (`assignmentService`)**
   - Jadwal publikasi (`publish_at`), tenggat (`due_at`), penanda `Terlambat` otomatis, penyimpanan **Draf**, status `Perlu revisi`, dan rubrik penilaian terstruktur.
5. **Quiz Engine & Anti-Cheating (`quizService`)**
   - Bank Soal (PG, Benar/Salah, Isian Singkat, Esai) + impor CSV/Spreadsheet + render **KaTeX**.
   - Autosave jawaban setiap perubahan ke `IndexedDB` + sinkronisasi berkala ke `quiz_attempts`.
   - Listener `fullscreenchange`, `visibilitychange`, `window.blur`, serta blokir `copy`/`paste`/`contextmenu` (opsional per kuis) yang mencatat `violation_logs` dan `violation_count`.
   - Fitur **Reset / Lanjut Sesi** oleh guru dan koreksi manual esai.
6. **Attendance, Journal & Gradebook (`academicService`)**
   - Pencocokan jadwal pelajaran otomatis (`schedules`) berdasarkan hari & jam saat ini.
   - Rekap absensi, jurnal mengajar, buku nilai terpadu dengan pembobotan dinamis, analisis butir soal, penanda siswa di bawah KKM, serta ekspor **CSV** dan **Print-to-PDF** berkop sekolah.
7. **Announcements, Calendar, Discussions & Audit Log (`communityService`)**
   - Pengumuman tersemat (*pinned*), kalender agenda tenggat/ujian, diskusi dengan mode **Tanya Anonim** (identitas disembunyikan di UI siswa, tetap tersimpan di `author_id` untuk moderasi guru/admin), dan pencatatan `activity_logs`.

## 3. Kontrol Keamanan & Privasi Data
- **RBAC & Kepemilikan Kelas (RLS):** Setiap query di Supabase diverifikasi di sisi server melalui helper `current_user_role()`, `is_enrolled_in_class()`, dan `teaches_class_subject()`.
- **Sanitasi Input:** Validasi tipe, panjang, dan sanitasi HTML sebelum render atau simpan.
- **Audit Trail:** Semua aksi sensitif (login, ubah status user, ubah nilai, reset sesi ujian, pelanggaran fullscreen/tab) dicatat ke `activity_logs`.
