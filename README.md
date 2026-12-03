# Scheda personaggio D&D per Kindle

Mini web app a file singolo (`index.html`) per gestire una scheda D&D 2024 e un glossario di regole dal browser del Kindle. Nessuna dipendenza, nessun build, dati salvati in `localStorage` sul dispositivo.

## Usarla sul Kindle

Apri https://marcoaimo.github.io/kindle-beyond/ nel browser del Kindle e aggiungila ai segnalibri. Alla prima apertura la scheda di Ghianda è già caricata: i personaggi pubblicati sono incorporati nella pagina, quindi il Kindle non deve scaricare niente né usare D&D Beyond.

La scheda è un diario: ogni pagina ha una funzione e si sfoglia con le linguette sul bordo destro.

- **Ritratto** — ritratto, identità (classe, specie, taglia, background, velocità, lingue, allineamento), aspetto, personalità, ideali, legami e storia.
- **Gioco** — punti ferita, classe armatura e iniziativa in alto; condizioni, concentrazione e velocità; danni e cure, dadi vita, attacchi, risorse con riposo breve e lungo, slot, azioni bonus e reazioni, azioni comuni.
- **Scheda** — caratteristiche a medaglione con tiri salvezza, valori passivi, abilità, competenze e lingue, privilegi e talenti.
- **Grimorio** — incantesimi per livello con scuola, tempo, gittata, durata e componenti; Lancia, Gratis e Rituale sulla riga.
- **Zaino** — monete, sintonia (tre righe), oggetti addosso e nello zaino con descrizione SRD, quantità, pulsante Aggiungi oggetto.
- **Diario** — una pagina per sessione (titolo, data, resoconto su righe da quaderno), sessioni precedenti, missioni da spuntare, alleati e luoghi.
- **Regole** — glossario SRD 5.2.1 con ricerca e indice alfabetico.
- **Impostazioni** (ingranaggio) — personaggi del sito e aggiornamento, ritratto, Scheda PDF, aspetto (carta bianca o avorio, emblema, testo grande), importazione, dati e backup.

**Scheda PDF**: da computer o telefono, *Impostazioni → Esporta → Scheda PDF* apre un'anteprima A4 in tre pagine (scheda con ritratto, incantesimi, equipaggiamento e note), come quella di D&D Beyond; *Stampa o salva PDF* → «Salva come PDF». Il Kindle non stampa.

La grafica è pensata per l'e-ink: inchiostro nero su carta, testata compatta e non fissa, pallini pieni/vuoti per usi e slot da toccare per spendere o recuperare. I titoli usano IM Fell English (SIL Open Font License, file in `fonts/`); se il browser non li carica si usa Georgia. **Modifica** (matita in alto a destra) apre i pannelli di modifica completi delle pagine Ritratto, Gioco, Scheda, Grimorio e Zaino.

## Pubblicare o aggiornare un personaggio

1. Da computer, nella scheda: *Background e note → Da computer* → importa il JSON di D&D Beyond (*Apri JSON originale*, copia, *Importa JSON*).
2. Controlla la scheda, poi *Dati e backup → Esporta per il sito*: copia senza testi originali inglesi e con lo stato di gioco azzerato.
3. Salvala come `data/personaggi/<nome>.json` e aggiungi la voce a `data/personaggi/index.json`.
4. Lancia `python3 tools/pubblica-personaggi.py` (incorpora i personaggi in `index.html`), poi commit e push.

## Pubblicazione su GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)`. Il file `.nojekyll` evita l'elaborazione Jekyll.

## Contenuto

- `index.html` — l'app (HTML, CSS e JS ES5 in un solo file, per il browser datato del Kindle)
- `kindle-test.html` — test di compatibilità del browser Kindle (JavaScript, salvataggio locale, caricamento dal sito, prompt, confirm, recupero da D&D Beyond)
- `data/personaggi/` — personaggi pubblicati (`index.json` è l'elenco); versioni pubbliche senza testi originali EN, incorporate in `index.html` da `tools/pubblica-personaggi.py`
- `tests/flusso-caricamento.js` — test Playwright del caricamento senza rete e dell'aggiornamento
- `tests/viste-v2.js` — test Playwright delle pagine del diario (linguette, slot, risorse, lanci, concentrazione, PF, sintonia, ritratto, regole, impostazioni, PDF, modifica) (serve un server locale: `python3 -m http.server 8765`)
- `data/incantesimi-srd.json` — i 339 incantesimi dell'SRD 5.2.1 in italiano, caricati quando si apre il glossario
- `tools/estrai-srd.py` — rigenera glossario e incantesimi dal testo del PDF ufficiale

## Glossario

Il glossario contiene il testo ufficiale italiano dell'SRD 5.2.1: le 152 voci del *Glossario delle regole* (condizioni, azioni, regole) e l'equipaggiamento (105 oggetti, 38 armi, 13 armature, proprietà e padronanze delle armi) incorporati nella pagina, più i 339 incantesimi in un file a parte. Gli oggetti dell'inventario mostrano la descrizione ufficiale; nomi diversi dall'SRD sono collegati con `eqAlias` (es. Cornamusa → Strumento musicale).

Le voci che non sono nell'SRD (regole di campagna, talenti di altri manuali) hanno sintesi e nomi italiani scritti per la scheda, non ufficiali. Gli incantesimi del personaggio presenti nell'SRD mostrano il testo ufficiale; quelli fuori SRD restano con le note della scheda.

Per aggiornarlo: estrai il testo dal PDF in `fonti/` (ignorata da git) e lancia `python3 tools/estrai-srd.py fonti/IT_SRD_CC_v5.2.1.pdf.txt`.

## Note legali

Glossario e incantesimi includono materiale del System Reference Document 5.2.1 di Wizards of the Coast LLC (https://www.dndbeyond.com/srd), con licenza CC BY 4.0. I testi integrali importati da D&D Beyond restano solo sul dispositivo di chi li importa e non sono inclusi nel repository.

Contenuto non ufficiale, non approvato né sponsorizzato da Wizards of the Coast.
