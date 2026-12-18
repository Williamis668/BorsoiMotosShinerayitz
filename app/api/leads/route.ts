import { createHash } from "node:crypto";
import { after, NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { LEAD_SALT, SITE_URL } from "@/lib/env";
import { supabaseServico } from "@/lib/supabase/servico";

export const dynamic = "force-dynamic";

const texto = (max: number) =>
  z.string().trim().max(max).transform((s) => s.replace(/[\u0000-\u0008\u000B-\u001F\u007F<>]/g, ""));

const Lead = z.object({
  nome: texto(80).pipe(z.string().min(2, "nome")),
  telefone: z.string().transform((s) => s.replace(/\D/g, "")).pipe(z.string().regex(/^\d{10,13}$/, "telefone")),
  email: z.union([z.literal(""), z.string().trim().max(120).email()]).optional().default(""),
  cidade: texto(80).optional().default(""),
  modelo: texto(60).optional().default(""),
  pagamento: texto(60).optional().default(""),
  mensagem: texto(1000).optional().default(""),
  consentimento: z.literal(true),
  website: z.string().max(200).optional().default(""), // campo-isca: humano não preenche
  t: z.number().int().nonnegative().optional().default(0), // ms entre abrir e enviar o formulário
});

const origensOk = () => {
  const lista = [SITE_URL, process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`, process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`];
  if (process.env.NODE_ENV !== "production") lista.push("http://localhost:3000");
  return lista.filter(Boolean) as string[];
};

export async function POST(req: NextRequest) {
  // 1) Só aceita chamadas do próprio site
  const origem = req.headers.get("origin");
  if (!origem || !origensOk().includes(origem)) return NextResponse.json({ ok: false }, { status: 403 });
  if (!req.headers.get("content-type")?.includes("application/json")) return NextResponse.json({ ok: false }, { status: 415 });

  // 2) Corpo pequeno
  const bruto = await req.text();
  if (bruto.length > 4000) return NextResponse.json({ ok: false }, { status: 413 });

  let json: unknown;
  try { json = JSON.parse(bruto); } catch { return NextResponse.json({ ok: false }, { status: 400 }); }
  const r = Lead.safeParse(json);
  if (!r.success) return NextResponse.json({ ok: false, campos: r.error.issues.map((i) => i.path.join(".")) }, { status: 422 });
  const d = r.data;

  // 3) Robô: preencheu o campo escondido ou enviou rápido demais. Responde "ok" e não grava.
  if (d.website || d.t < 2500) return NextResponse.json({ ok: true });

  // 4) Grava com limite anti-spam dentro do banco. IP vira hash (LGPD), nunca é salvo puro.
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "0";
  const ipHash = createHash("sha256").update(LEAD_SALT() + ip).digest("hex");

  const { data: id, error } = await supabaseServico().rpc("registrar_lead", {
    p_nome: d.nome, p_telefone: d.telefone, p_email: d.email, p_cidade: d.cidade, p_modelo: d.modelo,
    p_pagamento: d.pagamento, p_mensagem: d.mensagem, p_ip_hash: ipHash,
  });
  if (error) {
    if (error.code === "P0429") return NextResponse.json({ ok: false }, { status: 429 });
    console.error("lead: falha ao gravar", error.code);
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  // 5) Aviso opcional para a loja (n8n, Make, Colmeia...). Falha aqui não perde o lead.
  const hook = process.env.LEAD_WEBHOOK_URL;
  if (hook?.startsWith("https://")) {
    after(() => fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(process.env.LEAD_WEBHOOK_TOKEN ? { Authorization: `Bearer ${process.env.LEAD_WEBHOOK_TOKEN}` } : {}) },
      body: JSON.stringify({ id, nome: d.nome, telefone: d.telefone, cidade: d.cidade, modelo: d.modelo, pagamento: d.pagamento, mensagem: d.mensagem }),
      signal: AbortSignal.timeout(4000),
    }).then(() => {}, () => {}));
  }

  return NextResponse.json({ ok: true });
}

export function GET() {
  return NextResponse.json({ ok: false }, { status: 405, headers: { Allow: "POST" } });
}
