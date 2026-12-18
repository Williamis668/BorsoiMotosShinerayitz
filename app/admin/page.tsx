import { redirect } from "next/navigation";
import { adminAtual } from "@/lib/supabase/sessao";
import { criarBanner, criarFotosMoto, excluirFotoMoto, salvarFotoMoto, criarPostIg, excluirBanner, excluirPostIg, mudarStatusLead, salvarPerfilIg, salvarPostIg, salvarAviso, salvarBanner, salvarEstoque, salvarMoto, salvarTextos, salvarUnidade } from "./acoes";

const ABAS = [["estoque", "Estoque"], ["motos", "Motos e preços"], ["fotos", "Fotos das motos"], ["banners", "Banners"], ["instagram", "Carrossel Instagram"], ["textos", "Textos do site"], ["unidades", "Unidades"], ["avisos", "Avisos"], ["leads", "Leads"], ["historico", "Histórico"]] as const;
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
  const aba = ABAS.some(([a]) => a === sp.aba) ? sp.aba! : "estoque";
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

      {aba === "estoque" && <Estoque sb={sb} />}
      {aba === "textos" && <Textos sb={sb} />}
      {aba === "motos" && <Motos sb={sb} />}
      {aba === "fotos" && <FotosMotos sb={sb} moto={sp.moto} />}
      {aba === "banners" && <Banners sb={sb} />}
      {aba === "instagram" && <Instagram sb={sb} />}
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
    <p className="dica">Moto sem estoque? Desmarque "Ativa" e clique em Salvar: ela some do site, mas continua aqui com tudo guardado. Para voltar, marque "Ativa" de novo. Ranking 1, 2, 3 = mais vendidas. Para trocar ou adicionar fotos, clique em "Fotos" ao lado da moto, ou na aba "Fotos das motos" no topo.</p>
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
        <div style={{ display: "grid", gap: 6 }}>
          <button className="btn btn-red">Salvar</button>
          <a className="btn btn-ghost" href={`/admin?aba=fotos&moto=${m.id}`} style={{ textAlign: "center" }}>Fotos</a>
        </div>
      </form>
    ))}
  </>);
}

async function Banners({ sb }: { sb: SB }) {
  const [{ data }, { data: motos }] = await Promise.all([
    sb.from("banners").select("*").order("ordem").order("id"),
    sb.from("motos").select("id, nome").order("ordem"),
  ]);
  const OpcoesMoto = () => (<><option value="">(nenhuma)</option>{(motos || []).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}</>);
  const foto = (u: string | null) => (u ? (u.startsWith("img/") ? "/" + u : u) : "");
  const Campos = ({ b }: { b?: Record<string, any> }) => (<>
    <label>Ordem<input name="ordem" inputMode="numeric" defaultValue={b?.ordem ?? 1} /></label>
    <label className="ck"><input type="checkbox" name="ativo" defaultChecked={b ? b.ativo : true} />No ar</label>
    <label>Título (*palavra* fica vermelha)<input name="titulo" defaultValue={b?.titulo} maxLength={140} /></label>
    <label>Frase<input name="sub" defaultValue={b?.sub} maxLength={240} /></label>
    <label>Texto do botão<input name="botao" defaultValue={b?.botao ?? "Ver ofertas"} maxLength={30} /></label>
    <label>Link do botão<input name="link" defaultValue={b?.link ?? "#motos"} maxLength={300} /></label>
    <label>Moto do banner<select name="moto" defaultValue={b?.moto ?? ""}><OpcoesMoto /></select></label>
    <label>Enquadramento<select name="imagem_pos" defaultValue={b?.imagem_pos ?? "center center"}>
      {["center center", "center top", "center 30%", "center bottom", "left center", "right center", "85% 0%"].map((p) => <option key={p}>{p}</option>)}
    </select></label>
    <label>{b ? "Trocar foto" : "Foto"} (JPG, PNG ou WEBP, até 3 MB)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" /></label>
  </>);
  return (<>
    <h2>Banners do topo</h2>
    <p className="dica">Foto ideal: 1920 x 1080, deitada. Sem foto, o banner usa a foto da moto escolhida. Desmarque "No ar" para esconder sem apagar.</p>
    {(data || []).map((b) => (
      <div key={b.id} className="linha g-banner2">
        <div className="prev" style={{ backgroundImage: foto(b.imagem) ? `url('${foto(b.imagem)}')` : undefined, backgroundPosition: b.imagem_pos }}>{!b.imagem && <span>sem foto</span>}</div>
        <form action={salvarBanner} className="campos">
          <input type="hidden" name="id" value={b.id} />
          <Campos b={b} />
          <button className="btn btn-red">Salvar</button>
        </form>
        <form action={excluirBanner}><input type="hidden" name="id" value={b.id} /><button className="btn btn-ghost">Apagar</button></form>
      </div>
    ))}
    <h2>Criar banner novo</h2>
    <form action={criarBanner} className="linha g-banner2"><div className="campos"><Campos /><button className="btn btn-red">Criar banner</button></div></form>
  </>);
}

