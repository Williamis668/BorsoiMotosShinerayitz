// Pega o site atual (pasta site-original/), liga ele ao back-end novo e calcula os hashes da CSP.
// Roda sozinho no `npm run build` (Vercel) e no `npm run dev`.
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { TEXTOS } from "./textos.mjs";

const RAIZ = new URL("..", import.meta.url).pathname;
const ORIGEM = join(RAIZ, process.env.SITE_ORIGEM || "site-original");
const PUBLIC = join(RAIZ, "public");
const IGNORAR = new Set(["index.html", ".htaccess", "robots.txt", "sitemap.xml", ".DS_Store"]);

if (!existsSync(join(ORIGEM, "index.html"))) {
  console.error(`\n✖ Falta ${ORIGEM}/index.html.\n  Descompacte o zip atual do site (site-borsoi-v06nov.zip) dentro da pasta site-original/.\n`);
  process.exit(1);
}

// 1) Copia imagens, favicon, og-image etc.
mkdirSync(PUBLIC, { recursive: true });
for (const nome of readdirSync(ORIGEM)) {
  if (IGNORAR.has(nome)) continue;
  cpSync(join(ORIGEM, nome), join(PUBLIC, nome), { recursive: true });
}

// 2) Ajusta o HTML
let html = readFileSync(join(ORIGEM, "index.html"), "utf8");
const avisos = [];

function trocarBloco(inicio, fim, novo, obrigatorio = true) {
  const a = html.indexOf(inicio);
  const b = a < 0 ? -1 : html.indexOf(fim, a);
  if (a < 0 || b < 0) {
    if (obrigatorio) throw new Error(`Não achei o trecho "${inicio.slice(0, 50)}" no index.html`);
    avisos.push(`trecho não encontrado: ${inicio.slice(0, 50)}`);
    return;
  }
  html = html.slice(0, a) + novo + html.slice(b);
}
function trocarRegex(re, novo, obrigatorio = false) {
  if (!re.test(html)) {
    if (obrigatorio) throw new Error(`Não achei ${re} no index.html`);
    avisos.push(`não encontrado: ${re}`);
    return;
  }
  html = html.replace(re, novo);
}

// 2a) Painel: lê do Supabase via /api/painel (sai a planilha pública do Google)
trocarBloco(
  "async function carregarPainel(){",
  "\n/* =====================================================================\n   RESULTADOS",
  `async function carregarPainel(){
  try{localStorage.removeItem("painel-borsoi-v2")}catch(e){}
  let cache=null; try{cache=JSON.parse(localStorage.getItem("painel-borsoi-v3")||"null")}catch(e){}
  if(cache&&Array.isArray(cache.motos)){ aplicarPainel(cache); aplicarExtras(cache); buildChrome(); render(); }
  try{
    const r=await fetch("/api/painel",{headers:{accept:"application/json"}});
    if(!r.ok) throw new Error("painel");
    const d=await r.json();
    if(!d||!Array.isArray(d.motos)) throw new Error("formato");
    const novo=JSON.stringify(d);
    try{localStorage.setItem("painel-borsoi-v3",novo)}catch(e){}
    if(cache && JSON.stringify(cache)===novo) return;
    const y=scrollY; aplicarPainel(d); aplicarExtras(d); buildChrome(); render(true); scrollTo(0,y);
  }catch(e){ /* sem acesso ao painel: o site usa os dados que já estão no código */ }
}
`
);
trocarRegex(/const PAINEL_ID = "[^"]*";\n/, "");
trocarBloco("async function lerAba(nome){", "function aplicarPainel(d){", "", false);

