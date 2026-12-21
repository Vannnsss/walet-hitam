import Link from "next/link";
import { ArrowRight, Clock, Newspaper, Trophy, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { formatDateId } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BeltChart } from "@/components/admin/belt-chart";

export const metadata = {
  title: "Dashboard ERP",
};

const statusBadge: Record<string, { label: string; variant: "gold" | "success" | "secondary" | "crimson" }> = {
  pending: { label: "Pending", variant: "gold" },
  active: { label: "Aktif", variant: "success" },
  inactive: { label: "Nonaktif", variant: "secondary" },
  rejected: { label: "Ditolak", variant: "crimson" },
};

export default async function AdminDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ branch?: string }>;
}) {
  const profile = await requireAdmin();
  const params = await searchParams;
  const supabase = await createClient();
  const isSuperAdmin = profile.role === "super_admin";

  // Admin cabang wajib memakai branch_id dari session (abaikan ?branch= URL)
  const selectedBranchId = isSuperAdmin
    ? params.branch && params.branch !== "all"
      ? params.branch
      : null
    : profile.branch_id;

  let activeQuery = supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active");
  let pendingQuery = supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "pending");
  let allStudentBeltsQuery = supabase.from("students").select("current_belt_id");
  let recentQuery = supabase
    .from("students")
    .select("id, registration_number, full_name, status, created_at, belts(name)")
    .order("created_at", { ascending: false })
    .limit(6);

  if (selectedBranchId) {
    activeQuery = activeQuery.eq("branch_id", selectedBranchId);
    pendingQuery = pendingQuery.eq("branch_id", selectedBranchId);
    allStudentBeltsQuery = allStudentBeltsQuery.eq("branch_id", selectedBranchId);
    recentQuery = recentQuery.eq("branch_id", selectedBranchId);
  }

  const [activeRes, pendingRes, openCompRes, postsRes, beltsRes, allStudentBeltsRes, recentRes, branchesRes] =
    await Promise.all([
      activeQuery,
      pendingQuery,
      supabase.from("competitions").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("posts").select("id", { count: "exact", head: true }),
      supabase.from("belts").select("id, name, color_hex, level_order").order("level_order", { ascending: true }),
      allStudentBeltsQuery,
      recentQuery,
      isSuperAdmin
        ? supabase.from("branches").select("id, code, name").order("name", { ascending: true })
        : Promise.resolve({ data: [] }),
    ]);

  const countsByBelt = new Map<string, number>();
  for (const row of allStudentBeltsRes.data ?? []) {
    const id = row.current_belt_id as string;
    countsByBelt.set(id, (countsByBelt.get(id) ?? 0) + 1);
  }

  const chartData = (beltsRes.data ?? []).map((b) => ({
    name: b.name as string,
    count: countsByBelt.get(b.id as string) ?? 0,
    color: b.color_hex as string,
  }));

  const branchQueryParam = isSuperAdmin && selectedBranchId ? `&branch=${selectedBranchId}` : "";
  const kpis = [
    { label: "Siswa Aktif", value: activeRes.count ?? 0, icon: Users, href: `/admin/students?status=active${branchQueryParam}`, color: "text-emerald-500" },
    { label: "Menunggu Verifikasi", value: pendingRes.count ?? 0, icon: Clock, href: `/admin/students?status=pending${branchQueryParam}`, color: "text-amber-500" },
    { label: "Lomba Aktif", value: openCompRes.count ?? 0, icon: Trophy, href: "/admin/competitions", color: "text-amber-400" },
    { label: "Total Berita / Info", value: postsRes.count ?? 0, icon: Newspaper, href: "/admin/posts", color: "text-neutral-500 dark:text-neutral-400" },
  ];

  const recentStudents = (recentRes.data ?? []) as {
    id: string;
    registration_number: string;
    full_name: string;
    status: string;
    created_at: string;
    belts: { name: string } | { name: string }[] | null;
  }[];

  const branches = (branchesRes.data ?? []) as { id: string; code: string; name: string }[];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Overview Dashboard
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {isSuperAdmin
              ? "Ringkasan operasional seluruh cabang, verifikasi siswa, dan distribusi sabuk."
              : `Ringkasan operasional ${profile.branch_name ?? "cabang Anda"}.`}
          </p>
        </div>
        {isSuperAdmin && branches.length > 0 && (
          <form method="get" action="/admin" className="flex items-center gap-2">
            <select
              name="branch"
              defaultValue={selectedBranchId ?? "all"}
              className="h-9 rounded-lg border border-white/15 bg-[#141418] px-3 text-xs text-white"
            >
              <option value="all">Semua Cabang</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="h-9 rounded-lg border border-white/15 bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20"
            >
              Filter
            </button>
          </form>
        )}
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((item) => (
          <Link key={item.label} href={item.href} className="group">
            <Card className="transition-shadow hover:shadow-md">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wide">
                  {item.label}
                </CardDescription>
                <item.icon className={`h-4 w-4 ${item.color}`} />
              </CardHeader>
              <CardContent>
                <p className="text-3xl font-bold text-slate-900 dark:text-white">{item.value}</p>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Chart */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Distribusi Siswa per Sabuk</CardTitle>
            <CardDescription>Total seluruh pendaftar dan siswa aktif berdasarkan tingkatan sabuk.</CardDescription>
          </CardHeader>
          <CardContent>
            <BeltChart data={chartData} />
          </CardContent>
        </Card>

        {/* Recent Students */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Pendaftar Terbaru</CardTitle>
              <CardDescription>6 entri terakhir</CardDescription>
            </div>
            <Link
              href="/admin/students"
              className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 hover:underline dark:text-amber-400"
            >
              Semua <ArrowRight className="h-3 w-3" />
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentStudents.length === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-500">Belum ada pendaftar.</p>
            ) : (
              recentStudents.map((s) => {
                const belt = Array.isArray(s.belts) ? s.belts[0] : s.belts;
                const st = statusBadge[s.status] ?? { label: s.status, variant: "secondary" as const };
                return (
                  <Link
                    key={s.id}
                    href={`/admin/students/${s.id}`}
                    className="flex items-center justify-between rounded-lg border border-neutral-200 p-3 transition-colors hover:bg-neutral-50 dark:border-neutral-800 dark:hover:bg-neutral-800/50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {s.full_name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {s.registration_number} • Sabuk {belt?.name ?? "-"} • {formatDateId(s.created_at)}
                      </p>
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
