import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.systemRole === "EMPLOYEE") {
    return NextResponse.json({ error: "İcazə yoxdur" }, { status: 403 });
  }

  const { id: lessonId } = await context.params;
  const db = getDb();

  const lesson = db
    .prepare("SELECT id, video_path FROM lessons WHERE id = ? AND company_id = ?")
    .get(lessonId, session.companyId) as { id: string; video_path: string | null } | undefined;

  if (!lesson) {
    return NextResponse.json({ error: "Təlimat tapılmadı" }, { status: 404 });
  }

  const body = await req.json().catch(() => ({}));
  const reason =
    String(body.reason || "").trim() ||
    "Video çəkilən işçi razılığını geri götürdü — video faylı silindi, mətn təlimat qorunur";

  if (lesson.video_path) {
    const absPath = path.join(process.cwd(), "public", lesson.video_path.replace(/^\//, ""));
    if (fs.existsSync(absPath)) {
      try {
        fs.unlinkSync(absPath);
      } catch {
        // ignore if already removed
      }
    }
  }

  const now = new Date().toISOString();
  db.prepare(
    `UPDATE lessons
     SET video_path = NULL, video_deleted = 1, video_deleted_at = ?, video_deleted_reason = ?, updated_at = ?
     WHERE id = ? AND company_id = ?`
  ).run(now, reason, now, lessonId, session.companyId);

  return NextResponse.json({ ok: true });
}
