# Tracto — Setup completo no Mac

Tempo total: **~45 minutos** se nunca fez. **~20 minutos** se já tem prática.

Você vai ter no final:
- App rodando local em `http://localhost:5173`
- Repositório no GitHub
- Site no ar em `https://seu-tracto.netlify.app`
- Supabase sincronizando grupos entre dispositivos
- Deploy automático: cada `git push` atualiza o site

---

## PARTE 1 — Setup local (5 minutos)

### 1.1 Instalar Node.js (se não tiver)

Abre o Terminal (Cmd+Space → "Terminal"):

```bash
node --version
```

Se aparecer `v18.x.x` ou maior, pula pra 1.2. Se der "command not found":

```bash
# Se você usa Homebrew:
brew install node

# Se não usa Homebrew, baixa em: https://nodejs.org (versão LTS)
```

### 1.2 Extrair o projeto

Você vai receber `tracto-final.zip`. Coloca onde quiser (ex: `~/Documents/projetos/`):

```bash
cd ~/Documents
mkdir -p projetos && cd projetos
# Move o zip pra cá e descompacta
unzip ~/Downloads/tracto-final.zip
cd tracto-final
```

### 1.3 Instalar dependências

```bash
npm install
```

Vai demorar ~30 segundos. Se der erro, copia a mensagem e me manda.

### 1.4 Rodar (sem Supabase ainda — vai funcionar mas sem sync)

```bash
npm run dev
```

Abre `http://localhost:5173` no Chrome ou Safari. Você deve ver o splash do Tracto.

Pra parar o servidor: `Ctrl + C` no Terminal.

---

## PARTE 2 — Supabase (15 minutos)

### 2.1 Criar conta e projeto

1. Vai em https://supabase.com
2. **Start your project** → cria conta (login com GitHub é mais rápido)
3. **New project**
   - **Name:** `tracto`
   - **Database password:** clica em "Generate a password" e **salva no seu gerenciador de senhas** (1Password, Apple Keychain, etc). Você não precisa dela pro app, mas perde acesso ao banco se esquecer.
   - **Region:** `South America (São Paulo)` se aparecer, senão `East US (North Virginia)`
   - **Plan:** Free
4. Clica em **Create new project**
5. Espera ~2 minutos provisionar (vai aparecer uma tela de progresso)

### 2.2 Criar a tabela

1. No menu lateral esquerdo: **SQL Editor** (ícone de cilindro)
2. **New query**
3. Abre o arquivo `supabase-schema.sql` do projeto, copia tudo
4. Cola no editor SQL do Supabase
5. Clica em **Run** (ou Cmd+Enter)
6. Você deve ver "Success. No rows returned"

### 2.3 Pegar credenciais

1. Menu lateral → ícone de engrenagem (**Project Settings**)
2. Clica em **API**
3. Copia:
   - **Project URL** (algo tipo `https://abcdefgh.supabase.co`)
   - **anon public** (string longa começando com `eyJ...`)

### 2.4 Configurar localmente

No Terminal, dentro da pasta `tracto-final`:

```bash
cp .env.example .env.local
```

Abre `.env.local` no editor (VS Code, TextEdit, qualquer um):

```bash
# Se tiver VS Code:
code .env.local

# Senão, no Finder, mostra arquivos ocultos com Cmd+Shift+. e abre com TextEdit
```

Substitui pelos valores reais:
```
VITE_SUPABASE_URL=https://abcdefgh.supabase.co
VITE_SUPABASE_KEY=eyJ...sua-chave-completa
```

Salva. **Importante: nunca commite esse arquivo** (já está no `.gitignore`).

### 2.5 Testar

Para o servidor (`Ctrl+C`) e roda de novo:

```bash
npm run dev
```

No app, vai em "Grupos" → você deve ver: **"✓ Grupos sincronizam em tempo real entre dispositivos."**

Se aparecer "Grupos hoje são salvos só neste dispositivo", as variáveis não foram lidas. Confirma:
- Arquivo se chama exatamente `.env.local` (não `.env` ou `.env.local.txt`)
- Você reiniciou o `npm run dev` depois de criar
- As variáveis começam com `VITE_` (sem isso, Vite não expõe pro browser)

---

## PARTE 3 — GitHub (5 minutos)

### 3.1 Criar repositório

1. Vai em https://github.com/new
2. **Repository name:** `tracto`
3. **Public** ou **Private** (tanto faz)
4. **NÃO marque** "Add a README", "Add .gitignore" ou "Choose a license" — deixa vazio
5. **Create repository**

