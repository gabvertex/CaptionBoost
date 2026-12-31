# CaptionBoost — Sottotitoli AI per YouTube

Landing page moderna ed estensione Chrome che genera sottotitoli intelligenti su YouTube con AI (tramite xKiro di default; con API Key usa il modello più adatto per il provider scelto).

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Linguaggio**: TypeScript
- **UI**: React 19 + Tailwind CSS 4 + Framer Motion
- **Auth**: Supabase Auth (Credenziali + Google OAuth)
- **Database**: Supabase (PostgreSQL)
- **AI**: xKiro (qwen/qwen3.7-plus:free di default) + API Key cloud (OpenAI, Gemini, Groq, Anthropic, DeepL)
- **Pagamenti**: Stripe
- **Estensione**: Chrome Manifest V3

## Prerequisiti

- Node.js 22+
- Chiave API xKiro (`XKIRO_API_KEY` — creala su https://xkiro.com/dashboard/api/keys)
- Un progetto Supabase attivo: crea le tabelle eseguendo `supabase/schema.sql` nel SQL Editor

## Quick Start

```bash
npm install
npm run dev          # http://localhost:3000
```

Carica estensione:
```
chrome://extensions/
→ Modalità sviluppatore
→ Carica estensione non pacchettizzata
→ Seleziona: extension/
```

## Variabili d'ambiente

Copia `.env` (unico file di configurazione) e completa le variabili.

| Variabile | Descrizione |
|-----------|-------------|
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase (database + auth). Il login Google passa da Supabase Auth: attiva il provider Google nel dashboard e registra `https://<ref>.supabase.co/auth/v1/callback` come redirect URI |
| `SUPABASE_SERVICE_ROLE_KEY` | Accesso del server al database. Segreta: mai con prefisso `NEXT_PUBLIC_` |
| `NEXTAUTH_SECRET` | Chiave JWT per le route custom dell'estensione (`/api/auth/*`) |
| `DEFAULT_AI_PROVIDER` / `DEFAULT_AI_MODEL` | Motore AI predefinito (default `xkiro` / `qwen/qwen3.7-plus:free`). Modelli xKiro: https://xkiro.com/models, sempre nella forma `vendor/modello`; GPT e Claude lì funzionano solo nell'app xKCode |
| `AGENTCLOUD_URL` | Facoltativa: indirizzo di AgentCloud per il collegamento dei due account (default `https://www.agentcloud.agency`) |
| `XKIRO_API_KEY` | Chiave API xKiro (richiesta come motore predefinito) |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` / `GROQ_API_KEY` / `ANTHROPIC_API_KEY` / `DEEPL_API_KEY` | Percorso parallelo con API key: il sistema sceglie il modello più adatto per provider |
| `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` | Pagamenti. Webhook Stripe verso `/api/stripe/webhook` con gli eventi `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`: senza, il piano non si attiva |
| `GMAIL_USER` | Gmail che invia codici di accesso, reset password e notifiche feedback |
| `GMAIL_APP_PASSWORD` | [Password per le app](https://myaccount.google.com/apppasswords) di quel Gmail (non la password dell'account) |
| `RESEND_API_KEY` | Alternativa a Gmail per l'invio, e ricezione delle email inbound |
| `RESEND_EMAIL_FROM` | Mittente (dominio verificato su Resend) |
| `RESEND_ADMIN_EMAIL` | Destinatario notifiche feedback ed email inbound |
| `RESEND_WEBHOOK_SECRET` | Segreto firma del webhook inbound (`/api/email/inbound`) |

### Email in arrivo (Resend Inbound)

1. In Resend verifica un dominio (es. `captionboost.it`) e abilita **Inbound**.
2. In **Webhooks** aggiungi `https://<app>/api/email/inbound` con l'evento `email.received`.
3. Copia il **signing secret** in `RESEND_WEBHOOK_SECRET`.

Le email ricevute vengono salvate in `inbound_emails` e l'admin riceve una notifica
(rispondendo alla notifica si risponde al mittente originale via Reply-To).

## Struttura

```
src/
├── app/                   # Pages + API routes
│   ├── page.tsx           # Landing page (con demo sottotitoli statici)
│   ├── it/                # La stessa pagina sempre in italiano, per i motori di ricerca
│   ├── api/               # API routes (auth, stripe, account, ai, qa, transcript, feedback) e API pubblica in v1/
│   ├── developers/        # Chiave API, webhook e documentazione dell'API
│   ├── workspace/         # Spazio di lavoro Pro: persone, ruoli, marchio, report, registro
│   ├── s/[token]/         # Pagina pubblica di un sottotitolo con il marchio dello spazio
│   ├── auth/              # Route /auth/callback (scambio codice OAuth Supabase)
│   ├── login/             # Login
│   ├── signup/            # Registrazione
│   ├── settings/          # Impostazioni profilo
│   ├── account/           # Sottotitoli salvati
│   ├── pricing/           # Piani abbonamento
│   └── (forgot|reset)-password/
├── components/            # Componenti React
├── contexts/              # LanguageContext (i18n EN/IT)
└── lib/                   # Librerie (db, auth, email, supabase, ai, types)
    ├── supabase.ts        # Client Supabase (DB)
    ├── supabase-browser.ts# Client Supabase Auth (browser)
    ├── supabase-server.ts # Client Supabase Auth (server, su cookie)
    ├── auth.ts            # ensureUserProfile: sincronizza utenti Supabase Auth in tabella users
    ├── get-user.ts        # Ottiene l'utente autenticato (sessione + Bearer per estensione)
    ├── ai-provider.ts     # Motore AI: Google Gemini o altre API key con modello per provider
    ├── languages.ts       # Nomi delle lingue
    ├── demo-subtitles.ts  # Dati demo statici (trascrizioni reali + traduzione IT)
    ├── db.ts              # CRUD con Supabase
    ├── workspace.ts       # Spazi di lavoro, inviti e registro (regole pure in workspace-rules.ts)
    ├── ai-parallel.ts     # Traduzione in due metà per i piani a pagamento
    ├── email.ts           # Invio email
    ├── plans.ts           # Piani prezzo
    └── types.ts           # Tipi condivisi
```

## Comandi

```bash
npm run dev              # Dev server
npm run build            # Build produzione
npm run start            # Avvia produzione
npm run lint             # ESLint
npm run extension:pack   # Crea captionboost-extension.zip per il Chrome Web Store (testi e immagini in store/)
```
