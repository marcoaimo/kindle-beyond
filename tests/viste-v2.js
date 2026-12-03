// Test del diario v3 (Ritratto, Gioco, Scheda, Grimorio, Zaino, Diario, Regole, Impostazioni): node tests/viste-v2.js con python3 -m http.server 8765 nella cartella del repo
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/';
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const p = await b.newPage({ viewport: { width: 600, height: 800 } });
  const errs = [], native = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => { native.push(d.type()); d.dismiss(); });
  const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) process.exitCode = 1; };
  const filled = name => p.$$eval('.v2 .line', (e, n) => { const l = e.find(x => x.querySelector('.ref-link') && x.querySelector('.ref-link').textContent === n || x.querySelector('.label') && x.querySelector('.label').textContent === n); return l ? l.querySelectorAll('.pip:not(.used)').length : -1; }, name);
  const tab = async i => { await p.click(`#nav [data-num="${i}"]`); await p.waitForTimeout(100); };
  const dlg = async () => (await p.isVisible('#dlgOverlay')) ? await p.$$eval('#dlgButtons button', e => e.map(x => x.textContent)) : null;

  await p.goto(BASE + 'index.html'); await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300);
  ok((await p.$$eval('#nav button', e => e.map(x => x.getAttribute('aria-label')))).join(',') === 'Ritratto,Gioco,Scheda,Grimorio,Zaino,Diario,Regole,Impostazioni', 'otto pagine con linguette');
  ok(await p.getAttribute('#nav button.on', 'data-num') === '1', 'si apre sulla pagina Gioco');
  ok(await p.evaluate(() => { const r = document.getElementById('nav').getBoundingClientRect(), s = document.getElementById('sheet').getBoundingClientRect(); return Math.abs(r.left - s.right) < 2 && r.right <= innerWidth + 1; }), 'linguette sul bordo destro della pagina');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('appHeader')).position) === 'static', 'testata non fissa (niente ridisegni su e-ink)');
  ok(await p.evaluate(() => document.getElementById('appHeader').offsetHeight) < 180, 'testata compatta (' + await p.evaluate(() => document.getElementById('appHeader').offsetHeight) + ' px)');

  ok(await p.evaluate(() => { const r = document.querySelector('.hprow'); return r && r.querySelector('#hpAmount') && r.querySelector('[data-path=tempHp]') && r.getBoundingClientRect().height < 60; }), 'Gioco: danni, cure e PF temporanei su una riga');
  // Gioco: slot con i pallini
  ok(await filled('1º livello') === 4, 'slot di 1º livello: 4 pallini pieni');
  await p.click('.v2 .line:has(.label:text-is("1º livello")) .pip >> nth=0');
  ok(await filled('1º livello') === 3, 'tocco su un pallino pieno: slot speso');
  await p.click('.v2 .line:has(.label:text-is("1º livello")) .pip.used');
  ok(await filled('1º livello') === 4, 'tocco su un pallino vuoto: slot recuperato');
  // risorse: Usa, Recupera, Manto collegato
  await p.click('.v2 .line:has(.ref-link:text-is("Magia ammaliante")) .pip');
  ok(await filled('Magia ammaliante') === 0, 'Magia ammaliante spesa');
  await p.click('[data-act=refill]');
  ok(await filled('Magia ammaliante') === 1 && await filled('Ispirazione bardica') === 3, 'Recupera: Magia ammaliante torna, Ispirazione bardica scende a 3');
  await p.click('.v2 .line:has(.ref-link:text-is("Manto di ispirazione")) button.cast');
  ok(await filled('Ispirazione bardica') === 2, 'Manto di ispirazione spende Ispirazione bardica');
  ok((await p.textContent('.v2 .line:has(.ref-link:text-is("Canto incoraggiante"))')).includes('riposo'), 'Canto incoraggiante tra le risorse, dopo un riposo');
  await p.click('[data-act=atknew]'); await p.fill('#newAtkName', 'Spada corta'); await p.fill('#newAtkHit', '4'); await p.fill('#newAtkDmg', '1d6+2 perforanti'); await p.click('[data-act=atkadd]');
  ok((await p.textContent('.v2 .line:has(.ref-link:text-is("Spada corta"))')).includes('+4'), 'Aggiungi attacco da Gioco');
  // lancio gratuito con concentrazione dalla vista Magie
  await tab(3);
  await p.click('.v2 .line:has(.ref-link:text-is("Benedizione")) [data-act=freecast]');
  ok(/Benedizione/.test(await p.textContent('#content')) && await p.isVisible('.v2 .line:has(.ref-link:text-is("Benedizione")) .tag:text-is("attivo")'), 'Benedizione gratis: concentrazione attiva');
  // Lancia con scelta dello slot in pagina e sostituzione della concentrazione
  await p.click('.v2 .line:has(.ref-link:text-is("Luminescenza")) [data-act=cast]');
  let d = await dlg(); ok(d && d.some(x => /^Livello 1/.test(x)), 'Lancia: scelta dello slot in pagina ' + JSON.stringify(d));
  await p.click('#dlgButtons button:has-text("Livello 2")'); d = await dlg();
  ok(d && d[0] === 'Sostituisci', 'chiede di sostituire la concentrazione'); await p.click('#dlgButtons button:text-is("Sostituisci")');
  ok(/◆◆◇/.test(await p.textContent('.v2 h2:has-text("2º livello")')), 'slot di 2º livello speso (◆◆◇)');
  await tab(1);
  ok((await p.textContent('.v2 .strip')).includes('Luminescenza'), 'Gioco mostra la concentrazione su Luminescenza');
  await p.click('[data-act=endconc]');
  ok(!(await p.textContent('.v2 .strip')).includes('Luminescenza'), 'Termina concentrazione');
  // danni con PF temporanei, dadi vita
  await p.fill('.v2 input[data-path=tempHp]', '5'); await p.dispatchEvent('.v2 input[data-path=tempHp]', 'change');
  await p.fill('#hpAmount', '8'); await p.click('[data-act=damage]');
  ok((await p.textContent('#quickHP')).replace(/\s/g, '').startsWith('28/31'), 'danni assorbiti prima dai PF temporanei (' + await p.textContent('#quickHP') + ')');
  await p.click('.v2 .line:has(.label:text-is("Dadi vita")) .pip >> nth=0');
  ok(await filled('Dadi vita') === 3, 'dado vita speso');
  // regole dalla vista Gioco
  await p.click('.v2 .links .ref-link:text-is("Schivata")'); ok(await p.textContent('#refTitle') === 'Schivata', 'Azioni comuni aprono il glossario'); await p.click('#refClose');
  // Zaino: quantità e sintonia
  await tab(4);
  ok(await p.inputValue('input[data-path="attune.0"]') === 'Occhiali del Vero' && await p.$$eval('.att .dot.on', e => e.length) === 1, 'sintonia: Occhiali del Vero, 1 su 3');
  await p.click('.v2 .line:has(.ref-link:text-is("Proiettili da fionda")) button[data-delta="-1"]');
  ok(/× 19/.test(await p.textContent('.v2 .line:has(.ref-link:text-is("Proiettili da fionda"))')), 'munizioni: 20 → 19');
  await p.click('[data-act=itemnew]'); await p.fill('#newItemName', 'Corda di canapa'); await p.fill('#newItemQty', '2'); await p.click('[data-act=itemadd]');
  ok(/× 2/.test(await p.textContent('.v2 .line:has(.ref-link:text-is("Corda di canapa"))')) && !(await p.isVisible('#newItemName')), 'Aggiungi oggetto dallo Zaino senza Modifica');
  await p.click('[data-act=itemnew][data-val=eq]'); ok(await p.isChecked('#newItemEq'), 'Aggiungi da Addosso: già spuntato Addosso');
  await p.fill('#newItemName', 'Anello'); await p.click('[data-act=itemadd]');
  ok(await p.isVisible('.v2 h2:has-text("Addosso") ~ .line .ref-link:text-is("Anello")') || (await p.textContent('#content')).includes('Anello'), 'oggetto aggiunto addosso');
  await p.click('.att button[data-act=attclear]');
  ok(await p.inputValue('input[data-path="attune.0"]') === '' && (await p.textContent('.v2 h2:has-text("Sintonia")')).includes('0 su 3'), 'sintonia: riga libera svuotata');
  // dettaglio oggetto: modifica, sintonia
  await p.click('.v2 .line .ref-link:text-is("Corda di canapa")');
  ok(await p.isVisible('#refBody .itemedit'), 'dettaglio oggetto con editor');
  await p.fill('#refBody input[data-path$=".name"]', 'Bacchetta'); await p.dispatchEvent('#refBody input[data-path$=".name"]', 'change');
  ok(await p.isDisabled('#refBody input[data-path$=".attuned"]'), 'In sintonia disattivato finché non richiede sintonia');
  await p.click('#refBody input[data-path$=".attunement"]'); await p.click('#refBody input[data-path$=".attuned"]');
  await p.click('[data-act=itemdone]');
  ok((await p.textContent('.v2 .line:has(.ref-link:text-is("Bacchetta"))')).includes('in sintonia') && (await p.textContent('.v2 h2:has-text("Sintonia")')).includes('1 su 3'), 'oggetto rinominato e in sintonia (1 su 3)');
  await p.click('.att button[data-act=attoff]'); ok((await p.textContent('.v2 h2:has-text("Sintonia")')).includes('0 su 3'), 'oggetto tolto dalla sintonia');
  await p.click('.v2 .line .ref-link:text-is("Bacchetta")'); await p.click('#refBody input[data-path$=".attuned"]'); await p.click('[data-act=itemdone]');
  await p.click('.v2 .line .ref-link:text-is("Bacchetta")'); await p.click('[data-act=itemdel]'); await p.click('#dlgButtons button:text-is("Elimina")');
  ok(!(await p.isVisible('.v2 .ref-link:text-is("Bacchetta")')) && !(await p.isVisible('#refOverlay')), 'oggetto eliminato dal dettaglio');
  ok(await p.evaluate(() => document.documentElement.className.indexOf('nogap') < 0), 'browser moderno: nessuna riserva per gap');
  // Scheda
  await tab(2);
  ok(await p.$$eval('.medal', e => e.length) === 6, 'sei medaglioni delle caratteristiche');
  ok((await p.textContent('.v2 .skills')).includes('Inganno'), 'abilità su due colonne');
  // riposo lungo ripristina tutto
  await tab(1); await p.click('[data-act=longrest]'); await p.click('#dlgButtons button:text-is("Riposo lungo")');
  ok((await p.textContent('#status')).includes('Canto incoraggiante'), 'promemoria del canto dopo il riposo');
  ok(await filled('Ispirazione bardica') === 4 && await filled('2º livello') === 3 && (await p.textContent('#quickHP')).replace(/\s/g, '').startsWith('31/31'), 'riposo lungo: PF, slot e risorse ripristinati');
  // Ritratto, Regole, Impostazioni
  await tab(0);
  ok(await p.isVisible('.arch img') && (await p.textContent('.reg')).includes('Nanico') && (await p.textContent('.reg')).includes('Caotico buono'), 'Ritratto: immagine, lingue e allineamento');
  await tab(6);
  await p.click('.letters button:text-is("V")');
  ok((await p.textContent('#ruleResults')).includes('Vantaggio'), 'Regole: indice alfabetico');
  await p.fill('#ruleQuery', 'prono');
  ok((await p.textContent('#ruleResults')).includes('Prono'), 'Regole: ricerca');
  await p.click('#ruleResults .ref-link:text-is("Prono")'); ok(await p.textContent('#refTitle') === 'Prono', 'Regole: la voce si apre'); await p.click('#refClose');
  // Diario: sessioni e missioni
  await tab(5);
  await p.click('[data-act=sessionnew]'); await p.fill('.sesstitle', 'La cripta'); await p.fill('.session textarea', 'Abbiamo trovato la chiave.'); await p.dispatchEvent('.session textarea', 'change');
  await p.click('[data-act=missionnew]'); await p.fill('.mtext', 'Riportare la chiave'); await p.dispatchEvent('.mtext', 'change');
  await p.click('[data-act=sessionnew]');
  ok(await p.textContent('.session .sesshead') .then(x => x.includes('Sessione 2')) && (await p.textContent('.sessrow')).includes('La cripta'), 'Diario: nuova sessione in alto, la precedente in elenco');
  await p.click('.sessrow'); ok(await p.inputValue('.sesstitle') === 'La cripta' && await p.inputValue('.session textarea') === 'Abbiamo trovato la chiave.', 'Diario: si riapre una sessione precedente');
  await p.click('.mission input[type=checkbox]'); ok(await p.isVisible('.mission.done') && await p.isVisible('[data-act=missionclean]'), 'Diario: missione completata');
  await p.reload(); await p.waitForTimeout(300); await tab(5);
  ok(await p.$$eval('.sessrow', e => e.length) === 1 && await p.inputValue('.mtext') === 'Riportare la chiave', 'Diario: sessioni e missioni salvate sul dispositivo');
  await tab(7); await p.click('[data-act=pref][data-val=avorio]');
  ok(await p.evaluate(() => document.body.className.indexOf('carta-avorio') >= 0), 'Impostazioni: carta avorio');
  await p.click('[data-act=pref][data-val=bianca]');
  await p.click('[data-act=pref][data-val=no]'); await tab(0); ok(await p.evaluate(() => getComputedStyle(document.querySelector('.arch')).borderTopWidth) === '0px', 'Impostazioni: ritratto senza cornice'); await tab(7); await p.click('[data-act=pref][data-val=si]');
  // scheda PDF: anteprima di stampa
  await p.click('[data-act=printopen]');
  ok(await p.$$eval('.pv-page', e => e.length) === 3 && await p.evaluate(() => getComputedStyle(document.getElementById('sheet')).display) === 'none', 'anteprima di stampa: 3 pagine, app nascosta');
  ok((await p.textContent('#printPages')).includes('Frantumare') && (await p.textContent('#printPages')).includes('Armatura di cuoio'), 'anteprima con incantesimi ed equipaggiamento');
  await p.click('[data-act=printclose]');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('sheet')).display) !== 'none', 'Chiudi torna alla scheda');
  // modalità Modifica su ogni scheda
  await tab(0); await p.click('#editBtn');
  for (let i = 0; i < 5; i++) { await tab(i); ok(await p.$$eval('main input, main select, main textarea', e => e.length) > 0, 'Modifica disponibile nella scheda ' + i); }
  await p.click('#editBtn');
  ok(native.length === 0, 'nessuna finestra nativa ' + JSON.stringify(native));
  ok(errs.length === 0, 'nessun errore JS ' + JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error('TEST INTERROTTO', e.message); process.exit(1); });
