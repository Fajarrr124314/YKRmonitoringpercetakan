"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { friendlyError } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import type { FormState } from "@/lib/types";
import { detectImageFormat } from "@/lib/image-format";
import {
  listCustomLogoFiles,
  NOTA_LOGO_BUCKET,
  NOTA_LOGO_DIR,
  NOTA_LOGO_MAX_BYTES,
  NOTA_LOGO_PREFIX,
  NOTA_LOGO_TAG,
} from "@/lib/nota-logo-store";

const settingsSchema = z.object({
  business_name: z.string().trim().min(1, "Nama usaha wajib diisi").max(150),
  address: z.string().trim().max(300).default(""),
  phone: z.string().trim().max(50).default(""),
  email: z.string().trim().max(100).default(""),
  tagline: z.string().trim().max(150).default(""),
  footer_note: z.string().trim().max(300).default(""),
  thanks_note: z.string().trim().max(300).default(""),
  default_tax_percent: z.coerce.number().min(0).max(100),
});

export async function updateSettings(_prev: FormState, formData: FormData): Promise<FormState> {
  const supabase = await createClient();
  const parsed = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const { error } = await supabase.from("settings").update({ ...parsed.data, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) return { error: friendlyError(error) };
  revalidatePath("/pengaturan");
  revalidatePath("/orders");
  return { ok: "Pengaturan nota berhasil disimpan" };
}

/** Hapus semua logo upload di storage kecuali yang namanya ada di `keep`. */
async function removeOldLogos(keep: string[] = []) {
  const supabase = await createClient();
  const files = await listCustomLogoFiles();
  const toRemove = files.filter((f) => !keep.includes(f)).map((f) => `${NOTA_LOGO_DIR}/${f}`);
  if (toRemove.length === 0) return null;
  const { error } = await supabase.storage.from(NOTA_LOGO_BUCKET).remove(toRemove);
  return error;
}

function refreshLogoEverywhere() {
  updateTag(NOTA_LOGO_TAG);
  revalidatePath("/", "layout");
}

export async function uploadNotaLogoAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const file = formData.get("logo");
  if (!(file instanceof File) || file.size === 0) return { error: "Pilih file logo terlebih dahulu" };
  if (file.size > NOTA_LOGO_MAX_BYTES) return { error: "Ukuran logo maksimal 1 MB" };

  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectImageFormat(bytes);
  if (!format) return { error: "Format logo harus PNG atau JPG" };

  const supabase = await createClient();
  const name = `${NOTA_LOGO_PREFIX}${Date.now()}.${format}`;
  const { error: upErr } = await supabase.storage
    .from(NOTA_LOGO_BUCKET)
    .upload(`${NOTA_LOGO_DIR}/${name}`, bytes, {
      contentType: format === "png" ? "image/png" : "image/jpeg",
      upsert: false,
    });
  if (upErr) return { error: friendlyError(upErr, "Gagal mengunggah logo") };

  // Logo lama dibersihkan agar storage tidak menumpuk (gagal hapus tidak menggagalkan upload)
  try {
    await removeOldLogos([name]);
  } catch {
    // abaikan
  }

  refreshLogoEverywhere();
  return { ok: "Logo nota berhasil diganti. Nota & PDF langsung memakai logo baru." };
}

export async function resetNotaLogoAction(): Promise<FormState> {
  let error: { message?: string } | null = null;
  try {
    error = await removeOldLogos();
  } catch (e) {
    error = { message: e instanceof Error ? e.message : String(e) };
  }
  if (error) return { error: friendlyError(error, "Gagal menghapus logo upload") };

  refreshLogoEverywhere();
  return { ok: "Logo nota dikembalikan ke logo bawaan." };
}
