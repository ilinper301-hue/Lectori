// Cambie el número de versión si vuelve a grabar audios, para que los móviles descarguen los nuevos
const C='lectori-v27',FONTS=['fonts.googleapis.com','fonts.gstatic.com'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>Promise.allSettled(['./','manifest.json','icon-192.png','icon-512.png'].map(u=>c.add(u)))));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('lectori-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
async function audioResp(r){
 const rng=r.headers.get('range');
 let h=await caches.match(r.url);
 if(!h){
  const x=await fetch(r.url);
  if(x.ok){const c=await caches.open(C);await c.put(r.url,x.clone())}
  h=x;
 }
 if(!rng||!h.ok)return h;
 const buf=await h.arrayBuffer(),len=buf.byteLength,ct=h.headers.get('Content-Type')||'audio/wav';
 const m=/bytes=(\d*)-(\d*)/.exec(rng);
 if(!m)return new Response(buf,{status:200,headers:{'Content-Type':ct,'Content-Length':len,'Accept-Ranges':'bytes'}});
 const s=m[1]?parseInt(m[1],10):Math.max(0,len-parseInt(m[2],10));
 const e=m[2]&&m[1]?Math.min(parseInt(m[2],10),len-1):len-1;
 if(isNaN(s)||isNaN(e)||s>e||s>=len)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+len}});
 const sl=buf.slice(s,e+1);
 return new Response(sl,{status:206,statusText:'Partial Content',headers:{'Content-Type':ct,'Content-Range':'bytes '+s+'-'+e+'/'+len,'Content-Length':sl.byteLength,'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{const r=e.request;if(r.method!=='GET')return;
 const u=new URL(r.url);
 // Firebase, Google y cualquier otro dominio ajeno: directo a la red (no se guarda en caché). Solo se guardan las fuentes de Google
 if(u.origin!==location.origin&&!FONTS.includes(u.hostname))return;
 if(u.pathname.includes('/audio/')){e.respondWith(audioResp(r).catch(()=>Response.error()));return}
 if(r.mode==='navigate'){e.respondWith(fetch(r).then(x=>{if(x.ok){const y=x.clone();caches.open(C).then(c=>c.put(r,y))}return x}).catch(()=>caches.match(r,{ignoreSearch:true}).then(x=>x||caches.match('./'))));return}
 e.respondWith(caches.match(r).then(h=>{const n=fetch(r).then(x=>{if(x.ok||x.type==='opaque'){const y=x.clone();caches.open(C).then(c=>c.put(r,y))}return x}).catch(()=>h);return h||n}))});
