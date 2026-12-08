import { NextResponse, type NextRequest } from "next/server";
import { supabaseSessao } from "@/lib/supabase/sessao";

export async function POST(req: NextRequest) {
  const sb = await supabaseSessao();
  await sb.auth.signOut();
  return NextResponse.redirect(new URL("/admin/login", req.url), { status: 303 });
}
