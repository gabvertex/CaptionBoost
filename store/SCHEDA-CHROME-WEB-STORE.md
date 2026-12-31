# CaptionBoost sul Chrome Web Store

Testi da copiare nella dashboard: https://chrome.google.com/webstore/devconsole

## Prima di inviare

1. **Pubblica la pagina privacy aggiornata** (sezione "Chrome Extension"): lo store confronta quello che dichiari con quella pagina.
2. **Registrati come sviluppatore** (quota unica, da pagare tu). L'email dello sviluppatore non si può più cambiare: meglio una dedicata a CaptionBoost.
3. **Dichiara se sei un "trader"** (regola UE). CaptionBoost vende abbonamenti: chi vende per attività professionale di solito lo è, e in quel caso nome legale e contatti verificati diventano visibili nello store. È una dichiarazione tua: se hai dubbi, chiedi a un commercialista.
4. **Controlla che l'accesso Google sia aperto a tutti**: su https://console.cloud.google.com/auth/audience, nel progetto Google di CaptionBoost (numero 1006753678944), lo stato deve essere "In production". Se è "Testing", chi controlla l'estensione potrebbe non riuscire ad accedere.
5. Crea il pacchetto con `npm run extension:pack` e carica `captionboost-extension.zip` (si trova nella cartella principale del progetto).

## Scheda dello store (Store listing)

**Nome e riassunto**: arrivano dal pacchetto, non si scrivono qui.

**Descrizione**

```text
CaptionBoost traduce i sottotitoli dei video YouTube e li mostra direttamente nel player, in sincronia con il video.

COME FUNZIONA
1. Apri un video YouTube che ha i sottotitoli, anche quelli automatici.
2. Premi il pulsante CaptionBoost sul video, oppure "Traduci questo video" dall'icona dell'estensione.
3. Guarda il video con i sottotitoli nella tua lingua.

COSA PUOI FARE
• Tradurre in 20 lingue, tra cui italiano, inglese, spagnolo, francese, tedesco, portoghese, giapponese, cinese, coreano, arabo e hindi.
• Scegliere dimensione, colore e posizione dei sottotitoli.
• Ritrovare le traduzioni nel tuo account sul sito CaptionBoost e scaricarle.
• Usare la tua chiave API (Google Gemini, OpenAI, Groq, Anthropic o DeepL).
• Tradurre sul tuo dispositivo con il traduttore di Chrome (da Chrome 138, per le lingue disponibili): in questo caso il testo non viene inviato ai nostri server.
• Fare domande sul contenuto del video (piani a pagamento).

PREZZI
Il piano gratuito comprende 50 traduzioni al mese. I piani a pagamento, facoltativi, hanno traduzioni illimitate e altre funzioni: li trovi sul sito.

COSA SERVE
Un account CaptionBoost, che si crea accedendo con Google. Il video deve avere dei sottotitoli.

PRIVACY
Il testo dei sottotitoli e il titolo dei video che traduci vengono inviati ai server CaptionBoost per la traduzione e salvati nel tuo account. L'estensione non raccoglie la tua cronologia di navigazione. Informativa completa: https://captionboost.vercel.app/privacy

CaptionBoost è un prodotto indipendente, non affiliato a YouTube o Google.
```

| Campo | Valore |
|---|---|
| Categoria | Strumenti (Tools) |
| Lingua | Italiano |
| Icona dello store | `extension/icons/icon-128.png` |
| Schermate | `store/schermata-1-sottotitoli.png`, `-2-popup.png`, `-3-domande.png`, `-4-raccolta.png`, in quest'ordine |
| Riquadro promozionale piccolo | `store/riquadro-piccolo-440x280.png` |
| Riquadro in evidenza (marquee) | `store/riquadro-grande-1400x560.png` |
| URL ufficiale | captionboost.vercel.app, se compare nell'elenco (serve lo stesso account Google di Search Console) |
| URL della home page | https://captionboost.vercel.app/it |
| URL dell'assistenza | https://captionboost.vercel.app/it |
| Contenuti per adulti | No |

Le schermate mostrano "Sintel", film aperto con licenza Creative Commons Attribuzione. Aggiungi in fondo alla descrizione:

```text
Nelle immagini: "Sintel", © Blender Foundation, www.sintel.org (CC BY 3.0).
```

## Privacy (Privacy practices)

**Scopo unico**

```text
Tradurre i sottotitoli dei video YouTube e mostrarli nel player, in sincronia con il video.
```

**Motivazione di `storage`**

```text
Salva le impostazioni dell'utente (lingua, aspetto dei sottotitoli, motore di traduzione), l'accesso al suo account CaptionBoost e le traduzioni recenti, per non ripeterle quando riapre lo stesso video.
```

**Motivazione di `cookies`**

```text
Legge solo il cookie di accesso di captionboost.vercel.app, il sito dell'estensione. Serve a collegare l'estensione all'account con cui l'utente ha fatto l'accesso sul sito, senza chiedergli di accedere due volte. Non legge i cookie di YouTube o di altri siti.
```

**Motivazione degli host**

```text
https://www.youtube.com/*: legge i sottotitoli del video che l'utente sceglie di tradurre, aggiunge il pulsante CaptionBoost al player e vi mostra i sottotitoli tradotti.
https://captionboost.vercel.app/*: è il server dell'estensione. Serve per l'accesso all'account, la traduzione e le domande sul video.
```

**Codice remoto**: No, non uso codice remoto. Tutto il codice è nel pacchetto; dal server arrivano solo dati (testo tradotto e stato dell'account).

**Dati raccolti**: spunta queste voci

- Informazioni che consentono l'identificazione personale (email e nome dell'account)
- Informazioni di autenticazione (sessione CaptionBoost ed eventuale chiave API dell'utente)
- Contenuti del sito web (sottotitoli, titolo e ID dei video tradotti, domande sul video)

Non spuntare "Cronologia web": l'estensione riceve solo i video che l'utente sceglie di tradurre o su cui fa una domanda, non le pagine che visita.

**Certificazioni**: leggile e spunta tutte e tre (niente vendita dei dati, niente usi estranei allo scopo, niente uso per il credito). Corrispondono a come funziona oggi il codice.

**URL dell'informativa**: https://captionboost.vercel.app/privacy

## Istruzioni per chi controlla (Test instructions)

Non inserire password: basta un qualsiasi account Google.

```text
1. Click the CaptionBoost icon and choose "Accedi con Google" (Sign in with Google). The website opens; sign in with any Google account. The extension connects by itself.
2. Open https://www.youtube.com/watch?v=eRsGyueVLvQ
3. Click the CaptionBoost button at the top right of the player, or open the popup and click "Traduci questo video" (Translate this video).
4. Go to 1:47: the first translated line appears there.

The free plan includes 50 translations per month, so no payment is needed to test. "Domande sul video" (questions about the video) requires a paid plan; on the free plan it shows an upgrade message. The interface is in Italian.
```

## Distribuzione (Distribution)

- Pagamenti: contiene acquisti (gli abbonamenti si comprano sul sito).
- Visibilità: Pubblica. Per una prova con poche persone, scegli prima "Non in elenco".
- Aree geografiche: tutte.

## Dopo l'approvazione

Copia l'indirizzo della scheda: va messo nei pulsanti "Aggiungi a Chrome" del sito (`src/app/page.tsx` e `src/app/account/page.tsx`), che oggi aprono la pagina generica dello store.

Per ogni aggiornamento aumenta `version` in `extension/manifest.json`, ricrea il pacchetto e caricalo.
