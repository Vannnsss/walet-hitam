import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { BranchesClient, type BranchRow } from "./branches-client";

export const metadata = {
  title: "Manajemen Cabang",
};

export default async function AdminBranchesPage() {
  await requireSuperAdmin();
  const supabase = await createClient();

  const [branchesRes, studentsRes] = await Promise.all([
    supabase
      .from("branches")
      .select("id, code, name, address, phone, is_active, created_at, updated_at")
      .order("created_at", { ascending: false }),
    supabase.from("students").select("branch_id"),
  ]);

  const countByBranch = new Map<string, number>();
  for (const row of studentsRes.data ?? []) {
    const bid = row.branch_id as string | null;
    if (bid) countByBranch.set(bid, (countByBranch.get(bid) ?? 0) + 1);
  }

  const branches: BranchRow[] = (branchesRes.data ?? []).map((b) => ({
    id: b.id as string,
    code: b.code as string,
    name: b.name as string,
    address: (b.address as string) ?? "",
    phone: (b.phone as string) ?? "",
    is_active: Boolean(b.is_active),
    created_at: b.created_at as string,
    updated_at: b.updated_at as string,
    student_count: countByBranch.get(b.id as string) ?? 0,
  }));

  return <BranchesClient branches={branches} />;
}
