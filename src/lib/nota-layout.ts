// Tata letak Nota/Invoice mengikuti NotaLayoutBuilder.php (Percetakan Sakinah).
// Semua koordinat dalam pt (1/72 inci):
// - Continuous Form 9.5 x 5.5 inci (landscape): 684 x 396 pt
// - Dot Matrix 9.5 x 11 inci (dotmatrix11, Epson LX-310): 684 x 792 pt
// - A4 Portrait (portrait): 595 x 842 pt
// y = garis dasar (baseline) teks. Dipakai bersama oleh tampilan web (HTML) dan PDF.

import { dateNota, dateSlash, meters, money, money2, timeNota } from "@/lib/format";
import { terbilang } from "@/lib/terbilang";
import type { OrderItem, OrderStatus, Settings } from "@/lib/types";

export const NOTA_W = 684;
export const NOTA_H = 396;
export const DOTMATRIX11_W = 684;
export const DOTMATRIX11_H = 792;
export const A4_W = 595;
export const A4_H = 842;

const GRAY = "#808080";
const LIGHT = "#c0c0c0";
const ROW = 25;
const LINE = 12;
const ROW_COMPACT = 19.2;
const LINE_COMPACT = 9.2;
const TOTAL_LINE_COMPACT = 10.5;

export const MAX_ITEMS_PER_PAGE = 5;
export const CONT_ITEMS_PER_PAGE = 12;
export const DOTMATRIX11_FIRST_PAGE_ITEMS = 24;
export const DOTMATRIX11_CONT_PAGE_ITEMS = 33;
export const PORTRAIT_FIRST_PAGE_ITEMS = 27;
export const PORTRAIT_CONT_PAGE_ITEMS = 36;
export const NORMAL_LAST_PAGE_ITEMS = 2;

export type NotaOrientation = "landscape" | "dotmatrix11" | "portrait";

export function getPaperDimensions(orientation: NotaOrientation = "landscape"): { width: number; height: number } {
  if (orientation === "portrait") return { width: A4_W, height: A4_H };
  if (orientation === "dotmatrix11") return { width: DOTMATRIX11_W, height: DOTMATRIX11_H };
  return { width: NOTA_W, height: NOTA_H };
}

export type NotaText = {
  x: number; // kiri (align left) atau kanan (align right)
  y: number; // baseline
  text: string;
  size: number;
  bold?: boolean;
  align?: "left" | "right";
  maxWidth?: number;
};
export type NotaLine = { x1: number; x2: number; y: number; color: string };
export type NotaPage = {
  width: number;
  height: number;
  orientation: NotaOrientation;
  texts: NotaText[];
  lines: NotaLine[];
  logo: { x: number; y: number; w: number; h: number };
  showLogo: boolean;
  watermark?: string;
};

export type NotaData = {
  settings: Pick<Settings, "business_name" | "address" | "phone" | "email" | "tagline" | "footer_note" | "thanks_note">;
  order: {
    order_no: string | null; title?: string; status: OrderStatus; order_date: string; due_at: string | null;
    subtotal: number; discount: number; tax: number; other_cost: number; total: number;
    down_payment: number; cash_paid: number; noncash_paid: number; payment_ref: string;
  };
  customer: { name: string; address: string; city: string; province: string } | null;
  creatorName: string;
  items: Pick<OrderItem,
    "product_code" | "product_name" | "description" | "notes" | "qty" | "width_cm" | "height_cm" |
    "pricing_unit" | "unit_label" | "unit_price" | "design_fee" | "other_fee" | "subtotal">[];
  printedAt: string | Date;
};

/** Bagi jumlah item ke halaman: maksimal 5 item di lembar pertama, maksimal 12 di lembar lanjutan (landscape). */
export function paginate(n: number): number[] {
  return paginateWith(n, MAX_ITEMS_PER_PAGE, CONT_ITEMS_PER_PAGE);
}

export function paginateWith(
  n: number,
  firstMax: number = MAX_ITEMS_PER_PAGE,
  contMax: number = CONT_ITEMS_PER_PAGE
): number[] {
  if (n <= firstMax) return [n];
  const sizes = [firstMax];
  let remaining = n - firstMax;
  while (remaining > 0) {
    const take = Math.min(contMax, remaining);
    sizes.push(take);
    remaining -= take;
  }
  return sizes;
}

