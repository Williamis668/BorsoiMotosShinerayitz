"use server";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { TAG_PAINEL } from "@/lib/supabase/publico";
import { adminAtual } from "@/lib/supabase/sessao";

// Cada ação: confere login de admin no servidor, valida os campos e grava com o login do usuário
// (o banco confere de novo pela RLS). Depois limpa o cache para o site mostrar na hora.

const txt = (max: number) => z.string().trim().max(max).transform((s) => s.replace(/[<>]/g, ""));
const vazioNulo = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (v === "" || v == null ? null : v), s.nullable());

async function exigirAdmin() {
  const adm = await adminAtual();
  if (!adm) redirect("/admin/login");
  return adm;
}

function voltar(aba: string, erro?: string): never {
  revalidateTag(TAG_PAINEL);
  redirect(`/admin?aba=${aba}&${erro ? "erro=" + encodeURIComponent(erro) : "ok=1"}`);
}

const MotoForm = z.object({
  id: z.string().regex(/^[a-z0-9-]{2,60}$/),
  nome: txt(80).pipe(z.string().min(2)),
  categoria: z.enum(["Ciclomotor", "Scooter", "Street", "Trail", "Custom"]),
  preco: vazioNulo(z.coerce.number().int().min(1000).max(500000)),
  selo: txt(40),
  disp: z.enum(["Imediata", "Sob encomenda"]),
  ranking: vazioNulo(z.coerce.number().int().min(1).max(10)),
  ordem: z.coerce.number().int().min(0).max(999),
  curta: txt(200),
  ativo: z.preprocess((v) => v === "on", z.boolean()),
});

export async function salvarMoto(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = MotoForm.safeParse(Object.fromEntries(fd));
  if (!r.success) voltar("motos", "Confira os campos: " + r.error.issues.map((i) => i.path[0]).join(", "));
  const { id, ...resto } = r.data;
  const { error } = await sb.from("motos").update(resto).eq("id", id);
  voltar("motos", error ? "Não foi possível salvar a moto" : undefined);
}

const BannerForm = z.object({
  ordem: z.coerce.number().int().min(1).max(10),
  titulo: txt(140), sub: txt(240), botao: txt(30),
  link: z.string().trim().regex(/^(#[a-z0-9-]+|https:\/\/[^\s"'<>]+)$/, "link"),
});
export async function salvarBanner(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = BannerForm.safeParse(Object.fromEntries(fd));
  if (!r.success) voltar("banners", "Link inválido: use #motos, #contato ou um endereço https://");
  const { ordem, ...resto } = r.data;
  const { error } = await sb.from("banners").update(resto).eq("ordem", ordem);
  voltar("banners", error ? "Não foi possível salvar o banner" : undefined);
}

const UnidadeForm = z.object({ cidade: txt(60), nome: txt(80).pipe(z.string().min(2)), endereco: txt(200), telefone: txt(30) });
export async function salvarUnidade(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = UnidadeForm.safeParse(Object.fromEntries(fd));
  if (!r.success) voltar("unidades", "Confira os campos da unidade");
  const { cidade, ...resto } = r.data;
  const { error } = await sb.from("unidades").update(resto).eq("cidade", cidade);
  voltar("unidades", error ? "Não foi possível salvar a unidade" : undefined);
}

const regrasAviso: Record<string, RegExp> = {
  link_whatsapp: /^https:\/\/[^\s"'<>]+$/,
  google_analytics_id: /^(G-[A-Z0-9]+)?$/i,
  google_nota: /^([0-5],[0-9])?$/,
  google_total: /^[0-9]{0,6}$/,
};
export async function salvarAviso(fd: FormData) {
  const { sb } = await exigirAdmin();
  const chave = String(fd.get("chave") || "");
  const valor = String(fd.get("valor") || "").trim().replace(/[<>]/g, "").slice(0, 300);
  if (regrasAviso[chave] && !regrasAviso[chave].test(valor)) voltar("avisos", `Valor inválido para ${chave}`);
  const { error } = await sb.from("avisos").update({ valor }).eq("chave", chave);
  voltar("avisos", error ? "Não foi possível salvar o aviso" : undefined);
}

export async function mudarStatusLead(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = z.object({ id: z.string().uuid(), status: z.enum(["novo", "em_atendimento", "vendido", "perdido"]) }).safeParse(Object.fromEntries(fd));
  if (!r.success) voltar("leads", "Status inválido");
  const { error } = await sb.from("leads").update({ status: r.data.status }).eq("id", r.data.id);
  redirect(`/admin?aba=leads&${error ? "erro=Falha ao salvar" : "ok=1"}`);
}
