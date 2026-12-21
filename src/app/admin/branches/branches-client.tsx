"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Loader2, Pencil, Plus, X } from "lucide-react";
import { saveBranchAction, toggleBranchActiveAction } from "@/actions/admin-branches";
import { formatDateId } from "@/lib/utils";
import { DataTable, SortHeader } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Branch } from "@/types/database";

export interface BranchRow extends Branch {
  student_count: number;
}

export function BranchesClient({ branches }: { branches: BranchRow[] }) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<BranchRow | null>(null);
  const [saving, setSaving] = useState(false);

  function openCreate() {
    setEditing(null);
    setFormOpen(true);
  }

  function openEdit(branch: BranchRow) {
    setEditing(branch);
    setFormOpen(true);
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData(e.currentTarget);
      if (editing) fd.set("id", editing.id);
      const res = await saveBranchAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan cabang.");
        return;
      }
      toast.success(editing ? "Data cabang diperbarui." : "Cabang baru berhasil ditambahkan.");
      setFormOpen(false);
      setEditing(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo<ColumnDef<BranchRow>[]>(
    () => [
      {
        accessorKey: "code",
        header: "Kode",
        cell: ({ row }) => (
          <div>
            <p className="font-mono text-xs font-semibold text-amber-400">{row.original.code}</p>
            <p className="font-mono text-[10px] text-neutral-500">{row.original.id.slice(0, 8)}…</p>
          </div>
        ),
      },
      {
        accessorKey: "name",
        header: ({ column }) => (
          <SortHeader
            label="Nama Cabang"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
          />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-white">{row.original.name}</p>
            <p className="text-xs text-slate-500">{row.original.address || "-"}</p>
          </div>
        ),
      },
      {
        accessorKey: "phone",
        header: "Telepon",
        cell: ({ row }) => <span className="text-xs">{row.original.phone || "-"}</span>,
      },
      {
        accessorKey: "student_count",
        header: "Siswa",
        cell: ({ row }) => (
          <Badge variant="secondary">{row.original.student_count} siswa</Badge>
        ),
      },
      {
        accessorKey: "is_active",
        header: "Status",
        cell: ({ row }) => (
          <button
            type="button"
            onClick={async () => {
              const res = await toggleBranchActiveAction(row.original.id, !row.original.is_active);
              if (res.ok) {
                toast.success(
                  row.original.is_active ? "Cabang dinonaktifkan." : "Cabang diaktifkan.",
                );
                router.refresh();
              } else toast.error(res.error);
            }}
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
          <button
            type="button"
            aria-label="Edit cabang"
            className="rounded p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
            onClick={() => openEdit(row.original)}
          >
            <Pencil className="h-4 w-4" />
          </button>
        ),
      },
    ],
    [router],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manajemen Cabang
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola cabang perguruan, status aktif, dan pantau jumlah siswa per cabang.
          </p>
        </div>
        <Button type="button" variant="crimson" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Tambah Cabang
        </Button>
      </div>

      {formOpen && (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{editing ? `Edit Cabang: ${editing.name}` : "Tambah Cabang Baru"}</CardTitle>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => {
                setFormOpen(false);
                setEditing(null);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form key={editing?.id ?? "new"} onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="b-code">Kode Cabang (Unik) *</Label>
                <Input
                  id="b-code"
                  name="code"
                  defaultValue={editing?.code ?? ""}
                  placeholder="Misal: LNT"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-name">Nama Cabang *</Label>
                <Input
                  id="b-name"
                  name="name"
                  defaultValue={editing?.name ?? ""}
                  placeholder="Walet Hitam Cabang ..."
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-phone">Nomor Telepon</Label>
                <Input
                  id="b-phone"
                  name="phone"
                  defaultValue={editing?.phone ?? ""}
                  placeholder="08xxxxxxxxxx"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="b-addr">Alamat</Label>
                <Input
                  id="b-addr"
                  name="address"
                  defaultValue={editing?.address ?? ""}
                  placeholder="Alamat lengkap cabang"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-active">Status</Label>
                <select
                  id="b-active"
                  name="is_active"
                  defaultValue={editing ? String(editing.is_active) : "true"}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="true">Aktif</option>
                  <option value="false">Nonaktif</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setFormOpen(false);
                    setEditing(null);
                  }}
                >
                  Batal
                </Button>
                <Button type="submit" variant="crimson" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? "Simpan Perubahan" : "Simpan Cabang"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={branches} searchPlaceholder="Cari kode, nama, atau alamat cabang..." />
    </div>
  );
}
