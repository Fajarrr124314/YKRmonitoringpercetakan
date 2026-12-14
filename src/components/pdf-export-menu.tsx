"use client";

import { useState } from "react";
import { Printer, FileDown, ChevronDown } from "lucide-react";
import type { NotaOrientation } from "@/lib/nota-layout";

interface PdfExportMenuProps {
  orderId?: string;
  batchParams?: {
    start?: string;
    end?: string;
    status?: string;
    pay?: string;
    q?: string;
  };
  compact?: boolean;
  label?: string;
  showPrint?: boolean;
}

export function PdfExportMenu({
  orderId,
  batchParams,
  compact = false,
  label = "Export PDF",
  showPrint = true,
}: PdfExportMenuProps) {
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const getUrl = (orientation: NotaOrientation) => {
    if (orderId) {
      return `/api/orders/${orderId}/pdf?orientation=${orientation}`;
    }
    const params = new URLSearchParams();
    if (batchParams?.start) params.set("start", batchParams.start);
    if (batchParams?.end) params.set("end", batchParams.end);
    if (batchParams?.status && batchParams.status !== "semua") params.set("status", batchParams.status);
    if (batchParams?.pay && batchParams.pay !== "semua") params.set("pay", batchParams.pay);
    if (batchParams?.q) params.set("q", batchParams.q);
    params.set("orientation", orientation);
    return `/api/orders/batch-pdf?${params.toString()}`;
  };

  return (
    <div className="relative inline-flex items-center gap-1.5 no-print">
      {/* Tombol Cetak / Print Langsung */}
      {showPrint && (
        <button
          type="button"
          onClick={() => window.print()}
          className={`inline-flex items-center gap-1.5 rounded-lg bg-blue-600 font-bold text-white shadow-sm hover:bg-blue-700 transition cursor-pointer ${
            compact ? "px-2.5 py-1 text-xs" : "px-3.5 py-2 text-sm"
          }`}
          title="Buka dialog cetak browser sesuai ukuran kertas yang dipilih"
        >
          <Printer className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} />
          <span>Print Invoice</span>
        </button>
      )}

      {/* Tombol Dropdown PDF (Continuous / Dot Matrix / A4 Portrait) */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setDropdownOpen(!dropdownOpen)}
          className={`inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition cursor-pointer ${
            compact ? "px-2 py-1 text-xs" : "px-3.5 py-2 text-sm"
          }`}
          title="Download PDF dalam ukuran Continuous Form, Dot Matrix, atau A4 Portrait"
        >
          <FileDown className={compact ? "h-3.5 w-3.5 text-blue-600" : "h-4 w-4 text-blue-600"} />
          <span>{label}</span>
          <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
        </button>

        {dropdownOpen && (
          <>
            <div
              className="fixed inset-0 z-30"
              onClick={() => setDropdownOpen(false)}
            />
            <div className="absolute right-0 mt-1.5 z-40 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl animate-in fade-in zoom-in-95 duration-100">
              <div className="px-2 py-1 text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                Pilih Ukuran PDF
              </div>

              {/* PDF Landscape Continuous 9.5x5.5 */}
              <a
                href={getUrl("landscape")}
                target="_blank"
                rel="noreferrer"
                onClick={() => setDropdownOpen(false)}
                className="flex flex-col rounded-lg px-2.5 py-2 text-left hover:bg-blue-50/70 transition group"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 group-hover:text-blue-700">
                  <span>PDF Continuous Form</span>
                  <span className="rounded bg-slate-100 px-1 py-0.2 text-[9px] font-mono text-slate-600">9.5 × 5.5&quot;</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Standar setengah kuarto (684 × 396 pt)
                </div>
              </a>

              {/* PDF Dot Matrix LX-310 9.5x11 */}
              <a
                href={getUrl("dotmatrix11")}
                target="_blank"
                rel="noreferrer"
                onClick={() => setDropdownOpen(false)}
                className="flex flex-col rounded-lg px-2.5 py-2 text-left hover:bg-blue-50/70 transition group mt-0.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 group-hover:text-blue-700">
                  <span>PDF Dot Matrix LX-310</span>
                  <span className="rounded bg-emerald-100 px-1 py-0.2 text-[9px] font-mono text-emerald-700 font-bold">9.5 × 11&quot;</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Kertas dot matrix penuh (684 × 792 pt)
                </div>
              </a>

              {/* PDF Portrait A4 */}
              <a
                href={getUrl("portrait")}
                target="_blank"
                rel="noreferrer"
                onClick={() => setDropdownOpen(false)}
                className="flex flex-col rounded-lg px-2.5 py-2 text-left hover:bg-blue-50/70 transition group mt-0.5"
              >
                <div className="flex items-center justify-between text-xs font-bold text-slate-900 group-hover:text-blue-700">
                  <span>PDF Portrait A4</span>
                  <span className="rounded bg-blue-100 px-1 py-0.2 text-[9px] font-mono text-blue-700 font-bold">A4 Fit</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  Ukuran A4 tegak (595 × 842 pt), muat banyak item
                </div>
              </a>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
