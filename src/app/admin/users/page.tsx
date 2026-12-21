import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UsersClient } from "./users-client";
import type { Branch, Profile } from "@/types/database";

export const metadata = {
  title: "Manajemen User",
};

export default async function AdminUsersPage() {
  const me = await requireSuperAdmin();
  const supabase = await createClient();
  const [usersRes, branchesRes] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, full_name, email, role, is_active, branch_id, created_at, branches(name, is_active)")
      .order("created_at", { ascending: false }),
    supabase
      .from("branches")
      .select("id, code, name, address, phone, is_active, created_at, updated_at")
      .order("name", { ascending: true }),
  ]);

  const users: Profile[] = (usersRes.data ?? []).map((u) => {
    const branch = Array.isArray(u.branches) ? u.branches[0] : u.branches;
    return {
      id: u.id as string,
      full_name: u.full_name as string,
      email: u.email as string,
      role: u.role as Profile["role"],
      is_active: u.is_active as boolean,
      branch_id: (u.branch_id as string | null) ?? null,
      branch_name: (branch as { name?: string } | null)?.name ?? null,
      branch_is_active: (branch as { is_active?: boolean } | null)?.is_active ?? null,
      created_at: u.created_at as string,
    };
  });

  return (
    <UsersClient
      users={users}
      branches={(branchesRes.data ?? []) as Branch[]}
      currentUserId={me.id}
    />
  );
}
