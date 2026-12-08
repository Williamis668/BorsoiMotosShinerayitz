import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_ANON, SUPABASE_URL } from "../env";

export const TAG_PAINEL = "painel";

/** Leitura pública (chave anon + RLS), com cache de 5 min. O painel limpa o cache ao salvar. */
export function supabasePublico() {
  return createClient(SUPABASE_URL(), SUPABASE_ANON(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (url, init) => fetch(url, { ...init, next: { tags: [TAG_PAINEL], revalidate: 300 } }),
    },
  });
}
