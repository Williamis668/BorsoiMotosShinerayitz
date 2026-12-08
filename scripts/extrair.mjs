// Lê arrays/valores do <script> do index.html do site sem executar o site inteiro.
import vm from "node:vm";

/** Devolve o texto do literal ([...] ou {...}) que começa logo após `marcador`. */
export function literalApos(html, marcador) {
  const ini = html.indexOf(marcador);
  if (ini < 0) throw new Error(`Não achei "${marcador}" no index.html`);
  let i = html.indexOf("[", ini + marcador.length - 1);
  const j = html.indexOf("{", ini + marcador.length - 1);
  if (i < 0 || (j >= 0 && j < i)) i = j;
  const abre = html[i], fecha = abre === "[" ? "]" : "}";
  let nivel = 0, aspas = null;
  for (let k = i; k < html.length; k++) {
    const c = html[k];
    if (aspas) {
      if (c === "\\") { k++; continue; }
      if (c === aspas) aspas = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { aspas = c; continue; }
    if (c === "/" && html[k + 1] === "*") { k = html.indexOf("*/", k + 2) + 1; continue; }
    if (c === "/" && html[k + 1] === "/") { k = html.indexOf("\n", k); continue; }
    if (c === "[" || c === "{") nivel++;
    if (c === "]" || c === "}") { nivel--; if (nivel === 0 && c === fecha) return html.slice(i, k + 1); }
  }
  throw new Error(`Literal sem fechamento após "${marcador}"`);
}

export function avaliar(html, marcador) {
  return vm.runInNewContext("(" + literalApos(html, marcador) + ")", Object.create(null), { timeout: 1000 });
}

export function stringApos(html, marcador) {
  const m = html.slice(html.indexOf(marcador)).match(/"([^"]*)"/);
  if (!m) throw new Error(`Não achei texto após "${marcador}"`);
  return m[1];
}
