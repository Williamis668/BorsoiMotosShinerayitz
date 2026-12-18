import { NextResponse } from "next/server";
import { supabasePublico } from "@/lib/supabase/publico";

export const dynamic = "force-dynamic";

// Mesmo formato da planilha antiga (linhas e colunas), para o site não precisar mudar a lógica.
export async function GET() {
  const sb = supabasePublico();
  const [motos, banners, unidades, avisos, estoque, textos, igPosts, igPerfis, motoFotos] = await Promise.all([
    sb.from("motos").select("id, ativo, nome, categoria, preco, selo, disp, ranking, curta, ordem").order("ordem"),
    sb.from("banners").select("ordem, titulo, sub, botao, link, imagem, imagem_pos, moto").eq("ativo", true).order("ordem").order("id"),
    sb.from("unidades").select("cidade, nome, endereco, telefone"),
    sb.from("avisos").select("chave, valor"),
    sb.from("estoque").select("moto, cidade, cor, quantidade"),
    sb.from("textos").select("chave, valor").neq("valor", ""),
    sb.from("ig_posts").select("perfil, imagem, link, legenda, curtidas").eq("ativo", true).order("perfil").order("ordem").order("id"),
    sb.from("ig_perfis").select("perfil, avatar, posts, seguidores, seguindo"),
    sb.from("moto_fotos").select("moto, imagem, capa, galeria").eq("ativo", true).order("moto").order("ordem").order("id"),
  ]);
  const erro = motos.error || banners.error || unidades.error || avisos.error || estoque.error || textos.error || igPosts.error || igPerfis.error || motoFotos.error;
  if (erro) return NextResponse.json({ erro: "painel indisponível" }, { status: 503 });

  const s = (v: unknown) => (v == null ? "" : String(v));
  const corpo = {
    motos: motos.data.map((m) => [m.id, m.ativo ? "SIM" : "NAO", m.nome, m.categoria, s(m.preco), m.selo, m.disp, s(m.ranking), m.curta, s(m.ordem)]),
    banners: banners.data.map((b) => [s(b.ordem), b.titulo, b.sub, b.botao, b.link, s(b.imagem), b.imagem_pos, s(b.moto)]),
    unidades: unidades.data.map((u) => [u.cidade, u.nome, u.endereco, u.telefone]),
    avisos: avisos.data.map((a) => [a.chave, a.valor]),
    estoque: estoque.data.map((e) => [e.moto, e.cidade, e.cor, e.quantidade]),
    textos: textos.data.map((t) => [t.chave, t.valor]),
    ig_posts: igPosts.data.map((g) => [g.perfil, g.imagem, s(g.link), g.legenda, s(g.curtidas)]),
    moto_fotos: motoFotos.data.map((f) => [f.moto, f.imagem, f.capa ? "1" : "", f.galeria ? "1" : ""]),
    ig_perfis: igPerfis.data.map((g) => [g.perfil, s(g.avatar), g.posts, g.seguidores, g.seguindo]),
  };
  return NextResponse.json(corpo, {
    headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=600" },
  });
}
