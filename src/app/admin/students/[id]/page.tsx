import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AGE_GROUP_LABELS, EDUCATION_LEVEL_LABELS, calculateAge, getIpsiAgeGroup } from "@/lib/ipsi";
import { formatDateId } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { StudentDetailActions } from "./student-detail-client";
import type { StudentStatus } from "@/types/database";

export const metadata = {
  title: "Detail Siswa",
};

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const [studentRes, historyRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id, registration_number, full_name, nik, gender, birth_place, birth_date, phone, parent_name, parent_phone, address, school_name, education_level, height_cm, weight_kg, photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, status, notes, created_at, belts(name, color_hex)",
      )
      .eq("id", id)
      .single(),
    supabase
      .from("belt_histories")
      .select("id, promoted_at, examiner_name, notes, from_belt:belts!belt_histories_from_belt_id_fkey(name), to_belt:belts!belt_histories_to_belt_id_fkey(name)")
      .eq("student_id", id)
      .order("promoted_at", { ascending: false }),
  ]);

  if (!studentRes.data) notFound();
  const s = studentRes.data;
  const belt = Array.isArray(s.belts) ? s.belts[0] : s.belts;
  const age = calculateAge(s.birth_date as string);
  const ageGroup = getIpsiAgeGroup(s.birth_date as string);

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/students"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Data Siswa
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{s.full_name}</h1>
        <p className="text-sm text-slate-500">
          {s.registration_number} • Sabuk {(belt as { name?: string } | null)?.name ?? "-"} • Daftar {formatDateId(s.created_at as string)}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Biodata Lengkap</CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["NIK", s.nik],
              ["Jenis Kelamin", s.gender === "putra" ? "Putra" : "Putri"],
              ["TTL", `${s.birth_place}, ${formatDateId(s.birth_date as string)}`],
              ["Umur & Golongan IPSI", `${age?.label ?? "-"} (${ageGroup ? AGE_GROUP_LABELS[ageGroup] : "-"})`],
              ["No. WhatsApp", s.phone],
              ["Orang Tua / Wali", `${s.parent_name} (${s.parent_phone})`],
              ["Sekolah / Pendidikan", `${s.school_name} (${EDUCATION_LEVEL_LABELS[s.education_level as keyof typeof EDUCATION_LEVEL_LABELS] ?? s.education_level})`],
              ["Tinggi / Berat", `${s.height_cm ?? "-"} cm / ${s.weight_kg ?? "-"} kg`],
              ["Alamat", s.address],
            ].map(([label, val]) => (
              <div key={String(label)}>
                <dt className="text-xs font-medium text-slate-500">{label}</dt>
                <dd className="mt-0.5 text-slate-900 dark:text-slate-100">{val}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      <StudentDetailActions
        studentId={s.id as string}
        initialStatus={s.status as StudentStatus}
        initialNotes={(s.notes as string | null) ?? ""}
        isSuperAdmin={profile.role === "super_admin"}
        documents={[
          { label: "Pas Foto 3x4", path: s.photo_url as string | null },
          { label: "Akta Kelahiran", path: s.birth_cert_url as string | null },
          { label: "Kartu Keluarga / KTP / KIA", path: s.kk_url as string | null },
          { label: "Surat Keterangan Sehat", path: s.health_cert_url as string | null },
          { label: "Surat Izin Orang Tua", path: s.parent_consent_url as string | null },
        ]}
      />

      <Card>
        <CardHeader>
          <CardTitle>Riwayat Kenaikan Sabuk / UKT</CardTitle>
        </CardHeader>
        <CardContent>
          {(historyRes.data ?? []).length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada riwayat kenaikan sabuk.</p>
          ) : (
            <div className="space-y-2">
              {(historyRes.data ?? []).map((h) => {
                const fromB = Array.isArray(h.from_belt) ? h.from_belt[0] : h.from_belt;
                const toB = Array.isArray(h.to_belt) ? h.to_belt[0] : h.to_belt;
                return (
                  <div
                    key={h.id as string}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-800"
                  >
                    <div>
                      <span className="font-medium">
                        {(fromB as { name?: string } | null)?.name ?? "-"} → {(toB as { name?: string } | null)?.name ?? "-"}
                      </span>
                      <span className="ml-2 text-xs text-slate-500">Penguji: {h.examiner_name}</span>
                    </div>
                    <span className="text-xs text-slate-500">{formatDateId(h.promoted_at as string)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
