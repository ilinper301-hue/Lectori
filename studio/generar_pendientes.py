"""Generar pendientes con Lectori B1. Ejecutar con el estudio cerrado."""
from studio import DATA, ROOT, ROWS, api, read, save, normalize, install
import json, hashlib, time, threading, secrets, contextlib, io, wave
from concurrent.futures import ThreadPoolExecutor

takes=read(DATA/'takes.json')
chosen=read(DATA/'chosen.json')
voice,=[v['voice_id'] for v in json.loads(api('/v1/voices')[0])['voices'] if v['name']=='Lectori B1']
groups={}
for n,r in sorted(ROWS.items(),key=lambda x: ['instruccion','letra_larga','palabra','pregunta','texto'].index(x[1]['kind']) if x[1]['kind'] in ['instruccion','letra_larga','palabra','pregunta','texto'] else 6):
    if (ROOT/n).exists(): continue
    old=next((u for u,m in reversed(list(takes.items())) if m['name']==n and m.get('voice')==voice and (DATA/(u+'.wav')).exists()),None)
    if old: chosen[n]=old
    else: groups.setdefault(r['text'],[]).append(n)
save(DATA/'chosen.json',chosen)
print(len(groups),sum(map(len,groups)),flush=True)
stop=threading.Event()
def synth(text):
    if stop.is_set(): return
    path=DATA/(hashlib.sha256((voice+'v4-es-1'+text).encode()).hexdigest()+'.mp3')
    try:
        if not path.exists():
            for delay in [2,5,10,20,40,60]:
                if stop.is_set():return
                try:
                    raw,_=api(f'/v1/text-to-speech/{voice}?output_format=mp3_44100_128',dict(text=text,model_id='eleven_v4',language_code='es',voice_settings=dict(speed=1)))
                    path.write_bytes(raw)
                    break
                except ValueError as e:
                    if '429' not in str(e): raise
                    time.sleep(delay)
            else: raise ValueError('429 persistente')
        b=normalize(path.read_bytes())
        with wave.open(io.BytesIO(b)) as w:
            if not w.getnframes():raise ValueError('vacío')
        return b
    except Exception as e:
        if not stop.is_set():
            print(groups[text],str(e)[:100],flush=True)
            if getattr(e,'__cause__',None) and hasattr(e.__cause__,'read'):
                print(e.__cause__.read()[:250],flush=True)
        stop.set()
def checkpoint():
    save(DATA/'takes.json',takes)
    save(DATA/'chosen.json',chosen)
with ThreadPoolExecutor(3) as pool:
    for i,(text,b) in enumerate(zip(groups,pool.map(synth,groups)),1):
        if not b:continue
        for n in groups[text]:
            uid=secrets.token_hex(12)
            (DATA/(uid+'.wav')).write_bytes(b)
            takes[uid]=dict(name=n,text=text,voice=voice,speed=1,model='eleven_v4')
            chosen[n]=uid
        if i%10==0:checkpoint()
        if i%100==0:print(i,flush=True)
checkpoint()
with contextlib.redirect_stdout(io.StringIO()):install()
print('Pendientes',sum(not (ROOT/n).exists() for n in ROWS))
