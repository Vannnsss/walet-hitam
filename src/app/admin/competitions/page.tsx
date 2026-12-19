import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { CompetitionsClient } from "./competitions-client";
import type { Competition } from "@/types/database";

export const metadata = {
  title: "Data Lomba",
};

export default async function AdminCompetitionsPage() {
  const profile = await requireAdmin();
  const supabase = await createClient();

  const [compsRes, regsRes] = await Promise.all([
    supabase
      .from("competitions")
      .select(
        "id, title, slug, location, start_date, end_date, registration_deadline, registration_fee, description, poster_url, status, created_at, updated_at",
      )
      .order("start_date", { ascending: false }),
    supabase.from("competition_registrations").select("competition_id"),
  ]);

  const counts: Record<string, number> = {};
  for (const row of regsRes.data ?? []) {
    const cid = row.competition_id as string;
    counts[cid] = (counts[cid] ?? 0) + 1;
  }

  return (
    <CompetitionsClient
      competitions={(compsRes.data ?? []) as Competition[]}
      participantCounts={counts}
      isSuperAdmin={profile.role === "super_admin"}
    />
  );
}
