import Link from "next/link";
import {
  ArrowRight,
  Award,
  Calendar,
  MapPin,
  Megaphone,
  Newspaper,
  Shield,
  ShieldCheck,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { siteConfig } from "@/lib/site";
import { formatDateId, formatRupiah } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { HeroEmblem } from "@/components/hero-emblem";
import { Reveal, ScrollParallax, ScrollProgressBar, Starfield } from "@/components/motion-effects";
import type { Competition, Post, PostCategory } from "@/types/database";

export const dynamic = "force-dynamic";

const categoryMeta: Record<PostCategory, { label: string; variant: "gold" | "default" | "secondary" | "crimson" }> = {
  pengumuman: { label: "Pengumuman", variant: "crimson" },
  berita: { label: "Berita", variant: "default" },
  jadwal: { label: "Jadwal Latihan", variant: "secondary" },
  kejuaraan: { label: "Kejuaraan", variant: "gold" },
};

async function getHomeData() {
  try {
    const supabase = await createClient();
    const [postsRes, compsRes, beltsCountRes, postsCountRes, openCompCountRes] = await Promise.all([
      supabase
        .from("posts")
        .select("id, title, slug, category, excerpt, cover_image_url, is_pinned, published_at, created_at")
        .eq("status", "published")
        .order("is_pinned", { ascending: false })
        .order("published_at", { ascending: false })
        .limit(6),
      supabase
        .from("competitions")
        .select("id, title, slug, location, start_date, end_date, registration_deadline, registration_fee, poster_url, status")
        .eq("status", "open")
        .order("start_date", { ascending: true })
        .limit(3),
      supabase.from("belts").select("id", { count: "exact", head: true }),
      supabase.from("posts").select("id", { count: "exact", head: true }).eq("status", "published"),
      supabase.from("competitions").select("id", { count: "exact", head: true }).eq("status", "open"),
    ]);

    return {
      posts: (postsRes.data ?? []) as Pick<Post, "id" | "title" | "slug" | "category" | "excerpt" | "cover_image_url" | "is_pinned" | "published_at" | "created_at">[],
      competitions: (compsRes.data ?? []) as Pick<Competition, "id" | "title" | "slug" | "location" | "start_date" | "end_date" | "registration_deadline" | "registration_fee" | "poster_url" | "status">[],
      stats: {
        belts: beltsCountRes.count ?? 7,
        posts: postsCountRes.count ?? 0,
        openCompetitions: openCompCountRes.count ?? 0,
      },
    };
  } catch {
    return {
      posts: [],
      competitions: [],
      stats: { belts: 7, posts: 0, openCompetitions: 0 },
    };
  }
}

export default async function HomePage() {
  const { posts, competitions, stats } = await getHomeData();
  const pinnedPosts = posts.filter((p) => p.is_pinned);
  const regularPosts = posts.filter((p) => !p.is_pinned).slice(0, 4);

  return (
    <div className="relative space-y-20 pb-20">
      <ScrollProgressBar />
      <Starfield count={85} />
      {/* Hero — 2-column split full viewport height (kiri: teks & CTA, kanan: logo besar Walet Hitam) */}
      <section className="relative z-10 -mt-[68px] flex min-h-screen items-center overflow-hidden border-b border-white/[0.08] pt-[68px]">
        <ScrollParallax speed={0.14} className="pointer-events-none absolute inset-0">
          <div
            aria-hidden="true"
            className="h-full w-full bg-[linear-gradient(to_right,rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:44px_44px] [mask-image:radial-gradient(ellipse_70%_70%_at_50%_40%,#000_45%,transparent_100%)]"
          />
        </ScrollParallax>
        <ScrollParallax speed={0.28} className="pointer-events-none absolute -top-24 left-[8%]">
          <div
            aria-hidden="true"
            className="animate-float-slow h-80 w-80 rounded-full bg-[#ff6363]/20 blur-[110px]"
          />
        </ScrollParallax>
        <ScrollParallax speed={-0.18} className="pointer-events-none absolute top-12 right-[8%]">
          <div
            aria-hidden="true"
            className="animate-float-slower h-80 w-80 rounded-full bg-amber-500/20 blur-[120px] sm:h-[26rem] sm:w-[26rem]"
          />
        </ScrollParallax>

        <div className="relative mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-12 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-10">
          {/* Kiri */}
          <div className="space-y-6 text-center lg:text-left">
            <Link
              href="/daftar"
              className="animate-fade-up glass-panel inline-flex items-center gap-2 rounded-full border-amber-400/25 px-4 py-1.5 text-xs font-medium text-neutral-100 transition-all hover:-translate-y-0.5 hover:border-amber-400/50"
            >
              <span className="h-2 w-2 animate-pulse rounded-full bg-amber-400 shadow-[0_0_10px_#fbbf24]" />
              <span>Walet Hitam Sumenep</span>
              <span className="text-neutral-500">•</span>
              <span className="text-amber-300">Standar IPSI</span>
              <ArrowRight className="h-3 w-3 text-neutral-400" />
            </Link>

            <h1
              className="animate-fade-up text-3xl font-semibold leading-[1.12] tracking-[-0.03em] text-white sm:text-5xl lg:text-[3.4rem]"
              style={{ animationDelay: "80ms" }}
            >
              <span className="block bg-gradient-to-b from-white to-neutral-300 bg-clip-text text-transparent">
                Membina pendekar,
              </span>
              <span className="block bg-gradient-to-r from-amber-200 via-amber-400 to-orange-400 bg-clip-text text-transparent">
                berprestasi di gelanggang.
              </span>
            </h1>

            <p
              className="animate-fade-up mx-auto max-w-lg text-sm leading-relaxed text-neutral-300/85 sm:text-base lg:mx-0"
              style={{ animationDelay: "160ms" }}
            >
              Portal resmi pendaftaran siswa dan kejuaraan standar IPSI, jadwal latihan, serta manajemen sabuk{" "}
              <span className="font-medium text-white">{siteConfig.name}</span> dalam satu platform.
            </p>

            <div
              className="animate-fade-up flex flex-wrap items-center justify-center gap-3 pt-1 lg:justify-start"
              style={{ animationDelay: "240ms" }}
            >
              <Link
                href="/daftar"
                className={buttonVariants({
                  variant: "default",
                  size: "lg",
                  className: "btn-shimmer group h-11 rounded-xl px-6 shadow-[0_0_30px_rgba(255,255,255,0.14)] transition-transform hover:-translate-y-0.5",
                })}
              >
                Daftar Sekarang <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
              </Link>
              <Link
                href="/berita"
                className="glass-panel inline-flex h-11 items-center justify-center rounded-xl border-white/15 px-6 text-sm font-medium text-neutral-100 transition-all hover:-translate-y-0.5 hover:border-white/30 hover:bg-white/10"
              >
                Berita &amp; Pengumuman
              </Link>
            </div>

            {/* Sleek minimal stats strip */}
            <div
              className="animate-fade-up mx-auto flex max-w-md items-center justify-between divide-x divide-white/10 rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-3.5 backdrop-blur-md lg:mx-0"
              style={{ animationDelay: "320ms" }}
            >
              {[
                { label: "Tingkat Sabuk", value: String(stats.belts), icon: Shield },
                { label: "Lomba Aktif", value: String(stats.openCompetitions), icon: Trophy },
                { label: "Berita & Info", value: String(stats.posts), icon: Newspaper },
              ].map((item) => (
                <div key={item.label} className="flex-1 px-3 text-center lg:px-4">
                  <div className="flex items-center justify-center gap-1.5">
                    <item.icon className="h-3.5 w-3.5 text-amber-400" />
                    <span className="text-xl font-semibold tracking-tight text-white tabular-nums">
                      {item.value}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
                    {item.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Kanan: Emblem interaktif 3D + multi-arah drift + ring orbital */}
          <HeroEmblem name={siteConfig.name} />
        </div>
      </section>

      {/* Bento Features */}
      <section className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <Reveal className="mx-auto mb-10 max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#ff6363]">
            Fitur Utama
          </p>
          <h2 className="mt-2 text-2xl font-semibold tracking-[-0.025em] text-white sm:text-3xl">
            Cepat bagi orang tua, rapi bagi pelatih.
          </h2>
        </Reveal>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              icon: Zap,
              title: "Otomatisasi Standar IPSI",
              desc: "Umur, golongan usia (Pra Usia Dini s/d Master), dan rekomendasi kelas berat badan dihitung otomatis dari tanggal lahir dan berat atlet.",
            },
            {
              icon: ShieldCheck,
              title: "Berkas Privat & Terkompresi",
              desc: "Akta, KK, dan surat sehat dikompresi otomatis di perangkat Anda dan disimpan di penyimpanan privat khusus admin berizin.",
            },
            {
              icon: Award,
              title: "Riwayat Sabuk & Prestasi",
              desc: "Pantau kenaikan tingkat (UKT), peserta tiap kejuaraan, dan perolehan medali emas, perak, serta perunggu secara terpusat.",
            },
          ].map((feat, idx) => (
            <Reveal key={feat.title} delayMs={idx * 90}>
              <div className="glass-panel group h-full rounded-2xl p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-white/20">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-white transition-colors group-hover:border-amber-400/40 group-hover:bg-amber-400/15 group-hover:text-amber-300">
                  <feat.icon className="h-5 w-5" />
                </span>
                <h3 className="mt-4 text-base font-semibold tracking-tight text-white">
                  {feat.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-neutral-400">{feat.desc}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Pinned Announcements */}
      {pinnedPosts.length > 0 && (
        <Reveal className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-5 flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-[#ff6363]" />
            <h2 className="text-lg font-semibold tracking-tight text-white">
              Pengumuman Penting
            </h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {pinnedPosts.map((post) => (
              <Link key={post.id} href={`/berita/${post.slug}`} className="group">
                <Card className="glass-panel h-full border-[#ff6363]/25 transition-all hover:-translate-y-0.5 hover:border-[#ff6363]/50">
                  <CardHeader>
                    <div className="flex items-center gap-2">
                      <Badge variant="crimson">Disematkan</Badge>
                      <span className="text-xs text-neutral-400">
                        {formatDateId(post.published_at ?? post.created_at)}
                      </span>
                    </div>
                    <CardTitle className="mt-2 text-base font-semibold group-hover:text-[#ff6363]">
                      {post.title}
                    </CardTitle>
                    {post.excerpt && <CardDescription className="line-clamp-2">{post.excerpt}</CardDescription>}
                  </CardHeader>
                </Card>
              </Link>
            ))}
          </div>
        </Reveal>
      )}

      {/* Open Competitions */}
      <Reveal className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white">
              Event & Kejuaraan Dibuka
            </h2>
            <p className="mt-1 text-sm text-neutral-400">
              Daftar langsung sesuai golongan usia dan kelas berat badan resmi IPSI.
            </p>
          </div>
          <Link href="/daftar?tipe=lomba" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Form Lomba <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {competitions.length === 0 ? (
          <Card className="border-dashed border-white/15 bg-white/[0.02]">
            <CardContent className="py-12 text-center text-sm text-neutral-500">
              Belum ada kejuaraan yang sedang dibuka saat ini. Pantau halaman berita secara berkala.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 md:grid-cols-3">
            {competitions.map((comp) => (
              <Card key={comp.id} className="glass-panel flex flex-col overflow-hidden transition-all hover:-translate-y-1 hover:border-white/20">
                {comp.poster_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={comp.poster_url}
                    alt={comp.title}
                    className="h-44 w-full object-cover"
                  />
                )}
                <CardHeader className="flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="success">Dibuka</Badge>
                    <span className="text-xs font-semibold text-amber-400">
                      {comp.registration_fee > 0 ? formatRupiah(comp.registration_fee) : "Gratis"}
                    </span>
                  </div>
                  <CardTitle className="mt-2 text-base font-semibold">{comp.title}</CardTitle>
                  <div className="mt-2 space-y-1 text-xs text-neutral-400">
                    <p className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5" />
                      {formatDateId(comp.start_date)} – {formatDateId(comp.end_date)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5" />
                      {comp.location}
                    </p>
                  </div>
                </CardHeader>
                <CardContent>
                  <Link
                    href={`/daftar?tipe=lomba&event=${comp.id}`}
                    className={buttonVariants({ variant: "crimson", size: "sm", className: "w-full" })}
                  >
                    Daftar Event Ini
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </Reveal>

      {/* Latest News */}
      <Reveal className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white">
              Berita & Informasi Terbaru
            </h2>
            <p className="mt-1 text-sm text-neutral-400">
              Update jadwal latihan, pengumuman UKT, dan prestasi perguruan.
            </p>
          </div>
          <Link href="/berita" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Semua Berita <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {regularPosts.length === 0 ? (
          <Card className="border-dashed border-white/15 bg-white/[0.02]">
            <CardContent className="py-12 text-center text-sm text-neutral-500">
              Belum ada berita yang dipublikasikan.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {regularPosts.map((post) => {
              const meta = categoryMeta[post.category] ?? { label: post.category, variant: "secondary" as const };
              return (
                <Link key={post.id} href={`/berita/${post.slug}`} className="group">
                  <Card className="glass-panel flex h-full flex-col overflow-hidden transition-all hover:-translate-y-1 hover:border-white/20">
                    {post.cover_image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={post.cover_image_url}
                        alt={post.title}
                        className="h-36 w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-36 items-center justify-center bg-white/[0.03] text-neutral-500">
                        <Newspaper className="h-7 w-7" />
                      </div>
                    )}
                    <CardHeader className="flex-1 p-4">
                      <Badge variant={meta.variant} className="w-fit">
                        {meta.label}
                      </Badge>
                      <CardTitle className="mt-2 line-clamp-2 text-sm font-semibold leading-snug group-hover:text-[#ff6363]">
                        {post.title}
                      </CardTitle>
                      <p className="mt-1 text-xs text-neutral-500">
                        {formatDateId(post.published_at ?? post.created_at)}
                      </p>
                    </CardHeader>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </Reveal>

      {/* Bottom CTA */}
      <Reveal className="relative z-10 mx-auto max-w-5xl px-4 sm:px-6">
        <div className="glass-panel relative overflow-hidden rounded-3xl px-6 py-14 text-center sm:px-12">
          <div
            aria-hidden="true"
            className="animate-float-slower pointer-events-none absolute -top-16 left-1/4 h-64 w-64 rounded-full bg-[#ff6363]/20 blur-[100px]"
          />
          <div
            aria-hidden="true"
            className="animate-float-slow pointer-events-none absolute -bottom-16 right-1/4 h-64 w-64 rounded-full bg-amber-500/20 blur-[100px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/inibaru.png"
              alt=""
              className="h-72 w-72 select-none object-contain opacity-[0.12] [mask-image:radial-gradient(circle,black_40%,transparent_78%)] sm:h-96 sm:w-96"
            />
          </div>
          <div className="relative space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-xs font-medium text-neutral-200">
              <Sparkles className="h-3.5 w-3.5 text-[#ff6363]" /> Penerimaan Dibuka
            </span>
            <h2 className="text-2xl font-semibold tracking-[-0.025em] text-white sm:text-4xl">
              Siap bergabung bersama {siteConfig.name}?
            </h2>
            <p className="mx-auto max-w-lg text-sm text-neutral-400 sm:text-base">
              Selesaikan pendaftaran hanya dalam 3 langkah dari ponsel Anda. Dokumen dikompresi otomatis sebelum dikirim.
            </p>
            <div className="pt-2">
              <Link
                href="/daftar"
                className={buttonVariants({ variant: "default", size: "lg", className: "btn-shimmer h-11 rounded-xl px-7" })}
              >
                Mulai Pendaftaran <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </Reveal>
    </div>
  );
}
