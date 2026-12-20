# Buku Panduan Pengguna (User Guide) — Walet Hitam

Panduan lengkap penggunaan dan pengelolaan **Sistem Informasi & ERP Perguruan Pencak Silat Selat Walet Hitam**.

- **Portal Publik:** `https://walet-hitam.vercel.app` (atau `http://localhost:3000` saat lokal)
- **Login Admin / ERP:** `/login`
- **Pendaftaran Online:** `/daftar`
- **Health Check:** `/api/health`

---

## 1. Peran & Hak Akses (RBAC)

| Role | Hak Akses |
| --- | --- |
| **Publik (Guest)** | Membaca landing page, berita/pengumuman terbit, info lomba terbuka, lokasi latihan, serta mengisi form pendaftaran siswa & lomba. |
| **Admin / Pelatih** | Masuk ke Dashboard ERP (`/admin`), mengelola berita/CMS, memverifikasi data siswa & berkas (Signed URL privat), mencatat kenaikan sabuk (UKT), mengelola event lomba, verifikasi peserta & input medali, serta export CSV. |
| **Super Admin** | Seluruh akses Admin ditambah: **Manajemen User** (`/admin/users`), ubah/hapus master sabuk (`/admin/belts`), hapus permanen data siswa (`/admin/students/[id]`), dan hapus event lomba (`/admin/competitions`). |

> Akun baru yang dibuat di Supabase Auth otomatis ber-role `student` (tidak dapat mengakses `/admin`) sampai dipromosikan oleh Super Admin.

---

## 2. Panduan Portal Publik (Siswa, Orang Tua & Pengunjung)

### A. Beranda (`/`)
- Menampilkan profil perguruan **Walet Hitam Sumenep**, ringkasan jumlah tingkat sabuk, lomba aktif, dan berita terbit.
- **Pengumuman Penting** (yang disematkan / *pinned* oleh admin) tampil di bagian atas.
- **Event & Kejuaraan Dibuka** menampilkan tombol langsung **Daftar Event Ini**.
- **Footer** memuat alamat latihan, kontak, peta **Google Maps** interaktif, dan tombol **Buka di Google Maps**.

### B. Berita & Pengumuman (`/berita` & `/berita/[slug]`)
- Filter berdasarkan kategori: **Semua**, **Pengumuman**, **Berita**, **Jadwal Latihan**, **Info Kejuaraan**.
- Gunakan kolom pencarian untuk mencari judul atau ringkasan berita.
- Klik kartu artikel untuk membaca isi lengkapnya.

### C. Pendaftaran Online (`/daftar`)
Pendaftaran dipisah menjadi **2 jalur** agar tidak membingungkan:

#### 1) Daftar Data Pribadi (`/daftar?tipe=siswa`)
Khusus pendaftaran **siswa baru** (tanpa perlu memilih event lomba):
1. **Step 1 — Data Pribadi:** Nama sesuai Akta, NIK (16 digit), jenis kelamin, tempat & tanggal lahir (umur & golongan usia IPSI dihitung otomatis), alamat, No. WA aktif, nama & WA orang tua/wali, asal sekolah, dan tingkat pendidikan.
2. **Step 2 — Sabuk & Fisik:** Sabuk awal **otomatis tingkat pertama** (diatur di server). Isi tinggi badan (cm) dan berat badan (kg).
3. **Step 3 — Upload Berkas:** Unggah **Pas Foto 3x4** (JPG/PNG/WebP), **Akta Kelahiran**, dan **Kartu Keluarga / KTP / KIA** (JPG/PNG/WebP/PDF, maks. 2 MB per file). Gambar otomatis dikompresi di perangkat hingga ≤ 500 KB.
4. Klik **Kirim Pendaftaran** → simpan **No. Induk Periode** (`WH-YYYYMMDD-XXXX`) yang muncul.

#### 2) Daftar Lomba (`/daftar?tipe=lomba`)
Khusus pendaftaran **kejuaraan / lomba**:
- **Fitur Isi Otomatis (Autofill):** Jika siswa sudah pernah mendaftar data pribadi, masukkan **NIK (16 digit)** dan **Tanggal Lahir** di kotak **Cari Data** di bagian atas.
  - Biodata, sabuk, tinggi & berat badan akan terisi otomatis.
  - Berkas yang sudah tersimpan ditandai **`✓ Sudah tersimpan di data pribadi`** sehingga **tidak wajib diunggah ulang**.
  - Field atau berkas yang belum ada (mis. *Surat Keterangan Sehat*, *Surat Izin Orang Tua*, atau *Bukti Pembayaran*) tetap wajib dilengkapi.
