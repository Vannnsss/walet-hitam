"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Loader2, Pencil, ShieldCheck, Trash2, Upload, X } from "lucide-react";
import {
  deleteStudentAction,
  deleteStudentDocumentAction,
  getSignedDocumentUrlAction,
  updateStudentAction,
  updateStudentStatusAction,
  uploadStudentDocumentAction,
  type StudentDocField,
} from "@/actions/admin-students";
import { prepareUploadFile } from "@/lib/compress-image";
import { EDUCATION_LEVEL_LABELS } from "@/lib/ipsi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Belt, StudentStatus } from "@/types/database";

export interface EditableStudent {
  id: string;
  registration_number: string;
  full_name: string;
  nik: string;
  gender: "putra" | "putri";
  birth_place: string;
  birth_date: string;
  phone: string;
  parent_name: string;
  parent_phone: string;
  address: string;
  school_name: string;
  education_level: string;
  current_belt_id: string;
  height_cm: number | null;
  weight_kg: number | null;
  status: StudentStatus;
  notes: string | null;
}

export function StudentDetailActions({
  student,
  belts,
  isSuperAdmin,
  documents,
}: {
  student: EditableStudent;
  belts: Belt[];
  isSuperAdmin: boolean;
  documents: { field: StudentDocField; label: string; path: string | null }[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StudentStatus>(student.status);
  const [notes, setNotes] = useState(student.notes ?? "");
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [loadingDoc, setLoadingDoc] = useState<string | null>(null);
  const [busyField, setBusyField] = useState<StudentDocField | null>(null);

  async function handleSave(nextStatus: StudentStatus) {
    setSaving(true);
    try {
      const res = await updateStudentStatusAction(student.id, nextStatus, notes);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui status.");
        return;
      }
      setStatus(nextStatus);
      toast.success("Status verifikasi siswa diperbarui.");
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleEditSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const fd = new FormData(e.currentTarget);
      fd.append("id", student.id);
      const res = await updateStudentAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal memperbarui biodata siswa.");
        return;
      }
      toast.success("Data siswa & No. Induk Periode berhasil diperbarui.");
      setEditing(false);
      router.refresh();
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleOpenDoc(path: string, label: string) {
    setLoadingDoc(path);
    try {
      const res = await getSignedDocumentUrlAction(path);
      if (!res.ok || !res.url) {
        toast.error(res.error ?? `Gagal membuka ${label}.`);
        return;
      }
      window.open(res.url, "_blank", "noopener,noreferrer");
    } finally {
      setLoadingDoc(null);
    }
  }

  async function handleUploadDoc(field: StudentDocField, label: string, rawFile: File) {
    setBusyField(field);
    try {
      const processed = await prepareUploadFile(rawFile, { allowPdf: field !== "photo_url" });
      const fd = new FormData();
      fd.append("student_id", student.id);
      fd.append("field", field);
      fd.append("file", processed);
      const res = await uploadStudentDocumentAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? `Gagal mengunggah ${label}.`);
        return;
      }
      toast.success(`${label} berhasil diperbarui.`);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : `File ${label} tidak valid.`);
    } finally {
      setBusyField(null);
    }
  }

  async function handleDeleteDoc(field: StudentDocField, label: string) {
    if (!confirm(`Hapus berkas "${label}" siswa ini?`)) return;
    setBusyField(field);
    try {
      const res = await deleteStudentDocumentAction(student.id, field);
      if (!res.ok) {
        toast.error(res.error ?? `Gagal menghapus ${label}.`);
        return;
      }
      toast.success(`${label} dihapus.`);
      router.refresh();
    } finally {
      setBusyField(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Full Edit Form */}
      <div className="flex justify-end">
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing((v) => !v)}>
          {editing ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
          {editing ? "Tutup Edit" : "Edit Data & No. Induk Periode"}
        </Button>
      </div>

      {editing && (
        <Card className="border-amber-400/30">
          <CardHeader>
            <CardTitle>Edit Biodata &amp; No. Induk Periode</CardTitle>
            <CardDescription>Perbarui seluruh data siswa termasuk No. Induk Periode.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleEditSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="e-reg">No. Induk Periode *</Label>
                <Input id="e-reg" name="registration_number" defaultValue={student.registration_number} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-name">Nama Lengkap *</Label>
                <Input id="e-name" name="full_name" defaultValue={student.full_name} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-nik">NIK (16 digit) *</Label>
                <Input id="e-nik" name="nik" maxLength={16} defaultValue={student.nik} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-gender">Jenis Kelamin *</Label>
                <select id="e-gender" name="gender" defaultValue={student.gender} className="h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white">
                  <option value="putra">Putra</option>
                  <option value="putri">Putri</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-bp">Tempat Lahir *</Label>
                <Input id="e-bp" name="birth_place" defaultValue={student.birth_place} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-bd">Tanggal Lahir *</Label>
                <Input id="e-bd" name="birth_date" type="date" defaultValue={student.birth_date} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-phone">No. WA *</Label>
                <Input id="e-phone" name="phone" defaultValue={student.phone} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-pname">Nama Orang Tua *</Label>
                <Input id="e-pname" name="parent_name" defaultValue={student.parent_name} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-pphone">No. WA Orang Tua *</Label>
                <Input id="e-pphone" name="parent_phone" defaultValue={student.parent_phone} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-school">Sekolah / Instansi *</Label>
                <Input id="e-school" name="school_name" defaultValue={student.school_name} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-edu">Pendidikan *</Label>
                <select id="e-edu" name="education_level" defaultValue={student.education_level} className="h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white">
                  {Object.entries(EDUCATION_LEVEL_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-belt">Sabuk Saat Ini *</Label>
                <select id="e-belt" name="current_belt_id" defaultValue={student.current_belt_id} className="h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white">
                  {belts.map((b) => (
                    <option key={b.id} value={b.id}>{b.level_order}. {b.name}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-h">Tinggi Badan (cm)</Label>
                <Input id="e-h" name="height_cm" type="number" step="0.5" defaultValue={student.height_cm ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-w">Berat Badan (kg)</Label>
                <Input id="e-w" name="weight_kg" type="number" step="0.1" defaultValue={student.weight_kg ?? ""} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="e-status">Status *</Label>
                <select id="e-status" name="status" defaultValue={student.status} className="h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white">
                  <option value="pending">Pending</option>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                  <option value="rejected">Ditolak</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="e-addr">Alamat Lengkap *</Label>
                <Input id="e-addr" name="address" defaultValue={student.address} required />
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="e-notes">Catatan</Label>
                <Input id="e-notes" name="notes" defaultValue={student.notes ?? ""} />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="button" variant="outline" onClick={() => setEditing(false)}>Batal</Button>
                <Button type="submit" variant="default" disabled={savingEdit}>
                  {savingEdit && <Loader2 className="h-4 w-4 animate-spin" />} Simpan Perubahan
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Verifikasi */}
        <Card>
          <CardHeader>
            <CardTitle>Verifikasi &amp; Catatan</CardTitle>
            <CardDescription>
              Status saat ini: <Badge variant={status === "active" ? "success" : status === "pending" ? "gold" : "crimson"}>{status}</Badge>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="rev-notes">Catatan Verifikasi / Revisi Berkas</Label>
              <textarea
                id="rev-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Foto akta kurang jelas, mohon kirim ulang."
                className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-neutral-500"
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="default" disabled={saving} onClick={() => handleSave("active")}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />} Approve (Aktif)
              </Button>
              <Button type="button" variant="gold" disabled={saving} onClick={() => handleSave("pending")}>
                Pending / Revisi
              </Button>
              <Button type="button" variant="destructive" disabled={saving} onClick={() => handleSave("rejected")}>
                Reject
              </Button>
              {isSuperAdmin && (
                <Button
                  type="button"
                  variant="outline"
                  className="ml-auto text-red-400"
                  onClick={async () => {
                    if (!confirm("Hapus permanen data siswa ini?")) return;
                    const res = await deleteStudentAction(student.id);
                    if (res.ok) {
                      toast.success("Data siswa dihapus.");
                      router.push("/admin/students");
                    } else {
                      toast.error(res.error);
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" /> Hapus Permanen
                </Button>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Berkas Privat */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-400" /> Berkas Siswa (Privat)
            </CardTitle>
            <CardDescription>
              Tautan Signed URL dibuat on-demand dan berlaku 60 detik.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {documents.map((doc) => {
              const isBusy = busyField === doc.field;
              return (
                <div
                  key={doc.field}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/10 px-3 py-2.5 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-neutral-200">{doc.label}</p>
                    <p className="text-[11px] text-neutral-500">
                      {doc.path ? "Tersimpan di bucket privat" : "Belum diunggah"}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {doc.path && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={loadingDoc === doc.path || isBusy}
                        onClick={() => handleOpenDoc(doc.path!, doc.label)}
                      >
                        {loadingDoc === doc.path ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <ExternalLink className="h-3.5 w-3.5" />
                        )}
                        Buka
                      </Button>
                    )}

                    <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-white/15 bg-white/[0.04] px-2.5 text-xs font-medium text-neutral-100 hover:bg-white/[0.08]">
                      {isBusy ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Upload className="h-3.5 w-3.5" />
                      )}
                      {doc.path ? "Ganti" : "Upload"}
                      <input
                        type="file"
                        className="sr-only"
                        disabled={isBusy}
                        accept={
                          doc.field === "photo_url"
                            ? "image/jpeg,image/png,image/webp"
                            : "image/jpeg,image/png,image/webp,application/pdf"
                        }
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          e.target.value = "";
                          if (file) handleUploadDoc(doc.field, doc.label, file);
                        }}
                      />
                    </label>

                    {doc.path && (
                      <Button
                        type="button"
                        variant="destructive"
                        size="icon"
                        className="h-8 w-8"
                        aria-label={`Hapus ${doc.label}`}
                        disabled={isBusy}
                        onClick={() => handleDeleteDoc(doc.field, doc.label)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
