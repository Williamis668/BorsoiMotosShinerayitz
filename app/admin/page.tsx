import { redirect } from "next/navigation";
import { adminAtual } from "@/lib/supabase/sessao";
import { mudarStatusLead, salvarAviso, salvarBanner, salvarMoto, salvarUnidade } from "./acoes";

const ABAS = [["motos", "Motos e preços"], ["banners", "Banners"], ["unidades", "Unidades"], ["avisos", "Avisos"], ["leads", "Leads"], ["historico", "Histórico"]] as const;
const CATS = ["Ciclomotor", "Scooter", "Street", "Trail", "Custom"];
const STATUS: Record<string, string> = { novo: "Novo", em_atendimento: "Em atendimento", vendido: "Vendido", perdido: "Perdido" };
const AJUDA_AVISO: Record<string, string> = {
  link_whatsapp: "Para onde vão todos os botões de WhatsApp (https://...)",
  balao_whatsapp: "Texto do balão do botão flutuante",
  instagram_seguidores: "Ex.: 14,2 mil", instagram_posts: "Ex.: 521",
  google_nota: "Ex.: 4,9", google_total: "Ex.: 42",
  atualizado_em: "Aparece no rodapé: Preços atualizados em ...",
  google_analytics_id: "ID do GA4, ex.: G-ABC123 (vazio desliga)",
};

