const { chromium } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 600, height: 800 } });
  const errs = [], native = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => { native.push(d.type() + ': ' + d.message()); d.dismiss(); });
  const q = async () => ({ hp: await p.textContent('#quickHP'), ac: await p.textContent('#quickAC'), init: await p.textContent('#quickInit'), meta: await p.textContent('#charMeta') });
  const dlg = async () => (await p.isVisible('#dlgOverlay')) ? { text: await p.textContent('#dlgText'), btns: await p.$$eval('#dlgButtons button', e => e.map(x => x.textContent)) } : null;
  const choose = async label => { await p.click(`#dlgButtons button:text-is("${label}")`); await p.waitForTimeout(250); };
  const uses = async () => p.$$eval('.uses b', e => e.map(x => x.textContent));
  const ok = (cond, msg) => console.log((cond ? 'OK   ' : 'FAIL ') + msg);

  await p.goto(BASE + 'index.html');
  ok(await p.isVisible('text=Nessun personaggio su questo dispositivo'), 'stato vuoto mostra il caricamento dal sito');
  await p.click('[data-act=sitepick] >> nth=0'); await p.waitForTimeout(400);
  let d = await dlg(); console.log('     dialogo:', d);
  await choose('Ghianda · Fata bardo, Collegio del Fascino, livello 4');
  let s = await q(); console.log('     ', s);
  ok(s.hp === '31 / 31' && s.ac === '13' && s.init === '+2' && /Livello 4/.test(s.meta), 'Ghianda livello 4 caricata (PF 31, CA 13, iniziativa +2)');

  // stato di gioco
  await p.fill('#hpAmount', '10'); await p.click('[data-act=damage]');
  await p.click('.ref-condition:has-text("Prono") input');
  await p.click('#nav [data-num="1"]');
  await p.click('[data-act=resource][data-delta="1"] >> nth=0');
  console.log('     usi dopo Ispirazione:', await uses());
  await p.click('#nav [data-num="2"]');
  console.log('     slot visibili:', await p.$$eval('main section:nth-of-type(2) .listrow small', e => e.map(x => x.textContent)));
  const idx = await p.$$eval('details[data-entry^="spells."]', e => e.map(x => x.getAttribute('data-entry')));
  await p.click('details[data-entry] summary >> nth=4'); // primo incantesimo di 1° livello in ordine (Benedizione)
  const spellName = await p.textContent('details[data-entry][open] >> xpath=.. >> .ref-link').catch(() => '?');
  await p.click('details[data-entry][open] [data-act=cast]');
  d = await dlg(); console.log('     scelta slot:', d);
  ok(d && d.btns.some(x => /^Livello 1/.test(x)) && d.btns.some(x => /^Livello 2/.test(x)), 'scelta del livello dello slot in pagina (niente prompt)');
  await choose(d.btns.find(x => /^Livello 1/.test(x)));
  d = await dlg(); if (d) { console.log('     concentrazione:', d.text); await choose('Sostituisci'); }
  console.log('     slot dopo il lancio:', await p.$$eval('main section:nth-of-type(2) .listrow small', e => e.map(x => x.textContent)));

  // ricarica dal sito con ?pg= : deve proporre l'aggiornamento
  await p.goto(BASE + 'index.html?pg=ghianda'); await p.waitForTimeout(600);
  d = await dlg(); console.log('     dialogo ?pg=:', d && d.btns);
  ok(d && d.btns[0] === 'Aggiorna e mantieni lo stato', '?pg= su personaggio già presente propone l\'aggiornamento');
  await choose('Aggiorna e mantieni lo stato');
  s = await q(); ok(s.hp === '21 / 31', 'aggiornamento mantiene i PF persi (' + s.hp + ')');
  ok(await p.isChecked('.ref-condition:has-text("Prono") input'), 'aggiornamento mantiene le condizioni');
  ok(!(await p.evaluate(() => location.search)), 'parametro ?pg rimosso dall\'indirizzo');
  await p.click('#nav [data-num="1"]'); const u = await uses(); ok(u[0] === '3 / 4', 'aggiornamento mantiene Ispirazione bardica spesa (' + u[0] + ')');
  await p.click('#nav [data-num="2"]'); console.log('     slot dopo aggiornamento:', await p.$$eval('main section:nth-of-type(2) .listrow small', e => e.map(x => x.textContent)));

  // passaggio di livello simulato: PF massimi più alti
  const g = JSON.parse(fs.readFileSync('data/personaggi/ghianda.json', 'utf8')); g.level = 5; g.maxHp = 38; g.hp = 38;
  fs.writeFileSync('data/personaggi/test-liv5.json', JSON.stringify(g));
  await p.goto(BASE + 'index.html?pg=test-liv5'); await p.waitForTimeout(600); await choose('Aggiorna e mantieni lo stato');
  s = await q(); ok(s.hp === '28 / 38', 'livello nuovo: PF = nuovi massimi − danni subiti (' + s.hp + ')');
  console.log('     stato:', await p.textContent('#status'));
  fs.unlinkSync('data/personaggi/test-liv5.json');

  // riposo lungo, elimina, azzera con dialoghi in pagina
  await p.click('#nav [data-num="0"]'); await p.click('[data-act=longrest]'); d = await dlg(); ok(d && d.btns[0] === 'Riposo lungo', 'riposo lungo chiede conferma in pagina'); await choose('Riposo lungo');
  s = await q(); ok(s.hp === '38 / 38', 'riposo lungo ripristina i PF');
  await p.click('[data-act=longrest]'); await choose('Annulla'); ok(!(await dlg()), 'Annulla chiude il dialogo');

  // esportazione per il sito
  await p.click('#nav [data-num="5"]'); await p.click('[data-act=exportpublic]');
  const pub = JSON.parse(await p.inputValue('#backup'));
  ok(!JSON.stringify(pub).includes('Testo originale') && pub.hp === pub.maxHp && pub.conditions.length === 0, 'Esporta per il sito: senza testi EN e stato azzerato');

  // D&D Beyond non raggiungibile: messaggio in pagina
  await p.fill('#beyondUrl', '171762968'); await p.click('[data-act=beyondFetch]'); await p.waitForTimeout(1500);
  d = await dlg(); ok(d && /D&D Beyond non riuscito/.test(d.text), 'errore D&D Beyond mostrato in pagina'); if (d) await choose('OK');

  // glossario ancora funzionante
  await p.click('#appHeader [data-ref=index]'); await p.waitForTimeout(500);
  await p.fill('#refQuery', 'passo velato'); await p.dispatchEvent('#refQuery', 'input');
  ok((await p.$$eval('#refResults .ref-result', e => e.map(x => x.textContent))).length >= 1, 'glossario trova Passo velato');
  await p.click('#refClose');

  ok(native.length === 0, 'nessuna finestra nativa del browser ' + JSON.stringify(native));
  ok(!(await p.isVisible('#errbox')), 'nessun errore mostrato a schermo');
  ok(errs.length === 0, 'nessun errore JS ' + JSON.stringify(errs));
  await p.screenshot({ path: 'tests/ultimo-test.png' });
  await b.close();
})().catch(e => { console.error('TEST INTERROTTO', e.message); process.exit(1); });
