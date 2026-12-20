"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X } from "lucide-react";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";

export function PublicHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 px-4 pt-3 sm:px-6">
      <div className="glass-panel mx-auto flex h-14 max-w-5xl items-center justify-between rounded-2xl px-3 sm:px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/inibaru.png"
            alt={`Logo ${siteConfig.name}`}
            className="h-7 w-7 rounded-lg object-contain"
          />
          <span className="text-[15px]">{siteConfig.name}</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
          {siteConfig.publicNav.map((item) => {
            const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors",
                  active
                    ? "bg-white/10 text-white"
                    : "text-neutral-400 hover:bg-white/[0.06] hover:text-white",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            Login Admin
          </Link>
          <Link href="/daftar" className={buttonVariants({ variant: "default", size: "sm", className: "btn-shimmer" })}>
            Daftar Sekarang
          </Link>
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-neutral-300 hover:bg-white/10"
            onClick={() => setOpen((v) => !v)}
            aria-label="Toggle menu navigasi"
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="glass-panel mx-auto mt-2 max-w-5xl rounded-2xl px-3 pb-3 pt-2 md:hidden">
          <nav className="flex flex-col gap-1">
            {siteConfig.publicNav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-medium text-neutral-200 hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3">
              <Link href="/daftar" onClick={() => setOpen(false)} className={buttonVariants({ variant: "default" })}>
                Daftar Sekarang
              </Link>
              <Link href="/login" onClick={() => setOpen(false)} className={buttonVariants({ variant: "outline" })}>
                Login Admin
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
