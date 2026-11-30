import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import type { Settings } from "@/lib/types";
import { ActionForm, SubmitButton } from "@/components/form";
import { NotaLogoForm } from "@/components/nota-logo-form";
import { NOTA_LOGO } from "@/lib/nota-logo";
import { getNotaLogo, notaLogoHtmlSrc } from "@/lib/nota-logo-store";
import { resetNotaLogoAction, updateSettings, uploadNotaLogoAction } from "./actions";

export const metadata: Metadata = { title: "Pengaturan" };

export default async function PengaturanPage() {
  const supabase = await createClient();
  const [{ data }, logo] = await Promise.all([
    supabase.from("settings").select("*").eq("id", 1).single(),
    getNotaLogo(),
  ]);
  const s = (data ?? {}) as Settings;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="page-title">Pengaturan Nota &amp; Usaha</h1>
        <p className="text-sm text-slate-500">
          Data ini ditampilkan pada kop dan catatan kaki nota (web maupun hasil cetak/PDF).
        </p>
      </div>

      <div className="card">
        <ActionForm action={updateSettings} className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label">Nama usaha (kop kiri atas)</label>
              <input name="business_name" defaultValue={s.business_name} required className="input" />
            </div>
            <div>
              <label className="label">Tagline (di bawah logo)</label>
              <input name="tagline" defaultValue={s.tagline} className="input" />
            </div>
            <div className="md:col-span-2">
              <label className="label">Alamat usaha</label>
              <input name="address" defaultValue={s.address} className="input" />
            </div>
            <div>
              <label className="label">Telepon</label>
              <input name="phone" defaultValue={s.phone} className="input" />
            </div>
            <div>
              <label className="label">Email</label>
              <input name="email" defaultValue={s.email} className="input" />
            </div>
            <div>
              <label className="label">PPN bawaan (%)</label>
              <input type="number" min={0} max={100} step={0.01} name="default_tax_percent" defaultValue={s.default_tax_percent} className="input" />
            </div>
          </div>

          <div>
            <label className="label">Catatan bawah (di atas rekening)</label>
            <textarea name="footer_note" defaultValue={s.footer_note} rows={2} className="input" />
          </div>
          <div>
            <label className="label">Catatan terima kasih &amp; info rekening bank</label>
            <textarea name="thanks_note" defaultValue={s.thanks_note} rows={2} className="input" />
          </div>

          <SubmitButton>Simpan Pengaturan</SubmitButton>
        </ActionForm>
      </div>

      <div className="card">
        <h2 className="mb-3 text-sm font-semibold">Logo Nota</h2>
        <NotaLogoForm
          key={logo.version ?? "bawaan"}
          currentLogoSrc={notaLogoHtmlSrc(logo) ?? NOTA_LOGO}
          isCustom={logo.custom}
          uploadAction={uploadNotaLogoAction}
          resetAction={resetNotaLogoAction}
        />
      </div>
    </div>
  );
}
