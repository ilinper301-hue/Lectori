import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const TAKES_DIR = path.resolve(__dirname, '.lectori-studio-takes');

app.use(express.json({ limit: '256kb' }));

function isLoopback(req) {
  const addr = req.socket?.remoteAddress || '';
  const forwarded = req.headers['x-forwarded-for'];
  if (forwarded) return false;
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function getElevenKey() {
  return (process.env.ELEVENLABS_API_KEY || '').trim();
}

function normalizeToWav(mp3Buffer) {
  const raw = execFileSync(
    'ffmpeg',
    ['-v', 'error', '-f', 'mp3', '-i', 'pipe:0', '-t', '30', '-ac', '1', '-ar', '24000', '-f', 's16le', '-'],
    { input: mp3Buffer, maxBuffer: 20 * 1024 * 1024 }
  );
  const count = Math.floor(raw.length / 2);
  const samples = new Int16Array(count);
  let peak = 0;
  for (let i = 0; i < count; i++) {
    const v = raw.readInt16LE(i * 2);
    samples[i] = v;
    const a = Math.abs(v);
    if (a > peak) peak = a;
  }
  if (peak < 100 || count === 0) {
    throw new Error('Audio vacío o demasiado bajo.');
  }
  const thresh = peak * 0.002;
  let first = 0;
  while (first < count && Math.abs(samples[first]) <= thresh) first++;
  let last = count - 1;
  while (last > first && Math.abs(samples[last]) <= thresh) last--;
  const start = Math.max(0, first - 2400);
  const end = Math.min(count, last + 1 + 2400);
  const trimmedLen = Math.max(1, end - start);
  const dataBytes = trimmedLen * 2;
  const wav = Buffer.alloc(44 + dataBytes);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(24000, 24);
  wav.writeUInt32LE(48000, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataBytes, 40);
  const scale = 26000 / peak;
  for (let i = 0; i < trimmedLen; i++) {
    const s = Math.max(-32768, Math.min(32767, Math.round(samples[start + i] * scale)));
    wav.writeInt16LE(s, 44 + i * 2);
  }
  return { wav, durationMs: Math.round((trimmedLen / 24000) * 1000) };
}

function readManifest() {
  const manifestPath = path.join(TAKES_DIR, 'manifest.json');
  if (!fs.existsSync(manifestPath)) return { items: [] };
  try {
    return JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  } catch {
    return { items: [] };
  }
}

function writeManifest(manifest) {
  fs.mkdirSync(TAKES_DIR, { recursive: true });
  const manifestPath = path.join(TAKES_DIR, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
}

app.get('/api/studio/status', (req, res) => {
  if (!isLoopback(req)) return res.status(403).json({ error: 'Forbidden' });
  const envHints = Object.keys(process.env).filter((k) => /eleven|voice|tts/i.test(k));
  res.json({
    connected: Boolean(getElevenKey()),
    voiceIdConfigured: Boolean((process.env.ELEVENLABS_VOICE_ID || '').trim()),
    envHints,
  });
});

app.get('/api/studio/voices', async (req, res) => {
  if (!isLoopback(req)) return res.status(403).json({ error: 'Forbidden' });
  const key = getElevenKey();
  if (!key) return res.status(400).json({ error: 'ELEVENLABS_API_KEY not configured' });
  const configuredVoiceId = (process.env.ELEVENLABS_VOICE_ID || '').trim();
  try {
    const r = await fetch('https://api.elevenlabs.io/v1/voices', {
      headers: { 'xi-api-key': key },
    });
    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      let configuredVoiceName = null;
      if (configuredVoiceId && /^[a-zA-Z0-9_-]{1,100}$/.test(configuredVoiceId)) {
        const vr = await fetch(`https://api.elevenlabs.io/v1/voices/${encodeURIComponent(configuredVoiceId)}`, {
          headers: { 'xi-api-key': key },
        });
        if (vr.ok) {
          const vd = await vr.json().catch(() => ({}));
          configuredVoiceName = vd.name || null;
        }
      }
      return res.status(r.status).json({
        error: `ElevenLabs error ${r.status}`,
        detail: errText.slice(0, 300),
        configuredVoiceConfigured: Boolean(configuredVoiceId),
        configuredVoiceName,
      });
    }
    const data = await r.json();
    const voices = (data.voices || []).map((v) => ({
      id: v.voice_id,
      name: v.name,
      category: v.category,
      isConfigured: Boolean(configuredVoiceId) && v.voice_id === configuredVoiceId,
    }));
    res.json({ voices });
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
});

app.post('/api/studio/generate', async (req, res) => {
  if (!isLoopback(req)) return res.status(403).json({ error: 'Forbidden' });
  const key = getElevenKey();
  if (!key) return res.status(400).json({ error: 'ELEVENLABS_API_KEY not configured' });
  const { id, label, target, text, speed = 1.0, note = '' } = req.body || {};
  const voiceId = (typeof req.body?.voiceId === 'string' && req.body.voiceId.trim())
    ? req.body.voiceId.trim()
    : (process.env.ELEVENLABS_VOICE_ID || '').trim();
  if (
    typeof id !== 'string' ||
    !/^[a-z0-9_-]{1,40}$/.test(id) ||
    !voiceId ||
    !/^[a-zA-Z0-9_-]{1,100}$/.test(voiceId) ||
    typeof text !== 'string' ||
    text.trim().length === 0 ||
    text.length > 160 ||
    typeof speed !== 'number' ||
    speed < 0.7 ||
    speed > 1.2
  ) {
    return res.status(400).json({ error: 'Invalid parameters' });
  }
  const safeTarget =
    typeof target === 'string' && /^audio\/(letras|silabas)\/[a-z0-9_-]+\.wav$/.test(target)
      ? target
      : '';
  try {
    const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}?output_format=mp3_44100_128`;
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'xi-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        model_id: 'eleven_v4',
        language_code: 'es',
        voice_settings: { speed },
      }),
    });
    if (!r.ok) {
      const msg = await r.text().catch(() => '');
      return res.status(r.status).json({ error: `ElevenLabs ${r.status}: ${msg.slice(0, 200)}` });
    }
    const mp3Buf = Buffer.from(await r.arrayBuffer());
    const cost = r.headers.get('character-cost') || '';
    const { wav, durationMs } = normalizeToWav(mp3Buf);
    fs.mkdirSync(TAKES_DIR, { recursive: true });
    const fileName = `${id}.wav`;
    const outPath = path.resolve(TAKES_DIR, fileName);
    if (!outPath.startsWith(TAKES_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid path' });
    }
    fs.writeFileSync(outPath, wav);
    const manifest = readManifest();
    const entry = {
      id,
      label: typeof label === 'string' ? label.slice(0, 60) : id,
      target: safeTarget,
      text,
      note: typeof note === 'string' ? note.slice(0, 120) : '',
      durationMs,
      cost,
      updatedAt: new Date().toISOString(),
    };
    const idx = manifest.items.findIndex((x) => x.id === id);
    if (idx >= 0) manifest.items[idx] = entry;
    else manifest.items.push(entry);
    writeManifest(manifest);
    res.json({ ok: true, entry });
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
});

app.get('/api/studio/review', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json(readManifest());
});

app.get('/api/studio/review/:file', (req, res) => {
  const file = req.params.file || '';
  if (!/^[a-z0-9_-]{1,40}\.wav$/.test(file)) return res.status(404).end();
  const fullPath = path.resolve(TAKES_DIR, file);
  if (!fullPath.startsWith(TAKES_DIR + path.sep) || !fs.existsSync(fullPath)) {
    return res.status(404).end();
  }
  res.setHeader('Cache-Control', 'no-store');
  res.type('audio/wav');
  res.sendFile(fullPath);
});

app.get('/revisar', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.type('text/html; charset=utf-8').send(`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Revisar audios · Lectori</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#f4f8fa;color:#1e293b;padding:20px}
  .wrap{max-width:720px;margin:0 auto}
  header{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:18px;flex-wrap:wrap}
  h1{margin:0;font-size:1.35rem}
  a.back{text-decoration:none;color:#0f766e;font-weight:600;padding:8px 12px;border-radius:12px;background:#e6f6f4}
  .card{background:#fff;border:2px solid #e2e8f0;border-radius:18px;padding:16px;margin-bottom:12px}
  .top{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:10px}
  .lbl{font-size:1.4rem;font-weight:700}
  .meta{font-size:.82rem;color:#64748b}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  @media(max-width:600px){.grid{grid-template-columns:1fr}}
  .box{background:#f8fafc;border-radius:12px;padding:10px}
  .box small{display:block;font-weight:600;margin-bottom:6px;color:#334155}
  audio{width:100%}
  .empty{text-align:center;padding:36px 16px;color:#64748b}
</style>
</head>
<body>
<div class="wrap">
  <header>
    <h1>Revisión de audios (Lectori B1)</h1>
    <a class="back" href="/">← Volver a Lectori</a>
  </header>
  <div id="list" class="empty">Cargando audios…</div>
</div>
<script>
fetch('/api/studio/review?t='+Date.now(),{cache:'no-store'}).then(r=>r.json()).then(data=>{
  const list=document.getElementById('list');
  const items=data.items||[];
  if(!items.length){list.textContent='Todavía no hay audios pendientes de revisar.';return;}
  list.className='';
  list.textContent='';
  for(const item of items){
    const card=document.createElement('div');card.className='card';
    const top=document.createElement('div');top.className='top';
    const lbl=document.createElement('span');lbl.className='lbl';lbl.textContent=item.label;
    const meta=document.createElement('span');meta.className='meta';
    meta.textContent=(item.note?item.note+' · ':'')+(item.durationMs?item.durationMs+' ms':'');
    top.append(lbl,meta);
    const grid=document.createElement('div');grid.className='grid';
    const bNew=document.createElement('div');bNew.className='box';
    const sNew=document.createElement('small');sNew.textContent='Nueva (Lectori B1)';
    const aNew=document.createElement('audio');aNew.controls=true;aNew.preload='none';
    aNew.src='/api/studio/review/'+encodeURIComponent(item.id)+'.wav?t='+encodeURIComponent(item.updatedAt||'');
    bNew.append(sNew,aNew);
    grid.append(bNew);
    if(item.target){
      const bOld=document.createElement('div');bOld.className='box';
      const sOld=document.createElement('small');sOld.textContent='Actual instalada';
      const aOld=document.createElement('audio');aOld.controls=true;aOld.preload='none';
      aOld.src='/'+item.target;
      bOld.append(sOld,aOld);
      grid.append(bOld);
    }
    card.append(top,grid);
    list.append(card);
  }
}).catch(()=>{document.getElementById('list').textContent='No se pudo cargar la lista.';});
</script>
</body>
</html>`);
});

app.use((req, res, next) => {
  const blocked = ['/server.js', '/package.json', '/package-lock.json', '/metadata.json'];
  if (
    blocked.includes(req.path) ||
    req.path.startsWith('/node_modules') ||
    req.path.startsWith('/.')
  ) {
    return res.status(404).end();
  }
  next();
});

app.use(express.static(__dirname, { index: 'index.html' }));

app.listen(PORT, HOST, () => {
  console.log(`Lectori server listening on http://${HOST}:${PORT}`);
});
