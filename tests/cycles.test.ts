import { describe, expect, it } from "vitest";
import {
  buildArchiveSummaries,
  calculateDashboardFinancials,
  getBillingCycle,
  getRecentBillingCycles,
  isOrderArchived,
  toJakartaDateKey,
  wibEndIso,
  wibStartIso,
} from "@/lib/cycles";
import type { Order } from "@/lib/types";

describe("Billing Cycles 15 Harian", () => {
  it("menentukan Siklus 1 (1 - 15) dengan tepat", () => {
    const d = new Date(2026, 10, 10); // 10 Nov 2026
    const cycle = getBillingCycle(d, d);
    expect(cycle.periodNumber).toBe(1);
    expect(cycle.startDate).toBe("2026-11-01");
    expect(cycle.endDate).toBe("2026-11-15");
    expect(cycle.totalDays).toBe(15);
    expect(cycle.dayProgress).toBe(10);
    expect(cycle.daysRemaining).toBe(5);
  });

  it("menentukan Siklus 2 (16 - akhir bulan) dengan tepat", () => {
    const d = new Date(2026, 10, 27); // 27 Nov 2026 (Nov = 30 hari)
    const cycle = getBillingCycle(d, d);
    expect(cycle.periodNumber).toBe(2);
    expect(cycle.startDate).toBe("2026-11-16");
    expect(cycle.endDate).toBe("2026-11-30");
    expect(cycle.totalDays).toBe(15); // 16 to 30 = 15 days
    expect(cycle.daysRemaining).toBe(3);
  });

  it("menghasilkan 4 siklus berurutan ke belakang", () => {
    const now = new Date(2026, 10, 27); // 27 Nov 2026 (Siklus 2)
    const cycles = getRecentBillingCycles(4, now);
    expect(cycles.map((c) => c.label)).toEqual([
      "16 - 30 Nov 2026",
      "01 - 15 Nov 2026",
      "16 - 31 Okt 2026",
      "01 - 15 Okt 2026",
    ]);
  });

  it("menghitung metrik finansial siklus 15 hari, bulanan, dan tahunan", () => {
    const now = new Date(2026, 10, 27); // 27 Nov 2026

    const mockOrders: Partial<Order>[] = [
      // Siklus 1 Nov: total 100.000, lunas
      {
        order_date: "2026-11-05",
        total: 100000,
        down_payment: 50000,
        cash_paid: 50000,
        noncash_paid: 0,
        status: "selesai",
      },
      // Siklus 2 Nov: total 250.000, bayar DP 100.000, sisa 150.000
      {
        order_date: "2026-11-20",
        total: 250000,
        down_payment: 100000,
        cash_paid: 0,
        noncash_paid: 0,
        status: "produksi",
      },
      // Siklus 2 Nov: total 150.000, belum bayar
      {
        order_date: "2026-11-25",
        total: 150000,
        down_payment: 0,
        cash_paid: 0,
        noncash_paid: 0,
        status: "masuk",
      },
      // Order bulan lalu (Okt 2026): total 500.000
      {
        order_date: "2026-10-20",
        total: 500000,
        down_payment: 500000,
        cash_paid: 0,
        noncash_paid: 0,
        status: "selesai",
      },
      // Order yang dibatalkan (tidak boleh dihitung)
      {
        order_date: "2026-11-22",
        total: 999999,
        down_payment: 0,
        cash_paid: 0,
        noncash_paid: 0,
        status: "batal",
      },
    ];

    const fin = calculateDashboardFinancials(mockOrders as Order[], now);

    // Siklus 2 Nov (16-30 Nov): 250.000 + 150.000 = 400.000
    expect(fin.currentCycle.total).toBe(400000);
    expect(fin.currentCycle.paid).toBe(100000);
    expect(fin.currentCycle.unpaid).toBe(300000);
    expect(fin.currentCycle.orderCount).toBe(2);

    // Bulan Ini (Nov 2026): 100.000 + 400.000 = 500.000
    expect(fin.month.total).toBe(500000);
    expect(fin.month.cycle1Total).toBe(100000);
    expect(fin.month.cycle2Total).toBe(400000);
    expect(fin.month.orderCount).toBe(3);

    // Tahun Ini (2026): 500.000 (Nov) + 500.000 (Okt) = 1.000.000
    expect(fin.year.total).toBe(1000000);
    expect(fin.year.orderCount).toBe(4);

    // Total Piutang / Belum Lunas: 150.000 + 150.000 = 300.000
    expect(fin.totalOutstanding).toBe(300000);
  });

  it("order dibuat tgl 16 untuk tgl 15 tetap masuk tgl 15, otomatis masuk arsip, & total reset tiap 15 hari serta tiap bulan", () => {
    // 15 Des 2026 23:30 WIB = 2026-12-15T16:30:00.000Z (dulu gagal terfilter jika dibandingkan string <= "2026-12-15")
    const backdatedOrderIso = "2026-12-15T16:30:00.000Z";
    expect(toJakartaDateKey(backdatedOrderIso)).toBe("2026-12-15");
    expect(wibStartIso("2026-12-15")).toBe("2026-12-15T00:00:00+07:00");
    expect(wibEndIso("2026-12-15")).toBe("2026-12-15T23:59:59.999+07:00");

    const dec16 = new Date("2026-12-16T02:00:00.000Z"); // 16 Des 2026 09:00 WIB
    expect(getBillingCycle(backdatedOrderIso, dec16).id).toBe("2026-12-1");
    expect(isOrderArchived(backdatedOrderIso, dec16)).toBe(true);

    const orders: Partial<Order>[] = [
      // Order tgl 15 Des belum lunas -> masuk Siklus 1 Des (Arsip)
      {
        order_date: backdatedOrderIso,
        total: 120000,
        down_payment: 0,
        cash_paid: 0,
        noncash_paid: 0,
        status: "masuk",
      },
      // Order bulan lalu (Nov) lunas
      {
        order_date: "2026-11-20T05:00:00.000Z",
        total: 300000,
        down_payment: 0,
        cash_paid: 300000,
        noncash_paid: 0,
        status: "selesai",
      },
    ];

    // Di tanggal 16 Des: Siklus aktif 16-31 Des otomatis reset ke 0, tapi Total Bulan Des tetap 120.000
    const finDec16 = calculateDashboardFinancials(orders as Order[], dec16);
    expect(finDec16.currentCycle.id).toBe("2026-12-2");
    expect(finDec16.currentCycle.total).toBe(0);
    expect(finDec16.currentCycle.unpaid).toBe(0);
    expect(finDec16.currentCycle.orderCount).toBe(0);
    expect(finDec16.archivedUnpaid).toBe(120000);
    expect(finDec16.archivedUnpaidCount).toBe(1);
    expect(finDec16.month.total).toBe(120000);
    expect(finDec16.month.cycle1Total).toBe(120000);
    expect(finDec16.month.cycle2Total).toBe(0);

    // Di tanggal 1 Jan 2027: Total bulan ini juga otomatis reset ke 0
    const jan1 = new Date("2027-01-01T02:00:00.000Z");
    const finJan1 = calculateDashboardFinancials(orders as Order[], jan1);
    expect(finJan1.currentCycle.total).toBe(0);
    expect(finJan1.month.total).toBe(0);

    // Arsip menyimpan rincian per siklus 15 hari dan per bulan terpisah
    const { archivedCycles, monthlySummaries } = buildArchiveSummaries(orders as Order[], dec16);
    expect(archivedCycles.map((c) => c.id)).toEqual(["2026-12-1", "2026-11-2"]);
    expect(archivedCycles[0].unpaid).toBe(120000);
    expect(monthlySummaries.map((m) => [m.id, m.total])).toEqual([
      ["2026-12", 120000],
      ["2026-11", 300000],
    ]);
  });
});
