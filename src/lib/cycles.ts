import type { Order } from "./types";

export type BillingCycle = {
  id: string; // e.g. "2026-11-2"
  label: string; // e.g. "16 - 30 Nov 2026"
  shortLabel: string; // e.g. "Siklus 2 (16-30 Nov)"
  periodNumber: 1 | 2;
  monthIndex: number; // 0-11
  monthName: string;
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  isCurrent: boolean;
  daysRemaining: number;
  totalDays: number;
  dayProgress: number; // e.g. 12 (hari ke-12)
};

export type CycleSummary = BillingCycle & {
  total: number;
  paid: number;
  unpaid: number;
  orderCount: number;
  unpaidCount?: number;
};

export type MonthlySummary = {
  id: string; // YYYY-MM
  label: string; // e.g. "Desember 2026"
  year: number;
  monthIndex: number; // 0-11
  startDate: string;
  endDate: string;
  total: number;
  paid: number;
  unpaid: number;
  orderCount: number;
  unpaidCount: number;
  cycle1: CycleSummary;
  cycle2: CycleSummary;
  isCurrentMonth: boolean;
};

export type DashboardFinancials = {
  currentCycle: CycleSummary;
  month: {
    label: string;
    total: number;
    paid: number;
    unpaid: number;
    orderCount: number;
    cycle1Total: number;
    cycle2Total: number;
  };
  year: {
    year: number;
    total: number;
    paid: number;
    unpaid: number;
    orderCount: number;
  };
  totalOutstanding: number; // Total belum dibayar dari semua order (kompatibilitas)
  archivedUnpaid: number; // Tagihan belum lunas yang sudah masuk arsip (> 15 hari / siklus lalu)
  archivedUnpaidCount: number;
  recentCycles: CycleSummary[];
  recentMonths: MonthlySummary[];
};

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const MONTH_NAMES_SHORT = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des"
];

