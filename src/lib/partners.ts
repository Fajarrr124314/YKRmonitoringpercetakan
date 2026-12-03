import { cache } from "react";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export interface Partner {
  id: string;
  name: string;
  city: string;
  province: string;
  address: string;
  pin: string;
  hasPin: boolean;
  orderCount?: number;
  totalUnpaid?: number;
}

const COOKIE_NAME = "active_partner_id";
export const DEFAULT_PIN = "1234";

export function isPinEnabled(pin: string | null | undefined): boolean {
  if (!pin) return false;
  const clean = pin.trim().toUpperCase();
  return clean !== "" && clean !== "NOPIN" && clean !== "OFF" && clean !== "FALSE" && clean !== "NONE";
}

/**
 * Mengambil daftar seluruh cabang dari tabel customers
 */
export async function getPartnersList(): Promise<Partner[]> {
  const supabase = await createClient();

  const [{ data: customers }, { data: orders }] = await Promise.all([
    supabase.from("customers").select("*").order("name", { ascending: true }),
    supabase.from("orders").select("customer_id, total, down_payment, cash_paid, noncash_paid, status"),
  ]);

  if (!customers || customers.length === 0) {
    // Belum ada cabang: portal hanya menampilkan kartu "Tambah Cabang".
    // (Tidak dibuat otomatis lagi agar cabang yang sudah dihapus tidak muncul kembali.)
    return [];
  }

  // Hitung jumlah order dan sisa tagihan per customer
  const orderStats = new Map<string, { count: number; unpaid: number }>();
  if (orders) {
    for (const o of orders) {
      if (o.status !== "batal") {
        const cur = orderStats.get(o.customer_id) ?? { count: 0, unpaid: 0 };
        cur.count += 1;
        const paid = (Number(o.down_payment) || 0) + (Number(o.cash_paid) || 0) + (Number(o.noncash_paid) || 0);
        const due = Math.max(0, (Number(o.total) || 0) - paid);
        cur.unpaid += due;
        orderStats.set(o.customer_id, cur);
      }
    }
  }

  return customers.map((c) => {
    const stats = orderStats.get(c.id) ?? { count: 0, unpaid: 0 };
    const rawPin = c.phone?.trim() ?? "";
    const activePin = isPinEnabled(rawPin) ? rawPin : "";
    return {
      id: c.id,
      name: c.name,
      city: c.city || "Karawang",
      province: c.province || "Jawa Barat",
      address: c.address || "",
      pin: activePin,
      hasPin: isPinEnabled(rawPin),
      orderCount: stats.count,
      totalUnpaid: stats.unpaid,
    };
  });
}

/**
 * Mendapatkan data cabang aktif dari cookie saat ini.
 * Dibungkus cache() agar hanya query ke database 1 kali per request,
 * dipakai bersama oleh layout.tsx dan page.tsx secara instan.
 */
export const getActivePartner = cache(async function getActivePartner(): Promise<Partner | null> {
  const cookieStore = await cookies();
  const partnerId = cookieStore.get(COOKIE_NAME)?.value;

  if (!partnerId) return null;

  const supabase = await createClient();
  const { data: customer } = await supabase
    .from("customers")
    .select("*")
    .eq("id", partnerId)
    .single();

  if (!customer) return null;

  const rawPin = customer.phone?.trim() ?? "";
  return {
    id: customer.id,
    name: customer.name,
    city: customer.city || "Karawang",
    province: customer.province || "Jawa Barat",
    address: customer.address || "",
    pin: isPinEnabled(rawPin) ? rawPin : "",
    hasPin: isPinEnabled(rawPin),
  };

});

/**
 * Mengatur cookie cabang aktif setelah verifikasi PIN berhasil
 */
export async function setActivePartnerCookie(partnerId: string) {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, partnerId, {
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 hari
    httpOnly: true,
    sameSite: "lax",
  });
}

/**
 * ID cabang aktif dari cookie (tanpa query database)
 */
export async function getActivePartnerId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(COOKIE_NAME)?.value ?? null;
}

/**
 * Menghapus cookie cabang aktif untuk beralih cabang
 */
export async function clearActivePartnerCookie() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}