- **Otomatisasi IPSI:** Sistem menghitung golongan usia (*Pra Usia Dini*, *Usia Dini 1*, *Usia Dini 2*, *Pra Remaja*, *Remaja*, *Dewasa*, *Master 1*, *Master 2*) dan menyarankan **kelas berat badan** untuk kategori **Tanding**. Kategori **Seni** mendukung *Tunggal* (*Tangan Kosong / Senjata / Full*), *Ganda*, *Regu*, dan *Solo Kreatif*.
- Jika terjadi kesalahan seperti *file terlalu besar*, pastikan total unggahan dalam 1 kali kirim tidak melebihi **4 MB** (kompres foto / kecilkan ukuran PDF).

---

## 3. Panduan Dashboard ERP (`/admin`)

Buka `/login`, lalu masuk menggunakan email dan password akun **Admin / Super Admin**.

### A. Overview Dashboard (`/admin`)
- 4 kartu KPI: **Siswa Aktif**, **Menunggu Verifikasi**, **Lomba Aktif**, dan **Total Berita / Info** (klik untuk langsung menuju modul terkait).
- Grafik **Distribusi Siswa per Sabuk**.
- Daftar **6 pendaftar terbaru** untuk verifikasi cepat.

### B. Berita & CMS (`/admin/posts`)
- Klik **Tambah Artikel** untuk membuat pengumuman/berita baru.
- **Slug URL** dibuat otomatis dari judul (dapat disesuaikan).
- Konten mendukung **Markdown ringan** (`# Heading`, `**tebal**`, `*miring*`, `- list`, `> kutipan`) dengan tab **Preview**.
- Cover image (JPG/PNG/WebP, maks. 2 MB) diunggah ke bucket publik `public-media`.
- Klik badge status (**Draft / Published**) atau ikon **Pin** di tabel untuk mengubah tayang/sematan secara instan.

### C. Manajemen Data Siswa (`/admin/students`)
- Pencarian nama, nomor registrasi, atau sekolah.
- Filter berdasarkan **Status** (`Pending`, `Aktif`, `Nonaktif`, `Ditolak`) dan **Sabuk**.
- Klik **Tambah Siswa Manual** untuk menginput data siswa langsung oleh admin.
- Klik **Export CSV** untuk mengunduh data siswa yang sedang terfilter (aman dari formula injection).
- Klik **Detail** (`/admin/students/[id]`):
  - Melihat biodata lengkap, umur & golongan usia IPSI, serta riwayat kenaikan sabuk.
  - Membuka **Berkas Siswa (Privat)** melalui tombol **Buka** (menggunakan **Signed URL** yang berlaku **60 detik**).
  - Mengubah status (**Approve / Pending / Reject**) lengkap dengan catatan revisi.
  - Khusus **Super Admin**: tombol **Hapus Permanen**.

### D. Manajemen Sabuk & UKT (`/admin/belts`)
- **Master Tingkatan Sabuk:** Menampilkan urutan level, warna hex, dan minimal bulan latihan. Hanya **Super Admin** yang dapat menambah, mengedit, atau menghapus sabuk.
- **Catat Kenaikan Sabuk (UKT):** Pilih siswa, sabuk tujuan, tanggal ujian, nama penguji, dan catatan. Penyimpanan menggunakan transaksi atomik RPC (`promote_student_belt`) yang otomatis mengubah sabuk aktif siswa sekaligus menambah log di riwayat UKT.

### E. Manajemen Data Lomba (`/admin/competitions`)
- Klik **Tambah Event Lomba** untuk membuat kejuaraan (nama, lokasi, tanggal mulai/selesai, batas pendaftaran, biaya, poster opsional, status: `Draft`, `Open`, `Closed`, `Finished`).
- Event berstatus **`Open`** otomatis muncul di halaman Beranda dan dropdown `/daftar?tipe=lomba`.
- Klik **Kelola Peserta** (`/admin/competitions/[id]`):
  - Filter berdasarkan **Kategori** dan **Status Verifikasi**.
  - Lihat **Bukti Bayar** via Signed URL privat.
  - Ubah status verifikasi (`Pending`, `Verified`, `Revisi`, `Rejected`) dan catat **Medali** (`Peserta`, `Emas`, `Perak`, `Perunggu`).
  - Klik **Export CSV Kontingen** untuk mengunduh daftar atlet peserta event tersebut.

