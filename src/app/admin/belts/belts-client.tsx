"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Award, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import {
  deleteBeltAction,
  deleteBeltHistoryAction,
  promoteStudentBeltAction,
  saveBeltAction,
} from "@/actions/admin-belts";
import { formatDateId } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Belt } from "@/types/database";

export interface BeltHistoryRow {
  id: string;
  student_name: string;
  from_belt: string;
  to_belt: string;
  promoted_at: string;
  examiner_name: string;
  notes: string | null;
}

export function BeltsClient({
  belts,
  students,
  histories,
  isSuperAdmin,
}: {
  belts: Belt[];
  students: { id: string; full_name: string; current_belt_id: string; belt_name: string }[];
  histories: BeltHistoryRow[];
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<Belt> | null>(null);
  const [savingBelt, setSavingBelt] = useState(false);
  const [promoting, setPromoting] = useState(false);

  async function handleSaveBelt(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingBelt(true);
    try {
      const fd = new FormData(e.currentTarget);
      const res = await saveBeltAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan sabuk.");
        return;
      }
      toast.success("Master sabuk berhasil disimpan.");
      setEditing(null);
      router.refresh();
    } finally {
      setSavingBelt(false);
    }
  }

  async function handlePromote(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPromoting(true);
    try {
      const formEl = e.currentTarget;
      const fd = new FormData(formEl);
      const res = await promoteStudentBeltAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mencatat kenaikan sabuk.");
        return;
      }
      toast.success("Kenaikan sabuk (UKT) berhasil dicatat!");
      formEl.reset();
      router.refresh();
    } finally {
      setPromoting(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manajemen Sabuk
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Master tingkatan sabuk dan pencatatan kenaikan tingkat (transaksi atomik ke riwayat siswa).
          </p>
        </div>
        {isSuperAdmin && (
          <Button
            type="button"
            variant="crimson"
            onClick={() =>
              setEditing({ name: "", level_order: belts.length + 1, color_hex: "#DC2626", min_months: 6, description: "" })
            }
          >
            <Plus className="h-4 w-4" /> Tambah Sabuk
          </Button>
        )}
      </div>

      {/* Form Master Sabuk (Super Admin) */}
      {isSuperAdmin && editing && (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader>
            <CardTitle>{editing.id ? "Edit Sabuk" : "Tambah Sabuk Baru"}</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveBelt} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {editing.id && <input type="hidden" name="id" value={editing.id} />}
              <div className="space-y-1.5">
                <Label htmlFor="b-name">Nama Sabuk *</Label>
                <Input id="b-name" name="name" defaultValue={editing.name} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-order">Urutan Level *</Label>
                <Input id="b-order" name="level_order" type="number" min={1} defaultValue={editing.level_order} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-color">Kode Warna (Hex) *</Label>
                <Input id="b-color" name="color_hex" defaultValue={editing.color_hex} placeholder="#DC2626" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="b-months">Min. Latihan (bulan)</Label>
                <Input id="b-months" name="min_months" type="number" min={0} defaultValue={editing.min_months ?? 6} />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-4">
                <Label htmlFor="b-desc">Deskripsi</Label>
                <Input id="b-desc" name="description" defaultValue={editing.description ?? ""} />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-4">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Batal</Button>
                <Button type="submit" variant="crimson" disabled={savingBelt}>
                  {savingBelt && <Loader2 className="h-4 w-4 animate-spin" />} Simpan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Master List */}
        <Card>
          <CardHeader>
            <CardTitle>Master Tingkatan Sabuk</CardTitle>
            <CardDescription>{isSuperAdmin ? "Klik edit untuk mengubah." : "Hanya Super Admin yang dapat mengubah master sabuk."}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {belts.map((belt) => (
              <div
                key={belt.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 dark:border-slate-800"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="h-5 w-5 rounded-full border border-slate-300"
                    style={{ backgroundColor: belt.color_hex }}
                  />
                  <div>
                    <p className="text-sm font-medium text-slate-900 dark:text-white">
                      {belt.level_order}. Sabuk {belt.name}
                    </p>
                    <p className="text-xs text-slate-500">
                      Min. {belt.min_months} bulan • {belt.description || "-"}
                    </p>
                  </div>
                </div>
                {isSuperAdmin && (
                  <div className="flex items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(belt)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={async () => {
                        if (!confirm(`Hapus sabuk "${belt.name}"?`)) return;
                        const res = await deleteBeltAction(belt.id);
                        if (res.ok) {
                          toast.success("Sabuk dihapus.");
                          router.refresh();
                        } else {
                          toast.error(res.error);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Form UKT */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Award className="h-5 w-5 text-amber-600" /> Catat Kenaikan Sabuk
            </CardTitle>
            <CardDescription>
              Otomatis memperbarui sabuk siswa dan menyimpan log ke riwayat kenaikan sabuk.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePromote} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="p-student">Pilih Siswa *</Label>
                <select
                  id="p-student"
                  name="student_id"
                  required
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="">-- Pilih Siswa --</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.full_name} (Saat ini: {s.belt_name})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="p-belt">Sabuk Tujuan *</Label>
                  <select
                    id="p-belt"
                    name="to_belt_id"
                    required
                    className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                  >
                    {belts.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.level_order}. {b.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-date">Tanggal Ujian *</Label>
                  <Input
                    id="p-date"
                    name="promoted_at"
                    type="date"
                    defaultValue={new Date().toISOString().slice(0, 10)}
                    required
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-examiner">Nama Penguji *</Label>
                <Input id="p-examiner" name="examiner_name" placeholder="Pelatih / Dewan Penguji" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="p-notes">Catatan (opsional)</Label>
                <Input id="p-notes" name="notes" placeholder="Lulus dengan nilai baik" />
              </div>
              <Button type="submit" variant="crimson" className="w-full" disabled={promoting}>
                {promoting && <Loader2 className="h-4 w-4 animate-spin" />} Simpan Kenaikan Sabuk
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* History */}
      <Card>
        <CardHeader>
          <CardTitle>Riwayat Kenaikan Sabuk Terbaru</CardTitle>
        </CardHeader>
        <CardContent>
          {histories.length === 0 ? (
            <p className="text-sm text-slate-500">Belum ada catatan UKT.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-4">Tanggal</th>
                    <th className="py-2 pr-4">Siswa</th>
                    <th className="py-2 pr-4">Kenaikan</th>
                    <th className="py-2 pr-4">Penguji</th>
                    <th className="py-2 pr-4">Catatan</th>
                    {isSuperAdmin && <th className="py-2">Aksi</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {histories.map((h) => (
                    <tr key={h.id}>
                      <td className="py-2.5 pr-4 whitespace-nowrap">{formatDateId(h.promoted_at)}</td>
                      <td className="py-2.5 pr-4 font-medium">{h.student_name}</td>
                      <td className="py-2.5 pr-4 whitespace-nowrap">{h.from_belt} → {h.to_belt}</td>
                      <td className="py-2.5 pr-4">{h.examiner_name}</td>
                      <td className="py-2.5 pr-4 text-slate-500">{h.notes || "-"}</td>
                      {isSuperAdmin && (
                        <td className="py-2.5">
                          <button
                            type="button"
                            aria-label="Hapus riwayat"
                            className="rounded p-1 text-neutral-400 hover:bg-red-500/10 hover:text-red-400"
                            onClick={async () => {
                              if (!confirm(`Hapus riwayat UKT "${h.student_name}"?`)) return;
                              const res = await deleteBeltHistoryAction(h.id);
                              if (res.ok) {
                                toast.success("Riwayat UKT dihapus.");
                                router.refresh();
                              } else toast.error(res.error);
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
