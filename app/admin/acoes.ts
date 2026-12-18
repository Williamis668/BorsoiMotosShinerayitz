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

function voltar(aba: string, erro?: string, extra = ""): never {
  revalidateTag(TAG_PAINEL);
  redirect(`/admin?aba=${aba}${extra}&${erro ? "erro=" + encodeURIComponent(erro) : "ok=1"}`);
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

// ---------- BANNERS (com foto) ----------
const BannerForm = z.object({
  id: z.coerce.number().int().positive().optional(),
  ordem: z.coerce.number().int().min(1).max(99),
  ativo: z.preprocess((v) => v === "on", z.boolean()),
  titulo: txt(140), sub: txt(240), botao: txt(30),
  link: z.string().trim().regex(/^(#[a-z0-9-]+|https:\/\/[^\s"'<>]+)$/, "link"),
  imagem_pos: z.string().trim().regex(/^[a-z0-9% ]{1,30}$/).catch("center center"),
  moto: vazioNulo(z.string().regex(/^[a-z0-9-]{2,60}$/)),
});

const TIPOS: Record<string, { ext: string; confere: (b: Uint8Array) => boolean }> = {
  "image/jpeg": { ext: "jpg", confere: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  "image/png": { ext: "png", confere: (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  "image/webp": { ext: "webp", confere: (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP" },
};

/** Sobe a foto do banner para o Storage. Confere tipo pelo conteúdo do arquivo, não só pelo nome. */
async function subirFoto(sb: Awaited<ReturnType<typeof exigirAdmin>>["sb"], arquivo: FormDataEntryValue | null, pasta: "banners" | "instagram" | "motos" = "banners"): Promise<string | null | "erro"> {
  if (!arquivo || typeof arquivo === "string" || arquivo.size === 0) return null;
  const tipo = TIPOS[arquivo.type];
  if (!tipo || arquivo.size > 3 * 1024 * 1024) return "erro";
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  if (!tipo.confere(bytes)) return "erro";
  const nome = `${pasta}/${crypto.randomUUID()}.${tipo.ext}`;
  const { error } = await sb.storage.from("site").upload(nome, bytes, { contentType: arquivo.type, upsert: false, cacheControl: "31536000" });
  if (error) return "erro";
  return sb.storage.from("site").getPublicUrl(nome).data.publicUrl;
}

async function apagarFotoAntiga(sb: Awaited<ReturnType<typeof exigirAdmin>>["sb"], url: string | null) {
  const m = url?.match(/\/storage\/v1\/object\/public\/site\/((?:banners|instagram|motos)\/[a-z0-9-]+\.(?:webp|jpg|png))$/);
  if (m) await sb.storage.from("site").remove([m[1]]);
}

export async function salvarBanner(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = BannerForm.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "foto")));
  if (!r.success || !r.data.id) voltar("banners", "Confira os campos. Link: use #motos, #contato ou um endereço https://");
  const foto = await subirFoto(sb, fd.get("foto"));
  if (foto === "erro") voltar("banners", "Foto inválida. Use JPG, PNG ou WEBP de até 3 MB.");
  const { id, ...dados } = r.data;
  let antiga: string | null = null;
  if (foto) {
    const { data } = await sb.from("banners").select("imagem").eq("id", id!).maybeSingle();
    antiga = data?.imagem ?? null;
  }
  const { error } = await sb.from("banners").update({ ...dados, ...(foto ? { imagem: foto } : {}) }).eq("id", id!);
  if (!error && foto) await apagarFotoAntiga(sb, antiga);
  voltar("banners", error ? "Não foi possível salvar o banner" : undefined);
}

export async function criarBanner(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = BannerForm.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "foto" && k !== "id")));
  if (!r.success) voltar("banners", "Confira os campos do banner novo");
  const foto = await subirFoto(sb, fd.get("foto"));
  if (foto === "erro") voltar("banners", "Foto inválida. Use JPG, PNG ou WEBP de até 3 MB.");
  const { id: _ignora, ...dados } = r.data;
  const { error } = await sb.from("banners").insert({ ...dados, imagem: foto || null });
  voltar("banners", error ? "Não foi possível criar o banner" : undefined);
}

export async function excluirBanner(fd: FormData) {
  const { sb } = await exigirAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) voltar("banners", "Banner inválido");
  const { data } = await sb.from("banners").select("imagem").eq("id", id).maybeSingle();
  const { error } = await sb.from("banners").delete().eq("id", id);
  if (!error) await apagarFotoAntiga(sb, data?.imagem ?? null);
  voltar("banners", error ? "Não foi possível apagar o banner" : undefined);
}

// ---------- FOTOS DAS MOTOS (capa do card + galeria da página da moto) ----------
const IdMoto = z.string().regex(/^[a-z0-9-]{2,60}$/);
const FotoMotoForm = z.object({
  id: z.coerce.number().int().positive().optional(),
  moto: IdMoto,
  ordem: z.coerce.number().int().min(1).max(99),
  ativo: z.preprocess((v) => v === "on", z.boolean()),
  capa: z.preprocess((v) => v === "on", z.boolean()),
  galeria: z.preprocess((v) => v === "on", z.boolean()),
});
const MSG_FOTO = "Foto inválida. Use JPG, PNG ou WEBP de até 3 MB.";

export async function salvarFotoMoto(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = FotoMotoForm.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "foto")));
  if (!r.success || !r.data.id) voltar("fotos", "Confira os campos da foto");
  const { id, moto, ...dados } = r.data;
  const extra = `&moto=${moto}`;
  const foto = await subirFoto(sb, fd.get("foto"), "motos");
  if (foto === "erro") voltar("fotos", MSG_FOTO, extra);
  let antiga: string | null = null;
  if (foto) {
    const { data } = await sb.from("moto_fotos").select("imagem").eq("id", id!).maybeSingle();
    antiga = data?.imagem ?? null;
  }
  if (dados.capa) await sb.from("moto_fotos").update({ capa: false }).eq("moto", moto).neq("id", id!);
  const { error } = await sb.from("moto_fotos").update({ ...dados, ...(foto ? { imagem: foto } : {}) }).eq("id", id!).eq("moto", moto);
  if (!error && foto) await apagarFotoAntiga(sb, antiga);
  voltar("fotos", error ? "Não foi possível salvar a foto" : undefined, extra);
}

