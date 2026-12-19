"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalLink, Loader2, ShieldCheck, Trash2 } from "lucide-react";
import {
  deleteStudentAction,
  getSignedDocumentUrlAction,
  updateStudentStatusAction,
} from "@/actions/admin-students";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { StudentStatus } from "@/types/database";

export function StudentDetailActions({
  studentId,
  initialStatus,
  initialNotes,
  isSuperAdmin,
  documents,
}: {
  studentId: string;
  initialStatus: StudentStatus;
  initialNotes: string;
  isSuperAdmin: boolean;
  documents: { label: string; path: string | null }[];
}) {
  const router = useRouter();
  const [status, setStatus] = useState<StudentStatus>(initialStatus);
  const [notes, setNotes] = useState(initialNotes);
  const [saving, setSaving] = useState(false);
  const [loadingDoc, setLoadingDoc] = useState<string | null>(null);

  async function handleSave(nextStatus: StudentStatus) {
    setSaving(true);
    try {
      const res = await updateStudentStatusAction(studentId, nextStatus, notes);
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

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Verifikasi */}
      <Card>
        <CardHeader>
          <CardTitle>Verifikasi & Catatan</CardTitle>
          <CardDescription>Status saat ini: <Badge variant={status === "active" ? "success" : status === "pending" ? "gold" : "crimson"}>{status}</Badge></CardDescription>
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
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="default" disabled={saving} onClick={() => handleSave("active")}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />} Approve (Aktif)
            </Button>
            <Button type="button" variant="gold" disabled={saving} onClick={() => handleSave("pending")}>
              Pending / Revisi
            </Button>
            <Button type="button" variant="crimson" disabled={saving} onClick={() => handleSave("rejected")}>
              Reject
            </Button>
            {isSuperAdmin && (
              <Button
                type="button"
                variant="outline"
                className="ml-auto text-red-600"
                onClick={async () => {
                  if (!confirm("Hapus permanen data siswa ini?")) return;
                  const res = await deleteStudentAction(studentId);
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
            <ShieldCheck className="h-5 w-5 text-emerald-600" /> Berkas Siswa (Privat)
          </CardTitle>
          <CardDescription>
            Tautan Signed URL dibuat on-demand dan berlaku 60 detik.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {documents.map((doc) => (
            <div
              key={doc.label}
              className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-sm dark:border-slate-800"
            >
              <span className="font-medium text-slate-800 dark:text-slate-200">{doc.label}</span>
              {doc.path ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={loadingDoc === doc.path}
                  onClick={() => handleOpenDoc(doc.path!, doc.label)}
                >
                  {loadingDoc === doc.path ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ExternalLink className="h-3.5 w-3.5" />
                  )}
                  Buka
                </Button>
              ) : (
                <span className="text-xs text-slate-400">Belum diunggah</span>
              )}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