const PERFIS_IG = [["itz", "Imperatriz"], ["acailandia", "Açailândia"], ["grajau", "Grajaú"], ["domeliseu", "Dom Eliseu"]] as const;

async function Instagram({ sb }: { sb: SB }) {
  const [{ data: posts }, { data: perfis }] = await Promise.all([
    sb.from("ig_posts").select("*").order("perfil").order("ordem").order("id"),
    sb.from("ig_perfis").select("*"),
  ]);
  const foto = (u: string | null) => (u ? (u.startsWith("img/") ? "/" + u : u) : "");
  const Campos = ({ g, perfil }: { g?: Record<string, any>; perfil: string }) => (<>
    <input type="hidden" name="perfil" value={perfil} />
    <label>Ordem<input name="ordem" inputMode="numeric" defaultValue={g?.ordem ?? 1} /></label>
    <label className="ck"><input type="checkbox" name="ativo" defaultChecked={g ? g.ativo : true} />No ar</label>
    <label>Link da publicação (opcional)<input name="link" defaultValue={g?.link ?? ""} maxLength={220} placeholder="https://www.instagram.com/reel/..." /></label>
    <label>Legenda (opcional)<input name="legenda" defaultValue={g?.legenda ?? ""} maxLength={200} /></label>
    <label>Curtidas (opcional)<input name="curtidas" inputMode="numeric" defaultValue={g?.curtidas ?? ""} /></label>
    <label>{g ? "Trocar foto" : "Foto"} (JPG, PNG ou WEBP, até 3 MB)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" required={!g} /></label>
  </>);
  return (<>
    <h2>Carrossel do Instagram</h2>
    <p className="dica">Fotos da grade de cada cidade, na seção "Siga a Borsoi na sua cidade". Foto ideal: quadrada, 1080 x 1080. A ordem 1 aparece primeiro. Sem link, a foto abre o perfil da cidade. Desmarque "No ar" para esconder sem apagar.</p>
    {PERFIS_IG.map(([chave, nome]) => {
      const pf = perfis?.find((x) => x.perfil === chave);
      const lista = (posts || []).filter((x) => x.perfil === chave);
      return (
        <section key={chave} style={{ marginBottom: 28 }}>
          <h2>{nome}</h2>
          <form action={salvarPerfilIg} className="linha g-banner2">
            <div className="prev" style={{ backgroundImage: foto(pf?.avatar) ? `url('${foto(pf?.avatar)}')` : undefined }}>{!pf?.avatar && <span>sem foto</span>}</div>
            <div className="campos">
              <input type="hidden" name="perfil" value={chave} />
              <label>Posts<input name="posts" defaultValue={pf?.posts ?? ""} maxLength={12} /></label>
              <label>Seguidores<input name="seguidores" defaultValue={pf?.seguidores ?? ""} maxLength={12} /></label>
              <label>Seguindo<input name="seguindo" defaultValue={pf?.seguindo ?? ""} maxLength={12} /></label>
              <label>Trocar foto do perfil (JPG, PNG ou WEBP, até 3 MB)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" /></label>
              <button className="btn btn-red">Salvar perfil</button>
            </div>
          </form>
          {lista.map((g) => (
            <div key={g.id} className="linha g-banner2">
              <div className="prev" style={{ backgroundImage: `url('${foto(g.imagem)}')` }} />
              <form action={salvarPostIg} className="campos">
                <input type="hidden" name="id" value={g.id} />
                <Campos g={g} perfil={chave} />
                <button className="btn btn-red">Salvar</button>
              </form>
              <form action={excluirPostIg}><input type="hidden" name="id" value={g.id} /><button className="btn btn-ghost">Apagar</button></form>
            </div>
          ))}
          <h3 style={{ margin: "14px 0 6px" }}>Adicionar foto em {nome}</h3>
          <form action={criarPostIg} className="linha g-banner2"><div className="campos"><Campos perfil={chave} /><button className="btn btn-red">Adicionar</button></div></form>
        </section>
      );
    })}
  </>);
}

