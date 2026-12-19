import { requireSuperAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { UsersClient } from "./users-client";
import type { Profile } from "@/types/database";

export const metadata = {
  title: "Manajemen User",
};

export default async function AdminUsersPage() {
  const me = await requireSuperAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, created_at")
    .order("created_at", { ascending: false });

  return <UsersClient users={(data ?? []) as Profile[]} currentUserId={me.id} />;
}
