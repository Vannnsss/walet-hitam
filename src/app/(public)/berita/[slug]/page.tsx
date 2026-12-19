import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Calendar } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatDateId } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { MarkdownContent } from "@/components/markdown-content";
import type { Post, PostCategory } from "@/types/database";

export const dynamic = "force-dynamic";

const categoryLabel: Record<PostCategory, string> = {
  pengumuman: "Pengumuman",
  berita: "Berita",
  jadwal: "Jadwal Latihan",
  kejuaraan: "Info Kejuaraan",
};

export default async function BeritaDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("posts")
    .select("id, title, slug, category, excerpt, content, cover_image_url, is_pinned, published_at, created_at")
    .eq("slug", slug)
    .eq("status", "published")
    .single();

  if (!data) {
    notFound();
  }

  const post = data as Pick<
    Post,
    "id" | "title" | "slug" | "category" | "excerpt" | "content" | "cover_image_url" | "is_pinned" | "published_at" | "created_at"
  >;

  return (
    <article className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <Link
        href="/berita"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" /> Kembali ke Berita & Pengumuman
      </Link>

      <header className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          {post.is_pinned && <Badge variant="crimson">Disematkan</Badge>}
          <Badge variant="gold">{categoryLabel[post.category] ?? post.category}</Badge>
          <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            {formatDateId(post.published_at ?? post.created_at)}
          </span>
        </div>

        <h1 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
          {post.title}
        </h1>

        {post.excerpt && (
          <p className="text-base text-slate-600 dark:text-slate-300">{post.excerpt}</p>
        )}
      </header>

      {post.cover_image_url && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={post.cover_image_url}
          alt={post.title}
          className="mt-6 max-h-[420px] w-full rounded-xl border border-slate-200 object-cover dark:border-slate-800"
        />
      )}

      <div className="mt-8 border-t border-slate-200 pt-8 dark:border-slate-800">
        <MarkdownContent content={post.content} />
      </div>
    </article>
  );
}
