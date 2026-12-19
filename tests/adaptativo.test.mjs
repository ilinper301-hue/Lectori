import test from 'node:test';
import assert from 'node:assert/strict';
import { cargar } from './cargar.mjs';

function app(){
  const ps=['alumno1','alumno2'].map(id=>({id,lv:23,n:'Prueba'}));
  const L=cargar({ls:{ar2:JSON.stringify({ov:2,rol:'fam',ps,c:0})}});
  L.ev(`const child=pr(),stamp=d=>+new Date(2027,0,d,12),
    attempt=(k,d,opt={})=>observe(child,k,true,{now:stamp(d),mode:'hear',...opt})`);
  return L;
}

test('Un acierto o muchos en un día no confirman dominio. La ayuda acorta el intervalo',()=>{
  const L=app();
  L.ev("attempt('b',1);attempt('b',1);attempt('b',1)");
  assert.equal(L.ev("child.s.b.b"),1);
  L.ev("attempt('b',2);attempt('b',3)");
  assert.equal(L.ev('child.s.b.b'),3);
  L.ev("attempt('b',4,{help:1})");
  assert.equal(L.ev('child.s.b.b'),1);
  assert.equal(L.ev('child.learn.b.o'),5);
  assert.equal(L.ev('child.learn.b.h'),1);
  assert.equal(L.ev('child.learn.b.run'),0);
});

test('Varios toques fallidos son un ejercicio. Dos ejercicios activan el refuerzo y dos días autónomos lo resuelven',()=>{
  const L=app();
  L.ev("const err={errors:3,help:1,wrong:'d'};attempt('b',1,err)");
  assert.equal(L.ev('focusText(child).length'),0);
  assert.equal(L.ev('child.learn.b.a'),4);
  L.ev("attempt('b',1,err);attempt('b',1)");
  assert.match(L.ev('focusText(child).join()'),/b y d/);
  L.ev("attempt('b',2,{help:1});attempt('b',3);attempt('b',3)");
  assert.equal(L.ev('child.focus.b.days'),1);
  L.ev("attempt('b',4)");
  assert.equal(L.ev('focusText(child).length'),0);
  assert.equal(L.ev('child.s.b.b'),2);
});

test('Ritmo individual sin suspender por tardar, palabras separadas de sílabas',()=>{
 const L=app();
 L.ev(`for(const k of ['la','w:la'])for(let d=1;d<=3;d++)attempt(k,d,{start:stamp(d)-(k==='la'&&d===3?20000:3000)})`);
 assert.equal(L.ev('child.s.la.b'),2);
 assert.equal(L.ev('child.ws.la.b'),3);
 assert.equal(L.ev('child.learn.la.o'),3);
});

test('Patrones de lectura y composición, r, pares visuales y estructuras silábicas',()=>{
 const L=app();
 for(const [k,m,label] of [['bra','hear','trabadas'],['as','hear','inversas'],['la','hear','directas'],
   ['ia','hear','diptongos'],['w:aro','read','r suave'],['w:perro','read','r fuerte'],['p','visual','p y q'],
   ['w:mano','build','composición'],['w:pato','read','lectura']]){
   assert.ok(L.ev(`skillsFor('${k}','${m}').join().includes('${label}')`));
 }
});

test('Cambio de día local, reanudación, copias, sincronización y perfiles aislados',()=>{
 const L=app();
 L.ev(`child.pg={i:23,s:'sil',k:1};attempt('la',1);child.today=dailyState(child,'2027-01-01');
 child.today.steps.push({k:'la',game:'hear',hard:false});const copy=cleanP(JSON.parse(JSON.stringify(child)))`);
 assert.deepEqual(L.json('copy.today'),L.json('child.today'));
 assert.equal(L.ev('copy.pg.k'),1);
 assert.equal(L.ev("dailyState(copy,'2027-01-02').steps.length"),0);
 assert.equal(L.ev("mergeP(copy,{...copy,today:null,mt:99}).today.steps.length"),1);
 L.ev('P.c=1');
 assert.equal(L.ev('pr().learn'),undefined);
 assert.equal(L.ev("dailyState(pr(),'2027-01-01').steps.length"),0);
});

test('Sin historial, cada nivel ofrece juegos posibles y ningún objetivo de niveles futuros',()=>{
 const L=app();
 const failures=L.json(`LV.flatMap((l,lv)=>{
   const p={lv},s=dailyState(p),A=available(p),bad=[];
   while(s.steps.length<s.total){
    const q=dailyPick(p,s);s.steps.push(q);
    if(!A.includes(q.k)||q.game==='trace'&&!GL[q.k]&&!GM[q.k])bad.push(q);
    if(!['trace','model'].includes(q.game))observe(p,q.k,true)
   }
   if(s.steps.length>4&&new Set(s.steps.map(q=>q.game)).size<2)bad.push(lv);
   return bad
 })`);
 assert.deepEqual(failures,[]);
});

test('Se prioriza una confusión y tras un error se ofrece algo conocido',()=>{
 const L=app();
 L.ev(`attempt('b',1,{errors:1,wrong:'d'});attempt('b',2,{errors:1,wrong:'d'});
 child.s.m={b:4,d:stamp(12)};const session=dailyState(child,'2027-01-03');
 session.steps=[{k:'a',game:'hear'},{k:'la',game:'build'}]`);
 assert.equal(L.ev('dailyPick(child,session,stamp(3)).k'),'b');
 L.ev('session.steps.push({k:"b",game:"hear",hard:true})');
 assert.equal(L.ev('dailyPick(child,session,stamp(3)).k'),'m');
});

test('Los fallos sin corrección también cuentan y las copias anteriores conservan sus cajas',()=>{
 const L=app();
 L.ev(`child.s={a:{b:4,d:stamp(1)}};child.ws={pato:{b:3,d:stamp(1)}};
 child.cf={a:{d:'2026-02-01',c:'2026-02-02'}};const old=cleanP(child);
 rec('b',false);rec('b',false);const saved=cleanP(child)`);
 assert.equal(L.ev('saved.learn.b.a'),2);
 assert.equal(L.ev('saved.focus.b.active'),true);
 assert.deepEqual(L.json('saved.s.a'),L.json('old.s.a'));
 assert.deepEqual(L.json('saved.ws'),L.json('old.ws'));
 assert.deepEqual(L.json('saved.cf'),L.json('old.cf'));
});

test('El seguimiento no da por superada la lectura por haber construido la palabra',()=>{
 const L=app();
 L.ev(`for(const d of [1,2])attempt('w:mano',d,{mode:'read',errors:1});
 for(const d of [3,4])attempt('w:mano',d,{mode:'build'})`);
 assert.equal(L.ev("child.focus['lectura de palabras'].active"),true);
 L.ev(`for(const d of [5,6])attempt('w:mano',d,{mode:'read'})`);
 assert.equal(L.ev("child.focus['lectura de palabras']"),undefined);
});
