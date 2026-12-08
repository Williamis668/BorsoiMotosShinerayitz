import { NextResponse } from "next/server";
import { adminAtual } from "@/lib/supabase/sessao";

export const dynamic = "force-dynamic";

// Exporta os leads em CSV (abre no Excel). Só admin logado.
export async function GET() {
  const adm = await adminAtual();
  if (!adm) return new NextResponse("Acesso negado", { status: 403 });
  const { data, error } = await adm.sb.from("leads")
    .select("criado_em, nome, telefone, email, cidade, modelo, pagamento, mensagem, status")
    .order("criado_em", { ascending: false }).limit(5000);
  if (error) return new NextResponse("Erro", { status: 500 });

  // Evita fórmula maliciosa no Excel (=, +, -, @ no começo da célula)
  const cel = (v: unknown) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  const cab = ["data", "nome", "telefone", "email", "cidade", "modelo", "pagamento", "mensagem", "status"];
  const linhas = (data || []).map((l) => [new Date(l.criado_em).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" }), l.nome, l.telefone, l.email, l.cidade, l.modelo, l.pagamento, l.mensagem, l.status].map(cel).join(";"));
  return new NextResponse("﻿" + [cab.join(";"), ...linhas].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="leads-borsoi-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
