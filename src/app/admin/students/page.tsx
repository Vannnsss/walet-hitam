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
        "id, registration_number, full_name, nik, gender, birth_place, birth_date, address, phone, parent_name, parent_phone, school_name, education_level, current_belt_id, height_cm, weight_kg, photo_url, birth_cert_url, kk_url, health_cert_url, parent_consent_url, status, notes, created_at, belts(name, color_hex)",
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
      birth_place: row.birth_place as string,
      birth_date: row.birth_date as string,
      address: row.address as string,
      phone: row.phone as string,
      parent_name: row.parent_name as string,
      parent_phone: row.parent_phone as string,
      school_name: row.school_name as string,
      education_level: row.education_level as string,
      current_belt_id: row.current_belt_id as string,
      belt_name: (belt as { name?: string } | null)?.name ?? "-",
      belt_color: (belt as { color_hex?: string } | null)?.color_hex ?? "#E2E8F0",
      height_cm: row.height_cm as number | null,
      weight_kg: row.weight_kg as number | null,
      photo_url: (row.photo_url as string | null) ?? null,
      birth_cert_url: (row.birth_cert_url as string | null) ?? null,
      kk_url: (row.kk_url as string | null) ?? null,
      health_cert_url: (row.health_cert_url as string | null) ?? null,
      parent_consent_url: (row.parent_consent_url as string | null) ?? null,
      status: row.status as StudentStatus,
      notes: (row.notes as string | null) ?? null,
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
