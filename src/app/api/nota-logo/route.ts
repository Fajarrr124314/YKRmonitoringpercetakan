import { getNotaLogo } from "@/lib/nota-logo-store";

/**
 * Menyajikan logo nota (hasil upload di Pengaturan) untuk tampilan nota di web.
 * URL memakai ?v=<nama file> sehingga aman di-cache lama oleh browser; versi baru = URL baru.
 */
export async function GET(req: Request) {
  const logo = await getNotaLogo();
  const match = /^data:([^;]+);base64,(.*)$/s.exec(logo.src);
  if (!match) return new Response("Logo tidak tersedia", { status: 404 });

  const requested = new URL(req.url).searchParams.get("v");
  const fresh = Boolean(requested && logo.version && requested === logo.version);

  return new Response(new Uint8Array(Buffer.from(match[2], "base64")), {
    headers: {
      "Content-Type": match[1],
      "Cache-Control": fresh ? "public, max-age=31536000, immutable" : "no-store",
    },
  });
}
