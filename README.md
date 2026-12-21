# NEON

Tre app personali in italiano, in un unico sito statico: **Spese personali**, **Registro lezioni** e **Alimentazione**.
Un solo account, sincronizzazione tra dispositivi, installabile come app sul telefono.

Gira su **GitHub Pages** (frontend) e **Supabase** (account e database). Nessun server da gestire, nessuna fase di build.

---

## Le app

### Hub (`index.html`)
Pagina iniziale con accesso (login, registrazione, password dimenticata, reinvio email di conferma) e scelta dell'app. Ogni tessera mostra un riepilogo dal vivo: le uscite del mese e le lezioni complete su quelle totali. Senza sessione, le due app rimandano qui.

### Spese personali (`spese.html`)
- **Panoramica:** uscite del mese, budget mensile con barra di avanzamento, rimanente, media al giorno, spese registrate.
- **Movimenti:** elenco con ricerca e filtro per categoria, aggiunta e modifica rapida.
- **Statistiche:** classifica delle categorie per il mese selezionato.
- **Categorie** personalizzabili (emoji e nome), navigazione mese per mese.
- **Backup:** esportazione JSON e CSV, importazione di CSV o backup JSON, migrazione dei dati locali al primo accesso.

### Alimentazione (`cibo.html`)
- **Oggi:** le calorie del giorno scelto in grande, sotto carboidrati, proteine e grassi in grammi. Il grafico neon mostra l'andamento delle calorie giorno per giorno (7, 14, 30 o 90 giorni): tocca un punto per aprire quel giorno. I giorni senza registrazioni non vengono collegati dalla linea, così un giorno saltato non sembra un giorno a 0 kcal.
- **Alimenti:** inserimento manuale con nome e valori per 100 g (calorie, carboidrati, proteine, grassi). L'app controlla che i valori abbiano senso (per esempio che i macro non superino 100 g) e suggerisce le calorie calcolate dai macro. Gli alimenti si modificano, si cercano e si eliminano.
- **Diario:** scegli data, pasto, alimento dal menu a tendina (con ricerca e gli usati di recente in cima) e quantità in grammi. Calorie e macro si calcolano subito. Puoi aggiungere quanti alimenti vuoi alla stessa giornata, modificarli o eliminarli, con la possibilità di annullare.
- **Calcolo preciso:** nessun totale viene digitato o salvato. Ogni totale è la somma di `grammi × valori per 100 g ÷ 100` delle registrazioni, calcolata ogni volta. Le registrazioni conservano i valori dell'alimento del momento: se in futuro correggi un alimento, il programma ti chiede se aggiornare anche i giorni passati.

### Registro lezioni (`lezioni.html`)
- **Materie** come blocchi nella home, con percentuale di completamento e anteprima a cubetti.
- **Lezioni** a cubetti dentro ogni materia: si aggiungono in blocco (partono tutte come *mancanti*, nome `Lez 1`, `Lez 2`, ...) e si rinominano dalla matita.
- **Stati:** un tocco sul cubetto passa da rosso (mancante) a giallo (incompleta) a verde (completa). Filtri per stato e barra di avanzamento.
- **Esami:** più date per materia, con nota facoltativa. Mostra il conto alla rovescia del prossimo esame (giallo entro 21 giorni, rosso entro 7) e una stima del ritmo, per esempio "Restano 10 lezioni: circa 7 a settimana".
- Aggiornamento in tempo reale tra i dispositivi.

---

## Struttura del repository

| File | A cosa serve |
|---|---|
| `index.html` | Hub: accesso e scelta dell'app |
| `spese.html` | App spese personali |
| `lezioni.html` | App registro lezioni |
| `cibo.html` | App alimentazione: dashboard, diario e alimenti |
| `config.js` | URL e chiave pubblica del progetto Supabase |
| `supabase-schema.sql` | Tabelle delle spese (con RLS) |
| `supabase-lezioni.sql` | Tabelle del registro lezioni (con RLS) |
| `supabase-cibo.sql` | Tabelle di alimenti e diario alimentare (con RLS) |
| `supabase-cibo-pasti.sql` | Aggiunge al diario le colonne per i pasti personalizzati e la precisione (già incluso in `supabase-cibo.sql`: serve solo se hai già eseguito una versione precedente) |
| `supabase-cibo-piatti.sql` | Tabella dei piatti salvati (già inclusa in `supabase-cibo.sql`: serve solo se hai già eseguito una versione precedente) |
| `supabase-cibo-obiettivi.sql` | Tabella dell'obiettivo giornaliero (già inclusa in `supabase-cibo.sql`: serve solo se hai già eseguito la versione precedente) |
| `supabase-lezioni-esami.sql` | Colonna delle date esame, per chi ha già creato le tabelle del registro |
| `sw.js` | Service worker: cache dell'interfaccia |
| `manifest.webmanifest`, `icon*.png`, `icon.svg` | Installazione come app e icone |

Tutti i file stanno nella radice, senza sottocartelle.

---

## Architettura