// 2b) Formulário: grava o lead no banco (com consentimento) e depois abre o WhatsApp
trocarBloco(
  "function bindContato(){",
  "\n/* ---------- ROTEADOR",
  `function bindContato(){
  const f=$('#ctForm'), t0=Date.now();
  f.onsubmit=async e=>{
    e.preventDefault();
    const v=id=>(($('#'+id)||{}).value||'').trim();
    const btn=f.querySelector('button[type=submit]'); btn.disabled=true; btn.textContent='Enviando...';
    const mod=byId(v('f-modelo'));
    const nomeMod=mod?mod.nome.replace(/&amp;/g,'&'):'';
    const txt=\`Olá! Vim pelo site.\\nNome: \${v('f-nome')}\\nTelefone: \${v('f-tel')}\\nCidade: \${v('f-cidade')}\\nModelo: \${nomeMod}\\nForma de pagamento: \${v('f-pag')}\\n\${v('f-msg')}\`.trim();
    const aba=window.open('about:blank','_blank');
    let salvo=false, limite=false;
    try{
      const r=await fetch('/api/leads',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({nome:v('f-nome'),telefone:v('f-tel'),email:v('f-email'),cidade:v('f-cidade'),modelo:nomeMod,
          pagamento:v('f-pag'),mensagem:v('f-msg'),consentimento:!!($('#f-lgpd')||{}).checked,website:v('f-site'),t:Date.now()-t0})});
      salvo=r.ok; limite=r.status===429;
    }catch(err){}
    let copiou=false; try{ await navigator.clipboard.writeText(txt); copiou=true; }catch(err){}
    if(aba){ try{aba.opener=null}catch(err){} aba.location.href=LINK_WHATSAPP; } else window.open(LINK_WHATSAPP,'_blank','noopener');
    $('#formWrap').innerHTML=\`<div class="ok"><h3 style="font-size:22px;margin-bottom:6px">\${salvo?'Recebemos seus dados':'Falta só um passo'}, \${esc(v('f-nome').split(' ')[0])}!</h3>
      <p style="margin:0 0 10px">\${salvo?'Um consultor Borsoi vai te chamar. Se preferir agilizar, ':limite?'Você já enviou alguns pedidos agora há pouco. ':''}abrimos o WhatsApp da Borsoi em outra aba: escolha a loja e envie a mensagem.\${copiou?' Já copiamos a mensagem com seus dados, é só colar.':''}</p>
      <textarea readonly id="f-copia" style="width:100%;min-height:120px;border:1px solid #9BD9B0;border-radius:6px;padding:10px;font:inherit">\${esc(txt)}</textarea>
      <p style="margin:10px 0 0"><a class="btn btn-wa" href="\${LINK_WHATSAPP}" target="_blank" rel="noopener">Abrir WhatsApp</a></p></div>\`;
  };
}
`
);

// 2c) Campos do formulário: limites, consentimento LGPD e campo-isca anti-robô
trocarRegex(
  /<div class="full"><button class="btn btn-red" type="submit">Enviar pelo WhatsApp<\/button>[\s\S]*?<\/p><\/div>/,
  `<label class="full" style="flex-direction:row;align-items:flex-start;gap:10px;font-weight:400"><input type="checkbox" id="f-lgpd" required style="width:20px;height:20px;margin-top:2px;accent-color:var(--red)"> <span>Autorizo a Borsoi Motos Shineray a guardar meus dados para me retornar com a simulação, conforme a <a href="#privacidade" style="text-decoration:underline">Política de privacidade</a>.</span></label>
          <label aria-hidden="true" style="position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden">Não preencha<input id="f-site" tabindex="-1" autocomplete="off"></label>
          <div class="full"><button class="btn btn-red" type="submit">Enviar e abrir o WhatsApp</button></div>`,
  true
);
const limites = { "f-nome": 'maxlength="80" autocomplete="name"', "f-tel": 'maxlength="20" autocomplete="tel"', "f-email": 'maxlength="120" autocomplete="email"', "f-cidade": 'maxlength="80"' };
for (const [id, extra] of Object.entries(limites)) trocarRegex(new RegExp(`<input id="${id}"`), `<input id="${id}" ${extra}`);
trocarRegex(/<textarea id="f-msg"/, '<textarea id="f-msg" maxlength="1000"');