function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatYMD(year: number, monthIndex: number, day: number): string {
  return `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
}

/** Mengonversi tanggal (Date, ISO string, atau YYYY-MM-DD) menjadi YYYY-MM-DD kalender Asia/Jakarta (WIB). */
export function toJakartaDateKey(value: string | Date): string {
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    // datetime-local tanpa offset (e.g. "2026-12-15T14:30") sudah merepresentasikan WIB
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(trimmed)) {
      return trimmed.slice(0, 10);
    }
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return trimmed.slice(0, 10);
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(parsed);
  }
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(value);
}

/** Awal hari WIB (ISO +07:00) dari YYYY-MM-DD untuk filter timestamptz Supabase. */
export function wibStartIso(ymd: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? `${ymd}T00:00:00+07:00` : ymd;
}

/** Akhir hari WIB (ISO +07:00) dari YYYY-MM-DD untuk filter timestamptz Supabase. */
export function wibEndIso(ymd: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(ymd) ? `${ymd}T23:59:59.999+07:00` : ymd;
}

function ymdToParts(ymd: string): { year: number; monthIndex: number; day: number } {
  const [y, m, d] = ymd.split("-").map((v) => parseInt(v, 10));
  return { year: y, monthIndex: m - 1, day: d };
}

/**
 * Menghasilkan informasi siklus pembayaran 15 harian dari tanggal tertentu (WIB).
 * Periode 1: Tanggal 1 - 15
 * Periode 2: Tanggal 16 - Akhir Bulan
 */
export function getBillingCycle(date: Date | string = new Date(), referenceNow: Date = new Date()): BillingCycle {
  const { year, monthIndex, day } = ymdToParts(toJakartaDateKey(date));
  const monthName = MONTH_NAMES[monthIndex];
  const monthShort = MONTH_NAMES_SHORT[monthIndex];

  const lastDayOfMonth = new Date(year, monthIndex + 1, 0).getDate();
  const periodNumber: 1 | 2 = day <= 15 ? 1 : 2;

  const startDay = periodNumber === 1 ? 1 : 16;
  const endDay = periodNumber === 1 ? 15 : lastDayOfMonth;

  const startDate = formatYMD(year, monthIndex, startDay);
  const endDate = formatYMD(year, monthIndex, endDay);
  const id = `${year}-${pad(monthIndex + 1)}-${periodNumber}`;

  const refParts = ymdToParts(toJakartaDateKey(referenceNow));
  const isCurrent =
    refParts.year === year &&
    refParts.monthIndex === monthIndex &&
    (refParts.day <= 15 ? 1 : 2) === periodNumber;

  const totalDays = endDay - startDay + 1;
  const dayProgress = isCurrent ? Math.max(1, Math.min(totalDays, refParts.day - startDay + 1)) : totalDays;
  const daysRemaining = isCurrent ? Math.max(0, endDay - refParts.day) : 0;

  const label =
    periodNumber === 1
      ? `01 - 15 ${monthShort} ${year}`
      : `16 - ${lastDayOfMonth} ${monthShort} ${year}`;

  const shortLabel = `Siklus ${periodNumber} (${periodNumber === 1 ? "1-15" : `16-${lastDayOfMonth}`} ${monthShort})`;

  return {
    id,
    label,
    shortLabel,
    periodNumber,
    monthIndex,
    monthName,
    year,
    startDate,
    endDate,
    isCurrent,
    daysRemaining,
    totalDays,
    dayProgress,
  };
}

/**
 * Mengembalikan true jika order sudah lewat siklus 15 hari berjalan dan otomatis masuk Arsip.
 */
export function isOrderArchived(orderDate: string | Date, referenceNow: Date = new Date()): boolean {
  const currentCycle = getBillingCycle(referenceNow, referenceNow);
  return toJakartaDateKey(orderDate) < currentCycle.startDate;
}

/**
 * Menghasilkan daftar N siklus pembayaran 15 harian ke belakang
 */
export function getRecentBillingCycles(count: number = 4, referenceNow: Date = new Date()): BillingCycle[] {
  const cycles: BillingCycle[] = [];
  const refParts = ymdToParts(toJakartaDateKey(referenceNow));
  let currentRef = new Date(refParts.year, refParts.monthIndex, refParts.day, 12, 0, 0);

  for (let i = 0; i < count; i++) {
    const cycle = getBillingCycle(currentRef, referenceNow);
    cycles.push(cycle);

    if (cycle.periodNumber === 2) {
      currentRef = new Date(cycle.year, cycle.monthIndex, 15, 12, 0, 0);
    } else {
      currentRef = new Date(cycle.year, cycle.monthIndex, 0, 12, 0, 0);
    }
  }

  return cycles;
}

type OrderFinancialRow = Pick<Order, "total" | "down_payment" | "cash_paid" | "noncash_paid" | "order_date" | "status">;

function summarizeCycleOrders(cycle: BillingCycle, orders: OrderFinancialRow[]): CycleSummary {
  let tot = 0;
  let pd = 0;
  let count = 0;
  let unpaidCount = 0;

  for (const o of orders) {
    const dateKey = toJakartaDateKey(o.order_date);
    if (dateKey >= cycle.startDate && dateKey <= cycle.endDate) {
      const total = Number(o.total) || 0;
      const paid = (Number(o.down_payment) || 0) + (Number(o.cash_paid) || 0) + (Number(o.noncash_paid) || 0);
      tot += total;
      pd += paid;
      count += 1;
      if (total - paid > 0) unpaidCount += 1;
    }
  }

  return {
    ...cycle,
    total: tot,
    paid: pd,
    unpaid: Math.max(0, tot - pd),
    orderCount: count,
    unpaidCount,
  };
}

/**
 * Mengelompokkan seluruh arsip siklus 15 harian (siklus yang sudah selesai) & rekap bulanan (reset per bulan).
 */
export function buildArchiveSummaries(
  orders: OrderFinancialRow[],
  referenceNow: Date = new Date()
): { archivedCycles: CycleSummary[]; monthlySummaries: MonthlySummary[] } {
  const activeOrders = orders.filter((o) => o.status !== "batal");
  const currentCycle = getBillingCycle(referenceNow, referenceNow);
  const refParts = ymdToParts(toJakartaDateKey(referenceNow));
  const currentMonthId = `${refParts.year}-${pad(refParts.monthIndex + 1)}`;

  const cycleMap = new Map<string, { meta: BillingCycle; rows: OrderFinancialRow[] }>();
  const monthMap = new Map<string, { year: number; monthIndex: number; rows: OrderFinancialRow[] }>();

  for (const o of activeOrders) {
    const key = toJakartaDateKey(o.order_date);
    const cycle = getBillingCycle(key, referenceNow);

    // Arsip siklus: semua siklus yang sudah selesai (sebelum siklus aktif saat ini)
    if (key < currentCycle.startDate) {
      const entry = cycleMap.get(cycle.id) ?? { meta: cycle, rows: [] };
      entry.rows.push(o);
      cycleMap.set(cycle.id, entry);
    }

    const monthId = key.slice(0, 7);
    const { year, monthIndex } = ymdToParts(key);
    const mEntry = monthMap.get(monthId) ?? { year, monthIndex, rows: [] };
    mEntry.rows.push(o);
    monthMap.set(monthId, mEntry);
  }

  const archivedCycles: CycleSummary[] = Array.from(cycleMap.values())
    .sort((a, b) => b.meta.startDate.localeCompare(a.meta.startDate))
    .map(({ meta, rows }) => summarizeCycleOrders(meta, rows));

  const monthlySummaries: MonthlySummary[] = Array.from(monthMap.entries())
    .sort(([idA], [idB]) => idB.localeCompare(idA))
    .map(([id, { year, monthIndex, rows }]) => {
      const lastDay = new Date(year, monthIndex + 1, 0).getDate();
      const startDate = formatYMD(year, monthIndex, 1);
      const endDate = formatYMD(year, monthIndex, lastDay);

      const c1Meta = getBillingCycle(formatYMD(year, monthIndex, 1), referenceNow);
      const c2Meta = getBillingCycle(formatYMD(year, monthIndex, 16), referenceNow);
      const cycle1 = summarizeCycleOrders(c1Meta, rows);
      const cycle2 = summarizeCycleOrders(c2Meta, rows);

      let total = 0;
      let paid = 0;
      let unpaidCount = 0;
      for (const o of rows) {
        const t = Number(o.total) || 0;
        const p = (Number(o.down_payment) || 0) + (Number(o.cash_paid) || 0) + (Number(o.noncash_paid) || 0);
        total += t;
        paid += p;
        if (t - p > 0) unpaidCount += 1;
      }

      return {
        id,
        label: `${MONTH_NAMES[monthIndex]} ${year}`,
        year,
        monthIndex,
        startDate,
        endDate,
        total,
        paid,
        unpaid: Math.max(0, total - paid),
        orderCount: rows.length,
        unpaidCount,
        cycle1,
        cycle2,
        isCurrentMonth: id === currentMonthId,
      };
    });

  return { archivedCycles, monthlySummaries };
}

/**
 * Menghitung metrik finansial untuk Dashboard (otomatis reset per 15 hari & per bulan)
 */
export function calculateDashboardFinancials(
  orders: OrderFinancialRow[],
  referenceNow: Date = new Date()
): DashboardFinancials {
  const activeOrders = orders.filter((o) => o.status !== "batal");

  const refParts = ymdToParts(toJakartaDateKey(referenceNow));
  const currentYear = refParts.year;
  const currentMonthIndex = refParts.monthIndex;
  const currentCycle = getBillingCycle(referenceNow, referenceNow);

  const monthStartStr = formatYMD(currentYear, currentMonthIndex, 1);
  const lastDayOfMonth = new Date(currentYear, currentMonthIndex + 1, 0).getDate();
  const monthEndStr = formatYMD(currentYear, currentMonthIndex, lastDayOfMonth);

  const yearStartStr = `${currentYear}-01-01`;
  const yearEndStr = `${currentYear}-12-31`;

  let cycleTotal = 0;
  let cyclePaid = 0;
  let cycleOrderCount = 0;

  let monthTotal = 0;
  let monthPaid = 0;
  let monthOrderCount = 0;
  let cycle1Total = 0;
  let cycle2Total = 0;

  let yearTotal = 0;
  let yearPaid = 0;
  let yearOrderCount = 0;

  let totalOutstanding = 0;
  let archivedUnpaid = 0;
  let archivedUnpaidCount = 0;

  for (const o of activeOrders) {
    const dateKey = toJakartaDateKey(o.order_date);
    const total = Number(o.total) || 0;
    const paid = (Number(o.down_payment) || 0) + (Number(o.cash_paid) || 0) + (Number(o.noncash_paid) || 0);
    const unpaid = Math.max(0, total - paid);

    totalOutstanding += unpaid;

    if (dateKey < currentCycle.startDate && unpaid > 0) {
      archivedUnpaid += unpaid;
      archivedUnpaidCount += 1;
    }

    if (dateKey >= yearStartStr && dateKey <= yearEndStr) {
      yearTotal += total;
      yearPaid += paid;
      yearOrderCount += 1;
    }

    if (dateKey >= monthStartStr && dateKey <= monthEndStr) {
      monthTotal += total;
      monthPaid += paid;
      monthOrderCount += 1;

      const dayNum = parseInt(dateKey.slice(8, 10), 10);
      if (dayNum <= 15) {
        cycle1Total += total;
      } else {
        cycle2Total += total;
      }
    }

    if (dateKey >= currentCycle.startDate && dateKey <= currentCycle.endDate) {
      cycleTotal += total;
      cyclePaid += paid;
      cycleOrderCount += 1;
    }
  }

  const recentCyclesMeta = getRecentBillingCycles(4, referenceNow);
  const recentCycles: CycleSummary[] = recentCyclesMeta.map((cycle) => summarizeCycleOrders(cycle, activeOrders));
  const { monthlySummaries } = buildArchiveSummaries(activeOrders, referenceNow);

  return {
    currentCycle: {
      ...currentCycle,
      total: cycleTotal,
      paid: cyclePaid,
      unpaid: Math.max(0, cycleTotal - cyclePaid),
      orderCount: cycleOrderCount,
    },
    month: {
      label: `${MONTH_NAMES[currentMonthIndex]} ${currentYear}`,
      total: monthTotal,
      paid: monthPaid,
      unpaid: Math.max(0, monthTotal - monthPaid),
      orderCount: monthOrderCount,
      cycle1Total,
      cycle2Total,
    },
    year: {
      year: currentYear,
      total: yearTotal,
      paid: yearPaid,
      unpaid: Math.max(0, yearTotal - yearPaid),
      orderCount: yearOrderCount,
    },
    totalOutstanding,
    archivedUnpaid,
    archivedUnpaidCount,
    recentCycles,
    recentMonths: monthlySummaries.slice(0, 4),
  };
}
