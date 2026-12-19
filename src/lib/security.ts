import { headers } from "next/headers";

/**
 * Validasi magic bytes (file signature asli) agar file berbahaya yang di-rename
 * menjadi .jpg/.png/.webp/.pdf tetap ditolak di server.
 */
export function verifyFileMagicBytes(buffer: Buffer, mime: string): boolean {
  if (buffer.length < 12) return false;

  if (mime === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mime === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mime === "application/pdf") {
    return buffer.subarray(0, 4).toString("ascii") === "%PDF";
  }

  return false;
}

/**
 * Cek honeypot field tersembunyi ('website').
 * Jika terisi, hampir pasti bot otomatis.
 */
export function isBotHoneypot(formData: FormData): boolean {
  const val = String(formData.get("website") ?? "").trim();
  return val.length > 0;
}

/**
 * Ambil IP client dari header reverse proxy (Vercel / Netlify / Nginx).
 */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  const fwd = h.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return h.get("x-real-ip")?.trim() || "unknown";
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

// ponytail: in-memory rate limit per server instance; gunakan Upstash Redis / tabel DB jika trafik multi-instance besar.
export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();

  if (buckets.size > 500) {
    for (const [k, v] of buckets) {
      if (v.resetAt <= now) buckets.delete(k);
    }
  }

  const current = buckets.get(key);
  if (!current || current.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}
