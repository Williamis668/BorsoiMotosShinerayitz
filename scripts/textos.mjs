// Textos do site que podem ser trocados pelo painel.
// tipo "tpl": trecho de HTML dentro do script do site (>texto<)
// tipo "js":  texto passado como string no código do site
// tipo "fixo": texto fixo no topo da página (aplicado pelo id)
// tipo "pag": campo das formas de pagamento (padrão lido do próprio site)
export const TEXTOS = [
  { chave: "topo_faixa", grupo: "Topo e rodapé", rotulo: "Faixa preta do topo", tipo: "fixo", padrao: "Concessionária autorizada Shineray" },

  { chave: "home_eyebrow_motos", grupo: "Página inicial", rotulo: "Chamada acima de 'Sua próxima Shineray'", tipo: "tpl", padrao: "Zero KM" },
  { chave: "home_titulo_motos", grupo: "Página inicial", rotulo: "Título da vitrine de motos", tipo: "tpl", padrao: "Sua próxima Shineray" },
  { chave: "home_eyebrow_pag", grupo: "Página inicial", rotulo: "Chamada acima das formas de pagamento", tipo: "tpl", padrao: "Do jeito que cabe no seu bolso" },
  { chave: "home_titulo_pag", grupo: "Página inicial", rotulo: "Título das formas de pagamento", tipo: "tpl", padrao: "5 formas de comprar sua Shineray" },
  { chave: "home_eyebrow_mv", grupo: "Página inicial", rotulo: "Chamada acima das mais vendidas", tipo: "tpl", padrao: "Ranking da loja" },
  { chave: "home_titulo_mv", grupo: "Página inicial", rotulo: "Título das mais vendidas", tipo: "tpl", padrao: "As mais vendidas" },
  { chave: "home_eyebrow_pv", grupo: "Página inicial", rotulo: "Chamada acima do pós-venda", tipo: "tpl", padrao: "Depois da compra" },
  { chave: "home_titulo_pv", grupo: "Página inicial", rotulo: "Título do pós-venda", tipo: "tpl", padrao: "Pós-venda Borsoi Motos Shineray" },
  { chave: "home_titulo_unidades", grupo: "Página inicial", rotulo: "Título das unidades", tipo: "tpl", padrao: "Nossas unidades" },
  { chave: "home_eyebrow_dep", grupo: "Página inicial", rotulo: "Chamada acima das avaliações", tipo: "tpl", padrao: "Avaliações reais no Google" },
  { chave: "home_titulo_dep", grupo: "Página inicial", rotulo: "Título das avaliações", tipo: "tpl", padrao: "Quem já comprou e recomenda" },
  { chave: "home_eyebrow_ig", grupo: "Página inicial", rotulo: "Chamada do Instagram", tipo: "tpl", padrao: "Siga a Borsoi na sua cidade" },

  { chave: "frase_cartao", grupo: "Preços", rotulo: "Frase abaixo do preço", tipo: "js", padrao: "ou em até 21x no cartão" },
  { chave: "aviso_preco", grupo: "Preços", rotulo: "Aviso abaixo do preço na página da moto", tipo: "tpl", padrao: "Preço de referência. Frete, emplacamento e documentação são informados na loja. Condições sujeitas a alteração sem aviso." },
  { chave: "motos_sub", grupo: "Preços", rotulo: "Frase do topo da página Motos", tipo: "tpl", padrao: "Linha Zero KM Shineray disponível nas unidades Borsoi." },

  { chave: "pag_fin_titulo", grupo: "Financiamento próprio", rotulo: "Nome do financiamento", tipo: "pag", ico: "boleto", campo: "titulo" },
  { chave: "pag_fin_selo", grupo: "Financiamento próprio", rotulo: "Selo", tipo: "pag", ico: "boleto", campo: "tag" },
  { chave: "pag_fin_entrada", grupo: "Financiamento próprio", rotulo: "Entrada (destaque)", tipo: "pag", ico: "boleto", campo: "entrada" },
  { chave: "pag_fin_parcelas", grupo: "Financiamento próprio", rotulo: "Parcelas (destaque, ex.: 24x)", tipo: "pag", ico: "boleto", campo: "parcelas" },
  { chave: "pag_fin_texto", grupo: "Financiamento próprio", rotulo: "Texto do cartão", tipo: "pag", ico: "boleto", campo: "texto", longo: true },
  { chave: "pag_fin_detalhes", grupo: "Financiamento próprio", rotulo: "Lista de condições (uma por linha)", tipo: "pag", ico: "boleto", campo: "detalhes", longo: true },
  { chave: "pag_fin_nota", grupo: "Financiamento próprio", rotulo: "Nota legal (juros, CET)", tipo: "pag", ico: "boleto", campo: "nota", longo: true },

  { chave: "pag_banco_selo", grupo: "Outras formas de pagamento", rotulo: "Financiamento bancário: selo", tipo: "pag", ico: "banco", campo: "tag" },
  { chave: "pag_banco_texto", grupo: "Outras formas de pagamento", rotulo: "Financiamento bancário: texto", tipo: "pag", ico: "banco", campo: "texto", longo: true },
  { chave: "pag_cartao_selo", grupo: "Outras formas de pagamento", rotulo: "Cartão: selo (ex.: Até 21x)", tipo: "pag", ico: "cartao", campo: "tag" },
  { chave: "pag_cartao_texto", grupo: "Outras formas de pagamento", rotulo: "Cartão: texto", tipo: "pag", ico: "cartao", campo: "texto", longo: true },
  { chave: "pag_avista_texto", grupo: "Outras formas de pagamento", rotulo: "À vista: texto", tipo: "pag", ico: "dinheiro", campo: "texto", longo: true },
  { chave: "pag_consorcio_texto", grupo: "Outras formas de pagamento", rotulo: "Consórcio: texto", tipo: "pag", ico: "consorcio", campo: "texto", longo: true },

  { chave: "contato_sub", grupo: "Contato", rotulo: "Frase do topo da página de contato", tipo: "tpl", padrao: "Preencha seus dados e um consultor Borsoi retorna com a simulação." },
  { chave: "contato_wa_titulo", grupo: "Contato", rotulo: "Título da caixa do WhatsApp", tipo: "tpl", padrao: "Prefere resolver pelo WhatsApp?" },
  { chave: "contato_wa_texto", grupo: "Contato", rotulo: "Texto da caixa do WhatsApp", tipo: "tpl", padrao: "Chame um consultor e receba a simulação na hora, com as condições do dia." },
];

/** Valor padrão de um texto de pagamento, lido do array PAGAMENTOS do site. */
export function padraoPagamento(t, PAGAMENTOS) {
  const p = PAGAMENTOS.find((x) => x.ico === t.ico);
  if (!p) return "";
  const limpo = (s) => String(s || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  if (t.campo === "entrada") return limpo(p.oferta?.[0]?.[0]);
  if (t.campo === "parcelas") return limpo(p.oferta?.[1]?.[0]).replace(/^Em até\s*/i, "");
  if (t.campo === "detalhes") return (p.detalhes || []).map(limpo).join("\n");
  return limpo(p[t.campo]);
}
