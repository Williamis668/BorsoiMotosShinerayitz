"use client";
import { createBrowserClient } from "@supabase/ssr";
import { useState } from "react";

export default function Login() {
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(""); setCarregando(true);
    const f = new FormData(e.currentTarget);
    const sb = createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { error } = await sb.auth.signInWithPassword({ email: String(f.get("email")), password: String(f.get("senha")) });
    setCarregando(false);
    if (error) { setErro("E-mail ou senha incorretos. Muitas tentativas bloqueiam o acesso por alguns minutos."); return; }
    window.location.href = "/admin";
  }

  return (
    <form className="login" onSubmit={entrar}>
      <h1 style={{ fontSize: 22, margin: 0 }}>Painel do site</h1>
      <p style={{ margin: 0, color: "#5E5F66" }}>Borsoi Motos Shineray</p>
      <input name="email" type="email" required autoComplete="username" placeholder="E-mail" />
      <input name="senha" type="password" required autoComplete="current-password" placeholder="Senha" minLength={8} />
      {erro && <div className="msg erro">{erro}</div>}
      <button className="btn btn-red" disabled={carregando}>{carregando ? "Entrando..." : "Entrar"}</button>
    </form>
  );
}
