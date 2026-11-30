import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { NOTA_LOGO } from "@/lib/nota-logo";
import { detectImageFormat } from "@/lib/image-format";

/**
 * Logo nota yang bisa diganti dari menu Pengaturan (tanpa `npm run logo` / deploy ulang).
 * File disimpan di Supabase Storage (bucket "order-files", folder "_branding").
 * Jika belum ada logo upload, nota memakai logo bawaan (src/lib/nota-logo.ts).
 */
export const NOTA_LOGO_BUCKET = "order-files";
export const NOTA_LOGO_DIR = "_branding";
export const NOTA_LOGO_PREFIX = "logo-nota-";
export const NOTA_LOGO_TAG = "nota-logo";
export const NOTA_LOGO_MAX_BYTES = 1024 * 1024; // 1 MB

export interface NotaLogo {
  /** data URI (PNG/JPEG) - dipakai langsung oleh react-pdf */
  src: string;
  /** true = logo hasil upload, false = logo bawaan */
  custom: boolean;
  /** nama file logo upload (dipakai sebagai versi cache) */
  version?: string;
}

const DEFAULT_LOGO: NotaLogo = { src: NOTA_LOGO, custom: false };

/** URL ringan untuk <img> di nota web (di-cache browser per versi). Kosong = pakai logo bawaan. */
export function notaLogoHtmlSrc(logo: NotaLogo): string | undefined {
  return logo.custom && logo.version ? `/api/nota-logo?v=${encodeURIComponent(logo.version)}` : undefined;
}

/** Daftar nama file logo upload di storage (urut lama -> baru). */
export async function listCustomLogoFiles(): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.storage
    .from(NOTA_LOGO_BUCKET)
    .list(NOTA_LOGO_DIR, { limit: 100 });
  if (error) throw new Error(error.message);
  return (data ?? [])
    .filter((f) => f.id && f.name.startsWith(NOTA_LOGO_PREFIX))
    .map((f) => f.name)
    .sort();
}

// Disimpan di cache Next.js agar tidak mengunduh logo setiap kali nota dibuka.
// Cache dibersihkan lewat updateTag(NOTA_LOGO_TAG) setiap kali logo diganti / direset.
const loadCustomLogo = unstable_cache(
  async (): Promise<NotaLogo | null> => {
    const files = await listCustomLogoFiles();
    const latest = files[files.length - 1];
    if (!latest) return null;

    const supabase = await createClient();
    const { data, error } = await supabase.storage
      .from(NOTA_LOGO_BUCKET)
      .download(`${NOTA_LOGO_DIR}/${latest}`);
    if (error || !data) throw new Error(error?.message ?? "Logo tidak bisa diunduh");

    const bytes = new Uint8Array(await data.arrayBuffer());
    const format = detectImageFormat(bytes);
    if (!format) return null;

    const mime = format === "png" ? "image/png" : "image/jpeg";
    return {
      src: `data:${mime};base64,${Buffer.from(bytes).toString("base64")}`,
      custom: true,
      version: latest,
    };
  },
  ["nota-logo-v1"],
  { tags: [NOTA_LOGO_TAG], revalidate: 3600 }
);

/** Logo yang dipakai nota saat ini (upload terbaru, atau logo bawaan jika belum ada / gagal dimuat). */
export async function getNotaLogo(): Promise<NotaLogo> {
  try {
    return (await loadCustomLogo()) ?? DEFAULT_LOGO;
  } catch {
    return DEFAULT_LOGO;
  }
}
