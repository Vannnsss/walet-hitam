import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { PostsClient } from "./posts-client";
import type { Post } from "@/types/database";

export const metadata = {
  title: "Berita & CMS",
};

export default async function AdminPostsPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data } = await supabase
    .from("posts")
    .select(
      "id, title, slug, category, excerpt, content, cover_image_url, is_pinned, status, author_id, published_at, created_at, updated_at",
    )
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  return <PostsClient posts={(data ?? []) as Post[]} />;
}
