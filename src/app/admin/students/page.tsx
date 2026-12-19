import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { StudentsClient, type StudentRow } from "./students-client";
import type { Belt, StudentStatus } from "@/types/database";

export const metadata = {
  title: "Data Siswa",
};

export default async function AdminStudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();

  const [studentsRes, beltsRes] = await Promise.all([
    supabase
      .from("students")
      .select(
        "id, registration_number, full_name, nik, gender, birth_date, phone, school_name, current_belt_id, weight_kg, status, created_at, belts(name, color_hex)",
      )
      .order("created_at", { ascending: false }),
    supabase
      .from("belts")
      .select("id, name, level_order, color_hex, min_months, description, created_at")
      .order("level_order", { ascending: true }),
  ]);

  const students: StudentRow[] = (studentsRes.data ?? []).map((row) => {
    const belt = Array.isArray(row.belts) ? row.belts[0] : row.belts;
    return {
      id: row.id as string,
      registration_number: row.registration_number as string,
      full_name: row.full_name as string,
      nik: row.nik as string,
      gender: row.gender as "putra" | "putri",
      birth_date: row.birth_date as string,
      phone: row.phone as string,
      school_name: row.school_name as string,
      current_belt_id: row.current_belt_id as string,
      belt_name: (belt as { name?: string } | null)?.name ?? "-",
      belt_color: (belt as { color_hex?: string } | null)?.color_hex ?? "#E2E8F0",
      weight_kg: row.weight_kg as number | null,
      status: row.status as StudentStatus,
      created_at: row.created_at as string,
    };
  });

  return (
    <StudentsClient
      students={students}
      belts={(beltsRes.data ?? []) as Belt[]}
      initialStatusFilter={params.status ?? "all"}
    />
  );
}
