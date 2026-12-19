"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Calendar, Loader2, MapPin, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import { deleteCompetitionAction, saveCompetitionAction } from "@/actions/admin-competitions";
import { prepareUploadFile } from "@/lib/compress-image";
import { formatDateId, formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Competition, CompetitionStatus } from "@/types/database";

const statusMeta: Record<CompetitionStatus, { label: string; variant: "secondary" | "success" | "gold" | "default" }> = {
  draft: { label: "Draft", variant: "secondary" },
  open: { label: "Open", variant: "success" },
  closed: { label: "Closed", variant: "gold" },
  finished: { label: "Finished", variant: "default" },
};

export function CompetitionsClient({
  competitions,
  participantCounts,
  isSuperAdmin,
}: {
  competitions: Competition[];
  participantCounts: Record<string, number>;
  isSuperAdmin: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<Partial<Competition> | null>(null);
  const [posterFile, setPosterFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData(e.currentTarget);
      if (posterFile) fd.append("poster", posterFile);
      const res = await saveCompetitionAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan event lomba.");
        return;
      }
      toast.success("Event lomba berhasil disimpan.");
      setEditing(null);
      setPosterFile(null);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manajemen Data Lomba
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola event kejuaraan, verifikasi peserta, perolehan medali, dan export CSV kontingen.
          </p>
        </div>
        <Button
          type="button"
          variant="crimson"
          onClick={() => {
            setPosterFile(null);
            setEditing({ status: "open", registration_fee: 0 });
          }}
        >
          <Plus className="h-4 w-4" /> Tambah Event Lomba
        </Button>
      </div>

      {editing && (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{editing.id ? "Edit Event Lomba" : "Tambah Event Lomba"}</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={() => setEditing(null)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {editing.id && <input type="hidden" name="id" value={editing.id} />}
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="c-title">Nama Event *</Label>
                <Input id="c-title" name="title" defaultValue={editing.title ?? ""} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-status">Status *</Label>
                <select
                  id="c-status"
                  name="status"
                  defaultValue={editing.status ?? "draft"}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="draft">Draft</option>
                  <option value="open">Open (Dibuka)</option>
                  <option value="closed">Closed (Ditutup)</option>
                  <option value="finished">Finished (Selesai)</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-loc">Lokasi *</Label>
                <Input id="c-loc" name="location" defaultValue={editing.location ?? ""} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-start">Tanggal Mulai *</Label>
                <Input id="c-start" name="start_date" type="date" defaultValue={editing.start_date ?? ""} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-end">Tanggal Selesai *</Label>
                <Input id="c-end" name="end_date" type="date" defaultValue={editing.end_date ?? ""} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-deadline">Batas Pendaftaran *</Label>
                <Input
                  id="c-deadline"
                  name="registration_deadline"
                  type="date"
                  defaultValue={editing.registration_deadline ?? ""}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-fee">Biaya Pendaftaran (Rp)</Label>
                <Input
                  id="c-fee"
                  name="registration_fee"
                  type="number"
                  min={0}
                  defaultValue={editing.registration_fee ?? 0}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="c-poster">Poster Event (opsional)</Label>
                <input
                  id="c-poster"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    try {
                      setPosterFile(await prepareUploadFile(f, { allowPdf: false }));
                    } catch (err) {
                      e.target.value = "";
                      toast.error(err instanceof Error ? err.message : "Gambar tidak valid.");
                    }
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-2 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:text-white"
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="c-desc">Deskripsi / Ketentuan Singkat</Label>
                <textarea
                  id="c-desc"
                  name="description"
                  rows={3}
                  defaultValue={editing.description ?? ""}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="button" variant="outline" onClick={() => setEditing(null)}>Batal</Button>
                <Button type="submit" variant="crimson" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan Event
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {competitions.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-sm text-slate-500">
            Belum ada event lomba. Klik &ldquo;Tambah Event Lomba&rdquo; untuk membuat yang pertama.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {competitions.map((c) => {
            const st = statusMeta[c.status];
            return (
              <Card key={c.id} className="flex flex-col">
                <CardHeader className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    <span className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                      {c.registration_fee > 0 ? formatRupiah(c.registration_fee) : "Gratis"}
                    </span>
                  </div>
                  <CardTitle className="mt-2">{c.title}</CardTitle>
                  <CardDescription className="space-y-1 pt-1 text-xs">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateId(c.start_date)} – {formatDateId(c.end_date)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" /> {c.location}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Users className="h-3.5 w-3.5" /> {participantCounts[c.id] ?? 0} peserta terdaftar
                    </span>
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex items-center gap-2">
                  <Link
                    href={`/admin/competitions/${c.id}`}
                    className={buttonVariants({ variant: "default", size: "sm", className: "flex-1" })}
                  >
                    Kelola Peserta
                  </Link>
                  <Button type="button" variant="outline" size="icon" onClick={() => setEditing(c)} aria-label="Edit">
                    <Pencil className="h-4 w-4" />
                  </Button>
                  {isSuperAdmin && (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Hapus"
                      onClick={async () => {
                        if (!confirm(`Hapus event "${c.title}"?`)) return;
                        const res = await deleteCompetitionAction(c.id);
                        if (res.ok) {
                          toast.success("Event dihapus.");
                          router.refresh();
                        } else {
                          toast.error(res.error);
                        }
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
