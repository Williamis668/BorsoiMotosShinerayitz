// Gera supabase/seed.sql com as motos, banners, unidades e avisos que já estão no site.
// Uso: npm run seed   (depois cole o seed.sql no SQL Editor do Supabase)
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { avaliar, stringApos } from "./extrair.mjs";
import { TEXTOS, padraoPagamento } from "./textos.mjs";

const RAIZ = new URL("..", import.meta.url).pathname;
const html = readFileSync(join(RAIZ, process.env.SITE_ORIGEM || "site-original", "index.html"), "utf8");

const MOTOS = avaliar(html, "const MOTOS =");
const HERO = avaliar(html, "const HERO =");
const UNIDADES = avaliar(html, "const UNIDADES =");
const MAIS = avaliar(html, "const MAIS_VENDIDAS =");
const PAGAMENTOS = avaliar(html, "const PAGAMENTOS =");
const linkWa = stringApos(html, "let LINK_WHATSAPP =");
const valor = (marc) => { const m = html.slice(html.indexOf(marc) + marc.length).match(/^\s*"?([^";\n]*)"?/); return html.includes(marc) && m ? m[1].trim() : ""; };

const q = (v) => (v == null || v === "" ? "null" : "'" + String(v).replace(/'/g, "''") + "'");
const j = (v) => q(JSON.stringify(v ?? null)) + "::jsonb";
const semTags = (s) => String(s || "").replace(/<em>(.*?)<\/em>/g, "*$1*").replace(/<[^>]+>/g, "");

let sql = `-- Gerado por scripts/gerar-seed.mjs em ${new Date().toISOString()}
-- "on conflict do nothing": rodar de novo não apaga o que foi mudado no painel.
begin;
`;
for (const m of MOTOS) {
  const rk = MAIS.indexOf(m.id) + 1 || null;
  sql += `insert into public.motos (id, ativo, nome, marca, categoria, preco, selo, disp, ranking, ordem, curta, descricao, capa, itens, ficha, cores) values (${q(m.id)}, true, ${q(m.nome)}, ${q(m.marca)}, ${q(m.categoria)}, ${m.preco ?? "null"}, ${q(m.tag || "") === "null" ? "''" : q(m.tag)}, ${q(m.disp || "Imediata")}, ${rk ?? "null"}, ${m.ordem ?? 99}, ${q(m.curta) === "null" ? "''" : q(m.curta)}, ${q(m.descricao) === "null" ? "''" : q(m.descricao)}, ${q(m.fotos?.capa)}, ${j(m.itens || [])}, ${j(m.ficha || {})}, ${j((m.cores || []).map((c) => c[0]))}) on conflict (id) do update set cores = excluded.cores where public.motos.cores = '[]'::jsonb;\n`;
}
HERO.forEach((h, i) => {
  sql += `insert into public.banners (ordem, ativo, imagem, imagem_pos, moto, titulo, sub, botao, link) select ${i + 1}, true, ${q(h.fundoImg || "")}, ${q(h.fundoPos || "center center")}, ${q(h.moto)}, ${q(semTags(h.titulo))}, ${q(semTags(h.sub))}, ${q(h.cta)}, ${q(h.link)} where not exists (select 1 from public.banners where ordem = ${i + 1});\n`;
});
for (const u of UNIDADES) {
  sql += `insert into public.unidades (cidade, nome, endereco, telefone) values (${q(u.cidade)}, ${q(u.nome)}, ${q(u.end)}, ${q(u.tel)}) on conflict (cidade) do nothing;\n`;
}
const avisos = {
  link_whatsapp: linkWa, balao_whatsapp: "Ofertas exclusivas!", instagram_seguidores: valor("let IG_SEGUIDORES ="), instagram_posts: valor("let IG_POSTS ="),
  google_nota: valor("let GOOGLE_NOTA ="), google_total: valor("let GOOGLE_TOTAL ="), atualizado_em: new Date().toLocaleDateString("pt-BR"), google_analytics_id: "",
};
for (const [k, v] of Object.entries(avisos)) {
  sql += `insert into public.avisos (chave, valor) values (${q(k)}, ${q(v) === "null" ? "''" : q(v)}) on conflict (chave) do nothing;\n`;
}
TEXTOS.forEach((t, i) => {
  const padrao = t.tipo === "pag" ? padraoPagamento(t, PAGAMENTOS) : t.padrao;
  sql += `insert into public.textos (chave, grupo, rotulo, padrao, valor, ordem) values (${q(t.chave)}, ${q(t.grupo)}, ${q(t.rotulo)}, ${q(padrao) === "null" ? "''" : q(padrao)}, '', ${i + 1}) on conflict (chave) do update set grupo = excluded.grupo, rotulo = excluded.rotulo, padrao = excluded.padrao, ordem = excluded.ordem;\n`;
});
sql += "commit;\n";

writeFileSync(join(RAIZ, "supabase", "seed.sql"), sql);
console.log(`✔ supabase/seed.sql: ${MOTOS.length} motos, ${HERO.length} banners, ${UNIDADES.length} unidades`);
