# Panduan Instalasi & Deployment Lengkap untuk Pemula (EduPulse LMS)

Panduan ini disusun langkah demi langkah untuk pemula. Anda bisa memilih:
- **Langkah Cepat (Mode Demo Lokal):** Langsung mencoba aplikasi di laptop tanpa membuat akun cloud apa pun.
- **Langkah Produksi (Full Supabase + Deploy Online):** Menghubungkan database Supabase asli dan meng-online-kan aplikasi secara gratis agar bisa diakses guru & siswa dari HP/laptop.

---

## Persiapan Awal (Alat yang Perlu Diinstal di Komputer)

1. **Node.js (Wajib)**
   - Buka [https://nodejs.org](https://nodejs.org) dan unduh versi **LTS** (disarankan v20 atau lebih baru).
   - Jalankan installer dan klik **Next** terus hingga selesai.
   - Untuk memastikan sudah terpasang, buka **Command Prompt (CMD)** atau **PowerShell**, lalu ketik:
     ```bash
     node -v
     ```
     Jika muncul angka versi (misal `v20.x.x` atau `v22.x.x`), artinya Node.js siap digunakan.

2. **VS Code (Disarankan)**
   - Unduh dari [https://code.visualstudio.com](https://code.visualstudio.com) untuk membuka folder proyek dan mengedit file konfigurasi dengan mudah.

> [!TIP]
> **Khusus Pengguna Windows PowerShell:**
> Jika saat menjalankan perintah `npm ...` di PowerShell muncul error merah bertuliskan `AuthorizationManager check failed` atau `running scripts is disabled`, cukup ganti `npm` menjadi `npm.cmd` (contoh: `npm.cmd install` dan `npm.cmd run dev`), atau gunakan **Command Prompt (CMD)** biasa.

---

## Bagian 1: Menjalankan Aplikasi di Laptop (Mode Demo Lokal)

Pada tahap ini Anda **belum perlu** mendaftar Supabase. Semua data contoh (Admin, Guru, Siswa, Kelas, Materi, Tugas, Bank Soal) sudah tersedia di penyimpanan lokal browser (`IndexedDB`).

1. Buka terminal (CMD / PowerShell / Terminal di VS Code) dan arahkan ke folder proyek:
   ```bash
   cd "c:\Users\Dafi\OneDrive\Dokumen\Aplikasi\Baru"
   ```
2. Pasang semua paket library yang dibutuhkan (cukup dilakukan sekali di awal, butuh koneksi internet):
   ```bash
   npm.cmd install
   ```
   Tunggu hingga proses selesai tanpa error.
3. Jalankan server pengembangan lokal:
   ```bash
   npm.cmd run dev
   ```
4. Terminal akan menampilkan alamat lokal, biasanya:
   `http://localhost:5173`
   Tahan tombol `Ctrl` lalu klik alamat tersebut (atau buka browser Chrome/Edge dan ketik `http://localhost:5173`).
5. **Cara Mencoba Aplikasi:**
   - Di halaman login, klik salah satu tombol **Masuk Cepat Mode Demo** di panel kiri (**Admin / Kepala Sekolah**, **Guru Mata Pelajaran**, atau **Siswa**).
   - Atau login manual dengan email contoh dan kata sandi:
     - Admin: `admin@sekolah.sch.id` / `admin123`
     - Guru: `budi.guru@sekolah.sch.id` / `guru123`
     - Siswa: `ani.siswa@sekolah.sch.id` / `siswa123`
6. Untuk menghentikan server di terminal, tekan `Ctrl + C`.

---

## Bagian 2: Membuat & Mengonfigurasi Supabase (Database, Login & Penyimpanan File)

Jika aplikasi sudah cocok dan ingin dipakai secara nyata oleh sekolah, ikuti langkah berikut untuk menyiapkan backend **Supabase** (paket Free Tier sudah cukup untuk skala sekolah).

### Langkah 2.1: Buat Proyek Supabase Baru
1. Buka [https://supabase.com](https://supabase.com), klik **Start your project**, lalu masuk dengan akun GitHub Anda.
2. Klik **New Project**.
3. Isi formulir:
   - **Name:** `edupulse-lms` (bebas).
   - **Database Password:** Buat kata sandi yang kuat dan **catat di tempat aman**.
   - **Region:** Pilih **Southeast Asia (Singapore)** agar akses dari Indonesia paling cepat.
4. Klik **Create new project** dan tunggu sekitar 1–2 menit sampai status proyek siap.

### Langkah 2.2: Ambil Kunci Koneksi (API Keys)
1. Di menu sebelah kiri dashboard Supabase, klik ikon gerigi **Project Settings** (paling bawah) -> pilih **API**.
2. Catat 2 informasi berikut:
   - **Project URL** (contoh: `https://abcdefghijkl.supabase.co`)
   - **Project API Keys -> `anon` `public`** (teks panjang berawalan `eyJ...`)

### Langkah 2.3: Buat Tabel Database & Aturan Keamanan (RLS)
1. Di menu kiri Supabase, klik **SQL Editor** -> klik **+ New query**.
2. Di komputer Anda, buka file [`supabase/schema.sql`](file:///c:/Users/Dafi/OneDrive/Dokumen/Aplikasi/Baru/supabase/schema.sql) menggunakan VS Code atau Notepad.
3. Pilih semua isi file (`Ctrl + A`), salin (`Ctrl + C`), lalu tempel (`Ctrl + V`) ke kotak SQL Editor di browser Supabase.
4. Klik tombol **Run** (atau tekan `Ctrl + Enter`).
5. Pastikan muncul pesan sukses (*Success. No rows returned*). Anda bisa mengecek di menu **Table Editor** bahwa 18 tabel (`profiles`, `classes`, `materials`, `assignments`, `quizzes`, dll.) sudah terbentuk.

### Langkah 2.4: Buat Folder Penyimpanan File (Supabase Storage)
1. Di menu kiri Supabase, klik **Storage**.
2. Klik **New bucket**.
3. Isi:
   - **Name of bucket:** `lms-files` *(harus persis sama)*.
   - **Public bucket:** Biarkan **OFF** (Private) agar file tidak bisa diakses sembarang orang tanpa login.
4. Klik **Save**.
5. Agar pengguna yang sudah login dapat mengunggah dan mengunduh materi/tugas di bucket `lms-files`, buka kembali **SQL Editor -> + New query**, jalankan perintah berikut:
   ```sql
   create policy "lms_files_authenticated_access"
   on storage.objects
   for all
   to authenticated
   using (bucket_id = 'lms-files')
   with check (bucket_id = 'lms-files');
   ```

### Langkah 2.5: Buat Akun Admin Pertama
Agar Anda bisa login pertama kali ke mode Live Supabase:
1. Di menu kiri Supabase, klik **Authentication** -> **Users**.
2. Klik **Add user** -> **Create new user**.
3. Masukkan email & password Admin sekolah Anda, pastikan opsi **Auto Confirm User** dicentang, lalu klik **Create user**.
4. Di daftar Users, salin **User UID** milik akun yang baru dibuat (format UUID, contoh: `a1b2c3d4-...`).
5. Buka **SQL Editor -> + New query**, jalankan SQL berikut (ganti bagian di dalam tanda kutip sesuai data Anda):
   ```sql
   insert into public.profiles (id, email, full_name, role, is_active)
   values (
     'TEMPEL-USER-UID-DI-SINI',
     'admin@sekolah.sch.id',
     'Nama Kepala Sekolah / Admin',
     'admin',
     true
   );
   ```
   > **Catatan:** Untuk menambah Guru/Siswa di produksi, buat user di *Authentication -> Users* lalu masukkan barisnya ke `public.profiles` dengan `role` `'teacher'` atau `'student'`.

### Langkah 2.6 (Opsional): Aktifkan Login Google OAuth2
1. Di Supabase, buka **Authentication -> Providers -> Google**, salin **Callback URL** (`https://<id-proyek>.supabase.co/auth/v1/callback`).
2. Buat OAuth Client ID di [Google Cloud Console](https://console.cloud.google.com) (*APIs & Services -> Credentials -> Create Credentials -> OAuth client ID -> Web application*), lalu tempel Callback URL tadi ke *Authorized redirect URIs*.
3. Salin **Client ID** dan **Client Secret** dari Google ke pengaturan provider Google di Supabase, lalu aktifkan toggle **Enable Sign in with Google**.

---

## Bagian 3: Menghubungkan Aplikasi Lokal ke Supabase

1. Di folder utama proyek, salin file `.env.example` dan ubah nama salinannya menjadi **`.env.local`**.
2. Buka `.env.local` dan isi dengan data dari Langkah 2.2:
   ```env
   VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
   VITE_SCHOOL_NAME=SMA Negeri 1 Nusantara
   VITE_SCHOOL_ADDRESS=Jl. Pendidikan No. 1, Jakarta
   ```
3. **Penting:** Jika `npm.cmd run dev` sedang berjalan, hentikan dulu (`Ctrl + C`), lalu jalankan lagi:
   ```bash
   npm.cmd run dev
   ```
4. Buka `http://localhost:5173`. Pastikan lencana di atas form login kini bertuliskan **Terhubung ke Supabase Live**, lalu masuk menggunakan akun Admin yang dibuat di Langkah 2.5.

---

## Bagian 4: Deploy Online Gratis (Vercel / Netlify / Cloudflare Pages)

Agar LMS bisa dibuka oleh guru dan siswa melalui internet (HP/laptop), kita perlu meng-host hasil build frontend ke layanan gratis seperti **Vercel**.

### Langkah 4.1: Uji Build Produksi di Laptop
Pastikan tidak ada error sebelum di-deploy:
```bash
npm.cmd run build
```
Jika berhasil, akan muncul folder baru bernama `dist/`.

### Langkah 4.2: Deploy Menggunakan Vercel (Direkomendasikan)
1. Unggah folder proyek Anda ke repositori **GitHub** (bisa menggunakan aplikasi **GitHub Desktop** agar tanpa perintah terminal, atau `git push`). Pastikan file `.env.local` **tidak** ikut terunggah ke repositori publik.
2. Buka [https://vercel.com](https://vercel.com) -> Login dengan GitHub -> klik **Add New... -> Project**.
3. Pilih repositori proyek LMS Anda -> klik **Import**.
4. Pada bagian konfigurasi:
   - **Framework Preset:** `Vite` (biasanya terdeteksi otomatis)
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
5. Buka bagian **Environment Variables**, masukkan 4 variabel yang sama seperti di `.env.local`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_SCHOOL_NAME`
   - `VITE_SCHOOL_ADDRESS`
6. Klik **Deploy** dan tunggu ~1 menit. Vercel akan memberikan alamat website resmi (misal `https://edupulse-lms.vercel.app`).

### Langkah 4.3: Daftarkan URL Produksi di Supabase (Wajib!)
1. Kembali ke dashboard Supabase -> **Authentication -> URL Configuration**.
2. Isi **Site URL** dengan alamat Vercel Anda (misal `https://edupulse-lms.vercel.app`).
3. Di bagian **Redirect URLs**, tambahkan `https://edupulse-lms.vercel.app/**`, lalu klik **Save**.

---

## Bagian 5: Memasang Sebagai Aplikasi (PWA) & Troubleshooting Pemula

### Cara Memasang PWA di HP / Laptop
- **Android (Chrome):** Buka URL aplikasi -> ketuk menu titik tiga di kanan atas -> pilih **Tambahkan ke layar utama / Install app**.
- **Laptop (Chrome / Edge):** Buka URL aplikasi -> klik tombol **Pasang Aplikasi (PWA)** di pojok kiri bawah sidebar, atau klik ikon layar kecil di ujung kanan address bar browser.

### Masalah yang Sering Dialami Pemula & Solusinya
| Masalah | Penyebab | Solusi |
|---|---|---|
| PowerShell menolak perintah `npm` (*AuthorizationManager check failed*) | Kebijakan eksekusi skrip Windows PowerShell | Gunakan `npm.cmd` (contoh: `npm.cmd run dev`) atau pakai **Command Prompt (CMD)**. |
| Sudah isi `.env.local` tapi masih muncul *Mode Demo Lokal* | Server dev belum di-restart atau nama file salah | Pastikan nama file persis `.env.local` (bukan `.env.local.txt`), lalu matikan (`Ctrl+C`) dan jalankan ulang `npm.cmd run dev`. |
| Login Supabase gagal: *Akun dinonaktifkan atau profil tidak ditemukan* | User baru dibuat di *Authentication -> Users*, tetapi belum punya baris di tabel `public.profiles` | Jalankan query `insert into public.profiles ...` seperti pada Langkah 2.5. |
| Data demo terlanjur berantakan saat latihan | Perubahan tersimpan di `IndexedDB` browser | Masuk ke menu **Profil & Preferensi** -> klik tombol **Reset Demo** di bagian paling bawah. |
