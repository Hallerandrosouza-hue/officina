# Guará Six Oficina

Sistema web completo de gestão para oficinas mecânicas (balanceamento, alinhamento, pneus, freios, revisão e serviços gerais), desenvolvido como produto da **Guará Six**.

## Stack
- **Frontend & Backend:** Next.js 15 (App Router), TypeScript, Tailwind CSS 4
- **Banco de dados:** PostgreSQL (Supabase ou Neon) com Prisma ORM
- **Autenticação:** E-mail e senha com `bcryptjs` + sessão JWT assinada em cookie `HttpOnly` (`jose`)
- **Tema:** Escuro com laranja (`#f97316`), identidade Guará Six, responsivo para celular e computador

---

## Como rodar localmente

### 1. Instalar dependências
```bash
npm install
```

### 2. Configurar variáveis de ambiente
Copie `.env.example` para `.env`:
```bash
cp .env.example .env
```
Gere um `AUTH_SECRET` seguro e coloque no `.env`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### 3. Configurar o banco de dados PostgreSQL

**Opção A — Supabase (recomendado para produção):**
1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. Em **Project Settings → Database → Connection string**, copie:
   - **Transaction pooler** (porta `6543`) → cole em `DATABASE_URL` (adicione `?pgbouncer=true&connection_limit=1`).
   - **Session pooler** ou **Direct** (porta `5432`) → cole em `DIRECT_URL`.

**Opção B — Neon:**
1. Crie um projeto em [neon.tech](https://neon.tech).
2. Cole a URL com `-pooler` em `DATABASE_URL` e a URL direta em `DIRECT_URL`.

**Opção C — PostgreSQL local sem Docker (para testar rápido na sua máquina):**
```bash
npm install -D embedded-postgres
npm run db:local
```
Deixe esse terminal aberto. A URL padrão já está no `.env.example` (`postgresql://postgres:postgres@localhost:5433/oficina`).

### 4. Rodar as migrações e o seed de demonstração
```bash
npm run db:migrate
npm run db:seed
```

### 5. Iniciar o sistema
```bash
npm run dev
```
Acesse **http://localhost:3000**.

### Logins de demonstração (após o seed)
| Perfil | E-mail | Senha |
| --- | --- | --- |
| Dono / Admin | `admin@oficina.com` | `123456` |
| Atendente / Recepção | `atendente@oficina.com` | `123456` |
| Mecânico | `mecanico@oficina.com` | `123456` |

---

## Como apagar os dados de exemplo e criar o primeiro Admin real

Antes de entregar o sistema para uma oficina real:

1. **Apague os dados de demonstração:**
   ```bash
   npm run db:limpar-demo -- --confirmar
   ```
   *(Isso apaga clientes, veículos, OS, peças, financeiro, agendamentos, lembretes e os 3 usuários `@oficina.com`, mantendo a tabela de serviços padrão e as configurações.)*

2. **Crie o usuário Admin da oficina:**
   ```bash
   npm run criar-admin -- "Nome do Dono" "dono@suaoficina.com.br" "SuaSenhaForte"
   ```

3. Faça login com esse e-mail e vá em **Configurações** para preencher nome, logo, endereço, horários e criar os demais usuários (Atendentes e Mecânicos).

---

## Como fazer deploy

### Vercel (recomendado — zero configuração extra)
1. Suba o repositório para o GitHub.
2. Importe o projeto na [vercel.com](https://vercel.com).
3. Em **Environment Variables**, configure:
   - `DATABASE_URL`
   - `DIRECT_URL`
   - `AUTH_SECRET`
   - `NEXT_PUBLIC_APP_URL` (ex.: `https://suaoficina.vercel.app`)
4. No **Build Command**, use:
   ```bash
   npx prisma migrate deploy && npm run build
   ```
5. Faça o deploy. Na primeira vez, rode `npm run criar-admin` apontando o `.env` para o banco de produção.

### Cloudflare Pages / Workers (via OpenNext)
1. Instale o adaptador OpenNext para Cloudflare (`@opennextjs/cloudflare`) e configure `wrangler.toml` com `nodejs_compat`.
2. Configure as mesmas variáveis de ambiente (`DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_APP_URL`) no painel do Cloudflare.
3. Rode `npx prisma migrate deploy` antes de publicar o build.

---

## Testes de aceite automatizados

Com o banco rodando e migrado:
```bash
npm run test:aceite
```
Valida automaticamente todos os critérios de aceite: permissões por perfil, agendamento → OS → etapas → entrega com conta a receber, baixa automática de estoque, aprovação via link público e números reais do dashboard.