async function FotosMotos({ sb, moto }: { sb: SB; moto?: string }) {
  const { data: motos } = await sb.from("motos").select("id, nome, ativo").order("ordem");
  const atual = (motos || []).find((m) => m.id === moto) ?? (motos || [])[0];
  const { data: fotos } = atual ? await sb.from("moto_fotos").select("*").eq("moto", atual.id).order("ordem").order("id") : { data: [] };
  const url = (u: string | null) => (u ? (u.startsWith("img/") ? "/" + u : u) : "");
  return (<>
    <h2>Fotos das motos</h2>
    <p className="dica">Escolha a moto. A foto marcada como "Capa" aparece no card da lista. As marcadas em "Galeria" aparecem na página da moto, na ordem do número. Foto ideal: 1600 x 1200, JPG, PNG ou WEBP, até 3 MB. Desmarque "No ar" para esconder uma foto sem apagar.</p>
    <nav style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 14 }}>
      {(motos || []).map((m) => <a key={m.id} href={`/admin?aba=fotos&moto=${m.id}`} className={m.id === atual?.id ? "on" : ""} style={{ opacity: m.ativo ? 1 : 0.55 }}>{m.nome}{m.ativo ? "" : " (oculta)"}</a>)}
    </nav>
    {atual && (<>
      <h3 style={{ margin: "0 0 8px" }}>{atual.nome}</h3>
      {(fotos || []).map((f) => (
        <div key={f.id} className="linha g-banner2">
          <div className="prev" style={{ backgroundImage: `url('${url(f.imagem)}')` }} />
          <form action={salvarFotoMoto} className="campos">
            <input type="hidden" name="id" value={f.id} />
            <input type="hidden" name="moto" value={atual.id} />
            <label>Ordem<input name="ordem" inputMode="numeric" defaultValue={f.ordem} /></label>
            <label className="ck"><input type="checkbox" name="ativo" defaultChecked={f.ativo} />No ar</label>
            <label className="ck"><input type="checkbox" name="capa" defaultChecked={f.capa} />Capa do card</label>
            <label className="ck"><input type="checkbox" name="galeria" defaultChecked={f.galeria} />Na galeria</label>
            <label>Trocar foto (JPG, PNG ou WEBP, até 3 MB)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" /></label>
            <button className="btn btn-red">Salvar</button>
          </form>
          <form action={excluirFotoMoto}><input type="hidden" name="id" value={f.id} /><input type="hidden" name="moto" value={atual.id} /><button className="btn btn-ghost">Apagar</button></form>
        </div>
      ))}
      <h3 style={{ margin: "14px 0 6px" }}>Adicionar fotos em {atual.nome}</h3>
      <form action={criarFotosMoto} className="linha g-banner2"><div className="campos">
        <input type="hidden" name="moto" value={atual.id} />
        <label>Ordem da primeira<input name="ordem" inputMode="numeric" defaultValue={(fotos?.length ?? 0) + 1} /></label>
        <label>Fotos (até 12 de uma vez)<input type="file" name="foto" accept="image/jpeg,image/png,image/webp" multiple required /></label>
        <button className="btn btn-red">Adicionar</button>
      </div></form>
    </>)}
  </>);
}

