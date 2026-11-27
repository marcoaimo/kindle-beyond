# Scheda personaggio D&D per Kindle

Mini web app a file singolo (`index.html`) per gestire una scheda D&D 2024 e un glossario di regole dal browser del Kindle. Nessuna dipendenza, nessun build, dati salvati in `localStorage` sul dispositivo.

## Usarla sul Kindle

1. Apri il browser del Kindle su https://marcoaimo.github.io/kindle-beyond/ e aggiungi la pagina ai segnalibri.
2. Tocca **Carica un personaggio dal sito** e scegli il personaggio. In alternativa apri direttamente `…/kindle-beyond/?pg=ghianda`.
3. Gioca: PF, slot, risorse, condizioni e note restano salvati nel browser del Kindle.

Quando il personaggio cambia (passaggio di livello, nuovi incantesimi), ripeti il punto 2: la scheda propone **Aggiorna e mantieni lo stato**, che prende i nuovi dati e conserva PF persi, slot e risorse spesi, condizioni, monete, quantità degli oggetti, note e voci aggiunte a mano.

Se qualcosa non funziona, la pagina mostra l'errore in alto. `kindle-test.html` (link in fondo alla scheda) verifica JavaScript, salvataggio, caricamento dal sito e D&D Beyond.

Tutte le conferme sono dentro la pagina: il browser del Kindle può bloccare le finestre `alert`, `confirm` e `prompt`.

## Pubblicare o aggiornare un personaggio

1. Da computer, in *Background e note*: importa il JSON di D&D Beyond (*Apri JSON originale* → copia → *Importa JSON*).
2. Controlla la scheda, poi *Dati e backup → Esporta per il sito*: produce una copia senza testi originali inglesi e con lo stato di gioco azzerato.
3. Salvala come `data/personaggi/<nome>.json`, aggiungi la voce a `data/personaggi/index.json`, commit e push.

## Pubblicazione su GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)`. Il file `.nojekyll` evita l'elaborazione Jekyll.

## Contenuto

- `index.html` — l'app (HTML, CSS e JS ES5 in un solo file, per il browser datato del Kindle)
- `kindle-test.html` — test di compatibilità del browser Kindle (JavaScript, salvataggio locale, caricamento dal sito, prompt, confirm, recupero da D&D Beyond)
- `data/personaggi/` — personaggi pubblicati (`index.json` è l'elenco); versioni pubbliche senza testi originali EN
- `tests/flusso-caricamento.js` — test Playwright del caricamento e dell'aggiornamento (serve un server locale: `python3 -m http.server 8765`)
- `data/incantesimi-srd.json` — i 339 incantesimi dell'SRD 5.2.1 in italiano, caricati quando si apre il glossario
- `tools/estrai-srd.py` — rigenera glossario e incantesimi dal testo del PDF ufficiale

## Glossario

Il glossario contiene il testo ufficiale italiano dell'SRD 5.2.1: le 152 voci del *Glossario delle regole* (condizioni, azioni, regole) incorporate nella pagina, più i 339 incantesimi in un file a parte. Gli incantesimi del personaggio presenti nell'SRD mostrano il testo ufficiale; quelli fuori SRD restano con le note della scheda.

Per aggiornarlo: estrai il testo dal PDF in `fonti/` (ignorata da git) e lancia `python3 tools/estrai-srd.py fonti/IT_SRD_CC_v5.2.1.pdf.txt`.

## Note legali

Glossario e incantesimi includono materiale del System Reference Document 5.2.1 di Wizards of the Coast LLC (https://www.dndbeyond.com/srd), con licenza CC BY 4.0. I testi integrali importati da D&D Beyond restano solo sul dispositivo di chi li importa e non sono inclusi nel repository.

Contenuto non ufficiale, non approvato né sponsorizzato da Wizards of the Coast.
