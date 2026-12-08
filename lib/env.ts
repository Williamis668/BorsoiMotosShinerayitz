// Variáveis de ambiente. As NEXT_PUBLIC_ vão para o navegador; as outras ficam só no servidor.
function obrigatoria(nome: string, valor: string | undefined) {
  if (!valor) throw new Error(`Variável de ambiente ${nome} não configurada`);
  return valor;
}

export const SUPABASE_URL = () => obrigatoria("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const SUPABASE_ANON = () => obrigatoria("NEXT_PUBLIC_SUPABASE_ANON_KEY", process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** Chave secreta. Nunca importar em componente "use client". */
export const SUPABASE_SERVICE = () => obrigatoria("SUPABASE_SERVICE_ROLE_KEY", process.env.SUPABASE_SERVICE_ROLE_KEY);
export const LEAD_SALT = () => obrigatoria("LEAD_SALT", process.env.LEAD_SALT);

export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://borsoishineray.com.br";
