import { describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { buildBatchNota, buildNota, paginate, type NotaData, type NotaText } from "@/lib/nota-layout";

// Data sampel order (YOGYA KARAWANG)
export const SAMPLE: NotaData = {
  settings: {
    business_name: "Percetakan Sakinah",
    address: "Jl. Arif Rahman Hakim Niaga, Nagasari Karawang Barat, Karawang",
    phone: "0895626621300",
    email: "percetakansakinah@gmail.com",
    tagline: "Smart Shoping for Smart Buyer",
    footer_note: "Barang yang sudah dibeli tidak dapat dikembalikan tanpa ada perjanjian sebelumnya",
    thanks_note: "Terima Kasih Banyak Atas Kepercayaannya, Bca.1091937731 a/n.saeful anwar",
  },
  order: {
    order_no: "TJ2611-00019", status: "selesai",
    order_date: "2026-11-02T06:40:00Z", due_at: "2026-10-09T08:38:00Z",
    subtotal: 101000, discount: 0, tax: 0, other_cost: 0, total: 101000,
    down_payment: 0, cash_paid: 0, noncash_paid: 101000, payment_ref: "",
  },
  customer: { name: "YOGYA KARAWANG", address: "", city: "karawang", province: "Jawabarat" },
  creatorName: "",
  items: [
    { product_code: "0200200003", product_name: "FLEXY CHINA", description: "VASELINE LUCKY DIP", notes: "", qty: 1, width_cm: 100, height_cm: 100, pricing_unit: "m2", unit_label: "PCS", unit_price: 20000, design_fee: 0, other_fee: 0, subtotal: 20000 },
    { product_code: "0200200003", product_name: "FLEXY CHINA", description: "VASELINE", notes: "", qty: 1, width_cm: 405, height_cm: 100, pricing_unit: "m2", unit_label: "PCS", unit_price: 20000, design_fee: 0, other_fee: 0, subtotal: 81000 },
  ],
  printedAt: "2026-11-04T03:00:00Z",
};

const find = (texts: NotaText[], text: string, y?: number) =>
  texts.filter((t) => t.text === text && (y === undefined || Math.abs(t.y - y) < 0.01));

describe("tata letak nota", () => {
  const [page] = buildNota(SAMPLE);

  it("teks & posisi sesuai format tabel Invoice Laragon (tanpa watermark LUNAS)", () => {
    const expected: [string, number, number][] = [
      ["Percetakan Sakinah", 120.5, 30.9], ["Invoice", 567.5, 45.7], ["Tgl. Cetak : 04/11/2026", 567.5, 65.5],
      ["Kepada", 21.5, 104.2], ["YOGYA KARAWANG", 22, 119.2], ["Jawabarat", 22, 150.95],
      ["TJ2611-00019", 393.9, 105.6], ["02 Nov 2026", 395.5, 119.1], ["13:40", 463, 119.1],
      ["09 Oct 2026", 395.5, 132.6], ["15:38", 463, 132.6],
      ["No.", 22.4, 169.5], ["Nama Item", 44, 169.5], ["Keterangan", 168, 169.5], ["Jumlah", 362, 169.5],
      ["Dimensi", 432, 169.5], ["Harga", 502, 169.5], ["Subtotal", 571.5, 169.5],
      ["0200200003", 44, 186.7], ["VASELINE LUCKY DIP", 168, 186.7], ["1.00x1.00 m", 432, 186.7], ["FLEXY CHINA", 44, 198.7],
      ["81,000", 571.5, 211.7], ["FLEXY CHINA", 44, 223.7],
      ["SERATUS SATU RIBU RUPIAH", 21.5, 250.7],
      ["Total Transaksi", 375, 250.7], ["Grand Total", 375, 283.7], ["Uang Muka", 375, 294.7], ["Sisa/Kekurangan", 375, 305.7],
      ["Petugas", 21.5, 286.7], ["Penerima", 145, 286.7],
      ["Barang yang sudah dibeli tidak dapat dikembalikan tanpa ada perjanjian sebelumnya", 21.5, 321.2],
    ];
    for (const [text, x, y] of expected) {
      const hit = find(page.texts, text, y);
      expect(hit, `${text} @${y}`).toHaveLength(1);
      expect(hit[0].x).toBeCloseTo(x, 1);
    }
    expect(find(page.texts, "Faktur")).toHaveLength(0);
    expect(page.watermark).toBeUndefined();
    expect(find(page.texts, "101,000.00").map((t) => [t.x, t.y])).toEqual([[571.5, 250.7], [571.5, 283.7], [571.5, 294.7]]);
    expect(page.lines.map((l) => l.y)).toEqual([74, 128.25, 159.5, 176.5, 237.7, 311.7]);

    const cancelled = buildNota({ ...SAMPLE, order: { ...SAMPLE.order, status: "batal" } })[0];
    expect(cancelled.watermark).toBe("BATAL");
  });

  it("membagi halaman bila item banyak pada landscape tanpa mengulang header di halaman lanjutan", () => {
    expect([1, 2, 3, 5, 6, 9, 10, 18].map(paginate)).toEqual([[1], [2], [3], [5], [5, 1], [5, 4], [5, 5], [5, 12, 1]]);
    const many = buildNota({ ...SAMPLE, items: Array.from({ length: 10 }, () => SAMPLE.items[0]) });
    expect(many).toHaveLength(2);
    expect(find(many[1].texts, "10")).toHaveLength(1);
    expect(find(many[0].texts, "Hal. 1/2")).toHaveLength(1);
    // Halaman lanjutan tidak mengulang kop / logo / header tabel
    expect(many[1].showLogo).toBe(false);
    expect(find(many[1].texts, "Kepada")).toHaveLength(0);
    expect(find(many[1].texts, "Nama Item")).toHaveLength(0);
    for (const p of many) for (const t of p.texts) expect(t.y).toBeLessThan(390);
  });

  it("3 sampai 5 item muat dalam 1 lembar landscape lengkap dengan blok total", () => {
    for (const n of [3, 4, 5]) {
      const pages = buildNota({
        ...SAMPLE,
        order: { ...SAMPLE.order, total: 987654321 }, // terbilang panjang (kasus terburuk)
        items: Array.from({ length: n }, () => SAMPLE.items[0]),
      });
      expect(pages, `${n} item`).toHaveLength(1);
      const p = pages[0];
      for (const t of p.texts) expect(t.y, `${n} item: ${t.text}`).toBeLessThan(390);
      const lastItem = find(p.texts, String(n))[0];
      const totalLabel = find(p.texts, "Grand Total")[0];
      const petugas = find(p.texts, "Petugas")[0];
      const footer = find(p.texts, SAMPLE.settings.footer_note)[0];
      expect(lastItem.y).toBeLessThan(totalLabel.y);
      expect(totalLabel.y).toBeLessThan(footer.y - 15);
      expect(petugas.y).toBeLessThan(footer.y - 25);
    }
  });

  it("menggabungkan order di tanggal yang sama dengan nomor urut lanjut, dan header baru bila beda tanggal", () => {
    const orderDay1A: NotaData = {
      ...SAMPLE,
      order: { ...SAMPLE.order, order_no: "TJ2612-00001", order_date: "2026-12-02T03:00:00Z", total: 20000, subtotal: 20000 },
      items: Array.from({ length: 3 }, (_, idx) => ({ ...SAMPLE.items[0], description: `Item A${idx + 1}` })),
    };
    const orderDay1B: NotaData = {
      ...SAMPLE,
      order: { ...SAMPLE.order, order_no: "TJ2612-00002", order_date: "2026-12-02T08:00:00Z", total: 40000, subtotal: 40000 },
      items: Array.from({ length: 4 }, (_, idx) => ({ ...SAMPLE.items[0], description: `Item B${idx + 1}` })),
    };
    const orderDay2: NotaData = {
      ...SAMPLE,
      order: { ...SAMPLE.order, order_no: "TJ2612-00003", order_date: "2026-12-03T04:00:00Z", total: 20000, subtotal: 20000 },
      items: [SAMPLE.items[0]],
    };

    // Di A4 Portrait: 7 item di tanggal sama muat 1 kertas (1 header); tanggal berbeda jadi kertas baru (header baru)
    const a4Pages = buildBatchNota([orderDay1A, orderDay1B, orderDay2], { orientation: "portrait", groupByDate: true });
    expect(a4Pages).toHaveLength(2);
    expect(find(a4Pages[0].texts, "Invoice")).toHaveLength(1);
    expect(find(a4Pages[0].texts, "7")).toHaveLength(1); // nomor item berlanjut sampai 7
    expect(find(a4Pages[1].texts, "Invoice")).toHaveLength(1);
    expect(find(a4Pages[1].texts, "TJ2612-00003")).toHaveLength(1);

    // 20 item pada tanggal yang sama tetap muat di 1 halaman A4 Portrait (tidak pecah ke kertas kedua)
    const bigDayOrder: NotaData = {
      ...SAMPLE,
      items: Array.from({ length: 20 }, (_, i) => ({ ...SAMPLE.items[0], description: `Banner ${i + 1}` })),
    };
    const bigA4 = buildNota(bigDayOrder, "portrait");
    expect(bigA4).toHaveLength(1);
    expect(bigA4[0].width).toBe(595);
    expect(bigA4[0].height).toBe(842);
    expect(find(bigA4[0].texts, "20")).toHaveLength(1);
    for (const t of bigA4[0].texts) expect(t.y).toBeLessThan(835);
  });

  it("terbilang panjang dipecah per baris", () => {
    const p = buildNota({ ...SAMPLE, order: { ...SAMPLE.order, total: 987654321 } })[0];
    const lines = p.texts.filter((t) => t.bold && t.x === 21.5 && t.y >= 249.7);
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.map((l) => l.text).join(" ")).toBe(
      "SEMBILAN RATUS DELAPAN PULUH TUJUH JUTA ENAM RATUS LIMA PULUH EMPAT RIBU TIGA RATUS DUA PULUH SATU RUPIAH");
  });

  it("jika deskripsi item kosong, nota otomatis tampilkan judul order di kolom Keterangan", () => {
    const [p] = buildNota({
      ...SAMPLE,
      order: { ...SAMPLE.order, title: "Sticker Lamdoff Display" },
      items: [{ ...SAMPLE.items[0], description: "" }],
    });
    const hit = find(p.texts, "Sticker Lamdoff Display", 186.7);
    expect(hit).toHaveLength(1);
    expect(hit[0].x).toBe(168);
  });

  it("render PDF landscape (9.5x5.5), dotmatrix11 (9.5x11), dan portrait (A4)", async () => {
    const { renderToBuffer } = await import("@react-pdf/renderer");
    const { NotaPdf } = await import("@/lib/nota-pdf");

    for (const orientation of ["landscape", "dotmatrix11", "portrait"] as const) {
      const pages = buildNota(SAMPLE, orientation);
      const buf = await renderToBuffer(NotaPdf({ pages, title: `TJ2611-00019-${orientation}`, orientation }));
      expect(buf.subarray(0, 4).toString(), orientation).toBe("%PDF");
      if (orientation === "landscape" && process.env.NOTA_PDF_OUT) {
        mkdirSync(path.dirname(process.env.NOTA_PDF_OUT), { recursive: true });
        writeFileSync(process.env.NOTA_PDF_OUT, buf);
      }
    }
  });

  it("render PDF dengan logo upload (proporsional, tidak gepeng)", async () => {
    const { renderToBuffer } = await import("@react-pdf/renderer");
    const { NotaPdf } = await import("@/lib/nota-pdf");
    const { NOTA_LOGO } = await import("@/lib/nota-logo");

    for (const orientation of ["landscape", "dotmatrix11", "portrait"] as const) {
      const pages = buildNota(SAMPLE, orientation);
      const buf = await renderToBuffer(NotaPdf({ pages, title: "logo-upload", orientation, logoSrc: NOTA_LOGO }));
      expect(buf.subarray(0, 4).toString()).toBe("%PDF");
    }
  });

  it("deteksi format logo dari isi file", async () => {
    const { detectImageFormat } = await import("@/lib/image-format");
    const png = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0]);
    const jpg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
    const gif = new TextEncoder().encode("GIF89a....");
    expect(detectImageFormat(png)).toBe("png");
    expect(detectImageFormat(jpg)).toBe("jpg");
    expect(detectImageFormat(gif)).toBeNull();
    expect(detectImageFormat(new Uint8Array())).toBeNull();
  });

  it("biaya desain/lain tercatat di Keterangan & semua status aktif bisa diedit", async () => {
    const [p] = buildNota({
      ...SAMPLE,
      order: { ...SAMPLE.order, title: "Sticker Lamdoff Display" },
      items: [{
        ...SAMPLE.items[0],
        description: "",
        notes: "Mata ayam",
        design_fee: 25000,
        other_fee: 5000,
      }],
    });
    expect(find(p.texts, "Keterangan", 169.5)[0]?.x).toBe(168);
    expect(find(p.texts, "Sticker Lamdoff Display", 186.7)[0]?.x).toBe(168);
    expect(find(p.texts, "Mata ayam", 198.7)).toHaveLength(1);
    expect(find(p.texts, "Desain 25,000 · Lain 5,000", 210.7)).toHaveLength(1);

    const { canEditOrder } = await import("@/lib/constants");
    for (const st of ["draft", "masuk", "produksi", "finishing", "selesai"] as const) {
      expect(canEditOrder(st), st).toBe(true);
    }
    expect(canEditOrder("batal")).toBe(false);
  });
});
