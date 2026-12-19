import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { paymentInfo } from "@/lib/constants";
import { dateNota, rupiah } from "@/lib/format";
import type { OrderWithRefs } from "@/lib/types";
import { buildArchiveSummaries, calculateDashboardFinancials, toJakartaDateKey } from "@/lib/cycles";
import { getActivePartner } from "@/lib/partners";
import { PayBadge } from "@/components/status-badge";
import { StatusSelect } from "@/components/status-select";
import { OrderActionsMenu } from "@/components/order-actions-menu";
import { CycleSettleButton } from "@/components/cycle-settle-button";
import { PdfExportMenu } from "@/components/pdf-export-menu";
import { RealtimeRefresh } from "@/components/realtime-refresh";
import {
  Archive,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  AlertCircle,
  Printer,
  ArrowRight,
  FolderOpen,
} from "lucide-react";

export const metadata: Metadata = { title: "Arsip 15 Hari & Rekap Bulanan" };

export default async function ArsipPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; cycle?: string; month?: string; pay?: string }>;
}) {
  const { tab, cycle, month, pay } = await searchParams;
  const activeTab: "siklus" | "bulanan" = tab === "bulanan" ? "bulanan" : "siklus";
  const payFilter: "semua" | "belum_lunas" | "lunas" =
    pay === "belum_lunas" || pay === "lunas" ? pay : "semua";

  const supabase = await createClient();
  const activePartner = await getActivePartner();

  let query = supabase
    .from("orders")
    .select("*, customer:customers(name, city)")
    .neq("status", "batal")
    .order("order_date", { ascending: false });

  if (activePartner) {
    query = query.eq("customer_id", activePartner.id);
  }

  const { data } = await query;
  const allOrders = (data ?? []) as OrderWithRefs[];

  const now = new Date();
  const financials = calculateDashboardFinancials(allOrders, now);
  const { archivedCycles, monthlySummaries } = buildArchiveSummaries(allOrders, now);

  const selectedCycle =
    archivedCycles.find((c) => c.id === cycle) ?? archivedCycles[0] ?? null;
  const selectedMonth =
    monthlySummaries.find((m) => m.id === month) ?? monthlySummaries[0] ?? null;

  const activeRangeStart =
    activeTab === "bulanan"
      ? selectedMonth?.startDate ?? ""
      : selectedCycle?.startDate ?? "";
  const activeRangeEnd =
    activeTab === "bulanan"
      ? selectedMonth?.endDate ?? ""
      : selectedCycle?.endDate ?? "";

  const scopedOrders =
    activeRangeStart && activeRangeEnd
      ? allOrders.filter((o) => {
          const k = toJakartaDateKey(o.order_date);
          if (k < activeRangeStart || k > activeRangeEnd) return false;
          if (payFilter === "belum_lunas") return paymentInfo(o).due > 0;
          if (payFilter === "lunas") return o.total > 0 && paymentInfo(o).due <= 0;
          return true;
        })
      : [];

  const makeArsipHref = (overrides: Record<string, string | undefined>) => {
    const merged: Record<string, string | undefined> = {
      tab: activeTab,
      pay: payFilter,
      ...(activeTab === "siklus" && selectedCycle ? { cycle: selectedCycle.id } : {}),
      ...(activeTab === "bulanan" && selectedMonth ? { month: selectedMonth.id } : {}),
      ...overrides,
    };
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(merged)) {
      if (v !== undefined && v !== "") sp.set(k, v);
    }
    return `/arsip?${sp.toString()}`;
  };

  return (
    <div className="space-y-6">
      <RealtimeRefresh />

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Arsip 15 Hari &amp; Rekap Bulanan
            </h1>
            {activePartner && (
              <span className="rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                {activePartner.name}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Order yang melewati siklus 15 hari otomatis masuk ke sini (termasuk yang belum lunas) agar total periode berjalan tetap bersih dan reset setiap 15 hari.
          </p>
        </div>

        <Link
          href="/orders"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
        >
          <span>Siklus Aktif ({financials.currentCycle.label})</span>
          <ArrowRight className="h-4 w-4 text-blue-600" />
        </Link>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Siklus Aktif Sekarang</span>
            <CalendarClock className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-1.5 text-base font-extrabold text-slate-900">{financials.currentCycle.label}</div>
          <div className="mt-1 text-xs text-slate-500">
            {financials.currentCycle.orderCount} order · {rupiah(financials.currentCycle.total)}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Periode Diarsipkan</span>
            <Archive className="h-4 w-4 text-slate-500" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900">{archivedCycles.length} Siklus</div>
          <div className="mt-1 text-xs text-slate-500">Otomatis masuk setelah 15 hari</div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Total Bulan Ini</span>
            <CalendarDays className="h-4 w-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-slate-900">{rupiah(financials.month.total)}</div>
          <div className="mt-1 text-xs text-slate-500">
            {financials.month.label} (reset tiap awal bulan)
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/80 bg-amber-50/40 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-xs text-amber-800">
            <span className="font-semibold uppercase tracking-wider text-[11px]">Belum Lunas di Arsip</span>
            <AlertCircle className="h-4 w-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-xl font-extrabold text-amber-700">{rupiah(financials.archivedUnpaid)}</div>
          <div className="mt-1 text-xs text-amber-800/80">
            {financials.archivedUnpaidCount} order lama menunggu pelunasan
          </div>
        </div>
      </div>

      {/* Tabs + Payment Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
          <Link
            href={makeArsipHref({ tab: "siklus", month: undefined })}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              activeTab === "siklus" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Archive className="h-3.5 w-3.5" />
            Arsip Siklus 15 Hari ({archivedCycles.length})
          </Link>
          <Link
            href={makeArsipHref({ tab: "bulanan", cycle: undefined })}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 transition ${
              activeTab === "bulanan" ? "bg-white text-blue-700 shadow-2xs" : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <CalendarDays className="h-3.5 w-3.5" />
            Rekap Total Per Bulan ({monthlySummaries.length})
          </Link>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
          {(
            [
              ["semua", "Semua Bayar"],
              ["belum_lunas", "Belum Lunas"],
              ["lunas", "Lunas"],
            ] as const
          ).map(([key, text]) => {
            const active = payFilter === key;
            return (
              <Link
                key={key}
                href={makeArsipHref({ pay: key })}
                className={`rounded-md px-2.5 py-1 transition ${
                  active
                    ? key === "belum_lunas"
                      ? "bg-amber-500 text-white shadow-2xs"
                      : key === "lunas"
                        ? "bg-emerald-600 text-white shadow-2xs"
                        : "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {text}
              </Link>
            );
          })}
        </div>
      </div>

      {/* Daftar Siklus Arsip / Daftar Bulan */}
      {activeTab === "siklus" ? (
        archivedCycles.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            <FolderOpen className="mx-auto h-8 w-8 text-slate-300 mb-2" />
            Belum ada siklus 15 harian yang masuk arsip.
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {archivedCycles.map((c) => {
              const isSelected = selectedCycle?.id === c.id;
              const isPaid = c.total > 0 && c.unpaid === 0;
              return (
                <div
                  key={c.id}
                  className={`rounded-2xl border p-4 transition ${
                    isSelected
                      ? "border-blue-400 bg-blue-50/30 ring-1 ring-blue-300"
                      : "border-slate-200/80 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-sm font-bold text-slate-900">{c.label}</span>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                          Arsip
                        </span>
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {c.orderCount} order · Terbayar {rupiah(c.paid)}
                      </div>
                    </div>

                    <div className="text-right">
                      <div className="text-base font-extrabold text-slate-900">{rupiah(c.total)}</div>
                      {isPaid ? (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded mt-0.5">
                          <CheckCircle2 className="h-3 w-3" /> Lunas
                        </span>
                      ) : (
                        <div className="flex flex-col items-end gap-1 mt-0.5">
                          <span className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded">
                            Belum Lunas: {rupiah(c.unpaid)} ({c.unpaidCount ?? 0})
                          </span>
                          <CycleSettleButton
                            startDate={c.startDate}
                            endDate={c.endDate}
                            cycleLabel={c.label}
                            unpaidAmount={c.unpaid}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={makeArsipHref({ tab: "siklus", cycle: c.id })}
                        className={`rounded-md px-2.5 py-1 font-semibold transition ${
                          isSelected
                            ? "bg-blue-600 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {isSelected ? "Sedang Dibuka" : "Lihat Order"}
                      </Link>
                      <Link
                        href={`/orders?start=${c.startDate}&end=${c.endDate}&pay=${payFilter}&view=nota`}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-50"
                      >
                        <Printer className="h-3 w-3" />
                        <span>Cetak Invoice</span>
                      </Link>
                    </div>

                    <PdfExportMenu
                      batchParams={{
                        start: c.startDate,
                        end: c.endDate,
                        pay: payFilter !== "semua" ? payFilter : undefined,
                      }}
                      label="PDF"
                      showPrint={false}
                      compact
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : monthlySummaries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Belum ada data bulanan tercatat.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {monthlySummaries.map((m) => {
            const isSelected = selectedMonth?.id === m.id;
            const isPaid = m.total > 0 && m.unpaid === 0;
            return (
              <div
                key={m.id}
                className={`rounded-2xl border p-4 transition ${
                  isSelected
                    ? "border-emerald-400 bg-emerald-50/20 ring-1 ring-emerald-300"
                    : "border-slate-200/80 bg-white hover:border-slate-300"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-bold text-slate-900">{m.label}</span>
                      {m.isCurrentMonth && (
                        <span className="rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-medium text-white">
                          Bulan Berjalan
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-slate-500 space-y-0.5">
                      <div>
                        Siklus 1 (1–15): <b className="text-slate-700">{rupiah(m.cycle1.total)}</b> ({m.cycle1.orderCount} order)
                      </div>
                      <div>
                        Siklus 2 (16–Akhir): <b className="text-slate-700">{rupiah(m.cycle2.total)}</b> ({m.cycle2.orderCount} order)
                      </div>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-base font-extrabold text-slate-900">{rupiah(m.total)}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Terbayar {rupiah(m.paid)}</div>
                    {isPaid ? (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded mt-1">
                        <CheckCircle2 className="h-3 w-3" /> Lunas
                      </span>
                    ) : (
                      <span className="inline-block text-[10px] font-semibold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded mt-1">
                        Belum Lunas: {rupiah(m.unpaid)} ({m.unpaidCount})
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={makeArsipHref({ tab: "bulanan", month: m.id })}
                      className={`rounded-md px-2.5 py-1 font-semibold transition ${
                        isSelected
                          ? "bg-emerald-600 text-white"
                          : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                      }`}
                    >
                      {isSelected ? "Sedang Dibuka" : `Lihat ${m.orderCount} Order`}
                    </Link>
                    <Link
                      href={`/orders?start=${m.startDate}&end=${m.endDate}&pay=${payFilter}&view=nota`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-blue-700 hover:bg-blue-50"
                    >
                      <Printer className="h-3 w-3" />
                      <span>Cetak Invoice Bulan Ini</span>
                    </Link>
                  </div>

                  <PdfExportMenu
                    batchParams={{
                      start: m.startDate,
                      end: m.endDate,
                      pay: payFilter !== "semua" ? payFilter : undefined,
                    }}
                    label="PDF"
                    showPrint={false}
                    compact
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Order Tabel untuk Siklus / Bulan yang dipilih */}
      {(activeTab === "siklus" ? selectedCycle : selectedMonth) && (
        <div className="rounded-2xl border border-slate-200/80 bg-white shadow-xs overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 bg-slate-50/70">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Rincian Order:{" "}
                {activeTab === "bulanan" ? selectedMonth?.label : selectedCycle?.label}
              </h2>
              <p className="text-xs text-slate-500">
                Menampilkan {scopedOrders.length} order
                {payFilter === "belum_lunas" ? " (khusus Belum Lunas)" : payFilter === "lunas" ? " (khusus Lunas)" : ""}
              </p>
            </div>
            <Link
              href={`/orders?start=${activeRangeStart}&end=${activeRangeEnd}&pay=${payFilter}&view=nota`}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 transition"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Lihat &amp; Print Semua Invoice Ini</span>
            </Link>
          </div>

          {scopedOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Tidak ada order pada filter pembayaran ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="tbl">
                <thead>
                  <tr>
                    <th>No. Order</th>
                    <th>Tanggal</th>
                    <th>Kepada / Judul</th>
                    <th>Status Produksi</th>
                    <th>Status Bayar</th>
                    <th className="text-right">Total</th>
                    <th className="text-center w-40">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody>
                  {scopedOrders.map((o) => {
                    const payInfo = paymentInfo(o);
                    return (
                      <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="font-mono text-xs font-bold whitespace-nowrap">
                          <Link href={`/orders/${o.id}`} className="text-blue-600 hover:underline">
                            {o.order_no ?? "(draft)"}
                          </Link>
                        </td>
                        <td className="text-xs text-slate-500 whitespace-nowrap">
                          {dateNota(o.order_date)}
                        </td>
                        <td>
                          <div className="font-semibold text-slate-900">{o.customer?.name ?? "-"}</div>
                          {o.title && <div className="text-xs text-slate-400 line-clamp-1">{o.title}</div>}
                        </td>
                        <td>
                          <StatusSelect orderId={o.id} currentStatus={o.status} />
                        </td>
                        <td>
                          <PayBadge label={payInfo.label} />
                        </td>
                        <td className="text-right font-bold text-slate-900 whitespace-nowrap">
                          {rupiah(o.total)}
                        </td>
                        <td className="text-right">
                          <OrderActionsMenu
                            orderId={o.id}
                            orderNo={o.order_no}
                            total={o.total}
                            due={payInfo.due}
                            status={o.status}
                            customerName={o.customer?.name}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
