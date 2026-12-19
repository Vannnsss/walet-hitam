import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BeltsClient, type BeltHistoryRow } from "./belts-client";
import type { Belt } from "@/types/database";

export const metadata = {
  title: "Sabuk",
};

export default async function AdminBeltsPage() {
  const profile = await requireAdmin();
  const supabase = await createClient();

  const [beltsRes, studentsRes, historiesRes] = await Promise.all([
    supabase
      .from("belts")
      .select("id, name, level_order, color_hex, min_months, description, created_at")
      .order("level_order", { ascending: true }),
    supabase
      .from("students")
      .select("id, full_name, current_belt_id, belts(name)")
      .order("full_name", { ascending: true }),
    supabase
      .from("belt_histories")
      .select(
        "id, promoted_at, examiner_name, notes, students(full_name), from_belt:belts!belt_histories_from_belt_id_fkey(name), to_belt:belts!belt_histories_to_belt_id_fkey(name)",
      )
      .order("promoted_at", { ascending: false })
      .limit(30),
  ]);

  const students = (studentsRes.data ?? []).map((s) => {
    const belt = Array.isArray(s.belts) ? s.belts[0] : s.belts;
    return {
      id: s.id as string,
      full_name: s.full_name as string,
      current_belt_id: s.current_belt_id as string,
      belt_name: (belt as { name?: string } | null)?.name ?? "-",
    };
  });

  const histories: BeltHistoryRow[] = (historiesRes.data ?? []).map((h) => {
    const stu = Array.isArray(h.students) ? h.students[0] : h.students;
    const fromB = Array.isArray(h.from_belt) ? h.from_belt[0] : h.from_belt;
    const toB = Array.isArray(h.to_belt) ? h.to_belt[0] : h.to_belt;
    return {
      id: h.id as string,
      student_name: (stu as { full_name?: string } | null)?.full_name ?? "-",
      from_belt: (fromB as { name?: string } | null)?.name ?? "-",
      to_belt: (toB as { name?: string } | null)?.name ?? "-",
      promoted_at: h.promoted_at as string,
      examiner_name: h.examiner_name as string,
      notes: h.notes as string | null,
    };
  });

  return (
    <BeltsClient
      belts={(beltsRes.data ?? []) as Belt[]}
      students={students}
      histories={histories}
      isSuperAdmin={profile.role === "super_admin"}
    />
  );
}
