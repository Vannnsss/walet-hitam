"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import { CheckCircle2, FileUp, Loader2, Search, ShieldCheck } from "lucide-react";
import { registrationSchema, type RegistrationInput } from "@/lib/validators/registration";
import {
  AGE_GROUP_LABELS,
  CATEGORY_LABELS,
  EDUCATION_LEVEL_LABELS,
  TUNGGAL_SUB_CATEGORIES,
  calculateAge,
  getIpsiAgeGroup,
  suggestWeightClass,
} from "@/lib/ipsi";
import { prepareUploadFile } from "@/lib/compress-image";
import {
  lookupStudentForCompetitionAction,
  submitRegistrationAction,
  type ExistingStudentPrefill,
  type RegisterActionResult,
} from "@/actions/register";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SearchableSelect } from "@/components/ui/searchable-select";
import { formatDateId, formatRupiah } from "@/lib/utils";
import type { Belt, Branch, Competition, WeightClass } from "@/types/database";

type FileKey =
  | "photo"
  | "birth_cert"
  | "kk"
  | "health_cert"
  | "parent_consent"
  | "payment_proof"
  | "student_statement";

export function RegistrationForm({
  belts,
  branches,
  weightClasses,
  competitions,
  defaultType,
  defaultEventId,
  defaultBranchId,
  lockedMode = false,
}: {
  belts: Belt[];
  branches: Pick<Branch, "id" | "code" | "name" | "address">[];
  weightClasses: WeightClass[];
  competitions: Pick<Competition, "id" | "title" | "start_date" | "location" | "registration_fee">[];
  defaultType?: "siswa" | "lomba" | "keduanya";
  defaultEventId?: string;
  defaultBranchId?: string;
  lockedMode?: boolean;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [files, setFiles] = useState<Partial<Record<FileKey, File>>>({});
  const [compressing, setCompressing] = useState<Partial<Record<FileKey, boolean>>>({});
  const [receipt, setReceipt] = useState<RegisterActionResult["receipt"] | null>(null);
  const [lookupNik, setLookupNik] = useState("");
  const [lookupBirth, setLookupBirth] = useState("");
  const [lookingUp, setLookingUp] = useState(false);
  const [existingStudent, setExistingStudent] = useState<ExistingStudentPrefill | null>(null);

  const form = useForm<RegistrationInput>({
    resolver: zodResolver(registrationSchema),
    defaultValues: {
      full_name: "",
      nik: "",
      gender: "putra",
      birth_place: "",
      birth_date: "",
      address: "",
      phone: "",
      parent_name: "",
      parent_phone: "",
      school_name: "",
      education_level: "sd_mi",
      branch_id: defaultBranchId ?? (branches.length === 1 ? branches[0].id : ""),
      registration_type: defaultType ?? (defaultEventId ? "lomba" : "siswa"),
      current_belt_id: belts[0]?.id ?? "",
      height_cm: 150,
      weight_kg: 45,
      competition_id: defaultEventId ?? "",
      category: "tanding",
      sub_category: "",
      weight_class: "",
    },
    mode: "onTouched",
  });

  const {
    register,
    watch,
    setValue,
    handleSubmit,
    formState: { errors },
  } = form;

  const birthDate = watch("birth_date");
  const gender = watch("gender");
  const weightKg = Number(watch("weight_kg"));
  const registrationType = watch("registration_type");
  const competitionId = watch("competition_id");
  const category = watch("category");
  const branchId = watch("branch_id");
  const branchOptions = useMemo(
    () =>
      branches.map((b) => ({
        value: b.id,
        label: `${b.name} (${b.code})`,
        hint: b.address || undefined,
      })),
    [branches],
  );

  const needsCompetition = registrationType === "lomba" || registrationType === "keduanya";

  const selectedCompetition = useMemo(
    () => competitions.find((c) => c.id === competitionId),
    [competitions, competitionId],
  );

  const refDate = useMemo(
    () => (selectedCompetition ? new Date(selectedCompetition.start_date) : new Date()),
    [selectedCompetition],
  );

  const age = useMemo(() => calculateAge(birthDate, refDate), [birthDate, refDate]);
  const ageGroup = useMemo(() => getIpsiAgeGroup(birthDate, refDate), [birthDate, refDate]);
  const weightSuggestion = useMemo(
    () => suggestWeightClass(ageGroup, gender, weightKg, weightClasses),
    [ageGroup, gender, weightKg, weightClasses],
  );

  async function handleFileChange(key: FileKey, e: React.ChangeEvent<HTMLInputElement>) {
    const raw = e.target.files?.[0];
    if (!raw) return;

    setCompressing((prev) => ({ ...prev, [key]: true }));
    try {
      const processed = await prepareUploadFile(raw, { allowPdf: key !== "photo" });
      setFiles((prev) => ({ ...prev, [key]: processed }));
      const kb = Math.round(processed.size / 1024);
      toast.success(
        processed.size < raw.size
          ? `File dikompresi otomatis menjadi ${kb} KB.`
          : `File siap diunggah (${kb} KB).`,
      );
    } catch (err) {
      e.target.value = "";
      toast.error(err instanceof Error ? err.message : "File tidak valid.");
    } finally {
      setCompressing((prev) => ({ ...prev, [key]: false }));
    }
  }

  async function handleLookup() {
    setLookingUp(true);
    try {
      const res = await lookupStudentForCompetitionAction(lookupNik, lookupBirth);
      if (!res.ok || !res.student) {
        toast.error(res.error ?? "Data siswa tidak ditemukan.");
        return;
      }
      const s = res.student;
      setExistingStudent(s);
      setValue("full_name", s.full_name, { shouldValidate: true });
      setValue("nik", s.nik, { shouldValidate: true });
      setValue("gender", s.gender, { shouldValidate: true });
      setValue("birth_place", s.birth_place, { shouldValidate: true });
      setValue("birth_date", s.birth_date, { shouldValidate: true });
      setValue("address", s.address, { shouldValidate: true });
      setValue("phone", s.phone, { shouldValidate: true });
      setValue("parent_name", s.parent_name, { shouldValidate: true });
      setValue("parent_phone", s.parent_phone, { shouldValidate: true });
      setValue("school_name", s.school_name, { shouldValidate: true });
      setValue("education_level", s.education_level, { shouldValidate: true });
      setValue("current_belt_id", s.current_belt_id, { shouldValidate: true });
      if (s.branch_id && branches.some((b) => b.id === s.branch_id)) {
        setValue("branch_id", s.branch_id, { shouldValidate: true });
      }
      if (s.height_cm) setValue("height_cm", s.height_cm, { shouldValidate: true });
      if (s.weight_kg) setValue("weight_kg", s.weight_kg, { shouldValidate: true });
      toast.success(`Data ${s.full_name} berhasil dimuat! Silakan lengkapi data yang belum ada.`);
    } finally {
      setLookingUp(false);
    }
  }

  async function onSubmit(values: RegistrationInput) {
    setSubmitting(true);
    try {
      const fd = new FormData();
      if (existingStudent) {
        fd.append("existing_student_id", existingStudent.id);
      }
      Object.entries(values).forEach(([k, v]) => {
        if (v !== undefined && v !== null) fd.append(k, String(v));
      });
      Object.entries(files).forEach(([k, file]) => {
        if (file) fd.append(k, file);
      });

      const res = await submitRegistrationAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal mengirim pendaftaran.");
        return;
      }

      setReceipt(res.receipt ?? null);
      toast.success("Pendaftaran berhasil dikirim!");
    } catch (err) {
      toast.error(
        err instanceof Error && err.message
          ? `Gagal mengirim pendaftaran: ${err.message}`
          : "Terjadi kesalahan jaringan saat mengirim pendaftaran.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (receipt) {
    return (
      <Card className="mx-auto max-w-xl border-emerald-200 dark:border-emerald-900">
        <CardHeader className="text-center">
          <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
          <CardTitle className="mt-2 text-2xl">Pendaftaran Berhasil!</CardTitle>
          <CardDescription>
            Simpan nomor registrasi berikut untuk konfirmasi ke pelatih / panitia.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="rounded-xl bg-slate-900 p-4 text-center text-white">
            <p className="text-xs uppercase tracking-widest text-amber-400">Nomor Registrasi</p>
            <p className="mt-1 font-mono text-2xl font-bold tracking-wider">
              {receipt.registrationNumber}
            </p>
          </div>
          <dl className="divide-y divide-slate-200 text-sm dark:divide-slate-800">
            <div className="flex justify-between py-2">
              <dt className="text-slate-500">Nama Lengkap</dt>
              <dd className="font-medium text-slate-900 dark:text-white">{receipt.fullName}</dd>
            </div>
            <div className="flex justify-between py-2">
              <dt className="text-slate-500">Golongan Usia</dt>
              <dd className="font-medium text-slate-900 dark:text-white">{receipt.ageGroupLabel}</dd>
            </div>
            {receipt.competitionTitle && (
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Event Lomba</dt>
                <dd className="font-medium text-slate-900 dark:text-white">{receipt.competitionTitle}</dd>
              </div>
            )}
            {receipt.categoryLabel && (
              <div className="flex justify-between py-2">
                <dt className="text-slate-500">Kategori</dt>
                <dd className="font-medium text-slate-900 dark:text-white">
                  {receipt.categoryLabel}
                  {receipt.weightClass ? ` — ${receipt.weightClass}` : ""}
                </dd>
              </div>
            )}
          </dl>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/" className={buttonVariants({ variant: "outline" })}>
              Kembali ke Beranda
            </Link>
            <Button
              type="button"
              variant="crimson"
              onClick={() => {
                setReceipt(null);
                setFiles({});
                form.reset();
              }}
            >
              Daftar Peserta Lain
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      {/* Autofill lookup khusus mode Daftar Lomba */}
      {needsCompetition && (
        <Card className="glass-panel border-amber-500/25">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Search className="h-4 w-4 text-amber-400" />
              Sudah Punya Data Pribadi? Isi Otomatis
            </CardTitle>
            <CardDescription>
              Masukkan NIK &amp; Tanggal Lahir siswa yang sudah terdaftar untuk mengisi biodata dan berkas yang sudah ada secara otomatis.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Input
                value={lookupNik}
                onChange={(e) => setLookupNik(e.target.value)}
                inputMode="numeric"
                maxLength={16}
                placeholder="NIK (16 digit)"
              />
              <Input
                type="date"
                value={lookupBirth}
                onChange={(e) => setLookupBirth(e.target.value)}
              />
              <Button type="button" variant="gold" onClick={handleLookup} disabled={lookingUp}>
                {lookingUp ? <Loader2 className="h-4 w-4 animate-spin" /> : "Cari Data"}
              </Button>
            </div>
            {existingStudent && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                <span>
                  ✓ Terhubung dengan <strong>{existingStudent.full_name}</strong> ({existingStudent.registration_number}). Data &amp; berkas yang sudah ada terisi otomatis.
                </span>
                <button
                  type="button"
                  onClick={() => setExistingStudent(null)}
                  className="underline hover:text-white"
                >
                  Lepas
                </button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* Honeypot anti-bot */}
        <input
          type="text"
          name="website"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="pointer-events-none fixed -left-[9999px] h-0 w-0 opacity-0"
        />
        {/* BAGIAN 1 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
                1
              </span>
              Data Pribadi &amp; Identitas
            </CardTitle>
            <CardDescription>
              Diperlukan untuk verifikasi usia standar IPSI dan keperluan asuransi/BPJS lomba.
            </CardDescription>
          </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="full_name">Nama Lengkap (sesuai Akta Kelahiran) *</Label>
                <Input id="full_name" {...register("full_name")} placeholder="Contoh: Ahmad Fauzan" />
                {errors.full_name && <p className="text-xs text-red-600">{errors.full_name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nik">NIK (16 digit) *</Label>
                <Input id="nik" inputMode="numeric" maxLength={16} {...register("nik")} placeholder="3201xxxxxxxxxxxx" />
                {errors.nik && <p className="text-xs text-red-600">{errors.nik.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gender">Jenis Kelamin *</Label>
                <select
                  id="gender"
                  {...register("gender")}
                  className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                >
                  <option value="putra">Putra</option>
                  <option value="putri">Putri</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="birth_place">Tempat Lahir *</Label>
                <Input id="birth_place" {...register("birth_place")} placeholder="Kota / Kabupaten" />
                {errors.birth_place && <p className="text-xs text-red-600">{errors.birth_place.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="birth_date">Tanggal Lahir *</Label>
                <Input id="birth_date" type="date" {...register("birth_date")} />
                {errors.birth_date && <p className="text-xs text-red-600">{errors.birth_date.message}</p>}
                {age && ageGroup && (
                  <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                    Umur: {age.label} • {AGE_GROUP_LABELS[ageGroup]}
                  </p>
                )}
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="address">Alamat Lengkap *</Label>
                <textarea
                  id="address"
                  rows={2}
                  {...register("address")}
                  placeholder="Jalan, RT/RW, Kelurahan, Kecamatan, Kota"
                  className="w-full rounded-lg border border-white/15 bg-white/[0.04] px-3 py-2 text-sm text-white placeholder:text-neutral-500"
                />
                {errors.address && <p className="text-xs text-red-600">{errors.address.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Nomor WhatsApp Aktif *</Label>
                <Input id="phone" type="tel" {...register("phone")} placeholder="081234567890" />
                {errors.phone && <p className="text-xs text-red-600">{errors.phone.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="parent_name">Nama Orang Tua / Wali *</Label>
                <Input id="parent_name" {...register("parent_name")} placeholder="Nama lengkap wali" />
                {errors.parent_name && <p className="text-xs text-red-600">{errors.parent_name.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="parent_phone">No. WA Orang Tua / Kontak Darurat *</Label>
                <Input id="parent_phone" type="tel" {...register("parent_phone")} placeholder="081234567890" />
                {errors.parent_phone && <p className="text-xs text-red-600">{errors.parent_phone.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="education_level">Tingkat Pendidikan *</Label>
                <select
                  id="education_level"
                  {...register("education_level")}
                  className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                >
                  {Object.entries(EDUCATION_LEVEL_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="school_name">Asal Sekolah / Instansi *</Label>
                <Input id="school_name" {...register("school_name")} placeholder="Contoh: SMP Negeri 1 Bandung" />
                {errors.school_name && <p className="text-xs text-red-600">{errors.school_name.message}</p>}
              </div>
            </CardContent>
          </Card>

        {/* BAGIAN 2 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
                2
              </span>
              {needsCompetition
                ? "Data Perguruan, Fisik & Kategori Lomba"
                : "Data Perguruan & Fisik"}
            </CardTitle>
            <CardDescription>
              {needsCompetition
                ? "Sistem otomatis mendeteksi golongan usia dan merekomendasikan kelas berat badan IPSI."
                : "Isi tingkatan sabuk saat ini serta tinggi & berat badan siswa. Tidak perlu memilih event lomba."}
            </CardDescription>
          </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="branch_id">Cabang Pendaftaran *</Label>
                <SearchableSelect
                  id="branch_id"
                  options={branchOptions}
                  value={branchId}
                  onChange={(val) => setValue("branch_id", val, { shouldValidate: true })}
                  placeholder="-- Cari & pilih cabang --"
                  searchPlaceholder="Ketik nama, kode, atau alamat cabang..."
                  emptyText="Tidak ada cabang aktif ditemukan."
                />
                {errors.branch_id && <p className="text-xs text-red-600">{errors.branch_id.message}</p>}
              </div>

              {lockedMode ? (
                <input type="hidden" {...register("registration_type")} />
              ) : (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="registration_type">Tujuan Pendaftaran *</Label>
                  <select
                    id="registration_type"
                    {...register("registration_type")}
                    className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                  >
                    <option value="siswa">Daftar Siswa Baru</option>
                    <option value="lomba">Daftar Lomba / Kejuaraan</option>
                    <option value="keduanya">Keduanya (Siswa Baru + Lomba)</option>
                  </select>
                </div>
              )}

              {!needsCompetition ? (
                <div className="space-y-1.5 sm:col-span-2">
                  <input type="hidden" {...register("current_belt_id")} />
                  <Label>Sabuk / Tingkatan Awal</Label>
                  <div className="flex h-10 items-center justify-between rounded-lg border border-white/10 bg-white/[0.03] px-3 text-sm text-neutral-200">
                    <span>
                      {belts[0] ? `${belts[0].level_order}. Sabuk ${belts[0].name}` : "-"}
                    </span>
                    <Badge variant="secondary">Otomatis tingkat pertama</Badge>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="current_belt_id">Sabuk / Tingkatan Saat Ini *</Label>
                  <select
                    id="current_belt_id"
                    {...register("current_belt_id")}
                    className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                  >
                    {belts.map((belt) => (
                      <option key={belt.id} value={belt.id}>
                        {belt.level_order}. Sabuk {belt.name}
                      </option>
                    ))}
                  </select>
                  {errors.current_belt_id && (
                    <p className="text-xs text-red-600">{errors.current_belt_id.message}</p>
                  )}
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="height_cm">Tinggi Badan (cm) *</Label>
                <Input id="height_cm" type="number" step="0.5" {...register("height_cm")} />
                {errors.height_cm && <p className="text-xs text-red-600">{errors.height_cm.message}</p>}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="weight_kg">Berat Badan (kg) *</Label>
                <Input id="weight_kg" type="number" step="0.1" {...register("weight_kg")} />
                {errors.weight_kg && <p className="text-xs text-red-600">{errors.weight_kg.message}</p>}
              </div>

              {ageGroup && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm dark:border-amber-900/50 dark:bg-amber-950/30 sm:col-span-2">
                  <p className="font-semibold text-amber-900 dark:text-amber-300">
                    Golongan Usia IPSI: {AGE_GROUP_LABELS[ageGroup]}
                  </p>
                  {age && <p className="text-xs text-amber-800/80 dark:text-amber-200/80">Umur dihitung: {age.label}</p>}
                </div>
              )}

              {needsCompetition && (
                <>
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label htmlFor="competition_id">Pilih Event Lomba *</Label>
                    <select
                      id="competition_id"
                      {...register("competition_id")}
                      className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                    >
                      <option value="">-- Pilih Event Lomba --</option>
                      {competitions.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} ({formatDateId(c.start_date)} •{" "}
                          {c.registration_fee > 0 ? formatRupiah(c.registration_fee) : "Gratis"})
                        </option>
                      ))}
                    </select>
                    {competitions.length === 0 && (
                      <p className="text-xs text-amber-700">Belum ada event lomba yang sedang dibuka.</p>
                    )}
                    {errors.competition_id && (
                      <p className="text-xs text-red-600">{errors.competition_id.message}</p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="category">Kategori Pertandingan *</Label>
                    <select
                      id="category"
                      {...register("category")}
                      className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>
                          {v}
                        </option>
                      ))}
                    </select>
                    {errors.category && <p className="text-xs text-red-600">{errors.category.message}</p>}
                  </div>

                  {category === "tunggal" && (
                    <div className="space-y-1.5">
                      <Label htmlFor="sub_category">Sub-Kategori Tunggal *</Label>
                      <select
                        id="sub_category"
                        {...register("sub_category")}
                        className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                      >
                        <option value="">-- Pilih Sub-Kategori --</option>
                        {TUNGGAL_SUB_CATEGORIES.map((sub) => (
                          <option key={sub} value={sub}>
                            {sub}
                          </option>
                        ))}
                      </select>
                      {errors.sub_category && (
                        <p className="text-xs text-red-600">{errors.sub_category.message}</p>
                      )}
                    </div>
                  )}

                  {category === "tanding" && (
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label htmlFor="weight_class">Kelas Berat Badan *</Label>
                      {weightSuggestion.matched && (
                        <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                          <Badge variant="gold">Rekomendasi: {weightSuggestion.matched.label}</Badge>
                          <button
                            type="button"
                            className="font-medium text-red-600 underline"
                            onClick={() => setValue("weight_class", weightSuggestion.matched!.label)}
                          >
                            Gunakan rekomendasi
                          </button>
                        </div>
                      )}
                      {weightSuggestion.available.length > 0 ? (
                        <select
                          id="weight_class"
                          {...register("weight_class")}
                          className="flex h-10 w-full rounded-lg border border-white/15 bg-[#141418] px-3 text-sm text-white"
                        >
                          <option value="">-- Pilih Kelas Berat Badan --</option>
                          {weightSuggestion.available.map((wc) => (
                            <option key={wc.id} value={wc.label}>
                              {wc.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <Input
                          id="weight_class"
                          {...register("weight_class")}
                          placeholder="Contoh: Kelas Bebas / sesuai juknis event"
                        />
                      )}
                      {errors.weight_class && (
                        <p className="text-xs text-red-600">{errors.weight_class.message}</p>
                      )}
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>

        {/* BAGIAN 3 */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2.5">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-amber-500/20 text-xs font-bold text-amber-300">
                3
              </span>
              Upload Berkas Persyaratan
            </CardTitle>
            <CardDescription className="flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              Berkas disimpan di bucket privat (tidak bisa diakses publik). Gambar otomatis dikompresi ≤ 500 KB.
            </CardDescription>
          </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  {
                    key: "photo",
                    label: "Pas Foto 3x4 (Opsional)",
                    accept: ".jpeg,.jpg,.png,image/jpeg,image/png",
                    hint: "Format diperbolehkan: JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                  {
                    key: "birth_cert",
                    label: "Akta Kelahiran (Opsional)",
                    accept: ".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/png",
                    hint: "Format diperbolehkan: PDF, JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                  {
                    key: "kk",
                    label: "Kartu Keluarga / KTP / KIA (Opsional)",
                    accept: ".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/png",
                    hint: "Format diperbolehkan: PDF, JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                  {
                    key: "health_cert",
                    label: "Sertifikat (Opsional)",
                    accept: ".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/png",
                    hint: "Format diperbolehkan: PDF, JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                  {
                    key: "parent_consent",
                    label: "Surat Izin Orang Tua (Opsional)",
                    accept: ".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/png",
                    hint: "Format diperbolehkan: PDF, JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                  {
                    key: "payment_proof",
                    label: "Bukti Pembayaran (Opsional)",
                    accept: ".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/png",
                    hint: "Format diperbolehkan: PDF, JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                  {
                    key: "student_statement",
                    label: "Surat Pernyataan Siswa (Opsional)",
                    accept: ".pdf,.jpeg,.jpg,.png,application/pdf,image/jpeg,image/png",
                    hint: "Format diperbolehkan: PDF, JPEG, JPG, PNG (maks. 2 MB)",
                    required: false,
                  },
                ] as const
              ).map((field) => {
                const chosen = files[field.key];
                const busy = compressing[field.key];
                const alreadyStored =
                  field.key !== "payment_proof" && Boolean(existingStudent?.docs[field.key]);
                return (
                  <div
                    key={field.key}
                    className={`rounded-xl border p-3.5 ${
                      alreadyStored && !chosen
                        ? "border-emerald-500/40 bg-emerald-500/5"
                        : "border-white/10"
                    }`}
                  >
                    <Label htmlFor={`file-${field.key}`} className="flex items-center gap-1.5 text-sm">
                      <FileUp className="h-4 w-4 text-neutral-400" />
                      {field.label} {field.required && !alreadyStored && <span className="text-[#ff6363]">*</span>}
                    </Label>
                    {alreadyStored && !chosen && (
                      <p className="mt-1.5 text-xs font-medium text-emerald-400">
                        ✓ Sudah tersimpan di data pribadi (tidak wajib upload ulang).
                      </p>
                    )}
                    <input
                      id={`file-${field.key}`}
                      type="file"
                      accept={field.accept}
                      onChange={(e) => handleFileChange(field.key, e)}
                      className="mt-2 block w-full text-xs text-neutral-400 file:mr-3 file:rounded-md file:border-0 file:bg-white/15 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-white/25"
                    />
                    <p className="mt-1.5 text-[11px] text-neutral-400">{field.hint}</p>
                    {busy && (
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-amber-400">
                        <Loader2 className="h-3 w-3 animate-spin" /> Mengompresi gambar...
                      </p>
                    )}
                    {chosen && !busy && (
                      <p className="mt-1.5 truncate text-xs text-emerald-400">
                        ✓ {chosen.name} ({Math.round(chosen.size / 1024)} KB)
                      </p>
                    )}
                  </div>
                );
              })}
            </CardContent>
          </Card>

        {/* Submit Button */}
        <div className="flex justify-end">
          <Button type="submit" variant="default" size="lg" className="w-full sm:w-auto" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Mengirim Pendaftaran...
              </>
            ) : (
              "Kirim Pendaftaran"
            )}
          </Button>
        </div>
      </form>
    </div>
  );
}
