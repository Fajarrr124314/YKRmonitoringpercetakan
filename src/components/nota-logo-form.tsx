"use client";

import { useState } from "react";
import { ImageUp } from "lucide-react";
import { ActionForm, SubmitButton } from "@/components/form";
import type { FormState } from "@/lib/types";

type Action = (state: FormState, formData: FormData) => Promise<FormState>;

const MAX_BYTES = 1024 * 1024; // 1 MB (sama dengan batas di server)

/**
 * Pilih file logo nota (PNG/JPG) + pratinjau sebelum disimpan.
 * Kotak pratinjau berukuran sama proporsinya dengan kotak logo di nota (99 x 54 pt).
 */
export function NotaLogoForm({
  currentLogoSrc,
  isCustom,
  uploadAction,
  resetAction,
}: {
  currentLogoSrc: string;
  isCustom: boolean;
  uploadAction: Action;
  resetAction: Action;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [clientError, setClientError] = useState("");
  const [inputKey, setInputKey] = useState(0);

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    setClientError("");
    const file = e.target.files?.[0];
    if (preview) URL.revokeObjectURL(preview);
    if (!file) {
      setPreview(null);
      return;
    }
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      setClientError("Format logo harus PNG atau JPG");
      setPreview(null);
      setInputKey((k) => k + 1);
      return;
    }
    if (file.size > MAX_BYTES) {
      setClientError("Ukuran logo maksimal 1 MB");
      setPreview(null);
      setInputKey((k) => k + 1);
      return;
    }
    setPreview(URL.createObjectURL(file));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-4">
        <div>
          <div className="mb-1 text-[11px] font-semibold text-slate-500">
            {preview ? "Pratinjau logo baru" : isCustom ? "Logo saat ini (upload)" : "Logo saat ini (bawaan)"}
          </div>
          <div
            className="flex items-center justify-start rounded-lg border border-dashed border-slate-300 bg-white p-2"
            style={{ width: 198 + 16, height: 108 + 16 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={preview ?? currentLogoSrc}
              alt="Logo nota"
              style={{ width: 198, height: 108, objectFit: "contain", objectPosition: "left center" }}
            />
          </div>
        </div>

        <div className="min-w-[240px] flex-1 space-y-2 text-xs text-slate-600">
          <p>Logo tampil di kiri atas nota (layar, cetak, dan PDF) untuk semua cabang.</p>
          <ul className="list-disc space-y-0.5 pl-4 text-slate-500">
            <li>Format PNG atau JPG, maksimal 1 MB.</li>
            <li>Disarankan PNG berlatar transparan, bentuk melebar (kira-kira 2 : 1).</li>
            <li>Tidak perlu deploy ulang. Logo langsung berlaku setelah disimpan.</li>
          </ul>
        </div>
      </div>

      <ActionForm action={uploadAction} resetOnSuccess className="flex flex-wrap items-center gap-2">
        <input
          key={inputKey}
          type="file"
          name="logo"
          accept="image/png,image/jpeg"
          required
          onChange={onPick}
          className="block w-full max-w-xs text-xs text-slate-600 file:mr-3 file:cursor-pointer file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-slate-700 hover:file:bg-slate-200"
        />
        <SubmitButton disabled={!preview}>
          <span className="inline-flex items-center gap-1.5">
            <ImageUp className="h-4 w-4" />
            Simpan Logo
          </span>
        </SubmitButton>
      </ActionForm>

      {clientError && (
        <p className="rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-700">{clientError}</p>
      )}

      {isCustom && !preview && (
        <ActionForm
          action={resetAction}
          confirm="Hapus logo upload dan kembalikan ke logo bawaan?"
          className="border-t border-slate-100 pt-3"
        >
          <SubmitButton className="btn text-xs">Kembalikan ke Logo Bawaan</SubmitButton>
        </ActionForm>
      )}
    </div>
  );
}
