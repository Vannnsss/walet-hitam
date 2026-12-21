import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types/database";

export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, branch_id, created_at, branches(name, is_active)")
    .eq("id", user.id)
    .single();

  if (!data) return null;
  const branch = Array.isArray(data.branches) ? data.branches[0] : data.branches;
  return {
    id: data.id as string,
    full_name: data.full_name as string,
    email: data.email as string,
    role: data.role as Profile["role"],
    is_active: data.is_active as boolean,
    branch_id: (data.branch_id as string | null) ?? null,
    branch_name: (branch as { name?: string } | null)?.name ?? null,
    branch_is_active: (branch as { is_active?: boolean } | null)?.is_active ?? null,
    created_at: data.created_at as string,
  };
}

export async function requireAdmin(): Promise<Profile> {
  const profile = await getCurrentProfile();
  if (!profile || !profile.is_active || (profile.role !== "admin" && profile.role !== "super_admin")) {
    redirect("/login?error=unauthorized");
  }
  if (profile.role === "admin" && (!profile.branch_id || !profile.branch_is_active)) {
    redirect("/login?error=branch_inactive");
  }
  return profile;
}

export async function requireSuperAdmin(): Promise<Profile> {
  const profile = await requireAdmin();
  if (profile.role !== "super_admin") {
    redirect("/admin");
  }
  return profile;
}
