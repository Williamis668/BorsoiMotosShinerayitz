import "server-only";
import { createClient } from "@supabase/supabase-js";
import { SUPABASE_SERVICE, SUPABASE_URL } from "../env";

/**
 * Cliente com a chave secreta (service_role). Usado SÓ para chamar registrar_lead,
 * que tem os limites anti-spam dentro do banco. Não usar para mais nada.
 */
export function supabaseServico() {
  return createClient(SUPABASE_URL(), SUPABASE_SERVICE(), {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }) },
  });
}
