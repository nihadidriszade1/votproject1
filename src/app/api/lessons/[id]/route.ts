import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { getDb } from "@/lib/db";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.systemRole === "EMPLOYEE") {
    return NextResponse.json(
      { error: "Yalnız Təlimçi və ya Admin təlimatı silə bilər" },
      { status: 403 }
    );
  }

  const { id: lessonId } = await context.params;
  const db = getDb();

  const lesson = db
    .prepare("SELECT id, video_path FROM lessons WHERE id = ? AND company_id = ?")
    .get(lessonId, session.companyId) as
    | { id: string; video_path: string | null }
    | undefined;

  if (!lesson) {
    return NextResponse.json({ error: "Təlimat tapılmadı" }, { status: 404 });
  }

  if (lesson.video_path) {
    const absPath = path.join(process.cwd(), "public", lesson.video_path.replace(/^\//, ""));
    if (fs.existsSync(absPath)) {
      try {
        fs.unlinkSync(absPath);
      } catch {
        // ignore
      }
    }
  }

  db.prepare("DELETE FROM lessons WHERE id = ? AND company_id = ?").run(
    lessonId,
    session.companyId
  );

  return NextResponse.json({ ok: true });
}
