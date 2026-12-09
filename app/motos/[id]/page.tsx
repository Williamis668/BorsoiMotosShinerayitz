import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabasePublico } from "@/lib/supabase/publico";
import { SITE_URL } from "@/lib/env";

// Página por moto, feita para o Google achar cada modelo (o site principal usa #moto-..., que o Google não indexa).
export const dynamic = "force-dynamic";

type Moto = {
  id: string; nome: string; marca: string; categoria: string; preco: number | null; curta: string;
  descricao: string; capa: string | null; itens: string[]; ficha: Record<string, string>; disp: string;
};

async function buscar(id: string): Promise<Moto | null> {
  if (!/^[a-z0-9-]{2,60}$/.test(id)) return null;
  const { data } = await supabasePublico()
    .from("motos").select("id, nome, marca, categoria, preco, curta, descricao, capa, itens, ficha, disp")
    .eq("id", id).eq("ativo", true).maybeSingle();
  return (data as Moto) || null;
}

async function linkWhatsapp() {
  const { data } = await supabasePublico().from("avisos").select("valor").eq("chave", "link_whatsapp").maybeSingle();
  return data?.valor?.startsWith("https://") ? data.valor : "/";
}

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const m = await buscar((await params).id);
  if (!m) return { title: "Moto não encontrada", robots: { index: false } };
  const desc = `${m.curta} ${m.preco ? `A partir de ${brl(m.preco)}.` : ""} À vista, no cartão, financiamento ou consórcio em Imperatriz, Açailândia, Grajaú e Dom Eliseu.`.trim();
  return {
    title: `${m.nome} 0km`,
    description: desc,
    alternates: { canonical: `/motos/${m.id}` },
    openGraph: { title: `${m.nome} · Borsoi Motos Shineray`, description: desc, url: `/motos/${m.id}`, images: m.capa ? [`/${m.capa}`] : ["/og-borsoi.jpg"], locale: "pt_BR", type: "website" },
  };
}

export default async function PaginaMoto({ params }: { params: Promise<{ id: string }> }) {
  const m = await buscar((await params).id);
  if (!m) notFound();
  const wa = await linkWhatsapp();

  const ld = {
    "@context": "https://schema.org", "@type": "Product", name: m.nome, brand: { "@type": "Brand", name: m.marca },
    category: m.categoria, description: m.descricao || m.curta, image: m.capa ? `${SITE_URL}/${m.capa}` : undefined,
    offers: m.preco ? { "@type": "Offer", priceCurrency: "BRL", price: m.preco, availability: "https://schema.org/InStock", url: `${SITE_URL}/motos/${m.id}`, seller: { "@type": "MotorcycleDealer", name: "Borsoi Motos Shineray" } } : undefined,
  };

  return (
    <>
      <div className="topo"><div className="wrap"><a href="/">← Borsoi Motos Shineray</a></div></div>
      <main className="wrap">
        <article className="moto">
          <div>{m.capa && <img src={`/${m.capa}`} alt={m.nome} width={1280} height={960} />}</div>
          <div>
            <div className="eyebrow">{m.categoria} · {m.disp}</div>
            <h1>{m.nome}</h1>
            <p>{m.curta}</p>
            {m.preco ? <div className="preco">A partir de <b>{brl(m.preco)}</b>ou em até 21x no cartão</div> : <div className="preco"><b>Consulte</b></div>}
            <p className="preco" style={{ fontSize: 12 }}>Preço de referência. Frete, emplacamento e documentação são informados na loja.</p>
            <div className="acoes">
              <a className="btn btn-wa" href={wa} target="_blank" rel="noopener">Simular no WhatsApp</a>
              <a className="btn btn-ghost" href={`/#moto-${m.id}`}>Ver todas as fotos</a>
            </div>
            {m.descricao && <p>{m.descricao}</p>}
            {m.itens?.length > 0 && (<><h2 style={{ fontSize: 18 }}>Itens de série</h2><ul>{m.itens.map((i) => <li key={i}>{i}</li>)}</ul></>)}
          </div>
        </article>
        {m.ficha && Object.keys(m.ficha).length > 0 && (
          <section>
            <h2 style={{ fontSize: 20 }}>Ficha técnica</h2>
            <table className="ficha"><tbody>{Object.entries(m.ficha).map(([k, v]) => <tr key={k}><td>{k}</td><td>{v}</td></tr>)}</tbody></table>
          </section>
        )}
      </main>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
    </>
  );
}