- **Frontend statico**: HTML, CSS e JavaScript senza framework, pubblicato su GitHub Pages.
- **Supabase Auth**: account con email e password. La sessione è condivisa tra hub e app perché stanno sullo stesso dominio e usano lo stesso progetto.
- **PostgreSQL su Supabase**: movimenti, categorie e budget per le spese; materie e lezioni per il registro.
- **Row Level Security**: ogni utente legge e modifica solo le proprie righe, su tutte le tabelle.
- **Realtime** per aggiornare i dispositivi collegati.
- **Service worker**: l'interfaccia si apre anche con connessione debole. I dati richiedono comunque internet.

### Tabelle

| Tabella | Contenuto |
|---|---|
| `transactions` | Spese: importo, categoria, data, nota |
| `categories` | Categorie con emoji e colore |
| `settings` | Budget mensile |
| `lezioni_materie` | Materie, con le date degli esami in una colonna `exams` (JSON) |
| `lezioni_lezioni` | Lezioni: nome, stato (0 mancante, 1 incompleta, 2 completa), posizione |
| `cibo_alimenti` | Alimenti: nome e valori per 100 g (kcal, carboidrati, proteine, grassi) |
| `cibo_piatti` | Piatti: nome e lista di ingredienti (alimento + grammi). I valori nutrizionali si calcolano dagli alimenti attuali |
| `cibo_obiettivi` | Obiettivo giornaliero: profilo (sesso, età, peso, altezza, attività, scopo) e target di calorie e macro. Una riga per utente |
| `cibo_registro` | Diario: giorno, pasto, grammi e valori per 100 g dell'alimento al momento dell'inserimento. Per i pasti personalizzati: `kind` (misurato / stimato / non registrato), totali di calorie e macro e note |

---

## Prima configurazione

### 1. Progetto Supabase
Crea un progetto su https://supabase.com/dashboard.

### 2. Tabelle
In **SQL Editor → New query** esegui, uno alla volta:
1. `supabase-schema.sql` per le spese.
2. `supabase-lezioni.sql` per il registro lezioni.
3. `supabase-cibo.sql` per l'alimentazione.

Si possono rieseguire senza danni. `supabase-schema.sql` e `supabase-lezioni.sql` contengono `drop policy`: Supabase può avvisare che sono operazioni distruttive, ma riguardano solo le regole di sicurezza delle tabelle del progetto e non cancellano dati, quindi puoi confermare. `supabase-cibo.sql` non contiene comandi `drop`.

Se avevi già creato le tabelle del registro prima dell'aggiunta degli esami, esegui anche `supabase-lezioni-esami.sql`. Aggiunge solo una colonna.

### 3. Chiavi
**Project Settings → API**: copia **Project URL** e **Publishable (anon) key** in `config.js`, tra gli apici di `url` e `anonKey`. Non usare mai la chiave `service_role`.

### 4. Indirizzi per le email (il passaggio che causa più problemi)
**Authentication → URL Configuration**:
- **Site URL**: l'indirizzo esatto del sito, per esempio `https://TUO-USERNAME.github.io/NOME-REPO/`. Non lasciare `localhost:3000`.
- **Redirect URLs**: aggiungi lo stesso indirizzo, anche con `/*` in fondo.

### 5. Conferma email
**Authentication → Sign In / Providers → Email**, scegli una strada:
- **Uso personale, la più semplice:** disattiva *Confirm email*. Crei l'account e entri subito.
- **Con conferma email:** configura un **SMTP personalizzato** (Authentication → Emails → SMTP Settings, per esempio Resend o Brevo, gratuiti). Il server email predefinito di Supabase è solo di prova: invia pochissime email all'ora e di solito solo ai membri del progetto, quindi conferma e recupero password spesso non arrivano.

### 6. Pubblicazione
Carica tutti i file nella radice del repository. In **Settings → Pages** scegli *Deploy from a branch*, ramo `main`, cartella `/(root)`. Dopo ogni commit servono 1–2 minuti.

---

### Pasti personalizzati e precisione (alimentazione)

Per un pasto fuori casa o senza valori esatti, nel Diario scegli **Pasto personalizzato**: nome, data, pasto, calorie totali, carboidrati, proteine, grassi e note facoltative. Non finisce nell'elenco degli alimenti, ma direttamente nel diario, e si modifica o elimina come gli altri.
- **Misurato**: alimenti pesati, come sempre.
- **Stimato**: valori approssimativi. Contano normalmente nei totali e nelle statistiche; nel grafico la giornata ha il pallino vuoto.
- **Non registrato**: hai mangiato ma non conosci i valori. Non viene mai contato come zero: la giornata è *incompleta*, il totale è un minimo, e nel grafico compare un cerchio giallo tratteggiato, fuori dalla linea e dalla media.

### Piatti (alimentazione)

