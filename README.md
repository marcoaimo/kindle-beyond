# Scheda personaggio D&D per Kindle

Mini web app a file singolo (`index.html`) per gestire una scheda D&D 2024 e un glossario di regole dal browser del Kindle. Nessuna dipendenza, nessun build, dati salvati in `localStorage` sul dispositivo.

## Provarla sul Kindle

1. Apri il browser del Kindle e vai all'indirizzo GitHub Pages del repo.
2. Aggiungi la pagina ai segnalibri.
3. Tocca **Carica Ghianda (esempio reale)** oppure compila la scheda con **Modifica**.

I dati restano nel browser del Kindle: se cancelli cookie e dati dei siti, la scheda si perde. Esporta un backup JSON da *Background e note → Dati e backup*.

## Pubblicazione su GitHub Pages

Settings → Pages → *Deploy from a branch* → `main` / `(root)`. Il file `.nojekyll` evita l'elaborazione Jekyll.

## Contenuto

- `index.html` — l'app (HTML, CSS e JS ES5 in un solo file, per il browser datato del Kindle)
- `kindle-test.html` — test di compatibilità del browser Kindle (JavaScript, salvataggio locale, prompt, confirm, recupero da D&D Beyond)
- `data/ghianda.json` — personaggio di esempio, versione pubblica senza testi originali EN

## Note legali

Le sintesi delle regole includono materiale del System Reference Document 5.2.1 di Wizards of the Coast LLC (https://www.dndbeyond.com/srd), con licenza CC BY 4.0. I testi integrali importati da D&D Beyond restano solo sul dispositivo di chi li importa e non sono inclusi nel repository.

Contenuto non ufficiale, non approvato né sponsorizzato da Wizards of the Coast.
