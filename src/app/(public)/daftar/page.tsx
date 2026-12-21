import Link from "next/link";
import { ArrowLeft, ArrowRight, Trophy, UserPlus } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RegistrationForm } from "./registration-form";
import type { Belt, Branch, Competition, WeightClass } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Pendaftaran Siswa & Lomba",
};

export default async function DaftarPage({
  searchParams,
}: {
  searchParams: Promise<{ tipe?: string; event?: string; cabang?: string }>;
}) {
  const params = await searchParams;
  const selectedMode: "siswa" | "lomba" | null =
    params.tipe === "lomba" || params.event
      ? "lomba"
      : params.tipe === "siswa"
        ? "siswa"
        : null;

  let belts: Belt[] = [];
  let branches: Pick<Branch, "id" | "code" | "name" | "address">[] = [];
  let weightClasses: WeightClass[] = [];
  let competitions: Pick<Competition, "id" | "title" | "start_date" | "location" | "registration_fee">[] = [];

  try {
    const supabase = await createClient();
    const [beltsRes, branchesRes, wcRes, compsRes] = await Promise.all([
      supabase
        .from("belts")
        .select("id, name, level_order, color_hex, min_months, description, created_at")
        .order("level_order", { ascending: true }),
      supabase
        .from("branches")
        .select("id, code, name, address")
        .eq("is_active", true)
        .order("name", { ascending: true }),
      supabase
        .from("weight_classes")
        .select("id, age_group, gender, class_code, label, min_weight_kg, max_weight_kg, sort_order")
        .order("sort_order", { ascending: true }),
      supabase
        .from("competitions")
        .select("id, title, start_date, location, registration_fee")
        .eq("status", "open")
        .order("start_date", { ascending: true }),
    ]);

    belts = (beltsRes.data ?? []) as Belt[];
    branches = (branchesRes.data ?? []) as typeof branches;
    weightClasses = (wcRes.data ?? []) as WeightClass[];
    competitions = (compsRes.data ?? []) as typeof competitions;
  } catch {
    belts = [];
    branches = [];
  }

  const branchCodeParam = params.cabang?.trim().toUpperCase();
  const matchedBranch = branchCodeParam
    ? branches.find((b) => b.code.toUpperCase() === branchCodeParam)
    : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-white">
          {selectedMode === "lomba"
            ? "Daftar Lomba / Kejuaraan"
            : selectedMode === "siswa"
              ? "Daftar Siswa Baru (Data Pribadi)"
              : "Pilih Jenis Pendaftaran"}
        </h1>
        <p className="text-sm text-neutral-400">
          {selectedMode === "lomba"
            ? "Formulir khusus peserta kejuaraan — golongan usia & rekomendasi kelas berat badan IPSI dihitung otomatis."
            : selectedMode === "siswa"
              ? "Formulir khusus data pribadi & berkas dasar calon siswa baru."
              : "Silakan pilih apakah ingin mendaftar sebagai siswa baru atau mendaftar lomba/kejuaraan."}
        </p>
      </div>

      {/* Mode Switcher hanya tampil saat belum memilih mode */}
      {!selectedMode ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/daftar?tipe=siswa"
            className="glass-panel group flex items-start gap-3.5 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:border-white/25"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-amber-400">
              <UserPlus className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center justify-between font-semibold text-white">
                Daftar Data Pribadi
                <ArrowRight className="h-4 w-4 text-neutral-400 transition-transform group-hover:translate-x-0.5" />
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                Pendaftaran siswa baru: biodata, sabuk awal, &amp; berkas dasar.
              </p>
            </div>
          </Link>

          <Link
            href="/daftar?tipe=lomba"
            className="glass-panel group flex items-start gap-3.5 rounded-2xl p-4 transition-all hover:-translate-y-0.5 hover:border-white/25"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-neutral-200">
              <Trophy className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="flex items-center justify-between font-semibold text-white">
                Daftar Lomba
                <ArrowRight className="h-4 w-4 text-neutral-400 transition-transform group-hover:translate-x-0.5" />
              </p>
              <p className="mt-1 text-xs text-neutral-400">
                Pilih event kejuaraan, kategori Tanding/Seni, kelas berat, &amp; surat sehat.
              </p>
            </div>
          </Link>
        </div>
      ) : (
        <Link
          href="/daftar"
          className="inline-flex items-center gap-1.5 text-sm text-neutral-400 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Ganti jenis pendaftaran
        </Link>
      )}

      {!selectedMode ? null : belts.length === 0 ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-300">
          Master data sabuk belum tersedia di database. Pastikan file <code>supabase/schema.sql</code> sudah dijalankan dan konfigurasi <code>.env.local</code> sudah benar.
        </div>
      ) : (
        <RegistrationForm
          key={`${selectedMode}-${params.event ?? ""}-${matchedBranch?.id ?? ""}`}
          belts={belts}
          branches={branches}
          weightClasses={weightClasses}
          competitions={competitions}
          defaultType={selectedMode}
          defaultEventId={params.event}
          defaultBranchId={matchedBranch?.id}
          lockedMode
        />
      )}
    </div>
  );
}
