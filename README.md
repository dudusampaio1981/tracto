# Tracto

App de hábitos com tema claro/escuro, marcação retroativa, observações e grupos sincronizados.

## Setup local (Mac)

### 1. Pré-requisitos

- **Node.js 18+**: `brew install node` (ou baixe em nodejs.org)
- **Git**: já vem no Mac

Confirma:
```bash
node --version  # >= 18
npm --version
git --version
```

### 2. Instalar dependências

Dentro da pasta do projeto:
```bash
npm install
```

### 3. Configurar Supabase

Veja `SETUP.md` passo a passo. Resumindo:

1. Cria projeto em https://supabase.com
2. Roda o SQL em `supabase-schema.sql` no SQL Editor
3. Copia URL e anon key
4. Copia `.env.example` pra `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
5. Edita `.env.local` com suas credenciais

### 4. Rodar local

```bash
npm run dev
```

Abre http://localhost:5173

### 5. Deploy no Netlify

Veja `SETUP.md` seção "Deploy".

## Estrutura

```
src/
  App.jsx       # Todo o app (single-file por enquanto)
  main.jsx      # Entry point React
public/
  favicon.svg
  apple-touch-icon.png
  icon-192.png
  icon-512.png
  manifest.webmanifest
.env.example    # Template — copie pra .env.local
.env.local      # NUNCA commite (já no .gitignore)
supabase-schema.sql  # Schema do banco
```

## Sem Supabase configurado

O app funciona, mas grupos ficam só no dispositivo. Pra sincronizar entre dispositivos (você + namorada, time, amigos), precisa do Supabase. É grátis pra começar.