export async function criarFotosMoto(fd: FormData) {
  const { sb } = await exigirAdmin();
  const moto = IdMoto.safeParse(fd.get("moto"));
  const ordem = z.coerce.number().int().min(1).max(99).safeParse(fd.get("ordem"));
  if (!moto.success || !ordem.success) voltar("fotos", "Confira os campos");
  const extra = `&moto=${moto.data}`;
  const arquivos = fd.getAll("foto").filter((f) => f instanceof File && f.size > 0).slice(0, 12);
  if (!arquivos.length) voltar("fotos", "Escolha pelo menos uma foto.", extra);
  let n = ordem.data;
  for (const arq of arquivos) {
    const foto = await subirFoto(sb, arq, "motos");
    if (foto === "erro" || !foto) voltar("fotos", MSG_FOTO, extra);
    const { error } = await sb.from("moto_fotos").insert({ moto: moto.data, ordem: Math.min(n++, 99), imagem: foto as string, ativo: true, capa: false, galeria: true });
    if (error) voltar("fotos", "Não foi possível adicionar a foto", extra);
  }
  voltar("fotos", undefined, extra);
}

export async function excluirFotoMoto(fd: FormData) {
  const { sb } = await exigirAdmin();
  const id = Number(fd.get("id"));
  const moto = IdMoto.safeParse(fd.get("moto"));
  if (!Number.isInteger(id) || id <= 0 || !moto.success) voltar("fotos", "Foto inválida");
  const extra = `&moto=${moto.data}`;
  const { data } = await sb.from("moto_fotos").select("imagem").eq("id", id).maybeSingle();
  const { error } = await sb.from("moto_fotos").delete().eq("id", id).eq("moto", moto.data);
  if (!error) await apagarFotoAntiga(sb, data?.imagem ?? null);
  voltar("fotos", error ? "Não foi possível apagar a foto" : undefined, extra);
}

// ---------- CARROSSEL DO INSTAGRAM (fotos e dados de cada perfil) ----------
const PERFIS = ["itz", "acailandia", "grajau", "domeliseu"] as const;
const PostForm = z.object({
  id: z.coerce.number().int().positive().optional(),
  perfil: z.enum(PERFIS),
  ordem: z.coerce.number().int().min(1).max(99),
  ativo: z.preprocess((v) => v === "on", z.boolean()),
  link: vazioNulo(z.string().trim().regex(/^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9_.\/?=&%-]{1,200}$/)),
  legenda: txt(200),
  curtidas: vazioNulo(z.coerce.number().int().min(0).max(99999999)),
});
const MSG_POST = "Confira os campos. O link precisa ser do Instagram (https://www.instagram.com/...).";

export async function salvarPostIg(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = PostForm.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "foto")));
  if (!r.success || !r.data.id) voltar("instagram", MSG_POST);
  const foto = await subirFoto(sb, fd.get("foto"), "instagram");
  if (foto === "erro") voltar("instagram", "Foto inválida. Use JPG, PNG ou WEBP de até 3 MB.");
  const { id, perfil: _p, ...dados } = r.data;
  let antiga: string | null = null;
  if (foto) {
    const { data } = await sb.from("ig_posts").select("imagem").eq("id", id!).maybeSingle();
    antiga = data?.imagem ?? null;
  }
  const { error } = await sb.from("ig_posts").update({ ...dados, ...(foto ? { imagem: foto } : {}) }).eq("id", id!);
  if (!error && foto) await apagarFotoAntiga(sb, antiga);
  voltar("instagram", error ? "Não foi possível salvar a foto" : undefined);
}

