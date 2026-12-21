export type UserRole = "super_admin" | "admin" | "student";

export interface Branch {
  id: string;
  code: string;
  name: string;
  address: string;
  phone: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_active: boolean;
  branch_id: string | null;
  branch_name?: string | null;
  branch_is_active?: boolean | null;
  created_at: string;
}

export interface Belt {
  id: string;
  name: string;
  level_order: number;
  color_hex: string;
  min_months: number;
  description: string | null;
  created_at: string;
}

export interface WeightClass {
  id: string;
  age_group: AgeGroup;
  gender: "putra" | "putri";
  class_code: string;
  label: string;
  min_weight_kg: number;
  max_weight_kg: number;
  sort_order: number;
}

export type AgeGroup =
  | "pra_usia_dini"
  | "usia_dini_1"
  | "usia_dini_2"
  | "pra_remaja"
  | "remaja"
  | "dewasa"
  | "master_1"
  | "master_2";

export type PostCategory = "pengumuman" | "berita" | "jadwal" | "kejuaraan";
export type PostStatus = "draft" | "published";

export type StudentStatus = "pending" | "active" | "inactive" | "rejected";
export type CompetitionStatus = "draft" | "open" | "closed" | "finished";
export type CompetitionCategory = "tanding" | "tunggal" | "ganda" | "regu" | "solo_kreatif";
export type VerificationStatus = "pending" | "verified" | "revision" | "rejected";
export type Medal = "none" | "gold" | "silver" | "bronze";

export interface Post {
  id: string;
  title: string;
  slug: string;
  category: PostCategory;
  excerpt: string | null;
  content: string;
  cover_image_url: string | null;
  is_pinned: boolean;
  status: PostStatus;
  author_id: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Competition {
  id: string;
  title: string;
  slug: string;
  location: string;
  start_date: string;
  end_date: string;
  registration_deadline: string;
  registration_fee: number;
  description: string | null;
  poster_url: string | null;
  status: CompetitionStatus;
  created_at: string;
  updated_at: string;
}