function parseNoteLines(it: NotaData["items"][number]): string[] {
  const lines: string[] = [];
  const raw = (it.notes ?? "").trim();
  if (raw) {
    for (const part of raw.split(/\r?\n/)) {
      const cleaned = part.trim();
      if (cleaned) lines.push(cleaned);
    }
  }
  const extraFees = [
    it.design_fee > 0 ? `Desain ${money(it.design_fee)}` : "",
    it.other_fee > 0 ? `Lain ${money(it.other_fee)}` : "",
  ].filter(Boolean);
  if (extraFees.length > 0) {
    lines.push(extraFees.join(" · "));
  }
  return lines;
}

type PageSlice = {
  start: number;
  count: number;
  compact: boolean;
};

function sliceItemsForPages(items: NotaData["items"], orientation: NotaOrientation): PageSlice[] {
  const { height: pageH } = getPaperDimensions(orientation);
  const safeBottom = pageH - 16;
  const totalCount = items.length;
  if (totalCount === 0) {
    return [{ start: 0, count: 0, compact: false }];
  }

  const firstMaxCount =
    orientation === "portrait"
      ? PORTRAIT_FIRST_PAGE_ITEMS
      : orientation === "dotmatrix11"
        ? DOTMATRIX11_FIRST_PAGE_ITEMS
        : MAX_ITEMS_PER_PAGE;
  const contMaxCount =
    orientation === "portrait"
      ? PORTRAIT_CONT_PAGE_ITEMS
      : orientation === "dotmatrix11"
        ? DOTMATRIX11_CONT_PAGE_ITEMS
        : CONT_ITEMS_PER_PAGE;

  const extraLinesPerItem = items.map((it) => Math.max(0, parseNoteLines(it).length - 1));

  const fitsLastPage = (startIdx: number, count: number, isFirst: boolean, compact: boolean): boolean => {
    const row = compact ? ROW_COMPACT : ROW;
    const itemLine = compact ? LINE_COMPACT : LINE;
    const tableBottomBaseY = isFirst ? 176.5 : 18.0;
    let extraHeight = 0;
    for (let i = startIdx; i < startIdx + count; i++) {
      extraHeight += extraLinesPerItem[i] * itemLine;
    }
    const itemsBlockHeight = count * row + extraHeight;
    // Blok total + tanda tangan + footer butuh sekitar 105pt (compact) atau 114pt (normal)
    const totalsAndFooterHeight = compact ? 102 : 112;
    return tableBottomBaseY + itemsBlockHeight + totalsAndFooterHeight <= safeBottom;
  };

  const slices: PageSlice[] = [];
  let start = 0;

  while (start < totalCount) {
    const isFirst = slices.length === 0;
    const remaining = totalCount - start;
    const maxForPage = isFirst ? firstMaxCount : contMaxCount;

    if (remaining <= maxForPage) {
      if (orientation === "landscape") {
        const defaultCompact = isFirst ? remaining > NORMAL_LAST_PAGE_ITEMS : remaining > 4;
        if (fitsLastPage(start, remaining, isFirst, defaultCompact) || (remaining <= 1)) {
          slices.push({ start, count: remaining, compact: defaultCompact });
          break;
        }
        if (!defaultCompact && fitsLastPage(start, remaining, isFirst, true)) {
          slices.push({ start, count: remaining, compact: true });
          break;
        }
      } else {
        // Portrait A4 / Dot Matrix 9.5x11": usahakan seluruh item di tanggal yang sama muat di 1 kertas
        if (fitsLastPage(start, remaining, isFirst, false)) {
          slices.push({ start, count: remaining, compact: false });
          break;
        }
        if (fitsLastPage(start, remaining, isFirst, true)) {
          slices.push({ start, count: remaining, compact: true });
          break;
        }
      }
    }

    // Halaman lanjutan (tidak ada blok total, hanya item sampai mendekati batas bawah kertas)
    const itemsTopY = isFirst ? 186.7 : 26.0;
    const maxItemsBottomY = safeBottom - 18;
    let curY = itemsTopY;
    let take = 0;

    while (start + take < totalCount && take < maxForPage) {
      const h = ROW + extraLinesPerItem[start + take] * LINE;
      if (take > 0 && curY + h - ROW > maxItemsBottomY) break;
      curY += h;
      take++;
    }
    if (take === 0) take = 1;

    slices.push({ start, count: take, compact: false });
    start += take;
  }

  return slices;
}

