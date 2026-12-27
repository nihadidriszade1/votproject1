import { NextResponse } from "next/server";
import { getDb, hashPin, normalizePhone } from "@/lib/db";
import { createSession } from "@/lib/auth";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const db = getDb();

    // 1-click Demo Role Switcher (for demo testing)
    if (body.demoUserId) {
      const user = db
        .prepare("SELECT id, company_id, status FROM users WHERE id = ?")
        .get(body.demoUserId) as { id: string; company_id: string; status: string } | undefined;

      if (!user || user.status !== "ACTIVE") {
        return NextResponse.json({ error: "İstifadəçi tapılmadı və ya aktiv deyil" }, { status: 404 });
      }
      await createSession(user.id, user.company_id);
      return NextResponse.json({ ok: true });
    }

    // Standard QR / Company + Phone + 4-digit PIN login (0 AZN SMS cost)
    const companySlug = String(body.companySlug || "ocaq").trim().toLowerCase();
    const phone = normalizePhone(String(body.phone || ""));
    const pin = String(body.pin || "").trim();

    if (!phone || !pin) {
      return NextResponse.json(
        { error: "Telefon nömrəsi və 4 rəqəmli PIN daxil edilməlidir" },
        { status: 400 }
      );
    }

    const company = db
      .prepare("SELECT id FROM companies WHERE slug = ?")
      .get(companySlug) as { id: string } | undefined;

    if (!company) {
      return NextResponse.json({ error: "Şirkət kodu tapılmadı" }, { status: 404 });
    }

    const user = db
      .prepare(
        "SELECT id, company_id, pin_hash, status FROM users WHERE company_id = ? AND phone = ?"
      )
      .get(company.id, phone) as
      | { id: string; company_id: string; pin_hash: string; status: string }
      | undefined;

    if (!user || user.pin_hash !== hashPin(pin)) {
      return NextResponse.json(
        { error: "Telefon nömrəsi və ya PIN yanlışdır" },
        { status: 401 }
      );
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: "Bu hesab deaktiv edilib (işçi işdən ayrılıb)" },
        { status: 403 }
      );
    }

    await createSession(user.id, user.company_id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Giriş zamanı xəta baş verdi" }, { status: 500 });
  }
}