### 3.2 Subir o código

GitHub vai mostrar comandos. Use os de **"…or push an existing repository from the command line"**. No Terminal, dentro de `tracto-final`:

```bash
git init
git add .
git commit -m "primeiro commit"
git branch -M main
git remote add origin https://github.com/SEU-USUARIO/tracto.git
git push -u origin main
```

Substitui `SEU-USUARIO`. Se pedir login:
- **Username:** seu usuário do GitHub
- **Password:** **NÃO use a senha**. Use Personal Access Token. Como gerar:
  1. github.com → clica na sua foto → Settings
  2. Menu lateral, role até embaixo: **Developer settings**
  3. **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**
  4. **Note:** "tracto"
  5. **Expiration:** 90 days
  6. Marca a checkbox **`repo`**
  7. **Generate token**
  8. Copia o token (começa com `ghp_...`) — **só aparece uma vez**, salva no gerenciador de senhas
  9. Cola como senha no terminal

Depois disso, no Mac, o token fica salvo no Keychain e você não precisa digitar de novo.

---

## PARTE 4 — Netlify (5 minutos)

### 4.1 Conectar com GitHub

1. https://app.netlify.com
2. **Add new site** → **Import an existing project**
3. **Deploy with GitHub**
4. Autoriza acesso (primeira vez)
5. Seleciona o repo `tracto`

### 4.2 Configurações de build

Netlify detecta Vite sozinho, mas confirma:
- **Branch to deploy:** `main`
- **Build command:** `npm run build`
- **Publish directory:** `dist`

### 4.3 Variáveis de ambiente

**ANTES de clicar em Deploy**, em **Site configuration → Environment variables**:

Adiciona:
- `VITE_SUPABASE_URL` com o valor do passo 2.3
- `VITE_SUPABASE_KEY` com o valor do passo 2.3

Sem isso, o site sobe mas grupos não sincronizam (cai no fallback localStorage).

### 4.4 Deploy

Clica em **Deploy site**. Em ~1-2 minutos sai uma URL tipo `random-name.netlify.app`.

Renomeia em **Site configuration → Change site name** → `tracto-seunome`.

---

## PARTE 5 — Testar com sua namorada

1. Abre `https://tracto-seunome.netlify.app` no seu iPhone
2. Cria um grupo, anota o código `TRACTO-XXXX`
3. Manda o código (ou o link `.../?group=TRACTO-XXXX`) pra ela
4. Ela abre no iPhone dela, entra no grupo
5. Você marca um hábito → ela vê em ~3 segundos (polling)

Se funcionar: **pronto, app no ar e funcionando entre dispositivos**.

---

## Fluxo de trabalho daqui pra frente

Pra mudar qualquer coisa no app:

```bash
# 1. Edita os arquivos
code src/App.jsx

# 2. Vê a mudança rodando local
npm run dev

# 3. Quando estiver bom, sobe
git add .
git commit -m "descrição da mudança"
git push
```

Em ~1 minuto a Netlify faz redeploy automático.

---

## Problemas comuns

**`npm install` falha com "EACCES"**
```bash
sudo chown -R $(whoami) ~/.npm
npm install
```

**`git push` rejeitado com "Permission denied"**
- Não usou Personal Access Token. Volta pro passo 3.2.

**Site no ar mas tela branca**
- F12 no Chrome → aba Console → copia o erro vermelho
- 90% dos casos: variáveis de ambiente não foram configuradas no Netlify (passo 4.3)

**Grupos não sincronizam mesmo com Supabase configurado**
- Confirma na Network tab (F12 → Network) se aparecem chamadas pra `*.supabase.co`
- Se 401/403: a policy SQL não foi criada (volta pro passo 2.2)
- Se 404: tabela não existe, mesmo motivo

**"Failed to fetch" no console**
- CORS. Improvável, mas se acontecer: Supabase → Authentication → URL Configuration → adiciona seu domínio Netlify

---

## Próximos passos depois de tudo funcionando

Não faça antes de validar com pessoas reais:

- Domínio próprio (Registro.br ou Cloudflare): R$40-50/ano
- Login com Apple/Google (Supabase Auth — 1 hora de trabalho)
- Push notifications (precisa de service worker — 2-3 horas)
- Competição estilo GymRats com vencedor por período (já tem ranking, falta lógica de fim)
- Histórico de grupos antigos (arquivar quando completam)

Mas **antes de qualquer feature nova**, use o app por uma semana você e ela. Você vai descobrir o que falta de verdade e o que era achismo.
