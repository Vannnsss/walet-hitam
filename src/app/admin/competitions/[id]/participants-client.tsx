"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { ExternalLink, Trash2 } from "lucide-react";
import {
  deleteCompetitionRegistrationAction,
  updateCompetitionRegistrationAction,
} from "@/actions/admin-competitions";
import { getSignedDocumentUrlAction } from "@/actions/admin-students";
import { AGE_GROUP_LABELS, CATEGORY_LABELS } from "@/lib/ipsi";
import { downloadExcel } from "@/lib/csv";
import { DataTable, SortHeader } from "@/components/admin/data-table";
import type { AgeGroup, CompetitionCategory, Medal, VerificationStatus } from "@/types/database";

export interface ParticipantRow {
  id: string;
  competition_id: string;
  student_id: string;
  registration_number: string;
  student_name: string;
  gender: "putra" | "putri";
  age_group: AgeGroup;
  category: CompetitionCategory;
  sub_category: string | null;
  weight_class: string | null;
  recorded_weight_kg: number | null;
  payment_proof_url: string | null;
  verification_status: VerificationStatus;
  medal: Medal;
}

export function ParticipantsClient({
  competitionTitle,
  participants,
  isSuperAdmin = false,
}: {
  competitionTitle: string;
  participants: ParticipantRow[];
  isSuperAdmin?: boolean;
}) {
  const router = useRouter();
  const [catFilter, setCatFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(
    () =>
      participants.filter((p) => {
        if (catFilter !== "all" && p.category !== catFilter) return false;
        if (statusFilter !== "all" && p.verification_status !== statusFilter) return false;
        return true;
      }),
    [participants, catFilter, statusFilter],
  );

  const columns = useMemo<ColumnDef<ParticipantRow>[]>(
    () => [
      {
        accessorKey: "student_name",
        header: ({ column }) => (
          <SortHeader label="Atlet" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")} />
        ),
        cell: ({ row }) => (
          <div>
            <p className="font-medium text-slate-900 dark:text-white">{row.original.student_name}</p>
            <p className="font-mono text-xs text-slate-500">
              {row.original.registration_number} • {row.original.gender === "putra" ? "Putra" : "Putri"}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "age_group",
        header: "Gol. Usia",
        cell: ({ row }) => (
          <span className="text-xs">{AGE_GROUP_LABELS[row.original.age_group] ?? row.original.age_group}</span>
        ),
      },
      {
        accessorKey: "category",
        header: "Kategori / Kelas",
        cell: ({ row }) => (
          <div className="text-xs">
            <p className="font-medium">{CATEGORY_LABELS[row.original.category]}</p>
            <p className="text-slate-500">
              {row.original.weight_class || row.original.sub_category || "-"}
              {row.original.recorded_weight_kg ? ` (${row.original.recorded_weight_kg} kg)` : ""}
            </p>
          </div>
        ),
      },
      {
        id: "proof",
        header: "Bukti Bayar",
        cell: ({ row }) =>
          row.original.payment_proof_url ? (
            <button
              type="button"
              className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:underline"
              onClick={async () => {
                const res = await getSignedDocumentUrlAction(row.original.payment_proof_url!);
                if (res.ok && res.url) window.open(res.url, "_blank", "noopener,noreferrer");
                else toast.error(res.error ?? "Gagal membuka bukti bayar.");
              }}
            >
              <ExternalLink className="h-3.5 w-3.5" /> Lihat
            </button>
          ) : (
            <span className="text-xs text-slate-400">-</span>
          ),
      },
      {
        accessorKey: "verification_status",
        header: "Verifikasi",
        cell: ({ row }) => (
          <select
            value={row.original.verification_status}
            onChange={async (e) => {
              const next = e.target.value as VerificationStatus;
              const res = await updateCompetitionRegistrationAction(
                row.original.id,
                row.original.competition_id,
                next,
                row.original.medal,
              );
              if (res.ok) {
                toast.success("Status verifikasi diperbarui.");
                router.refresh();
              } else toast.error(res.error);
            }}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="revision">Revisi</option>
            <option value="rejected">Rejected</option>
          </select>
        ),
      },
      {
        accessorKey: "medal",
        header: "Medali",
        cell: ({ row }) => (
          <select
            value={row.original.medal}
            onChange={async (e) => {
              const next = e.target.value as Medal;
              const res = await updateCompetitionRegistrationAction(
                row.original.id,
                row.original.competition_id,
                row.original.verification_status,
                next,
              );
              if (res.ok) {
                toast.success("Medali diperbarui.");
                router.refresh();
              } else toast.error(res.error);
            }}
            className="h-8 rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="none">Peserta</option>
            <option value="gold">🥇 Emas</option>
            <option value="silver">🥈 Perak</option>
            <option value="bronze">🥉 Perunggu</option>
          </select>
        ),
      },
      ...(isSuperAdmin
        ? [
            {
              id: "delete",
              header: "Hapus",
              cell: ({ row }: { row: { original: ParticipantRow } }) => (
                <button
                  type="button"
                  aria-label="Hapus peserta"
                  className="rounded-md p-1.5 text-neutral-400 hover:bg-red-500/10 hover:text-red-400"
                  onClick={async () => {
                    if (!confirm(`Hapus peserta "${row.original.student_name}" dari lomba ini?`)) return;
                    const res = await deleteCompetitionRegistrationAction(
                      row.original.id,
                      row.original.competition_id,
                    );
                    if (res.ok) {
                      toast.success("Peserta lomba dihapus.");
                      router.refresh();
                    } else toast.error(res.error);
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ),
            },
          ]
        : []),
    ],
    [isSuperAdmin, router],
  );

  return (
    <DataTable
      columns={columns}
      data={filtered}
      searchPlaceholder="Cari atlet / no. reg..."
      exportLabel="Export Excel Kontingen"
      toolbarExtra={
        <>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">Semua Kategori</option>
            {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="all">Semua Status</option>
            <option value="pending">Pending</option>
            <option value="verified">Verified</option>
            <option value="revision">Revisi</option>
            <option value="rejected">Rejected</option>
          </select>
        </>
      }
      onExportCsv={(rows) => {
        downloadExcel(
          `kontingen-${competitionTitle.toLowerCase().replace(/\s+/g, "-")}.xlsx`,
          "Kontingen",
          ["No. Reg", "Nama Atlet", "Gender", "Gol. Usia", "Kategori", "Kelas/Sub", "BB (kg)", "Status", "Medali"],
          rows.map((r) => [
            r.registration_number,
            r.student_name,
            r.gender,
            AGE_GROUP_LABELS[r.age_group],
            CATEGORY_LABELS[r.category],
            r.weight_class || r.sub_category || "",
            r.recorded_weight_kg ?? "",
            r.verification_status,
            r.medal,
          ]),
        );
        toast.success("File Excel (.xlsx) kontingen berhasil diunduh.");
      }}
    />
  );
}
