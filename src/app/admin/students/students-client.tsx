"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Loader2, Plus, X } from "lucide-react";
import { createStudentManualAction, getSignedDocumentUrlsBatchAction } from "@/actions/admin-students";
import { AGE_GROUP_LABELS, EDUCATION_LEVEL_LABELS, getIpsiAgeGroup } from "@/lib/ipsi";
import { downloadExcel } from "@/lib/csv";
import { DataTable, SortHeader } from "@/components/admin/data-table";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Belt, Branch, StudentStatus } from "@/types/database";

export interface StudentRow {
  id: string;
  registration_number: string;
  full_name: string;
  nik: string;
  gender: "putra" | "putri";
  birth_place: string;
  birth_date: string;
  address: string;
  phone: string;
  parent_name: string;
  parent_phone: string;
  school_name: string;
  education_level: string;
  branch_id: string | null;
  branch_name: string;
  current_belt_id: string;
  belt_name: string;
  belt_color: string;
  height_cm: number | null;
  weight_kg: number | null;
  photo_url: string | null;
  birth_cert_url: string | null;
  kk_url: string | null;
  health_cert_url: string | null;
  parent_consent_url: string | null;
  student_statement_url: string | null;
  status: StudentStatus;
  notes: string | null;
  created_at: string;
}

const statusMeta: Record<StudentStatus, { label: string; variant: "gold" | "success" | "secondary" | "crimson" }> = {
  pending: { label: "Pending", variant: "gold" },
  active: { label: "Aktif", variant: "success" },
  inactive: { label: "Nonaktif", variant: "secondary" },
  rejected: { label: "Ditolak", variant: "crimson" },
};

