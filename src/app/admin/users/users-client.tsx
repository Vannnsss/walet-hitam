"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Loader2, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  createUserAction,
  deleteUserAction,
  toggleUserActiveAction,
  updateUserBranchAction,
  updateUserNameAction,
  updateUserRoleAction,
} from "@/actions/admin-users";
import { formatDateId } from "@/lib/utils";
import { DataTable, SortHeader } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Branch, Profile, UserRole } from "@/types/database";

export function UsersClient({
  users,
  branches,
  currentUserId,
}: {
  users: Profile[];
  branches: Branch[];
  currentUserId: string;
}) {
  const router = useRouter();
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newRole, setNewRole] = useState<UserRole>("admin");
  const activeBranches = useMemo(() => branches.filter((b) => b.is_active), [branches]);

  async function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const formEl = e.currentTarget;
      const res = await createUserAction(new FormData(formEl));
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menambah user.");
        return;
      }
      toast.success("Akun baru berhasil dibuat.");
      formEl.reset();
      setAddOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo<ColumnDef<Profile>[]>(
    () => [
      {
        accessorKey: "full_name",
        header: ({ column }) => (
          <SortHeader label="Nama" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")} />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-white">
              {row.original.full_name || "-"}{" "}
              {row.original.id === currentUserId && <Badge variant="gold">Anda</Badge>}
            </p>
            <p className="text-xs text-slate-500">{row.original.email}</p>
          </div>
        ),
      },
      {
        accessorKey: "role",
        header: "Role",
        cell: ({ row }) => (
          <select
            value={row.original.role}
            disabled={row.original.id === currentUserId}
            onChange={async (e) => {
              const res = await updateUserRoleAction(row.original.id, e.target.value as UserRole);
              if (res.ok) {
                toast.success("Role user diperbarui.");
                router.refresh();
              } else toast.error(res.error);
            }}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin Cabang</option>
            <option value="student">Siswa / Wali</option>
          </select>
        ),
      },
      {
        accessorKey: "branch_id",
        header: "Cabang",
        cell: ({ row }) =>
          row.original.role === "admin" ? (
            <select
              value={row.original.branch_id ?? ""}
              onChange={async (e) => {
                const res = await updateUserBranchAction(row.original.id, e.target.value);
                if (res.ok) {
                  toast.success("Cabang admin diperbarui.");
                  router.refresh();
                } else toast.error(res.error);
              }}
              className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="">-- Pilih Cabang --</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.code} — {b.name}
                  {!b.is_active ? " (Nonaktif)" : ""}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-neutral-500">
              {row.original.role === "super_admin" ? "Semua Cabang" : "-"}
            </span>
          ),
      },
      {
        accessorKey: "is_active",
        header: "Status",
        cell: ({ row }) => (
          <button
            type="button"
            disabled={row.original.id === currentUserId}
            onClick={async () => {
              const res = await toggleUserActiveAction(row.original.id, !row.original.is_active);
              if (res.ok) {
                toast.success(row.original.is_active ? "Akun dinonaktifkan." : "Akun diaktifkan.");
                router.refresh();
              } else toast.error(res.error);
            }}
            className="disabled:opacity-60"
          >
            <Badge variant={row.original.is_active ? "success" : "crimson"}>
              {row.original.is_active ? "Aktif" : "Nonaktif"}
            </Badge>
          </button>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Dibuat",
        cell: ({ row }) => formatDateId(row.original.created_at),
      },
      {
        id: "actions",
        header: "Aksi",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Edit nama"
              className="rounded p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
              onClick={async () => {
                const nextName = prompt("Ubah nama lengkap user:", row.original.full_name || "");
                if (nextName === null) return;
                const res = await updateUserNameAction(row.original.id, nextName);
                if (res.ok) {
                  toast.success("Nama user diperbarui.");
                  router.refresh();
                } else toast.error(res.error);
              }}
            >
              <Pencil className="h-4 w-4" />
            </button>
            {row.original.id !== currentUserId && (
              <button
                type="button"
                aria-label="Hapus user"
                className="rounded p-1.5 text-neutral-400 hover:bg-red-500/10 hover:text-red-400"
                onClick={async () => {
                  if (!confirm(`Hapus permanen akun "${row.original.email}"?`)) return;
                  const res = await deleteUserAction(row.original.id);
                  if (res.ok) {
                    toast.success("Akun user dihapus.");
                    router.refresh();
                  } else toast.error(res.error);
                }}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        ),
      },
    ],
    [branches, currentUserId, router],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manajemen User
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Khusus Super Admin: tambah akun admin/pelatih, atur role, dan aktif/nonaktifkan akun.
          </p>
        </div>
        <Button type="button" variant="crimson" onClick={() => setAddOpen((v) => !v)}>
          <Plus className="h-4 w-4" /> Tambah Admin / Pelatih
        </Button>
      </div>

      {addOpen && (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Buat Akun Baru</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={() => setAddOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <div className="space-y-1.5">
                <Label htmlFor="u-name">Nama Lengkap *</Label>
                <Input id="u-name" name="full_name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-email">Email *</Label>
                <Input id="u-email" name="email" type="email" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-pass">Password (min 8) *</Label>
                <Input id="u-pass" name="password" type="password" minLength={8} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="u-role">Role *</Label>
                <select
                  id="u-role"
                  name="role"
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as UserRole)}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="admin">Admin Cabang</option>
                  <option value="super_admin">Super Admin</option>
                  <option value="student">Siswa / Wali</option>
                </select>
              </div>
              {newRole === "admin" && (
                <div className="space-y-1.5">
                  <Label htmlFor="u-branch">Cabang *</Label>
                  <select
                    id="u-branch"
                    name="branch_id"
                    required
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">-- Pilih Cabang --</option>
                    {activeBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-5">
                <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Batal</Button>
                <Button type="submit" variant="crimson" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Buat Akun
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={users} searchPlaceholder="Cari nama atau email..." />
    </div>
  );
}
