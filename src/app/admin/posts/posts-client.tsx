"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { ColumnDef } from "@tanstack/react-table";
import { Loader2, Pencil, Pin, Plus, Trash2, X } from "lucide-react";
import {
  deletePostAction,
  savePostAction,
  togglePostPinAction,
  togglePostStatusAction,
} from "@/actions/admin-posts";
import { prepareUploadFile } from "@/lib/compress-image";
import { formatDateId, slugify } from "@/lib/utils";
import { DataTable, SortHeader } from "@/components/admin/data-table";
import { MarkdownContent } from "@/components/markdown-content";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Post, PostCategory } from "@/types/database";

const categoryLabel: Record<PostCategory, string> = {
  pengumuman: "Pengumuman",
  berita: "Berita",
  jadwal: "Jadwal Latihan",
  kejuaraan: "Kejuaraan",
};

const emptyForm = {
  id: "",
  title: "",
  slug: "",
  category: "pengumuman" as PostCategory,
  excerpt: "",
  content: "",
  is_pinned: false,
  status: "draft" as "draft" | "published",
};

export function PostsClient({ posts }: { posts: Post[] }) {
  const router = useRouter();
  const [editorOpen, setEditorOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  function openCreate() {
    setForm(emptyForm);
    setCoverFile(null);
    setPreviewTab(false);
    setEditorOpen(true);
  }

  function openEdit(post: Post) {
    setForm({
      id: post.id,
      title: post.title,
      slug: post.slug,
      category: post.category,
      excerpt: post.excerpt ?? "",
      content: post.content,
      is_pinned: post.is_pinned,
      status: post.status,
    });
    setCoverFile(null);
    setPreviewTab(false);
    setEditorOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("id", form.id);
      fd.append("title", form.title);
      fd.append("slug", form.slug || slugify(form.title));
      fd.append("category", form.category);
      fd.append("excerpt", form.excerpt);
      fd.append("content", form.content);
      fd.append("is_pinned", String(form.is_pinned));
      fd.append("status", form.status);
      if (coverFile) fd.append("cover_image", coverFile);

      const res = await savePostAction(fd);
      if (!res.ok) {
        toast.error(res.error ?? "Gagal menyimpan artikel.");
        return;
      }
      toast.success(form.id ? "Artikel diperbarui." : "Artikel berhasil dibuat.");
      setEditorOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  }

  const columns = useMemo<ColumnDef<Post>[]>(
    () => [
      {
        accessorKey: "title",
        header: ({ column }) => (
          <SortHeader label="Judul" onClick={() => column.toggleSorting(column.getIsSorted() === "asc")} />
        ),
        cell: ({ row }) => (
          <div className="max-w-xs">
            <p className="truncate font-medium text-slate-900 dark:text-white">{row.original.title}</p>
            <p className="truncate text-xs text-slate-500">/{row.original.slug}</p>
          </div>
        ),
      },
      {
        accessorKey: "category",
        header: "Kategori",
        cell: ({ row }) => <Badge variant="secondary">{categoryLabel[row.original.category]}</Badge>,
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <button
            type="button"
            onClick={async () => {
              const next = row.original.status === "published" ? "draft" : "published";
              const res = await togglePostStatusAction(row.original.id, next);
              if (res.ok) {
                toast.success(`Status diubah ke ${next}.`);
                router.refresh();
              } else {
                toast.error(res.error);
              }
            }}
          >
            <Badge variant={row.original.status === "published" ? "success" : "gold"}>
              {row.original.status === "published" ? "Published" : "Draft"}
            </Badge>
          </button>
        ),
      },
      {
        accessorKey: "is_pinned",
        header: "Pin",
        cell: ({ row }) => (
          <button
            type="button"
            title="Toggle sematkan"
            onClick={async () => {
              const res = await togglePostPinAction(row.original.id, !row.original.is_pinned);
              if (res.ok) {
                toast.success(row.original.is_pinned ? "Sematan dilepas." : "Artikel disematkan.");
                router.refresh();
              } else {
                toast.error(res.error);
              }
            }}
            className={row.original.is_pinned ? "text-red-600" : "text-slate-300 hover:text-slate-500"}
          >
            <Pin className="h-4 w-4" />
          </button>
        ),
      },
      {
        accessorKey: "created_at",
        header: "Tanggal",
        cell: ({ row }) => formatDateId(row.original.published_at ?? row.original.created_at),
      },
      {
        id: "actions",
        header: "Aksi",
        cell: ({ row }) => (
          <div className="flex items-center gap-1">
            <Button type="button" variant="ghost" size="icon" onClick={() => openEdit(row.original)} aria-label="Edit">
              <Pencil className="h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Hapus"
              onClick={async () => {
                if (!confirm(`Hapus artikel "${row.original.title}"?`)) return;
                const res = await deletePostAction(row.original.id);
                if (res.ok) {
                  toast.success("Artikel dihapus.");
                  router.refresh();
                } else {
                  toast.error(res.error);
                }
              }}
            >
              <Trash2 className="h-4 w-4 text-red-600" />
            </Button>
          </div>
        ),
      },
    ],
    [router],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Manajemen Berita & CMS
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kelola pengumuman, berita, jadwal latihan, dan info kejuaraan.
          </p>
        </div>
        <Button type="button" variant="crimson" onClick={openCreate}>
          <Plus className="h-4 w-4" /> Tambah Artikel
        </Button>
      </div>

      {editorOpen && (
        <Card className="border-red-200 dark:border-red-900/60">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>{form.id ? "Edit Artikel" : "Buat Artikel Baru"}</CardTitle>
            <Button type="button" variant="ghost" size="icon" onClick={() => setEditorOpen(false)}>
              <X className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="post-title">Judul *</Label>
                <Input
                  id="post-title"
                  required
                  value={form.title}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      title: e.target.value,
                      slug: f.id ? f.slug : slugify(e.target.value),
                    }))
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="post-slug">Slug URL</Label>
                <Input
                  id="post-slug"
                  value={form.slug}
                  onChange={(e) => setForm((f) => ({ ...f, slug: slugify(e.target.value) }))}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="post-cat">Kategori *</Label>
                <select
                  id="post-cat"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as PostCategory }))}
                  className="flex h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="pengumuman">Pengumuman</option>
                  <option value="berita">Berita</option>
                  <option value="jadwal">Jadwal Latihan</option>
                  <option value="kejuaraan">Info Kejuaraan</option>
                </select>
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="post-excerpt">Ringkasan Singkat (opsional)</Label>
                <Input
                  id="post-excerpt"
                  value={form.excerpt}
                  onChange={(e) => setForm((f) => ({ ...f, excerpt: e.target.value }))}
                  maxLength={300}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="post-content">Konten (Markdown ringan) *</Label>
                  <div className="flex gap-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setPreviewTab(false)}
                      className={`rounded px-2 py-1 ${!previewTab ? "bg-slate-900 text-white" : "text-slate-500"}`}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewTab(true)}
                      className={`rounded px-2 py-1 ${previewTab ? "bg-slate-900 text-white" : "text-slate-500"}`}
                    >
                      Preview
                    </button>
                  </div>
                </div>
                {previewTab ? (
                  <div className="min-h-40 rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-950">
                    <MarkdownContent content={form.content || "_Belum ada konten._"} />
                  </div>
                ) : (
                  <textarea
                    id="post-content"
                    required
                    rows={7}
                    value={form.content}
                    onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))}
                    placeholder="Gunakan # Heading, **tebal**, - list, > kutipan..."
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-mono dark:border-slate-700 dark:bg-slate-900"
                  />
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="post-cover">Cover Image (JPG/PNG/WebP ≤ 2 MB)</Label>
                <input
                  id="post-cover"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const compressed = await prepareUploadFile(file, { allowPdf: false });
                      setCoverFile(compressed);
                    } catch (err) {
                      e.target.value = "";
                      toast.error(err instanceof Error ? err.message : "Gambar tidak valid.");
                    }
                  }}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-5">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.is_pinned}
                    onChange={(e) => setForm((f) => ({ ...f, is_pinned: e.target.checked }))}
                  />
                  Sematkan (Pinned)
                </label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as "draft" | "published" }))}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 sm:col-span-2">
                <Button type="button" variant="outline" onClick={() => setEditorOpen(false)}>
                  Batal
                </Button>
                <Button type="submit" variant="crimson" disabled={saving}>
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  Simpan Artikel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <DataTable columns={columns} data={posts} searchPlaceholder="Cari judul artikel..." />
    </div>
  );
}
