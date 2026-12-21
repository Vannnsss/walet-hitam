export const siteConfig = {
  name: "Walet Hitam",
  tagline: "Sistem Informasi & ERP Perguruan Pencak Silat Selat Walet Hitam",
  description:
    "Portal informasi resmi, pendaftaran siswa dan lomba, serta manajemen perguruan pencak silat terpusat.",
  contactEmail: "walethitam060@gmail.com",
  contactPhone: "+62 878-5355-5504 (Yadi)",
  address: "Dusun ares tengah desa  Lembung timur. Alamat map walet hitam cabang Lenteng",
  mapsEmbedUrl:
    "https://maps.google.com/maps?q=-7.0457719221064155,113.7695579621026&z=16&output=embed",
  mapsUrl: "https://www.google.com/maps?q=-7.0457719221064155,113.7695579621026",
  publicNav: [
    { label: "Beranda", href: "/" },
    { label: "Berita & Info", href: "/berita" },
    { label: "Daftar", href: "/daftar" },
  ],
  adminNav: [
    { label: "Overview", href: "/admin", icon: "LayoutDashboard" },
    { label: "Berita & CMS", href: "/admin/posts", icon: "Newspaper" },
    { label: "Data Siswa", href: "/admin/students", icon: "Users" },
    { label: "Sabuk", href: "/admin/belts", icon: "Award" },
    { label: "Data Lomba", href: "/admin/competitions", icon: "Trophy" },
    { label: "Manajemen Cabang", href: "/admin/branches", icon: "Building2", superAdminOnly: true },
    { label: "Manajemen User", href: "/admin/users", icon: "ShieldCheck", superAdminOnly: true },
  ],
} as const;
