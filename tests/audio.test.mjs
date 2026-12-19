// Fase 1: la app solo pide audios que existen (0 peticiones 404) y la lista AUDL coincide con la carpeta audio/.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargar } from './cargar.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const enDisco = () => {
  const r = [];
  for (const d of fs.readdirSync(path.join(RAIZ, 'audio'))) {
    const dir = path.join(RAIZ, 'audio', d);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) if (/\.(mp3|m4a|ogg|wav)$/i.test(f)) r.push(`${d}/${f}`);
  }
  return r.sort();
};

test('AUDL (audios que la app cree que existen) coincide con los archivos de audio/', () => {
  const L = cargar();
  const ext = L.ev('AUDX');
  const lista = L.json('[...AUDL]').map(x => `${x}.${ext}`).sort();
  assert.deepEqual(lista, enDisco());
});

test('say(): pide a la red solo audios de AUDL; lo demás lo dice la voz sin petición', async () => {
  const L = cargar();
  const pedidos = [], hablado = [];
  L.ctx.Audio = function (src) { pedidos.push(src); const a = { src, pause() {}, play() { setTimeout(() => a.onplaying && a.onplaying(), 0); setTimeout(() => a.onended && a.onended(), 1); return Promise.resolve(); } }; return a; };
  L.ctx.SpeechSynthesisUtterance = function (t) { this.text = t; };
  L.ctx.speechSynthesis = { cancel() {}, getVoices: () => [], speak(u) { hablado.push(u.text); setTimeout(() => u.onend && u.onend(), 0); } };
  L.ctx.setTimeout = setTimeout;
  // Simular entradas pendientes incluso después de instalar tomas con el estudio.
  L.ev("['silabas/ma','palabras/mesa','letras/rr','instrucciones/c'].forEach(id=>AUDL.delete(id))");
  // Letra con audio, sílaba con audio, y los que no lo tienen.
  await L.ev(`say('l:m','mmm',.6)`);
  await L.ev(`say('s:ha','ha',.7)`);
  await L.ev(`say('s:ma','ma',.7)`);
  await L.ev(`say('w:mesa','mesa',.65)`);
  await L.ev(`say('l:rr','rrrr',.6)`);
  await L.ev(`say('i:c','Toca la letra',.9)`);
  assert.deepEqual(pedidos, ['audio/letras/m.wav', 'audio/silabas/ha.wav']);
  assert.deepEqual(hablado, ['ma', 'mesa', 'rrrr', 'Toca la letra']);
  // Repetir una sílaba sin audio no vuelve a intentar nada.
  await L.ev(`say('s:ma','ma',.7)`);
  assert.equal(pedidos.length, 2);
});

test('sndL: solo pide las letras largas instaladas, en WAV', async () => {
  const L = cargar();
  const pedidos = [];
  L.ctx.Audio = function (src) { pedidos.push(src); const a = { src, pause() {}, play() { setTimeout(() => a.onplaying && a.onplaying(), 0); setTimeout(() => a.onended && a.onended(), 1); return Promise.resolve(); } }; return a; };
  L.ctx.setTimeout = setTimeout;
  L.ctx.SpeechSynthesisUtterance = function (t) { this.text = t; };
  L.ctx.speechSynthesis = { cancel() {}, getVoices: () => [], speak(u) { setTimeout(() => u.onend && u.onend(), 0); } };
  const letras = L.json('[...CONT]');
  for (const u of letras) await L.ev(`sndL(${JSON.stringify(u)})`);
  for (const u of letras) {
    const id = 'letras/'+(u === 'ñ' ? 'ny' : u)+'-largo';
    assert.equal(pedidos.includes('audio/'+id+'.wav'), L.ev('AUDL.has('+JSON.stringify(id)+')'));
  }
  assert.ok(pedidos.every(x => x.endsWith('.wav')));
});

test('el arranque solo precarga archivos de AUDL (sin .mp3 inexistentes)', () => {
  const src = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  assert.ok(src.includes("[...AUDL].filter"));
  assert.ok(src.includes("forEach(id=>fetch('audio/'+id+'.'+AUDX)"));
  assert.ok(!src.includes("['mp3','wav'].forEach"));
});

test('B1 usa vibrante fuerte al inicio de palabra y distingue las diez sílabas', async () => {
  const L = cargar(), pedidos = [];
  L.ctx.Audio = function(src) {
    pedidos.push(src);
    this.play = async () => this.onended();
    this.pause = () => {};
  };
  for (const v of 'aeiou') {
    for (const r of ['r', 'rr']) {
      const syl = r+v;
      await L.ev(`say('s:${syl}','${syl}',.7)`);
      assert.equal(pedidos.pop(), 'audio/silabas/'+syl+'.wav');
    }
  }
  for (const [parts, i, clip] of [[['ra','na'],0,'rra'],[['ca','ra'],1,'ra'],[['pe','rro'],1,'rro'],[['en','re','do'],1,'rre']]) {
    await L.ev(`playWordSyl(${JSON.stringify(parts)},${i})`);
    assert.equal(pedidos.pop(), 'audio/silabas/'+clip+'.wav');
  }
});