// Lebar huruf Helvetica/Arial Bold (per 1000 em) untuk memecah teks terbilang
const BOLD_W: Record<string, number> = {
  A: 722, B: 722, C: 722, D: 722, E: 667, F: 611, G: 778, H: 722, I: 278, J: 556, K: 722, L: 611, M: 833,
  N: 722, O: 778, P: 667, Q: 778, R: 722, S: 667, T: 611, U: 722, V: 667, W: 944, X: 667, Y: 667, Z: 611, " ": 278,
};
export function boldWidth(s: string, size: number) {
  return ([...s].reduce((w, c) => w + (BOLD_W[c] ?? 611), 0) / 1000) * size;
}
function wrapBold(text: string, size: number, max: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const word of text.split(" ")) {
    const next = cur ? `${cur} ${word}` : word;
    if (cur && boldWidth(next, size) > max) {
      lines.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function buildNota(d: NotaData, orientation: NotaOrientation = "landscape"): NotaPage[] {
  const { width: pageW, height: pageH } = getPaperDimensions(orientation);
  const slices = sliceItemsForPages(d.items, orientation);
  const o = d.order;
  const paidTotal = o.down_payment + o.cash_paid + o.noncash_paid;
  const due = o.total - paidTotal;
  const watermark = o.status === "batal" ? "BATAL" : undefined;
  const totalPages = slices.length;

  return slices.map((slice, pi) => {
    const texts: NotaText[] = [];
    const lines: NotaLine[] = [];
    const t = (x: number, y: number, text: string, size = 8.5, opts: Partial<NotaText> = {}) => {
      if (text) texts.push({ x, y, text, size, ...opts });
    };
    const line = (x1: number, x2: number, y: number, color = GRAY) => lines.push({ x1, x2, y, color });

    const isFirst = pi === 0;
    const isLast = pi === totalPages - 1;
    const { start, count, compact } = slice;
    const row = compact ? ROW_COMPACT : ROW;
    const itemLine = compact ? LINE_COMPACT : LINE;

    let itemsTopY: number;
    let tableBottomBaseY: number;

    if (isFirst) {
      // ---- Kop (hanya halaman pertama; halaman lanjutan langsung ke item berikutnya) ----
      t(120.5, 30.9, d.settings.business_name, 12, { bold: true, maxWidth: 410 });
      t(120.5, 45.7, d.settings.address, 8.5, { maxWidth: 410 });
      t(120.5, 55.8, `Tlp/Email : ${[d.settings.phone, d.settings.email].filter(Boolean).join(" - ")}`, 8.5, { maxWidth: 440 });
      t(21.5, 84.8, d.settings.tagline, 8.5, { maxWidth: 270 });
      line(20, 573.5, 74);

      t(567.5, 45.7, "Invoice", 8.5, { bold: true, align: "right" });
      t(567.5, 65.5, `Tgl. Cetak : ${dateSlash(d.printedAt)}`, 8.5, { align: "right" });
      if (totalPages > 1) t(567.5, 84.8, `Hal. ${pi + 1}/${totalPages}`, 8.5, { align: "right" });

      // ---- Kepada ----
      t(21.5, 104.2, "Kepada", 9.2, { bold: true });
      t(22, 119.2, d.customer?.name ?? "", 10, { maxWidth: 245 });
      line(20, 269.45, 128.25, LIGHT);
      t(22, 139.35, [d.customer?.address, d.customer?.city].filter(Boolean).join(", "), 9.2, { maxWidth: 245 });
      t(22, 150.95, d.customer?.province ?? "", 9.2, { maxWidth: 245 });

      // ---- Info order ----
      t(319.7, 104.2, "No. Order", 9.2, { bold: true });
      t(393.9, 105.6, o.order_no ?? "", 10, { maxWidth: 180 });
      t(319.7, 117.8, "Tanggal", 9.2, { bold: true });
      t(395.5, 119.1, dateNota(o.order_date), 10);
      t(463, 119.1, timeNota(o.order_date), 10);
      t(320, 131.2, "Estimasi Selesai", 9.2, { bold: true });
      t(395.5, 132.6, o.due_at ? dateNota(o.due_at) : "", 10);
      t(463, 132.6, timeNota(o.due_at), 10);
      t(320, 144.7, "Karyawan", 9.2, { bold: true });
      t(395.5, 146.1, d.creatorName || "Designer", 10, { maxWidth: 175 });

      // ---- Tabel Item ----
      line(20, 573.5, 159.5);
      const headers: [number, string, Partial<NotaText>?][] = [
        [22.4, "No.", { bold: true }],
        [44.0, "Nama Item", { bold: true }],
        [168.0, "Keterangan", { bold: true }],
        [362.0, "Jumlah", { bold: true, align: "right" }],
        [432.0, "Dimensi", { bold: true, align: "right" }],
        [502.0, "Harga", { bold: true, align: "right" }],
        [571.5, "Subtotal", { bold: true, align: "right" }],
      ];
      for (const [x, label, opts] of headers) t(x, 169.5, label, 9, opts ?? {});
      line(20, 573.5, 176.5);

      itemsTopY = 186.7;
      tableBottomBaseY = 176.5;
    } else {
      // Halaman lanjutan: langsung lanjut nomor item tanpa mengulang kop/header tabel
      itemsTopY = 26.0;
      tableBottomBaseY = 18.0;
    }

    let curY = itemsTopY;
    d.items.slice(start, start + count).forEach((it, i) => {
      const y = curY;
      const hasCode = (it.product_code ?? "").trim() !== "";
      const desc = it.description?.trim() || d.order.title?.trim() || "-";
      const noteLines = parseNoteLines(it);
      const dimText =
        it.pricing_unit === "m2"
          ? `${meters(it.width_cm)}x${meters(it.height_cm)} m`
          : "-";

      t(37.83, y, String(start + i + 1), 9.5, { align: "right" });
      t(44.0, y, hasCode ? it.product_code : it.product_name, hasCode ? 8.8 : 9.5, { maxWidth: 118 });
      t(168.0, y, desc, 9.5, { maxWidth: 134 });
      t(362.0, y, `${it.qty} ${it.unit_label}`, 9.5, { align: "right", maxWidth: 52 });
      t(432.0, y, dimText, 9.5, { align: "right", maxWidth: 64 });
      t(502.0, y, money(it.unit_price), 9.5, { align: "right", maxWidth: 60 });
      t(571.5, y, money(it.subtotal), 9.5, { align: "right", maxWidth: 64 });

      if (hasCode) {
        t(44.0, y + itemLine, it.product_name, 9.5, { maxWidth: 118 });
      }
      noteLines.forEach((nl, ni) => {
        t(168.0, y + itemLine * (ni + 1), nl, 8.8, { maxWidth: noteLines.length > 1 ? 395 : 134 });
      });

      const extraLines = Math.max(0, noteLines.length - 1);
      curY += row + extraLines * itemLine;
    });
    const tableEndY = curY - row;

    if (!isLast) {
      t(567.5, pageH - 11, "Bersambung ke halaman berikutnya...", 7, { align: "right" });
    } else {
      // Rincian Total & Pembayaran rata ke bawah satu kolom (6 baris)
      const summaryRows: [string, string, boolean][] = [
        ["Total Transaksi", money2(o.subtotal), false],
        ["Diskon", money2(o.discount), false],
        ["PPN", money2(o.tax), false],
        ["Grand Total", money2(o.total), true],
        ["Uang Muka", money2(paidTotal), false],
        ["Sisa/Kekurangan", money2(due), true],
      ];

      const defaultL = tableBottomBaseY + row * count + (compact ? 7 : 10);
      const dynamicL = count > 0 ? tableEndY + itemLine + (compact ? 11 : 14) : defaultL;
      const L = Math.max(defaultL, dynamicL);
      const y0 = L + (compact ? 11.5 : 13);
      const lineStep = compact ? TOTAL_LINE_COMPACT : 11;
      const totSize = compact ? 8.2 : 9.0;
      line(20, 573.5, L, GRAY);

      const words = wrapBold(terbilang(o.total), totSize, 330);
      words.forEach((wline, wi) => t(21.5, y0 + wi * 11, wline, totSize, { bold: true }));

      summaryRows.forEach(([slabel, sv, sbold], si) => {
        const sy = y0 + lineStep * si;
        t(375.0, sy, slabel, totSize, { bold: sbold });
        t(463.0, sy, ":", totSize, { bold: sbold });
        t(571.5, sy, sv, totSize, { align: "right", bold: sbold, maxWidth: 98 });
      });

      const sigY = y0 + Math.max(words.length, 2) * 11 + (compact ? 6 : 14);
      t(21.5, sigY, "Petugas", totSize);
      t(145.0, sigY, "Penerima", totSize);

      const F = Math.max(y0 + (summaryRows.length - 1) * lineStep + 5, L + 74);
      line(20, 569, F, LIGHT);
      t(21.5, F + 9.5, d.settings.footer_note, 8.0, { maxWidth: 545 });
      t(21.5, F + 19.5, d.settings.thanks_note, 8.0, { maxWidth: 545 });
    }

    return {
      width: pageW,
      height: pageH,
      orientation,
      texts,
      lines,
      logo: { x: 20, y: 20, w: 99, h: 54 },
      showLogo: isFirst,
      watermark,
    };
  });
}

/** Kunci tanggal kalender Jakarta YYYY-MM-DD untuk mengelompokkan order pada tanggal yang sama. */
export function dateKeyJakarta(value: string | Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(typeof value === "string" ? new Date(value) : value);
}

/** Gabungkan order pada tanggal yang sama menjadi satu kelompok Invoice berkelanjutan. */
export function mergeOrdersByDate(list: NotaData[]): NotaData[] {
  if (list.length <= 1) return list;
  const sorted = [...list].sort(
    (a, b) => new Date(a.order.order_date).getTime() - new Date(b.order.order_date).getTime()
  );

  const groups = new Map<string, NotaData[]>();
  for (const d of sorted) {
    const key = dateKeyJakarta(d.order.order_date);
    const bucket = groups.get(key) ?? [];
    bucket.push(d);
    groups.set(key, bucket);
  }

  const merged: NotaData[] = [];
  for (const group of groups.values()) {
    if (group.length === 1) {
      merged.push(group[0]);
      continue;
    }

    const first = group[0];
    const orderNos = group.map((g) => g.order.order_no).filter((v): v is string => Boolean(v));
    const orderNoLabel =
      orderNos.length <= 1
        ? (orderNos[0] ?? null)
        : orderNos.length === 2
          ? `${orderNos[0]}, ${orderNos[1]}`
          : `${orderNos[0]} s/d ${orderNos[orderNos.length - 1]}`;

    const custNames = [...new Set(group.map((g) => g.customer?.name).filter((v): v is string => Boolean(v)))];
    const creatorNames = [...new Set(group.map((g) => g.creatorName).filter((v): v is string => Boolean(v)))];
    const paymentRefs = [...new Set(group.map((g) => g.order.payment_ref).filter((v): v is string => Boolean(v?.trim())))];
    const dueDates = group.map((g) => g.order.due_at).filter((v): v is string => Boolean(v));

    const combinedItems = group.flatMap((g) =>
      g.items.map((it) => ({
        ...it,
        description: it.description?.trim() || g.order.title?.trim() || "-",
      }))
    );

    const allCancelled = group.every((g) => g.order.status === "batal");

    merged.push({
      settings: first.settings,
      order: {
        order_no: orderNoLabel,
        title: first.order.title,
        status: allCancelled ? "batal" : first.order.status === "batal" ? "selesai" : first.order.status,
        order_date: first.order.order_date,
        due_at: dueDates[dueDates.length - 1] ?? null,
        subtotal: group.reduce((s, g) => s + g.order.subtotal, 0),
        discount: group.reduce((s, g) => s + g.order.discount, 0),
        tax: group.reduce((s, g) => s + g.order.tax, 0),
        other_cost: group.reduce((s, g) => s + g.order.other_cost, 0),
        total: group.reduce((s, g) => s + g.order.total, 0),
        down_payment: group.reduce((s, g) => s + g.order.down_payment, 0),
        cash_paid: group.reduce((s, g) => s + g.order.cash_paid, 0),
        noncash_paid: group.reduce((s, g) => s + g.order.noncash_paid, 0),
        payment_ref: paymentRefs.join(", "),
      },
      customer: {
        name: custNames.join(", ") || first.customer?.name || "",
        address: custNames.length <= 1 ? (first.customer?.address ?? "") : "",
        city: custNames.length <= 1 ? (first.customer?.city ?? "") : "",
        province: custNames.length <= 1 ? (first.customer?.province ?? "") : "",
      },
      creatorName: creatorNames.join(", ") || "Designer",
      items: combinedItems,
      printedAt: first.printedAt,
    });
  }

  return merged;
}

export function buildBatchNota(
  list: NotaData[],
  options: { orientation?: NotaOrientation; groupByDate?: boolean } = {}
): NotaPage[] {
  const { orientation = "landscape", groupByDate = true } = options;
  const normalized = groupByDate ? mergeOrdersByDate(list) : list;
  return normalized.flatMap((d) => buildNota(d, orientation));
}