// 2d) Política de privacidade atualizada (agora o site guarda o lead)
trocarRegex(
  /<p><b>Que dados coletamos\.<\/b>[\s\S]*?<\/p>/,
  `<p><b>Que dados coletamos.</b> Quando você envia o formulário de simulação e marca a autorização, guardamos nome, telefone, e-mail, cidade, modelo de interesse, forma de pagamento e a mensagem. Também guardamos uma versão embaralhada (hash) do endereço de internet, só para barrar envios automáticos. Se você aceitar os cookies de análise, usamos o Google Analytics para medir de forma agregada as páginas visitadas, os modelos vistos e os cliques nos botões, sem identificar você pelo nome.</p>
      <p><b>Por quanto tempo.</b> Os dados do formulário ficam guardados por até 12 meses e depois são apagados automaticamente. Você pode pedir a exclusão antes disso.</p>`,
  true
);
trocarRegex(
  /<p><b>Com quem compartilhamos\.<\/b>[\s\S]*?<\/p>/,
  `<p><b>Com quem compartilhamos.</b> Com os fornecedores que hospedam o site e o banco de dados (Vercel e Supabase), com o Google (Analytics), só se você aceitar, e com o WhatsApp/Meta, quando você escolhe falar com a loja por lá. Só a equipe autorizada da Borsoi acessa os contatos, com login e senha. Não vendemos seus dados.</p>`
);
trocarRegex(/Última atualização: [0-9/]+\./, `Última atualização: ${new Date().toLocaleDateString("pt-BR")}.`);


