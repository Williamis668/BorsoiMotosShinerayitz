# Site Borsoi Motos Shineray · versão 2 (Next.js + Supabase + Vercel)

Mesmo visual de hoje. O que muda é o que roda por trás.

## O que tem de novo

- **Painel com login** em `/admin` no lugar da planilha pública do Google: motos e preços, banners, unidades, avisos, leads e histórico de quem mudou o quê.
- **Leads salvos no banco**: o formulário grava nome, telefone, modelo e pagamento (com autorização LGPD) e depois abre o WhatsApp. Exporta em CSV para o Excel.
- **Proteção anti-spam**: campo-isca para robô, bloqueio de envio rápido demais e limite dentro do banco (3 por IP em 10 min, 2 por telefone em 1 h, 120 por hora no site todo).
- **Banco trancado (RLS)**: visitante só lê catálogo. Ninguém de fora lê lead. Só quem está na tabela `admins` edita. Testado.
- **Página por moto para o Google**: `/motos/shi-175-efi` etc., com preço no padrão que o Google entende. Sitemap automático.
- **Cabeçalhos de segurança**: CSP com hash/nonce (bloqueia script injetado), HSTS, anti-iframe, sem `X-Powered-By`.
- **LGPD**: IP guardado só embaralhado (hash), leads apagados sozinhos depois de 12 meses, política de privacidade atualizada.
- **Aviso opcional para a loja** a cada lead (webhook para n8n, Make ou a Colmeia).

## Passo a passo (uma vez)

### 1. Supabase
1. Crie um projeto novo, região **South America (São Paulo)**.
2. SQL Editor: cole e rode `supabase/schema.sql`.
3. No computador: coloque o conteúdo do zip atual do site dentro de `site-original/`, rode `npm install` e `npm run seed`. Cole o `supabase/seed.sql` gerado no SQL Editor e rode.
4. Authentication > Sign In / Providers: **desligue "Allow new users to sign up"**.
5. Authentication > Users > Add user: crie seu e-mail com senha forte.
6. SQL Editor, para virar admin:
   ```sql
   insert into public.admins (user_id, nome)
   select id, 'Williamis' from auth.users where email = 'SEU@EMAIL.com';
   ```
7. Database > Extensions: ative `pg_cron` e rode:
   ```sql
   select cron.schedule('apagar-leads', '15 3 * * *', 'select public.apagar_leads_vencidos()');
   ```

### 2. GitHub + Vercel
1. Suba esta pasta para um repositório **privado** no GitHub (com `site-original/` preenchida).
2. Na Vercel: Add New Project > importe o repositório.
3. Environment Variables: as do `.env.example` (a `SUPABASE_SERVICE_ROLE_KEY` só aqui, nunca no código).
4. Deploy.

### 3. Domínio
1. Vercel > Settings > Domains: adicione `borsoishineray.com.br` e `www.borsoishineray.com.br`.
2. HostGator > cPanel > Editor de Zona DNS do domínio: troque o registro **A** de `@` e o **CNAME** de `www` pelos valores que a Vercel mostrar. Não mexa nos registros de e-mail (MX).
3. O WordPress do outro site continua na HostGator, sem mudança.

### 4. Depois que estiver no ar
- Na planilha antiga do Google: Compartilhar > **Restrito**. Ela não é mais usada.
- Ative a verificação em 2 etapas no GitHub, na Vercel e no Supabase.

## Painel de controle (/admin)

- **Estoque:** quantidade de cada moto por loja e cor. O site mostra "Pronta entrega em: Imperatriz (Vermelha), Grajaú (Bege, últimas)", coloca o selo "Últimas unidades" quando sobram 1 ou 2 e marca "Sob encomenda" quando zera.
- **Motos e preços:** preço, selo, ranking das mais vendidas, ordem, ligar e desligar moto.
- **Banners:** criar, apagar, ligar/desligar, mudar a ordem, trocar a foto (JPG, PNG ou WEBP até 3 MB), escolher enquadramento, texto, botão e link.
- **Textos do site:** faixa do topo, títulos das seções da página inicial, frase do cartão, aviso de preço, textos das formas de pagamento, textos da página de contato. Campo vazio = texto original.
- **Unidades, Avisos, Leads e Histórico** como antes.

Se você já tinha rodado o `schema.sql` antigo, rode o novo `schema.sql` e o `seed.sql` de novo. Os banners antigos são recriados com foto; o resto do que foi mudado no painel é mantido.

## Uso no dia a dia
- Preço, selo, mais vendidas: `/admin` > Motos e preços > Salvar. O site atualiza em até 1 minuto.
- Leads: `/admin` > Leads. Clique no telefone para abrir o WhatsApp do cliente.
- Foto nova ou texto longo da ficha: troque em `site-original/` e suba no GitHub; a Vercel publica sozinha.

## Carrossel do Instagram
As tabelas ig_perfis e ig_posts ficam em supabase/migracao-instagram.sql. Para carregar as fotos que já estavam no site, rode supabase/seed-instagram.sql uma vez no SQL Editor. Depois disso, tudo se edita em /admin, aba "Carrossel Instagram".

## Fotos das motos
Tabela moto_fotos em supabase/migracao-moto-fotos.sql; fotos atuais carregadas por supabase/seed-moto-fotos.sql (rodar uma vez). Editar em /admin, aba "Fotos das motos". Para esconder uma moto sem estoque: aba "Motos e preços", desmarcar "Ativa".