async function Estoque({ sb }: { sb: SB }) {
  const [{ data: motos }, { data: lojas }, { data: estq }] = await Promise.all([
    sb.from("motos").select("id, nome, cores, ativo").order("ordem"),
    sb.from("unidades").select("cidade").order("cidade"),
    sb.from("estoque").select("moto, cidade, cor, quantidade"),
  ]);
  const q = (m: string, c: string, cor: string) => estq?.find((e) => e.moto === m && e.cidade === c && e.cor === cor)?.quantidade ?? 0;
  const cidades = (lojas || []).map((l) => l.cidade as string);
  return (<>
    <h2>Estoque por loja e cor</h2>
    <p className="dica">Com estoque, a moto aparece como pronta entrega e a página dela mostra em quais lojas e cores tem. Com 1 ou 2 no total, ganha o selo "Últimas unidades". Com tudo zerado, aparece como sob encomenda.</p>
    {(motos || []).map((m) => {
      const cores = (m.cores as string[]) || [];
      const total = cores.reduce((a, cor) => a + cidades.reduce((b, c) => b + q(m.id, c, cor), 0), 0);
      return (
        <form key={m.id} action={salvarEstoque} className="linha estq-form">
          <input type="hidden" name="moto" value={m.id} />
          <div className="estq-topo"><b>{m.nome}</b>{!m.ativo && <span className="tag-off">fora do site</span>}<span className={total ? "tot" : "tot zero"}>{total ? `${total} em estoque` : "sob encomenda"}</span></div>
          {cores.length === 0 ? <p className="dica">Essa moto não tem cores cadastradas.</p> : (
            <div className="tabela-rolagem"><table className="estq-tab"><thead><tr><th>Cor</th>{cidades.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{cores.map((cor) => (<tr key={cor}><td>{cor}</td>{cidades.map((c) => (
                <td key={c}><input name={`q|${c}|${cor}`} type="number" min={0} max={999} defaultValue={q(m.id, c, cor)} /></td>))}</tr>))}</tbody></table></div>
          )}
          <button className="btn btn-red">Salvar estoque</button>
        </form>
      );
    })}
  </>);
}

async function Textos({ sb }: { sb: SB }) {
  const { data } = await sb.from("textos").select("*").order("ordem");
  const grupos = new Map<string, any[]>();
  (data || []).forEach((t) => grupos.set(t.grupo, [...(grupos.get(t.grupo) || []), t]));
  return (<>
    <h2>Textos do site</h2>
    <p className="dica">Campo vazio = o site usa o texto original (aparece clarinho dentro do campo). Para voltar ao original, apague o que escreveu e salve.</p>
    {[...grupos.entries()].map(([grupo, itens]) => (
      <form key={grupo} action={salvarTextos} className="linha textos-form">
        <input type="hidden" name="grupo" value={grupo} />
        <h3>{grupo}</h3>
        {itens.map((t) => {
          const longo = (t.padrao || "").length > 70 || t.chave.endsWith("detalhes");
          return (<label key={t.chave}>{t.rotulo}
            {longo ? <textarea name={`t|${t.chave}`} defaultValue={t.valor} placeholder={t.padrao} maxLength={600} rows={t.chave.endsWith("detalhes") ? 5 : 3} />
                   : <input name={`t|${t.chave}`} defaultValue={t.valor} placeholder={t.padrao} maxLength={600} />}
          </label>);
        })}
        <button className="btn btn-red">Salvar {grupo.toLowerCase()}</button>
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