In **Alimenti → Piatti** crei un piatto scegliendo gli alimenti già salvati e i grammi di ciascuno (es. pasta 80 g, passata 100 g, olio 10 g). Nel **Diario** scegli "Piatto salvato", il pasto e le porzioni (½, 1, 1½, 2 o un numero a piacere): ogni ingrediente viene aggiunto al diario come riga normale, modificabile o eliminabile, e un solo tocco su "Annulla" toglie tutto. Se correggi un alimento, i piatti che lo usano si aggiornano; i giorni già registrati restano com'erano.

### Obiettivo giornaliero (alimentazione)

Dal pulsante **Obiettivo** (o **Imposta**) nella home di Alimentazione inserisci sesso, età, peso, altezza, attività e scopo. L'app calcola il metabolismo basale (Mifflin-St Jeor), lo moltiplica per il livello di attività e aggiunge −300 / 0 / +250 kcal. Proteine 1,8 g/kg, grassi 0,9 g/kg, carboidrati con le calorie rimaste. I valori si possono anche scrivere a mano. Il calcolo avviene solo quando salvi, non a ogni apertura; dopo 3 settimane compare un promemoria per rivederlo. Sono stime generiche, non consigli medici.

## Aggiornare il sito

1. Modifica o sostituisci i file nel repository.
2. **Incrementa la versione in `sw.js`** (`neon-spese-cache-vN`, oggi `v7`). Senza questo passaggio i dispositivi possono continuare a mostrare la versione vecchia dalla cache.
3. Aspetta che GitHub Pages si aggiorni.

Se su iPhone vedi ancora la versione vecchia: chiudi l'app dal selettore delle app. Se non basta, Impostazioni → Safari → Avanzate → Dati dei siti web, elimina il sito e riaggiungilo alla Home.

---

## Uso quotidiano

### Installare come app
Apri il sito con Safari, poi Condividi → **Aggiungi alla schermata Home**. L'app si apre sull'hub.

### Password dimenticata e conferma email
- Dopo un login sbagliato resta sempre visibile **Password dimenticata?**: arriva un'email e il link riporta al sito, che chiede la nuova password.
- Email di conferma non arrivata: **Reinvia email di conferma** (pausa di 60 secondi tra un invio e l'altro).
- Un link scaduto mostra un avviso e permette di richiederne uno nuovo.

### Migrare le spese salvate solo sul dispositivo
Se il dispositivo contiene spese della vecchia versione locale, dopo il login NEON vede il database cloud vuoto e chiede se copiarle. Prima esporta comunque un backup JSON da Impostazioni.

---

## Problemi comuni

| Sintomo | Causa probabile e rimedio |
|---|---|
| L'email di conferma o di recupero non arriva | Server email di prova di Supabase: configura un SMTP personalizzato o disattiva *Confirm email* |
| Il link nell'email apre `localhost` o una pagina d'errore | *Site URL* e *Redirect URLs* non corretti (passaggio 4) |
| Il registro dice che le tabelle non esistono | Esegui `supabase-lezioni.sql` |
| L'alimentazione dice che le tabelle non esistono | Esegui `supabase-cibo.sql` |
| "Pasto personalizzato" chiede di aggiornare il database | Esegui `supabase-cibo-pasti.sql` e ricarica |
| Nella scheda Piatti compare l'avviso sulla tabella | Esegui `supabase-cibo-piatti.sql` e ricarica |
| Il pulsante Obiettivo chiede di eseguire un file SQL | Esegui `supabase-cibo-obiettivi.sql` e ricarica |
| Gli esami non si salvano e compare un avviso | Esegui `supabase-lezioni-esami.sql` |
| Dopo un aggiornamento vedo la pagina vecchia | Incrementa la versione in `sw.js`, poi svuota la cache come indicato sopra |
| Un account è bloccato | Authentication → Users → *Add user → Create new user* con **Auto Confirm User** spuntato, oppure elimina l'utente e ricrealo |
| Le app mi rimandano all'hub | Non c'è una sessione valida: accedi di nuovo dall'hub |

---

## Sicurezza e limiti

- La chiave *Publishable/anon* è pensata per stare nel frontend: la protezione dei dati dipende dalle regole RLS, attive su tutte le tabelle.
- Non usare mai la `service_role` key nel browser e non pubblicarla nel repository.
- Non caricare nel repository estratti conto, backup o altri dati personali.
- NEON non legge notifiche bancarie e non conserva credenziali bancarie.
- Il sito su GitHub Pages è raggiungibile da chiunque abbia il link, ma senza account non si vede alcun dato.
- La sincronizzazione richiede internet. Le modifiche fatte offline non vengono accodate per un invio successivo.
- Se due dispositivi modificano la stessa cosa nello stesso momento, vale l'ultima modifica salvata.

---

## Idee future

- Alimentazione: obiettivo giornaliero di calorie e macro, preferiti, copia di un pasto da un altro giorno, calcolo degli alimenti da ricetta, scansione del codice a barre.
- Registro lezioni: voto e crediti per ogni esame con media ponderata, materie archiviate quando superate, ripasso per lezione, vista calendario degli esami.
- Esame più vicino mostrato anche nella tessera dell'hub.
- Coda delle modifiche offline.
