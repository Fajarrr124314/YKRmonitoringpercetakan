"use client";

import { useMemo, useState } from "react";
import { Monitor, Printer, FileText } from "lucide-react";
import {
  buildBatchNota,
  buildNota,
  getPaperDimensions,
  type NotaData,
  type NotaOrientation,
  type NotaPage,
} from "@/lib/nota-layout";
import { NOTA_LOGO } from "@/lib/nota-logo";

// Konversi pt -> CSS px (96 dpi / 72 pt) agar tampilan web identik dengan PDF
const PX_PER_PT = 96 / 72;

type NotaHtmlProps = {
  pages?: NotaPage[];
  data?: NotaData;
  batchData?: NotaData[];
  groupByDate?: boolean;
  logoSrc?: string;
};

export function NotaHtml({ pages, data, batchData, groupByDate = true, logoSrc }: NotaHtmlProps) {
  const [orientation, setOrientation] = useState<NotaOrientation>("landscape");

  const activePages = useMemo(() => {
    if (batchData) {
      return buildBatchNota(batchData, { orientation, groupByDate });
    }
    if (data) {
      return buildNota(data, orientation);
    }
    return pages ?? [];
  }, [batchData, data, pages, orientation, groupByDate]);

  const dims = getPaperDimensions(orientation);
  const logo = logoSrc ?? NOTA_LOGO;

  const printCss = useMemo(() => {
    if (orientation === "portrait") {
      return `
        @media print {
          @page { size: A4 portrait; margin: 3mm; }
          .nota-page {
            width: ${dims.width}pt !important;
            height: ${dims.height}pt !important;
            margin: 0 auto !important;
            transform: scale(0.96) !important;
            transform-origin: top center !important;
            margin-bottom: -33pt !important;
          }
          .nota-page span { color: #000 !important; }
        }
      `;
    }
    if (orientation === "dotmatrix11") {
      return `
        @media print {
          @page { size: 9.5in 11in; margin: 3mm; }
          .nota-page {
            width: ${dims.width}pt !important;
            height: ${dims.height}pt !important;
            margin: 0 auto !important;
            transform: none !important;
          }
          .nota-page span { color: #000 !important; }
        }
      `;
    }
    return `
      @media print {
        @page { size: 9.5in 5.5in; margin: 2mm; }
        .nota-page {
          width: ${dims.width}pt !important;
          height: ${dims.height}pt !important;
          margin: 0 auto !important;
          transform: none !important;
        }
        .nota-page span { color: #000 !important; }
      }
    `;
  }, [orientation, dims.width, dims.height]);

  return (
    <div className="space-y-4">
      <style>{printCss}</style>

      {/* Toolbar Pilih Ukuran Kertas Cetak */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-2xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-600">Ukuran Kertas &amp; Print:</span>
          <div className="inline-flex flex-wrap rounded-md border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setOrientation("landscape")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                orientation === "landscape"
                  ? "bg-white text-blue-700 shadow-2xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              Continuous 9.5×5.5&quot;
            </button>
            <button
              type="button"
              onClick={() => setOrientation("dotmatrix11")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                orientation === "dotmatrix11"
                  ? "bg-white text-blue-700 shadow-2xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Printer className="h-3.5 w-3.5" />
              Dot Matrix 9.5×11&quot;
            </button>
            <button
              type="button"
              onClick={() => setOrientation("portrait")}
              className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 font-medium transition cursor-pointer ${
                orientation === "portrait"
                  ? "bg-white text-blue-700 shadow-2xs font-bold"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              A4 Portrait
            </button>
          </div>
        </div>
        <span className="text-[11px] text-slate-500">
          {orientation === "portrait"
            ? `A4 Tegak (595 × 842 pt · ${activePages.length} lembar)`
            : orientation === "dotmatrix11"
              ? `Dot Matrix Epson LX-310 (9.5 × 11" · ${activePages.length} lembar)`
              : `Continuous Form (9.5 × 5.5" · ${activePages.length} lembar)`}
        </span>
      </div>

      {/* Render Lembar Nota */}
      <div className="space-y-4">
        {activePages.map((p, i) => {
          const pw = p.width ?? dims.width;
          const ph = p.height ?? dims.height;
          return (
            <div
              key={i}
              className="nota-scale-box mx-auto"
              style={{
                width: `${pw}pt`,
                height: `${ph}pt`,
              }}
            >
              <div
                className={`nota-page bg-white relative ${orientation === "portrait" ? "shadow-md border border-slate-200" : ""}`}
                style={{
                  width: `${pw}pt`,
                  height: `${ph}pt`,
                }}
              >
                {p.showLogo !== false && logo && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logo}
                    alt=""
                    style={{
                      position: "absolute",
                      left: `${p.logo.x}pt`,
                      top: `${p.logo.y}pt`,
                      width: `${p.logo.w}pt`,
                      height: `${p.logo.h}pt`,
                    }}
                  />
                )}
                {p.lines.map((l, j) => (
                  <div
                    key={j}
                    style={{
                      position: "absolute",
                      left: `${l.x1}pt`,
                      top: `${l.y}pt`,
                      width: `${l.x2 - l.x1}pt`,
                      height: "0.7pt",
                      background: l.color,
                    }}
                  />
                ))}
                {p.texts.map((t, j) => {
                  const base: React.CSSProperties = {
                    position: "absolute",
                    top: `${t.y - t.size * 0.88}pt`,
                    fontSize: `${t.size * PX_PER_PT}px`,
                    lineHeight: 1.05,
                    fontWeight: t.bold ? 700 : 400,
                    whiteSpace: "nowrap",
                    overflow: t.maxWidth ? "hidden" : undefined,
                  };
                  if (t.align === "right") {
                    base.right = `${pw - t.x}pt`;
                    if (t.maxWidth) base.maxWidth = `${t.maxWidth}pt`;
                  } else {
                    base.left = `${t.x}pt`;
                    if (t.maxWidth) base.maxWidth = `${t.maxWidth}pt`;
                  }
                  return (
                    <span key={j} style={base}>
                      {t.text}
                    </span>
                  );
                })}
                {p.watermark && (
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      pointerEvents: "none",
                      overflow: "hidden",
                    }}
                  >
                    <div
                      style={{
                        transform: "rotate(-22deg)",
                        fontSize: "78pt",
                        fontWeight: 900,
                        letterSpacing: "10pt",
                        color: "rgba(225, 29, 72, 0.14)",
                        border: "6pt solid rgba(225, 29, 72, 0.18)",
                        padding: "6pt 28pt",
                        borderRadius: "10pt",
                        userSelect: "none",
                      }}
                    >
                      {p.watermark}
                    </div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