// 2f) Painel novo: textos, banners com foto e estoque por loja e cor
const EXTRAS = `
/* ===== PAINEL: textos, banners e estoque (gerado por preparar-site.mjs) ===== */
var TEXTOS=null, ESTOQUE=null;
function escT(s){return String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
function T(k,p){return TEXTOS&&TEXTOS[k]?escT(TEXTOS[k]):p}
function aplicarTextosFixos(){const el=document.getElementById("txt-topo"); if(el&&TEXTOS&&TEXTOS.topo_faixa) el.textContent=TEXTOS.topo_faixa;}
function aplicarExtras(d){
  if(Array.isArray(d.textos)){
    TEXTOS={}; d.textos.forEach(r=>{ if(r&&r[0]&&r[1]) TEXTOS[r[0]]=String(r[1]); });
    const pg=ico=>PAGAMENTOS.find(p=>p.ico===ico), t=k=>TEXTOS[k]?escT(TEXTOS[k]):null;
    const set=(ico,campo,k)=>{const p=pg(ico),v=t(k); if(p&&v) p[campo]=v;};
    set("boleto","titulo","pag_fin_titulo"); set("boleto","tag","pag_fin_selo"); set("boleto","texto","pag_fin_texto"); set("boleto","nota","pag_fin_nota");
    set("banco","tag","pag_banco_selo"); set("banco","texto","pag_banco_texto");
    set("cartao","tag","pag_cartao_selo"); set("cartao","texto","pag_cartao_texto");
    set("dinheiro","texto","pag_avista_texto"); set("consorcio","texto","pag_consorcio_texto");
    const f=pg("boleto");
    if(f&&f.oferta){ const e=t("pag_fin_entrada"); if(e) f.oferta[0][0]=e; const pc=t("pag_fin_parcelas"); if(pc) f.oferta[1][0]="<small>Em até</small> "+pc; }
    if(f&&TEXTOS.pag_fin_detalhes) f.detalhes=TEXTOS.pag_fin_detalhes.split(/\\n+/).map(x=>x.trim()).filter(Boolean).slice(0,12).map(escT);
  }
  if(Array.isArray(d.banners)&&d.banners.length&&d.banners[0].length>=8){
    const fotoOk=u=>/^img\\/[a-z0-9\\/_.-]+\\.(webp|jpg|png)$/i.test(u)||/^https:\\/\\/[a-z0-9-]+\\.supabase\\.co\\/storage\\/v1\\/object\\/public\\/site\\/banners\\/[a-z0-9-]+\\.(webp|jpg|png)$/i.test(u);
    const novos=d.banners.map(b=>{
      const [ordem,titulo,sub,botao,link,imagem,pos,moto]=b;
      const mm=byId(moto)||MOTOS.find(x=>x.fotos)||MOTOS[0];
      return {titulo:escT(titulo).replace(/\\*(.+?)\\*/g,"<em>$1</em>"), sub:escT(sub), cta:escT(botao||"Ver ofertas"),
        link:/^(#[a-z0-9-]+|https:\\/\\/[^\\s"'<>]+)$/i.test(link||"")?escT(link):"#motos", moto:mm.id, fundo:true,
        fundoImg:fotoOk(imagem||"")?imagem:"", fundoPos:/^[a-z0-9% ]{1,30}$/i.test(pos||"")?pos:""};
    }).filter(h=>byId(h.moto));
    if(novos.length) HERO.splice(0,HERO.length,...novos);
  }

  if(Array.isArray(d.ig_perfis)||Array.isArray(d.ig_posts)){
    IGX={};
    (d.ig_perfis||[]).forEach(r=>{ const k=r[0]; IGX[k]=IGX[k]||{}; if(igFotoOk(r[1])) IGX[k].avatar=r[1]; IGX[k].posts=r[2]; IGX[k].seguidores=r[3]; IGX[k].seguindo=r[4]; });
    const por={}; (d.ig_posts||[]).forEach(r=>{ if(!igFotoOk(r[1])) return; (por[r[0]]=por[r[0]]||[]).push({img:r[1], link:/^https:\\/\\/(www\\.)?instagram\\.com\\//i.test(r[2]||"")?r[2]:"", legenda:escT(r[3]), curtidas:r[4]===""||r[4]==null?null:parseInt(r[4],10)}); });
    Object.keys(por).forEach(k=>{ IGX[k]=IGX[k]||{}; IGX[k].grade=por[k]; });
  }

  if(Array.isArray(d.moto_fotos)){
    const por={}; d.moto_fotos.forEach(r=>{ if(igFotoOk(r[1])||/^https:\\/\\/[a-z0-9-]+\\.supabase\\.co\\/storage\\/v1\\/object\\/public\\/site\\/motos\\/[a-z0-9-]+\\.(webp|jpg|png)$/i.test(r[1]||"")) (por[r[0]]=por[r[0]]||[]).push({img:r[1],capa:!!r[2],gal:!!r[3]}); });
    TODAS_MOTOS.forEach(m=>{ const l=por[m.id]; if(!l||!l.length||!m.fotos) return;
      const cp=l.find(x=>x.capa)||l[0]; const g=l.filter(x=>x.gal).map(x=>x.img);
      m.fotos.capa=cp.img; m.fotos.galeria=g.length?g:[cp.img]; });
  }
  if(Array.isArray(d.estoque)){
    ESTOQUE={};
    d.estoque.forEach(r=>{ const q=parseInt(r[3],10)||0; (ESTOQUE[r[0]]=ESTOQUE[r[0]]||[]).push({cidade:escT(r[1]),cor:escT(r[2]),q}); });
    MOTOS.forEach(m=>{ const l=ESTOQUE[m.id]; if(!l) return; const tot=l.reduce((a,x)=>a+x.q,0);
      m.disp=tot>0?"Imediata":"Sob encomenda"; if(tot>0&&tot<=2&&!m.tag) m.tag="Últimas unidades"; });
  }
}

var IGX=null; var IGK={"Imperatriz":"itz","Açailândia":"acailandia","Grajaú":"grajau","Dom Eliseu":"domeliseu"};
function igFotoOk(u){return /^img\\/[a-z0-9\\/_.-]+\\.(webp|jpg|png)$/i.test(u||"")||/^https:\\/\\/[a-z0-9-]+\\.supabase\\.co\\/storage\\/v1\\/object\\/public\\/site\\/instagram\\/[a-z0-9-]+\\.(webp|jpg|png)$/i.test(u||"")}
function igPerfis(){
  const base=igPerfisBase(); if(!IGX) return base;
  return base.map(p=>{ const x=IGX[IGK[p.cidade]]; if(!x) return p; const o=Object.assign({},p);
    if(x.avatar) o.avatar=x.avatar; if(x.posts) o.posts=escT(x.posts); if(x.seguidores) o.seguidores=escT(x.seguidores); if(x.seguindo) o.seguindo=escT(x.seguindo);
    if(x.grade) o.grade=x.grade; return o; });
}
function estoqueHTML(m){
  const l=ESTOQUE&&ESTOQUE[m.id]; if(!l) return "";
  const por={}; l.forEach(x=>{ if(x.q>0) (por[x.cidade]=por[x.cidade]||[]).push(x.cor+(x.q<=2?" (últimas)":"")); });
  const c=Object.keys(por);
  if(!c.length) return '<div class="estq">Sem unidades em estoque agora. Peça pelo WhatsApp que a loja encomenda pra você.</div>';
  return '<div class="estq"><b>Pronta entrega em:</b><ul>'+c.map(k=>'<li><b>'+k+'</b>: '+por[k].join(", ")+'</li>').join("")+'</ul></div>';
}
`;
trocarBloco("async function carregarPainel(){", "async function carregarPainel(){", EXTRAS);
trocarRegex(/function igPerfis\(\)\{/, "function igPerfisBase(){", true);
trocarRegex(/function buildChrome\(\)\{/, "function buildChrome(){\n  aplicarTextosFixos();", true);
trocarRegex(/(<p class="muted" style="font-size:12\.5px;margin:6px 0 0">)/, "${estoqueHTML(m)}\n          $1", true);
trocarRegex(/<span>Concessionária autorizada Shineray<\/span>/, '<span id="txt-topo">Concessionária autorizada Shineray</span>', true);
trocarRegex(/<\/head>/, "<style>.estq{margin:12px 0 4px;padding:12px 14px;border-radius:10px;background:#EAF8EF;color:#0f5130;font-size:14px}.estq ul{margin:6px 0 0;padding-left:18px}</style></head>", true);

// textos editáveis: só dentro do script principal
{
  const ini = html.indexOf("const CONFIG");
  if (ini < 0) throw new Error("Não achei o script principal do site");
  let corpo = html.slice(ini);
  for (const t of TEXTOS) {
    if (t.tipo === "tpl") {
      const alvo = ">" + t.padrao + "<";
      if (!corpo.includes(alvo)) { avisos.push(`texto não encontrado: ${t.chave}`); continue; }
      corpo = corpo.split(alvo).join('>${T("' + t.chave + '",' + JSON.stringify(t.padrao) + ')}<');
    } else if (t.tipo === "js") {
      const lit = JSON.stringify(t.padrao), span = "<span>" + t.padrao + "</span>";
      if (!corpo.includes(lit) && !corpo.includes(span)) { avisos.push(`texto não encontrado: ${t.chave}`); continue; }
      corpo = corpo.split(lit).join('T("' + t.chave + '",' + lit + ')');
      corpo = corpo.split(span).join('<span>${T("' + t.chave + '",' + lit + ')}</span>');
    }
  }
  html = html.slice(0, ini) + corpo;
}

// 2e) Páginas por moto para o Google: link canônico das fichas
trocarRegex(/<link rel="canonical" href="https:\/\/borsoishineray\.com\.br\/?">/, '<link rel="canonical" href="https://borsoishineray.com.br/">');

writeFileSync(join(PUBLIC, "site.html"), html);

// 3) Hashes dos scripts inline para a CSP (sem 'unsafe-inline' em script)
const hashes = [];
for (const m of html.matchAll(/<script(\s[^>]*)?>([\s\S]*?)<\/script>/gi)) {
  const attrs = m[1] || "";
  if (/\bsrc\s*=/.test(attrs) || /application\/ld\+json/i.test(attrs)) continue;
  hashes.push("'sha256-" + createHash("sha256").update(m[2], "utf8").digest("base64") + "'");
}
mkdirSync(join(RAIZ, "lib"), { recursive: true });
writeFileSync(join(RAIZ, "lib", "csp-hashes.json"), JSON.stringify(hashes, null, 2) + "\n");

console.log(`✔ public/site.html pronto · ${hashes.length} script(s) com hash na CSP`);
avisos.forEach((a) => console.warn("  aviso:", a));