### F. Manajemen User (`/admin/users` — Khusus Super Admin)
- Melihat seluruh akun terdaftar di tabel `profiles`.
- Klik **Tambah Admin / Pelatih** untuk membuat akun baru (email otomatis terkonfirmasi).
- Ubah role (`super_admin`, `admin`, `student`) atau aktif/nonaktifkan akun. Sistem mencegah Super Admin menurunkan role atau menonaktifkan akunnya sendiri.

---

## 4. Keamanan yang Terpasang

- **Validasi Server-Side (Zod):** Semua submit divalidasi ulang di server.
- **Validasi Magic Bytes:** Memeriksa byte awal asli file (JPEG, PNG, WebP, PDF) untuk mencegah file berbahaya yang diubah ekstensinya.
- **Honeypot Anti-Bot:** Field tersembunyi `website` pada form `/daftar` dan `/login`.
- **Rate Limiting:**
  - Pendaftaran: maks. **5 submit / 10 menit** per IP.
  - Lookup autofill NIK: maks. **10 percobaan / 10 menit** per IP.
  - Login: maks. **10 percobaan / 15 menit** per IP + email.
- **Cegah Duplikasi:** Cek NIK duplikat pada pendaftar baru & `UNIQUE (competition_id, student_id, category)` pada peserta lomba.
- **Penyimpanan Privat:** Bucket `student-documents` bersifat private; hanya admin terautentikasi yang dapat membuka berkas lewat Signed URL 60 detik.
- **Security Headers:** `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, dan `Permissions-Policy`.
- **Export CSV Aman:** Sanitasi otomatis untuk mencegah formula injection di Excel/Sheets.

---

## 5. Setup & Maintenance (Untuk Pengelola Teknis)

### Menjalankan Secara Lokal
```powershell
npm install
# Salin .env.example menjadi .env.local lalu isi 3 key Supabase
npm run dev
```

### Environment Variables Wajib (Lokal & Vercel)
| Variable | Keterangan |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | URL dasar proyek Supabase (tanpa path di belakang, contoh `https://<ref>.supabase.co`). |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public anon key dari Supabase → Settings → API Keys. |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret service role key (khusus server, **jangan** diberi prefix `NEXT_PUBLIC_`). |
| `NEXT_PUBLIC_SITE_URL` | URL aplikasi (`https://walet-hitam.vercel.app` di produksi). |

### Setup Database Awal (Supabase)
1. Jalankan seluruh isi [schema.sql](file:///d:/project/walet/supabase/schema.sql) di **Supabase → SQL Editor** (sudah mencakup tabel, index, RLS, `GRANT`, RPC `promote_student_belt`, storage bucket, dan seed data).
2. Buat akun admin pertama di **Authentication → Users → Add user** (centang **Auto Confirm User**).
3. Promosikan ke `super_admin`:
   ```sql
   insert into public.profiles (id, full_name, email, role, is_active)
   select id, split_part(email, '@', 1), email, 'super_admin', true
   from auth.users
   where email = 'email-admin@contoh.com'
   on conflict (id) do update
   set role = 'super_admin', is_active = true;
   ```
4. Atur **Authentication → URL Configuration** (`Site URL` & `Redirect URLs`) ke domain Vercel.

### Mencegah Supabase Free Tier Auto-Pause
Di GitHub Repo → **Settings → Secrets and variables → Actions**, tambahkan secret **`SITE_URL`** berisi URL produksi tanpa slash di akhir (mis. `https://walet-hitam.vercel.app`). Workflow [.github/workflows/keep-alive.yml](file:///d:/project/walet/.github/workflows/keep-alive.yml) otomatis memanggil `/api/health` setiap 3 hari.

---

## 6. Pemecahan Masalah (Troubleshooting)

| Pesan Error | Penyebab & Solusi |
| --- | --- |
| `Invalid path specified in request URL` | `NEXT_PUBLIC_SUPABASE_URL` memiliki path tambahan. Gunakan hanya `https://<project-ref>.supabase.co` lalu restart/redeploy. |
| `permission denied for table profiles` / `students` | Role `authenticated` atau `service_role` belum diberi `GRANT`. Jalankan blok `grant` di bagian bawah `supabase/schema.sql`. |
| `Terjadi kesalahan jaringan saat mengirim pendaftaran` | Total ukuran upload terlalu besar. Pastikan `serverActions.bodySizeLimit` aktif (`4mb` di `next.config.ts`) dan total berkas < 4 MB. |
| `Email atau password salah` | Cek akun di **Supabase → Authentication → Users** dan pastikan **Auto Confirm User** aktif. |
| `Terlalu banyak percobaan...` | Rate limiter sedang menahan spam. Tunggu sesuai hitungan detik yang tampil lalu coba lagi. |
