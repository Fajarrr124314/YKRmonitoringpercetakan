import { renderToBuffer } from "@react-pdf/renderer";
import { createClient } from "@/lib/supabase/server";
import { buildBatchNota, type NotaData, type NotaOrientation } from "@/lib/nota-layout";
import { NotaPdf } from "@/lib/nota-pdf";
import { wibEndIso, wibStartIso } from "@/lib/cycles";
import { paymentInfo } from "@/lib/constants";
import { getNotaLogo } from "@/lib/nota-logo-store";
import { getActivePartnerId } from "@/lib/partners";
import type { OrderItem, OrderWithRefs, Settings } from "@/lib/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const start = searchParams.get("start");
  const end = searchParams.get("end");
  const status = searchParams.get("status");
  const pay = searchParams.get("pay");
  const q = searchParams.get("q");
  const orientationParam = searchParams.get("orientation") || searchParams.get("format");
  const orientation: NotaOrientation =
    orientationParam === "portrait"
      ? "portrait"
      : orientationParam === "dotmatrix11"
        ? "dotmatrix11"
        : "landscape";

  const supabase = await createClient();

  let query = supabase
    .from("orders")
    .select("*, customer:customers(name, address, city, province, phone)")
    .neq("status", "batal")
    .neq("status", "draft")
    .order("order_date", { ascending: true });

  // Hanya nota milik cabang yang sedang aktif
  const activePartnerId = await getActivePartnerId();
  if (activePartnerId) query = query.eq("customer_id", activePartnerId);

  if (start) query = query.gte("order_date", wibStartIso(start));
  if (end) query = query.lte("order_date", wibEndIso(end));
  if (status && status !== "semua") query = query.eq("status", status);
  if (q?.trim()) {
    const clean = q.trim().replace(/[%_,()]/g, "");
    query = query.or(`order_no.ilike.%${clean}%,title.ilike.%${clean}%,creator_name.ilike.%${clean}%`);
  }

  const { data: ordersData } = await query;
  let orders = (ordersData ?? []) as OrderWithRefs[];

  if (pay === "belum_lunas") {
    orders = orders.filter((o) => paymentInfo(o).due > 0);
  } else if (pay === "lunas") {
    orders = orders.filter((o) => o.total > 0 && paymentInfo(o).due <= 0);
  }

  if (orders.length === 0) {
    return new Response("Tidak ada invoice yang ditemukan pada filter ini", { status: 404 });
  }

  const orderIds = orders.map((o) => o.id);
  const [{ data: itemsData }, { data: settingsData }] = await Promise.all([
    supabase.from("order_items").select("*").in("order_id", orderIds).order("position", { ascending: true }),
    supabase.from("settings").select("*").eq("id", 1).single<Settings>(),
  ]);

  const items = (itemsData ?? []) as OrderItem[];
  const settings = (settingsData ?? {
    business_name: "Percetakan Sakinah",
    address: "Jl. Arif Rahman Hakim Niaga, Nagasari Karawang Barat, Karawang",
    phone: "0895626621300",
    email: "percetakansakinah@gmail.com",
    tagline: "Smart Shoping for Smart Buyer",
    footer_note: "Barang yang sudah dibeli tidak dapat dikembalikan tanpa ada perjanjian sebelumnya",
    thanks_note: "Terima Kasih Banyak Atas Kepercayaannya, Bca.1091937731 a/n.saeful anwar",
    default_tax_percent: 0,
  }) as Settings;

  const itemsByOrderId = new Map<string, OrderItem[]>();
  for (const it of items) {
    const list = itemsByOrderId.get(it.order_id) ?? [];
    list.push(it);
    itemsByOrderId.set(it.order_id, list);
  }

  // Gabungkan invoice pada tanggal yang sama secara berurutan (hanya header baru bila beda tanggal)
  const now = new Date();
  const notaDataList: NotaData[] = orders.map((o) => ({
    settings,
    order: o,
    customer: o.customer,
    creatorName: o.creator_name || "Designer",
    items: itemsByOrderId.get(o.id) ?? [],
    printedAt: now,
  }));
  const allPages = buildBatchNota(notaDataList, { orientation, groupByDate: true });

  const payTag = pay && pay !== "semua" ? `-${pay}` : "";
  const filename = `Semua-Invoice${payTag}-${start ?? "all"}_sd_${end ?? "all"}-${orientation}.pdf`;
  const logo = await getNotaLogo();
  const buf = await renderToBuffer(
    NotaPdf({ pages: allPages, title: filename, orientation, logoSrc: logo.custom ? logo.src : undefined })
  );

  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${filename}"`,
      "Cache-Control": "private, no-cache, no-store, must-revalidate",
    },
  });
}