export default async function Painel({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const adm = await adminAtual();
  if (!adm) redirect("/admin/login");
  const sp = await searchParams;
  const aba = ABAS.some(([a]) => a === sp.aba) ? sp.aba! : "motos";
  const { sb } = adm;

  return (
    <div className="adm">
      <header>
        <div><b style={{ fontSize: 18 }}>Painel do site</b> · Borsoi Motos Shineray<br /><span style={{ color: "#5E5F66" }}>{adm.nome || adm.user.email}</span></div>
        <div style={{ display: "flex", gap: 8 }}>
          <a className="btn btn-ghost" href="/" target="_blank" rel="noopener">Ver site</a>
          <form action="/admin/sair" method="post"><button className="btn btn-ghost">Sair</button></form>
        </div>
      </header>
      <nav>{ABAS.map(([a, t]) => <a key={a} href={`/admin?aba=${a}`} className={a === aba ? "on" : ""}>{t}</a>)}</nav>
      {sp.ok && <div className="msg">Salvo. O site atualiza em até 1 minuto.</div>}
      {sp.erro && <div className="msg erro">{sp.erro}</div>}

      {aba === "motos" && <Motos sb={sb} />}
      {aba === "banners" && <Banners sb={sb} />}
      {aba === "unidades" && <Unidades sb={sb} />}
      {aba === "avisos" && <Avisos sb={sb} />}
      {aba === "leads" && <Leads sb={sb} />}
      {aba === "historico" && <Historico sb={sb} />}
    </div>
  );
}

type SB = NonNullable<Awaited<ReturnType<typeof adminAtual>>>["sb"];

async function Motos({ sb }: { sb: SB }) {
  const { data } = await sb.from("motos").select("*").order("ordem");
  return (<>
    <h2>Motos e preços</h2>
    <p className="dica">Ranking 1, 2, 3 = mais vendidas. Desmarque "Ativa" para tirar a moto do site sem apagar.</p>
    {(data || []).map((m) => (
      <form key={m.id} action={salvarMoto} className="linha g-moto">
        <input type="hidden" name="id" value={m.id} />
        <label>Modelo<input name="nome" defaultValue={m.nome} maxLength={80} required /></label>
        <label className="ck"><input type="checkbox" name="ativo" defaultChecked={m.ativo} />Ativa</label>
        <label>Categoria<select name="categoria" defaultValue={m.categoria}>{CATS.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>Preço (R$)<input name="preco" inputMode="numeric" defaultValue={m.preco ?? ""} /></label>
        <label>Selo<input name="selo" defaultValue={m.selo} maxLength={40} /></label>
        <label>Disponível<select name="disp" defaultValue={m.disp}><option>Imediata</option><option>Sob encomenda</option></select></label>
        <label>Ranking<input name="ranking" inputMode="numeric" defaultValue={m.ranking ?? ""} /></label>
        <label>Ordem<input name="ordem" inputMode="numeric" defaultValue={m.ordem} /></label>
        <label>Frase curta<input name="curta" defaultValue={m.curta} maxLength={200} /></label>
        <button className="btn btn-red">Salvar</button>
      </form>
    ))}
  </>);
}

async function Banners({ sb }: { sb: SB }) {
  const { data } = await sb.from("banners").select("*").order("ordem");
  return (<>
    <h2>Banners do topo</h2>
    <p className="dica">Use *asteriscos* para a palavra em vermelho. Link: #motos, #contato, #moto-shi-175-efi ou https://...</p>
    {(data || []).map((b) => (
      <form key={b.ordem} action={salvarBanner} className="linha g-banner">
        <input type="hidden" name="ordem" value={b.ordem} />
        <b>#{b.ordem}</b>
        <label>Título<input name="titulo" defaultValue={b.titulo} maxLength={140} /></label>
        <label>Texto<input name="sub" defaultValue={b.sub} maxLength={240} /></label>
        <label>Botão<input name="botao" defaultValue={b.botao} maxLength={30} /></label>
        <label>Link<input name="link" defaultValue={b.link} maxLength={300} /></label>
        <button className="btn btn-red">Salvar</button>
      </form>
    ))}
  </>);
}

async function Unidades({ sb }: { sb: SB }) {
  const { data } = await sb.from("unidades").select("*").order("cidade");
  return (<>
    <h2>Unidades</h2>
    {(data || []).map((u) => (
      <form key={u.cidade} action={salvarUnidade} className="linha g-uni">
        <input type="hidden" name="cidade" value={u.cidade} />
        <b>{u.cidade}</b>
        <label>Nome<input name="nome" defaultValue={u.nome} maxLength={80} /></label>
        <label>Endereço<input name="endereco" defaultValue={u.endereco} maxLength={200} /></label>
        <label>Telefone<input name="telefone" defaultValue={u.telefone} maxLength={30} /></label>
        <button className="btn btn-red">Salvar</button>
      </form>
    ))}
  </>);
}

async function Avisos({ sb }: { sb: SB }) {
  const { data } = await sb.from("avisos").select("*").order("chave");
  return (<>
    <h2>Avisos e números do site</h2>
    {(data || []).map((a) => (
      <form key={a.chave} action={salvarAviso} className="linha g-aviso">
        <input type="hidden" name="chave" value={a.chave} />
        <label>{a.chave}<span style={{ fontSize: 11 }}>{AJUDA_AVISO[a.chave]}</span></label>
        <label>Valor<input name="valor" defaultValue={a.valor} maxLength={300} /></label>
        <button className="btn btn-red">Salvar</button>
      </form>
    ))}
  </>);
}

async function Leads({ sb }: { sb: SB }) {
  const { data } = await sb.from("leads").select("id, criado_em, nome, telefone, cidade, modelo, pagamento, mensagem, status").order("criado_em", { ascending: false }).limit(200);
  return (<>
    <h2>Leads do formulário</h2>
    <p className="dica">Últimos 200. <a href="/admin/leads.csv">Baixar todos em planilha (CSV)</a>. Os leads são apagados sozinhos depois de 12 meses.</p>
    {(data || []).length === 0 && <p>Nenhum lead ainda.</p>}
    {(data || []).map((l) => (
      <form key={l.id} action={mudarStatusLead} className="linha g-lead">
        <input type="hidden" name="id" value={l.id} />
        <span>{new Date(l.criado_em).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })}</span>
        <span><b>{l.nome}</b><br />{l.cidade}</span>
        <a href={`https://wa.me/55${l.telefone.replace(/^55/, "")}`} target="_blank" rel="noopener noreferrer">{l.telefone}</a>
        <span>{l.modelo}<br /><small>{l.pagamento}</small></span>
        <span style={{ whiteSpace: "pre-wrap" }}>{l.mensagem}</span>
        <label>Status<select name="status" defaultValue={l.status}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <button className="btn btn-red">Salvar</button>
      </form>
    ))}
  </>);
}

async function Historico({ sb }: { sb: SB }) {
  const { data } = await sb.from("audit_log").select("quando, usuario, tabela, acao, registro, antes, depois").order("quando", { ascending: false }).limit(100);
  const mudou = (a: Record<string, unknown> | null, d: Record<string, unknown> | null) =>
    Object.keys(d || {}).filter((k) => k !== "atualizado_em" && JSON.stringify(a?.[k]) !== JSON.stringify(d?.[k])).map((k) => `${k}: ${String(a?.[k] ?? "")} → ${String(d?.[k] ?? "")}`).join(" · ");
  return (<>
    <h2>Histórico de alterações</h2>
    <p className="dica">Últimas 100 mudanças feitas no painel, com quem fez.</p>
    <table className="hist"><thead><tr><th>Quando</th><th>Onde</th><th>Item</th><th>O que mudou</th></tr></thead><tbody>
      {(data || []).map((h, i) => (
        <tr key={i}><td>{new Date(h.quando).toLocaleString("pt-BR", { timeZone: "America/Fortaleza" })}</td><td>{h.tabela} ({h.acao})</td><td>{h.registro}</td><td>{mudou(h.antes, h.depois).slice(0, 400)}</td></tr>
      ))}
    </tbody></table>
  </>);
}
