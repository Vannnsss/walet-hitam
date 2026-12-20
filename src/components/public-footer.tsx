import Link from "next/link";
import { MapPin } from "lucide-react";
import { siteConfig } from "@/lib/site";

export function PublicFooter() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#070709] text-neutral-400">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.1fr_0.8fr_1fr_1.5fr]">
        <div className="space-y-3">
          <div className="flex items-center gap-2 font-semibold text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/inibaru.png"
              alt={`Logo ${siteConfig.name}`}
              className="h-8 w-8 rounded-lg object-contain"
            />
            <span>{siteConfig.name}</span>
          </div>
          <p className="text-sm text-neutral-500">{siteConfig.tagline}</p>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">Tautan</p>
          <ul className="space-y-1.5 text-neutral-400">
            <li><Link href="/" className="hover:text-white">Beranda</Link></li>
            <li><Link href="/berita" className="hover:text-white">Berita & Pengumuman</Link></li>
            <li><Link href="/daftar" className="hover:text-white">Pendaftaran Siswa & Lomba</Link></li>
            <li><Link href="/login" className="hover:text-white">Portal Admin</Link></li>
          </ul>
        </div>

        <div className="space-y-2 text-sm">
          <p className="font-semibold text-white">Kontak</p>
          <p className="text-neutral-400">{siteConfig.address}</p>
          <p className="text-neutral-400">{siteConfig.contactPhone}</p>
          <p className="text-neutral-400">{siteConfig.contactEmail}</p>
          <a
            href={siteConfig.mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 pt-1 text-xs font-medium text-amber-300 hover:underline"
          >
            <MapPin className="h-3.5 w-3.5" /> Buka di Google Maps
          </a>
        </div>

        <div className="space-y-2">
          <p className="text-sm font-semibold text-white">Lokasi</p>
          <div className="overflow-hidden rounded-xl border border-white/10 bg-white/[0.03]">
            <iframe
              title={`Lokasi ${siteConfig.name}`}
              src={siteConfig.mapsEmbedUrl}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-44 w-full border-0 grayscale-[35%] contrast-105 invert-[90%] hue-rotate-180"
            />
          </div>
        </div>
      </div>
      <div className="border-t border-white/[0.08] py-4 text-center text-xs text-neutral-500">
        © {new Date().getFullYear()} {siteConfig.name}. By Vans.
      </div>
    </footer>
  );
}