export async function criarPostIg(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = PostForm.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "foto" && k !== "id")));
  if (!r.success) voltar("instagram", MSG_POST);
  const foto = await subirFoto(sb, fd.get("foto"), "instagram");
  if (foto === "erro" || !foto) voltar("instagram", "Escolha uma foto JPG, PNG ou WEBP de até 3 MB.");
  const { id: _i, ...dados } = r.data;
  const { error } = await sb.from("ig_posts").insert({ ...dados, imagem: foto as string });
  voltar("instagram", error ? "Não foi possível adicionar a foto" : undefined);
}

export async function excluirPostIg(fd: FormData) {
  const { sb } = await exigirAdmin();
  const id = Number(fd.get("id"));
  if (!Number.isInteger(id) || id <= 0) voltar("instagram", "Foto inválida");
  const { data } = await sb.from("ig_posts").select("imagem").eq("id", id).maybeSingle();
  const { error } = await sb.from("ig_posts").delete().eq("id", id);
  if (!error) await apagarFotoAntiga(sb, data?.imagem ?? null);
  voltar("instagram", error ? "Não foi possível apagar a foto" : undefined);
}

const PerfilForm = z.object({
  perfil: z.enum(PERFIS),
  posts: txt(12), seguidores: txt(12), seguindo: txt(12),
});
export async function salvarPerfilIg(fd: FormData) {
  const { sb } = await exigirAdmin();
  const r = PerfilForm.safeParse(Object.fromEntries([...fd.entries()].filter(([k]) => k !== "foto")));
  if (!r.success) voltar("instagram", "Confira os números do perfil");
  const foto = await subirFoto(sb, fd.get("foto"), "instagram");
  if (foto === "erro") voltar("instagram", "Foto inválida. Use JPG, PNG ou WEBP de até 3 MB.");
  const { perfil, ...dados } = r.data;
  let antiga: string | null = null;
  if (foto) {
    const { data } = await sb.from("ig_perfis").select("avatar").eq("perfil", perfil).maybeSingle();
    antiga = data?.avatar ?? null;
  }
  const { error } = await sb.from("ig_perfis").update({ ...dados, ...(foto ? { avatar: foto } : {}) }).eq("perfil", perfil);
  if (!error && foto) await apagarFotoAntiga(sb, antiga);
  voltar("instagram", error ? "Não foi possível salvar o perfil" : undefined);
}

// ---------- ESTOQUE (por loja e cor) ----------
export async function salvarEstoque(fd: FormData) {
  const { sb } = await exigirAdmin();
  const moto = String(fd.get("moto") || "");
  if (!/^[a-z0-9-]{2,60}$/.test(moto)) voltar("estoque", "Moto inválida");
  const [{ data: m }, { data: lojas }] = await Promise.all([
    sb.from("motos").select("cores").eq("id", moto).maybeSingle(),
    sb.from("unidades").select("cidade"),
  ]);
  const cores = new Set<string>((m?.cores as string[]) || []);
  const cidades = new Set((lojas || []).map((u) => u.cidade as string));
  const linhas: { moto: string; cidade: string; cor: string; quantidade: number }[] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("q|")) continue;
    const [, cidade, cor] = k.split("|");
    const quantidade = Number(String(v).trim() || "0");
    if (!cidades.has(cidade) || !cores.has(cor) || !Number.isInteger(quantidade) || quantidade < 0 || quantidade > 999)
      voltar("estoque", "Quantidade inválida: use números de 0 a 999");
    linhas.push({ moto, cidade, cor, quantidade });
  }
  const { error } = linhas.length ? await sb.from("estoque").upsert(linhas, { onConflict: "moto,cidade,cor" }) : { error: null };
  voltar("estoque", error ? "Não foi possível salvar o estoque" : undefined);
}

// ---------- TEXTOS DO SITE ----------
export async function salvarTextos(fd: FormData) {
  const { sb } = await exigirAdmin();
  const grupo = String(fd.get("grupo") || "");
  const pares: [string, string][] = [];
  for (const [k, v] of fd.entries()) {
    if (!k.startsWith("t|")) continue;
    const chave = k.slice(2);
    if (!/^[a-z0-9_]{2,60}$/.test(chave)) voltar("textos", "Campo inválido");
    pares.push([chave, String(v).replace(/\r/g, "").trim().slice(0, 600)]);
  }
  const resultados = await Promise.all(pares.map(([chave, valor]) => sb.from("textos").update({ valor }).eq("chave", chave)));
  const erro = resultados.find((x) => x.error);
  voltar("textos", erro ? "Não foi possível salvar os textos de " + grupo : undefined);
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
