import type { AgeGroup, CompetitionCategory, WeightClass } from "@/types/database";

export const AGE_GROUP_LABELS: Record<AgeGroup, string> = {
  pra_usia_dini: "Pra Usia Dini (≤ 5 thn)",
  usia_dini_1: "Usia Dini 1 (> 5 – 8 thn)",
  usia_dini_2: "Usia Dini 2 (> 8 – 11 thn)",
  pra_remaja: "Pra Remaja (> 11 – 14 thn)",
  remaja: "Remaja (> 14 – 17 thn)",
  dewasa: "Dewasa (> 17 – 35 thn)",
  master_1: "Master 1 (> 35 – 45 thn)",
  master_2: "Master 2 (> 45 thn)",
};

export const CATEGORY_LABELS: Record<CompetitionCategory, string> = {
  tanding: "Tanding (Laga)",
  tunggal: "Seni Tunggal",
  ganda: "Seni Ganda",
  regu: "Seni Regu",
  solo_kreatif: "Solo Kreatif",
};

export const TUNGGAL_SUB_CATEGORIES = [
  "Tangan Kosong",
  "Senjata",
  "Full (Tangan Kosong & Senjata)",
] as const;

export const EDUCATION_LEVEL_LABELS = {
  paud_tk: "PAUD / TK",
  sd_mi: "SD / MI",
  smp_mts: "SMP / MTs",
  sma_smk_ma: "SMA / SMK / MA",
  mahasiswa_umum: "Mahasiswa / Umum",
} as const;

export interface AgeResult {
  years: number;
  months: number;
  exactYears: number;
  label: string;
}

/**
 * Hitung umur tepat (tahun & bulan) dari tanggal lahir terhadap tanggal referensi.
 * Mengembalikan null jika tanggal lahir tidak valid atau berada di masa depan.
 */
export function calculateAge(birthDateStr: string, refDate: Date = new Date()): AgeResult | null {
  if (!birthDateStr) return null;
  const parts = birthDateStr.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;

  const birth = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const ref = new Date(Date.UTC(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()));
  if (birth > ref) return null;

  let years = ref.getUTCFullYear() - birth.getUTCFullYear();
  let months = ref.getUTCMonth() - birth.getUTCMonth();
  const days = ref.getUTCDate() - birth.getUTCDate();

  if (days < 0) months -= 1;
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  const exactYears = years + months / 12 + (days > 0 ? days / 365.25 : 0);
  return {
    years,
    months,
    exactYears,
    label: `${years} tahun ${months} bulan`,
  };
}

/**
 * Tentukan Golongan Usia standar IPSI berdasarkan umur eksak.
 * Batas atas bersifat inklusif ("maksimal 5 tahun", "di atas 5 s/d 8 tahun", dst.).
 */
export function getIpsiAgeGroup(birthDateStr: string, refDate: Date = new Date()): AgeGroup | null {
  const age = calculateAge(birthDateStr, refDate);
  if (!age) return null;

  const v = age.years + age.months / 12;
  // Cek tanggal tepat pada ulang tahun (mis. tepat 5 th 0 bln 0 hr masih ≤ 5; lewat 1 hari masuk > 5)
  const parts = birthDateStr.split("-").map(Number);
  const birth = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  const ref = new Date(Date.UTC(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()));
  const hadExtraDays =
    ref.getUTCDate() > birth.getUTCDate() ||
    (ref.getUTCMonth() !== birth.getUTCMonth() && age.months === 0 && age.years > 0 && ref.getUTCDate() > birth.getUTCDate());

  const over = (limit: number) => age.years > limit || (age.years === limit && (age.months > 0 || hadExtraDays));

  if (!over(5)) return "pra_usia_dini";
  if (!over(8)) return "usia_dini_1";
  if (!over(11)) return "usia_dini_2";
  if (!over(14)) return "pra_remaja";
  if (!over(17)) return "remaja";
  if (!over(35)) return "dewasa";
  if (v <= 45 && !over(45)) return "master_1";
  return "master_2";
}

/**
 * Filter & sarankan kelas berat badan berdasarkan golongan usia, jenis kelamin, dan berat badan.
 */
export function suggestWeightClass(
  ageGroup: AgeGroup | null,
  gender: "putra" | "putri",
  weightKg: number | null,
  classes: WeightClass[],
): { matched: WeightClass | null; available: WeightClass[] } {
  if (!ageGroup) return { matched: null, available: [] };

  const available = classes
    .filter((c) => c.age_group === ageGroup && c.gender === gender)
    .sort((a, b) => a.sort_order - b.sort_order);

  if (weightKg == null || Number.isNaN(weightKg) || weightKg <= 0 || available.length === 0) {
    return { matched: null, available };
  }

  const matched =
    available.find((c, idx) =>
      idx === available.length - 1
        ? weightKg > c.min_weight_kg
        : idx === 0
          ? weightKg < c.max_weight_kg
          : weightKg >= c.min_weight_kg && weightKg < c.max_weight_kg,
    ) ?? null;

  return { matched, available };
}
