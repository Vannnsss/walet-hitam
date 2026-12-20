import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateId } from "@/lib/utils";
import { ParticipantsClient, type ParticipantRow } from "./participants-client";
import type { AgeGroup, CompetitionCategory, Medal, VerificationStatus } from "@/types/database";

export const metadata = {
  title: "Peserta Lomba",
};

export default async function CompetitionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const profile = await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const [compRes, regsRes] = await Promise.all([
    supabase
      .from("competitions")
      .select("id, title, location, start_date, end_date, status")
      .eq("id", id)
      .single(),
    supabase
      .from("competition_registrations")
      .select(
        "id, competition_id, student_id, age_group, category, sub_category, weight_class, recorded_weight_kg, payment_proof_url, verification_status, medal, students(registration_number, full_name, gender)",
      )
      .eq("competition_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!compRes.data) notFound();
  const comp = compRes.data;

  const participants: ParticipantRow[] = (regsRes.data ?? []).map((r) => {
    const stu = Array.isArray(r.students) ? r.students[0] : r.students;
    return {
      id: r.id as string,
      competition_id: r.competition_id as string,
      student_id: r.student_id as string,
      registration_number: (stu as { registration_number?: string } | null)?.registration_number ?? "-",
      student_name: (stu as { full_name?: string } | null)?.full_name ?? "-",
      gender: ((stu as { gender?: string } | null)?.gender as "putra" | "putri") ?? "putra",
      age_group: r.age_group as AgeGroup,
      category: r.category as CompetitionCategory,
      sub_category: r.sub_category as string | null,
      weight_class: r.weight_class as string | null,
      recorded_weight_kg: r.recorded_weight_kg as number | null,
      payment_proof_url: r.payment_proof_url as string | null,
      verification_status: r.verification_status as VerificationStatus,
      medal: r.medal as Medal,
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/admin/competitions"
          className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Data Lomba
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">{comp.title}</h1>
        <p className="text-sm text-slate-500">
          {comp.location} • {formatDateId(comp.start_date as string)} – {formatDateId(comp.end_date as string)}
        </p>
      </div>

      <ParticipantsClient
        competitionTitle={comp.title as string}
        participants={participants}
        isSuperAdmin={profile.role === "super_admin"}
      />
    </div>
  );
}
