import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { SUPABASE_ANON, SUPABASE_URL } from "../env";

/** Cliente com o login do admin (cookies). Toda escrita passa pelas regras RLS do banco. */
export async function supabaseSessao() {
  const jar = await cookies();
  return createServerClient(SUPABASE_URL(), SUPABASE_ANON(), {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (lista) => {
        try {
          lista.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          /* chamado de Server Component: o middleware renova os cookies */
        }
      },
    },
  });
}

/** Devolve o usuário se for admin; senão null. Confere no servidor do Supabase (getUser), não só no cookie. */
export async function adminAtual() {
  const sb = await supabaseSessao();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: adm } = await sb.from("admins").select("user_id, nome").eq("user_id", data.user.id).maybeSingle();
  return adm ? { sb, user: data.user, nome: adm.nome as string | null } : null;
}
