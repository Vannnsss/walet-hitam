-- ============================================================================
-- Migration: Tambah kolom opsional surat pernyataan siswa pada tabel students
-- Aman untuk data existing (additive, nullable, tidak menghapus data apa pun).
-- Jalankan file ini di Supabase Dashboard -> SQL Editor.
-- ============================================================================

alter table public.students
  add column if not exists student_statement_url text;

notify pgrst, 'reload schema';