export function StudentsClient({
  students,
  belts,
  branches = [],
  isSuperAdmin = false,
  initialStatusFilter = "all",
  initialBranchFilter = "all",
}: {
  students: StudentRow[];
  belts: Belt[];
  branches?: Branch[];
  isSuperAdmin?: boolean;
  initialStatusFilter?: string;
  initialBranchFilter?: string;
}) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState(initialStatusFilter);
  const [beltFilter, setBeltFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState(initialBranchFilter);
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(
    () =>
      students.filter((s) => {
        if (statusFilter !== "all" && s.status !== statusFilter) return false;
        if (beltFilter !== "all" && s.current_belt_id !== beltFilter) return false;
        if (isSuperAdmin && branchFilter !== "all" && s.branch_id !== branchFilter) return false;
        return true;
      }),
    [students, statusFilter, beltFilter, branchFilter, isSuperAdmin],
  );

  const columns = useMemo<ColumnDef<StudentRow>[]>(
    () => [
      {
        accessorKey: "registration_number",
        header: "No. Induk Periode",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-neutral-300">
            {row.original.registration_number}
          </span>
        ),
      },
      {
        accessorKey: "full_name",
        header: ({ column }) => (
          <SortHeader label="Nama Siswa" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")} />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-white">{row.original.full_name}</p>
            <p className="text-xs text-slate-500">{row.original.school_name}</p>
          </div>
        ),
      },
      {
        accessorKey: "gender",
        header: "L/P",
        cell: ({ row }) => (row.original.gender === "putra" ? "Putra" : "Putri"),
      },
      {
        id: "age_group",
        header: "Gol. Usia IPSI",
        cell: ({ row }) => {
          const ag = getIpsiAgeGroup(row.original.birth_date);
          return <span className="text-xs">{ag ? AGE_GROUP_LABELS[ag] : "-"}</span>;
        },
      },
      {
        accessorKey: "branch_name",
        header: "Cabang",
        cell: ({ row }) => <span className="text-xs text-neutral-300">{row.original.branch_name}</span>,
      },
      {
        accessorKey: "belt_name",
        header: "Sabuk",
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium">
            <span
              className="h-3 w-3 rounded-full border border-slate-300"
              style={{ backgroundColor: row.original.belt_color }}
            />
            {row.original.belt_name}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
          const st = statusMeta[row.original.status];
          return <Badge variant={st.variant}>{st.label}</Badge>;
        },
      },
      {
        id: "actions",
        header: "Detail",
        cell: ({ row }) => (
          <Link
            href={`/admin/students/${row.original.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Eye className="h-3.5 w-3.5" /> Detail
          </Link>
        ),
      },
    ],
    [],
  );

  async function handleManualSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData(e.currentTarget);
      const res = await createStudentManualAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menambah siswa.");
        return;
      }
      toast.success("Siswa berhasil ditambahkan.");
      setAddOpen(false);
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
            Manajemen Data Siswa
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Verifikasi pendaftar, tinjau berkas (Signed URL privat), dan export Excel data atlet.
          </p>
        </div>
        <Button type="button" variant="crimson" onClick={() => setAddOpen((v) => !v)}>
          <Plus className="h-4 w-4" /> Tambah Siswa Manual
        </Button>
      </div>

      {addOpen && (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tambah Siswa Manual</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={() => setAddOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleManualSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="m-reg">No. Induk Periode (opsional)</Label>
                <Input id="m-reg" name="registration_number" placeholder="Otomatis jika dikosongkan" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-name">Nama Lengkap *</Label>
                <Input id="m-name" name="full_name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-nik">NIK (16 digit) *</Label>
                <Input id="m-nik" name="nik" maxLength={16} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-gender">Jenis Kelamin *</Label>
                <select id="m-gender" name="gender" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                  <option value="putra">Putra</option>
                  <option value="putri">Putri</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-bp">Tempat Lahir *</Label>
                <Input id="m-bp" name="birth_place" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-bd">Tanggal Lahir *</Label>
                <Input id="m-bd" name="birth_date" type="date" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-phone">No. WA *</Label>
                <Input id="m-phone" name="phone" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-pname">Nama Orang Tua *</Label>
                <Input id="m-pname" name="parent_name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-pphone">No. WA Orang Tua *</Label>
                <Input id="m-pphone" name="parent_phone" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-school">Sekolah / Instansi *</Label>
                <Input id="m-school" name="school_name" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-edu">Pendidikan *</Label>
                <select id="m-edu" name="education_level" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                  {Object.entries(EDUCATION_LEVEL_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-belt">Sabuk *</Label>
                <select id="m-belt" name="current_belt_id" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                  {belts.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              {isSuperAdmin && (
                <div className="space-y-1.5">
                  <Label htmlFor="m-branch">Cabang *</Label>
                  <select id="m-branch" name="branch_id" required className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                    <option value="">-- Pilih Cabang --</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} — {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div className="space-y-1.5">
                <Label htmlFor="m-status">Status *</Label>
                <select id="m-status" name="status" defaultValue="active" className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900">
                  <option value="active">Aktif</option>
                  <option value="pending">Pending</option>
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="m-addr">Alamat Lengkap *</Label>
                <Input id="m-addr" name="address" required />
              </div>
              <div className="flex justify-end gap-2 sm:col-span-2 lg:col-span-3">
                <Button type="button" variant="outline" onClick={() => setAddOpen(false)}>Batal</Button>
                <Button type="submit" variant="crimson" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />} Simpan Siswa
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={filtered}
        searchPlaceholder="Cari nama, no. reg, sekolah..."
        toolbarExtra={
          <>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">Semua Status</option>
              <option value="pending">Pending</option>
              <option value="active">Aktif</option>
              <option value="inactive">Nonaktif</option>
              <option value="rejected">Ditolak</option>
            </select>
            {isSuperAdmin && (
              <select
                value={branchFilter}
                onChange={(e) => setBranchFilter(e.target.value)}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="all">Semua Cabang</option>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.code} — {b.name}
                  </option>
                ))}
              </select>
            )}
            <select
              value={beltFilter}
              onChange={(e) => setBeltFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="all">Semua Sabuk</option>
              {belts.map((b) => (
                <option key={b.id} value={b.id}>Sabuk {b.name}</option>
              ))}
            </select>
          </>
        }
        onExportCsv={async (rows) => {
          const allPaths = rows.flatMap((r) =>
            [
              r.photo_url,
              r.birth_cert_url,
              r.kk_url,
              r.health_cert_url,
              r.parent_consent_url,
              r.student_statement_url,
            ].filter((p): p is string => Boolean(p)),
          );
          let urlMap: Record<string, string> = {};
          if (allPaths.length > 0) {
            const signed = await getSignedDocumentUrlsBatchAction(allPaths);
            if (!signed.ok) {
              toast.error(signed.error ?? "Gagal membuat tautan berkas.");
              return;
            }
            urlMap = signed.urls;
          }

          const toUrl = (p: string | null) => (p ? urlMap[p] ?? "" : "");
          downloadExcel(
            `data-siswa-${new Date().toISOString().slice(0, 10)}.xlsx`,
            "Data Siswa",
            [
              "No. Induk Periode",
              "Cabang",
              "Nama Lengkap",
              "NIK",
              "Jenis Kelamin",
              "Tempat Lahir",
              "Tanggal Lahir",
              "Gol. Usia IPSI",
              "Alamat Lengkap",
              "No. WA",
              "Nama Orang Tua / Wali",
              "No. WA Orang Tua",
              "Asal Sekolah",
              "Tingkat Pendidikan",
              "Sabuk",
              "Tinggi Badan (cm)",
              "Berat Badan (kg)",
              "Status",
              "Catatan",
              "Tanggal Daftar",
              "Link Pas Foto 3x4",
              "Link Akta Kelahiran",
              "Link Kartu Keluarga / KTP / KIA",
              "Link Sertifikat",
              "Link Surat Izin Orang Tua",
              "Link Surat Pernyataan Siswa",
            ],
            rows.map((r) => {
              const ag = getIpsiAgeGroup(r.birth_date);
              return [
                r.registration_number,
                r.branch_name,
                r.full_name,
                r.nik,
                r.gender === "putra" ? "Putra" : "Putri",
                r.birth_place,
                r.birth_date,
                ag ? AGE_GROUP_LABELS[ag] : "",
                r.address,
                r.phone,
                r.parent_name,
                r.parent_phone,
                r.school_name,
                EDUCATION_LEVEL_LABELS[r.education_level as keyof typeof EDUCATION_LEVEL_LABELS] ??
                  r.education_level,
                r.belt_name,
                r.height_cm ?? "",
                r.weight_kg ?? "",
                r.status,
                r.notes ?? "",
                r.created_at,
                toUrl(r.photo_url),
                toUrl(r.birth_cert_url),
                toUrl(r.kk_url),
                toUrl(r.health_cert_url),
                toUrl(r.parent_consent_url),
                toUrl(r.student_statement_url),
              ];
            }),
            [20, 21, 22, 23, 24, 25],
          );
          toast.success("File Excel (.xlsx) data siswa lengkap berhasil diunduh.");
        }}
      />
    </div>
  );
}
