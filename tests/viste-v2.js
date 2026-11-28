// Test delle viste v2 (Gioco, Scheda, Magie, Zaino, Diario): node tests/viste-v2.js con python3 -m http.server 8765 nella cartella del repo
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
  ok((await p.$$eval('#nav button', e => e.map(x => x.textContent))).join(',') === 'Gioco,Scheda,Magie,Zaino,Diario', 'cinque schede');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('appHeader')).position) === 'static', 'testata non fissa (niente ridisegni su e-ink)');
  ok(await p.evaluate(() => document.getElementById('appHeader').offsetHeight) < 180, 'testata compatta (' + await p.evaluate(() => document.getElementById('appHeader').offsetHeight) + ' px)');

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
  // lancio gratuito con concentrazione dalla vista Magie
  await tab(2);
  await p.click('.v2 .line:has(.ref-link:text-is("Benedizione")) [data-act=freecast]');
  ok(/Benedizione/.test(await p.textContent('#content')) && await p.isVisible('.v2 .line:has(.ref-link:text-is("Benedizione")) .tag:text-is("attivo")'), 'Benedizione gratis: concentrazione attiva');
  // Lancia con scelta dello slot in pagina e sostituzione della concentrazione
  await p.click('.v2 .line:has(.ref-link:text-is("Luminescenza")) [data-act=cast]');
  let d = await dlg(); ok(d && d.some(x => /^Livello 1/.test(x)), 'Lancia: scelta dello slot in pagina ' + JSON.stringify(d));
  await p.click('#dlgButtons button:has-text("Livello 2")'); d = await dlg();
  ok(d && d[0] === 'Sostituisci', 'chiede di sostituire la concentrazione'); await p.click('#dlgButtons button:text-is("Sostituisci")');
  ok(/◆◆◇/.test(await p.textContent('.v2 h2:has-text("2º livello")')), 'slot di 2º livello speso (◆◆◇)');
  await tab(0);
  ok((await p.textContent('.v2 .state')).includes('Luminescenza'), 'Gioco mostra la concentrazione su Luminescenza');
  await p.click('[data-act=endconc]');
  ok(!(await p.textContent('.v2 .state')).includes('Luminescenza'), 'Termina concentrazione');
  // danni con PF temporanei, dadi vita
  await p.fill('.v2 input[data-path=tempHp]', '5'); await p.dispatchEvent('.v2 input[data-path=tempHp]', 'change');
  await p.fill('#hpAmount', '8'); await p.click('[data-act=damage]');
  ok((await p.textContent('#quickHP')).startsWith('28/31'), 'danni assorbiti prima dai PF temporanei (' + await p.textContent('#quickHP') + ')');
  await p.click('.v2 .line:has(.label:text-is("Dadi vita")) .pip >> nth=0');
  ok(await filled('Dadi vita') === 3, 'dado vita speso');
  // regole dalla vista Gioco
  await p.click('.v2 .links .ref-link:text-is("Schivata")'); ok(await p.textContent('#refTitle') === 'Schivata', 'Azioni comuni aprono il glossario'); await p.click('#refClose');
  // Zaino: quantità
  await tab(3);
  await p.click('.v2 .line:has(.ref-link:text-is("Proiettili da fionda")) button[data-delta="-1"]');
  ok(/× 19/.test(await p.textContent('.v2 .line:has(.ref-link:text-is("Proiettili da fionda"))')), 'munizioni: 20 → 19');
  // Scheda
  await tab(1);
  ok((await p.textContent('.v2 .skills')).includes('Inganno'), 'abilità su due colonne');
  // riposo lungo ripristina tutto
  await tab(0); await p.click('[data-act=longrest]'); await p.click('#dlgButtons button:text-is("Riposo lungo")');
  ok(await filled('Ispirazione bardica') === 4 && await filled('2º livello') === 3 && (await p.textContent('#quickHP')).startsWith('31/31'), 'riposo lungo: PF, slot e risorse ripristinati');
  // scheda PDF: anteprima di stampa
  await tab(4); await p.click('[data-act=printopen]');
  ok(await p.$$eval('.pv-page', e => e.length) === 3 && await p.evaluate(() => getComputedStyle(document.getElementById('content')).display) === 'none', 'anteprima di stampa: 3 pagine, app nascosta');
  ok((await p.textContent('#printPages')).includes('Frantumare') && (await p.textContent('#printPages')).includes('Armatura di cuoio'), 'anteprima con incantesimi ed equipaggiamento');
  await p.click('[data-act=printclose]');
  ok(await p.evaluate(() => getComputedStyle(document.getElementById('content')).display) !== 'none', 'Chiudi torna alla scheda');
  // modalità Modifica su ogni scheda
  await p.click('#editBtn');
  for (let i = 0; i < 5; i++) { await tab(i); ok(await p.$$eval('main input, main select, main textarea', e => e.length) > 0, 'Modifica disponibile nella scheda ' + i); }
  await p.click('#editBtn');
  ok(native.length === 0, 'nessuna finestra nativa ' + JSON.stringify(native));
  ok(errs.length === 0, 'nessun errore JS ' + JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error('TEST INTERROTTO', e.message); process.exit(1); });
