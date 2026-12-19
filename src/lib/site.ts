export const siteConfig = {
  name: "Walet Hitam",
  tagline: "Sistem Informasi & ERP Perguruan Pencak Silat Selat Walet Hitam",
  description:
    "Portal informasi resmi, pendaftaran siswa dan lomba, serta manajemen perguruan pencak silat terpusat.",
  contactEmail: "walethitam060@gmail.com",
  contactPhone: "+62 878-5355-5504 (Yadi)",
  address: "Langundi Timur, Lembung Tim., Kec. Lenteng, Kabupaten Sumenep, Jawa Timur 69461",
  mapsEmbedUrl:
    "https://maps.google.com/maps?q=-7.045033120536824,113.76963859167441&z=16&output=embed",
  mapsUrl: "https://www.google.com/maps?q=-7.045033120536824,113.76963859167441",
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
    { label: "Manajemen User", href: "/admin/users", icon: "ShieldCheck", superAdminOnly: true },
  ],
} as const;
