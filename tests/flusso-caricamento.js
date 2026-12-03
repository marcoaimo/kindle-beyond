// Test del caricamento senza rete: node tests/flusso-caricamento.js (con python3 -m http.server 8765 nella cartella del repo)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8765/';
(async () => {
  const b = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const p = await b.newPage({ viewport: { width: 600, height: 800 } });
  const errs = [], native = [], requests = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('dialog', d => { native.push(d.type() + ': ' + d.message()); d.dismiss(); });
  // come sul Kindle: nessun file personaggio e nessun D&D Beyond raggiungibile
  await p.route(/data\/personaggi|dndbeyond/, r => { requests.push(r.request().url()); r.abort(); });
  const q = async () => ({ hp: (await p.textContent('#quickHP')).replace(/\s/g, ''), init: await p.textContent('#quickInit'), meta: await p.textContent('#runName') });
  const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'FAIL ') + msg); if (!cond) process.exitCode = 1; };

  await p.goto(BASE + 'index.html'); await p.waitForTimeout(300);
  let s = await q();
  ok(/Bardo 4/.test(s.meta) && s.hp === '31/31' && s.init === '+2', 'prima visita: Ghianda livello 4 già aperta, senza tocchi (' + s.meta + ')');
  ok(!(await p.isVisible('.info.update')), 'nessun avviso di aggiornamento se la scheda è già l\'ultima versione');

  await p.fill('#hpAmount', '10'); await p.click('[data-act=damage]');
  await p.click('details.manage summary'); await p.click('.ref-condition:has-text("Prono") input');
  await p.click('button.cast[data-act=resource][data-num="0"]');

  // simula una versione nuova sul sito: la revisione salvata non coincide più
  await p.evaluate(() => { const k = 'kindle-dd-sheet-v1', st = JSON.parse(localStorage.getItem(k)); st.siteRev = 'vecchia'; localStorage.setItem(k, JSON.stringify(st)); });
  await p.reload(); await p.waitForTimeout(300);
  ok(await p.isVisible('.info.update'), 'avviso in pagina quando il sito ha una versione nuova');
  await p.click('[data-act=sitelater]');
  ok(!(await p.isVisible('.info.update')), '"Più tardi" nasconde l\'avviso');
  await p.reload(); await p.waitForTimeout(300);
  await p.click('.info.update [data-act=siteupdate]');
  s = await q();
  ok(s.hp === '21/31', 'aggiornamento mantiene i PF persi (' + s.hp + ')');
  ok(await p.isChecked('.ref-condition:has-text("Prono") input'), 'aggiornamento mantiene le condizioni');
  ok(!(await p.isVisible('.info.update')), 'dopo l\'aggiornamento l\'avviso sparisce');
  ok((await p.$$eval('.v2 .line', e => { const l = e.find(x => x.querySelector('.ref-link') && x.querySelector('.ref-link').textContent === 'Ispirazione bardica'); return l ? l.querySelectorAll('.pip:not(.used)').length : -1; })) === 3, 'aggiornamento mantiene Ispirazione bardica spesa');

  await p.click('#nav [data-num="7"]');
  ok(await p.isVisible('text=Già aggiornata all’ultima versione del sito.'), 'Impostazioni: stato della versione del sito');
  await p.click('#nav [data-num="1"]');
  ok(!(await p.isVisible('#beyondUrl')), 'importazione da D&D Beyond chiusa nella sezione "Da computer"');

  // riavvio con dati salvati: nessun caricamento automatico sopra la partita in corso
  await p.reload(); await p.waitForTimeout(300); s = await q();
  ok(s.hp === '21/31', 'riapertura: la partita in corso resta (' + s.hp + ')');

  // dispositivo azzerato: torna Ghianda
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.waitForTimeout(300); s = await q();
  ok(s.hp === '31/31', 'dispositivo vuoto: Ghianda si riapre da sola');

  ok(requests.length === 0, 'nessuna richiesta di rete per i personaggi ' + JSON.stringify(requests));
  ok(native.length === 0, 'nessuna finestra nativa del browser ' + JSON.stringify(native));
  ok(!(await p.isVisible('#errbox')), 'nessun errore mostrato a schermo');
  ok(errs.length === 0, 'nessun errore JS ' + JSON.stringify(errs));
  await p.screenshot({ path: 'tests/ultimo-test.png' });
  await b.close();
})().catch(e => { console.error('TEST INTERROTTO', e.message); process.exit(1); });
