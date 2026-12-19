import Link from "next/link";
import { Newspaper, Search } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDateId } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { Post, PostCategory } from "@/types/database";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Berita & Pengumuman",
};

const CATEGORIES: { key: string; label: string }[] = [
  { key: "semua", label: "Semua" },
  { key: "pengumuman", label: "Pengumuman" },
  { key: "berita", label: "Berita" },
  { key: "jadwal", label: "Jadwal Latihan" },
  { key: "kejuaraan", label: "Info Kejuaraan" },
];

const categoryBadge: Record<PostCategory, { label: string; variant: "crimson" | "default" | "gold" | "secondary" }> = {
  pengumuman: { label: "Pengumuman", variant: "crimson" },
  berita: { label: "Berita", variant: "default" },
  jadwal: { label: "Jadwal Latihan", variant: "secondary" },
  kejuaraan: { label: "Kejuaraan", variant: "gold" },
};

const PAGE_SIZE = 9;

export default async function BeritaListPage({
  searchParams,
}: {
  searchParams: Promise<{ kategori?: string; q?: string; page?: string }>;
}) {
  const params = await searchParams;
  const activeCat = CATEGORIES.some((c) => c.key === params.kategori) ? params.kategori! : "semua";
  const queryText = (params.q ?? "").trim();
  const page = Math.max(1, Number(params.page) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let posts: Pick<Post, "id" | "title" | "slug" | "category" | "excerpt" | "cover_image_url" | "is_pinned" | "published_at" | "created_at">[] = [];
  let total = 0;

  try {
    const supabase = await createClient();
    let req = supabase
      .from("posts")
      .select("id, title, slug, category, excerpt, cover_image_url, is_pinned, published_at, created_at", {
        count: "exact",
      })
      .eq("status", "published");

    if (activeCat !== "semua") {
      req = req.eq("category", activeCat);
    }
    if (queryText) {
      const safe = queryText.replace(/[%_]/g, "");
      req = req.or(`title.ilike.%${safe}%,excerpt.ilike.%${safe}%`);
    }

    const { data, count } = await req
      .order("is_pinned", { ascending: false })
      .order("published_at", { ascending: false })
      .range(from, to);

    posts = (data ?? []) as typeof posts;
    total = count ?? 0;
  } catch {
    posts = [];
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
          Berita & Pengumuman
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Informasi resmi seputar jadwal latihan, ujian kenaikan tingkat, dan kejuaraan.
        </p>
      </div>

      {/* Filter & Search */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const isActive = activeCat === cat.key;
            const href =
              cat.key === "semua"
                ? queryText
                  ? `/berita?q=${encodeURIComponent(queryText)}`
                  : "/berita"
                : `/berita?kategori=${cat.key}${queryText ? `&q=${encodeURIComponent(queryText)}` : ""}`;
            return (
              <Link
                key={cat.key}
                href={href}
                className={
                  isActive
                    ? "rounded-full bg-neutral-950 px-3.5 py-1.5 text-xs font-medium text-amber-400 dark:bg-amber-500 dark:text-neutral-950"
                    : "rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
                }
              >
                {cat.label}
              </Link>
            );
          })}
        </div>

        <form action="/berita" method="GET" className="flex w-full gap-2 md:w-72">
          {activeCat !== "semua" && <input type="hidden" name="kategori" value={activeCat} />}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input name="q" defaultValue={queryText} placeholder="Cari berita..." className="pl-9" />
          </div>
          <Button type="submit" variant="outline">
            Cari
          </Button>
        </form>
      </div>

      {/* List */}
      {posts.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            Tidak ada artikel yang cocok dengan filter saat ini.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((post) => {
            const meta = categoryBadge[post.category] ?? { label: post.category, variant: "secondary" as const };
            return (
              <Link key={post.id} href={`/berita/${post.slug}`} className="group">
                <Card className="flex h-full flex-col overflow-hidden transition-shadow hover:shadow-md">
                  {post.cover_image_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={post.cover_image_url}
                      alt={post.title}
                      className="h-44 w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-44 items-center justify-center bg-slate-100 text-slate-400 dark:bg-slate-800">
                      <Newspaper className="h-10 w-10" />
                    </div>
                  )}
                  <CardHeader className="flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {post.is_pinned && <Badge variant="crimson">Disematkan</Badge>}
                      <Badge variant={meta.variant}>{meta.label}</Badge>
                    </div>
                    <CardTitle className="mt-2 line-clamp-2 text-base leading-snug group-hover:text-red-600">
                      {post.title}
                    </CardTitle>
                    {post.excerpt && (
                      <CardDescription className="line-clamp-2">{post.excerpt}</CardDescription>
                    )}
                    <p className="pt-2 text-xs text-slate-500 dark:text-slate-400">
                      {formatDateId(post.published_at ?? post.created_at)}
                    </p>
                  </CardHeader>
                </Card>
              </Link>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: totalPages }, (_, i) => i + 1).map((n) => (
            <Link
              key={n}
              href={`/berita?kategori=${activeCat}${queryText ? `&q=${encodeURIComponent(queryText)}` : ""}&page=${n}`}
              className={
                n === page
                  ? "flex h-9 w-9 items-center justify-center rounded-lg bg-neutral-950 text-sm font-medium text-amber-400 dark:bg-amber-500 dark:text-neutral-950"
                  : "flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-sm text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              }
            >
              {n}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
