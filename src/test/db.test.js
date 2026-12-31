const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(process.argv[2],'utf8');const js=html.match(/<script>\{([\s\S]*)\}<\/script>\s*<\/body>/)[1];
const els={};const mk=id=>({id,_h:'',set innerHTML(v){this._h=v},get innerHTML(){return this._h},textContent:'',classList:{toggle(){}},open:false,showModal(){this.open=true},close(){this.open=false},setAttribute(){},addEventListener(){},focus(){},value:'',dataset:{}});
const document={getElementById:id=>els[id]||(els[id]=mk(id)),addEventListener(){},activeElement:null,querySelectorAll:()=>[]};
const loc={_h:'',get hash(){return this._h},set hash(v){this._h=v?'#'+String(v).replace(/^#/,''):''}};
// fake db
const store={};const subs={};let writes=0;const deepFreeze=o=>{Object.values(o).forEach(v=>v&&typeof v==='object'&&deepFreeze(v));return Object.freeze(o)};
function emit(col){const docs=Object.entries(store[col]||{}).map(([id,d])=>({id,exists:true,data:()=>d,metadata:{fromCache:false}}));(subs[col]||[]).forEach(f=>f({docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]}))}
const db={doc(p){const [c,id]=p.split('/');return {set:async d=>{writes++;JSON.stringify(d);(store[c]=store[c]||{})[id]=deepFreeze(JSON.parse(JSON.stringify(d)));setImmediate(()=>emit(c))},delete:async()=>{writes++;delete (store[c]||{})[id];setImmediate(()=>emit(c))}}},collection(c){return {onSnapshot(f){(subs[c]=subs[c]||[]).push(f);setImmediate(()=>emit(c));return()=>{}}}}};
let canEdit=true;
const claude={use:async n=>n==='db'?db:n==='user'?{canEdit:async()=>canEdit}:n==='downloads'?null:null};
const ctx={document,localStorage:{getItem:()=>null,setItem(){}},location:loc,requestAnimationFrame:f=>setImmediate(f),setTimeout:(f,ms)=>ms>=5000?0:setTimeout(f,ms),clearTimeout,addEventListener(){},scrollTo(){},navigator:{},structuredClone,console,Promise,JSON,Math,Date,Number,String,Object,Array,isFinite,parseInt,Intl,claude};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(js+';this.X={D,UI,ACT,T,sampleData,sampleAccounts,COLS,renderAll,list,today};',ctx);
const X=ctx.X;X.T.now=()=>new Date(2026,11,31,10,30);
const wait=ms=>new Promise(r=>setTimeout(r,ms));let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
(async()=>{await wait(50);
 ok(X.UI.mode==='db','db mode');ok(X.UI.role==='librarian','owner librarian');ok(/catalogue is empty/.test(els.main.innerHTML),'empty db renders: '+els.main.innerHTML.slice(0,120));
 // seed like db_write_files would
 const t=X.today();const data=X.sampleAccounts(X.sampleData(t),t);for(const c of X.COLS){store[c]={};for(const [id,d] of Object.entries(data[c]))store[c][id]=deepFreeze(JSON.parse(JSON.stringify(d)));emit(c)}
 await wait(30);ok(Object.keys(X.D.books).length===52,'books from snapshot');
 const f=X.UI.f;loc.hash='circulation';
 const stu=X.list('members').find(m=>m.kind==='student'&&X.list('loans').filter(l=>l.member===m.id&&!l.ret).length===0);
 const b=X.list('books').find(b=>b.cat==='Text book'&&b.copies.some(c=>c.st==='in'&&!c.held)&&!X.list('holds').some(h=>h.book===b.id&&h.st==='waiting'));const acc=b.copies.find(c=>c.st==='in'&&!c.held).acc;
 f['iss-m']=stu.id;f['iss-a']=acc;const w0=writes;await X.ACT.issue({});await wait(30);
 ok(writes-w0===3,'issue wrote 3 docs: '+(writes-w0));ok(Object.values(store.loans).some(l=>l.acc===acc&&!l.ret),'loan in store');ok(store.accounts[stu.id].loans.length===1,'account in store');
 f['ret-a']=acc;await X.ACT.return({});await wait(30);ok(Object.values(store.loans).some(l=>l.acc===acc&&l.ret),'return in store');
 const al=Object.entries(store.loans).find(([id,l])=>!l.ret&&l.book!=='B040'&&l.book!=='B007');await X.ACT.renew({id:al[0]});await wait(30);ok(store.loans[al[0]].renew>=1,'renew in store (frozen ok)');
 X.ACT.memberedit({});f['d-name']='Db Member';f['d-reg']='FAC099';f['d-kind']='faculty';await X.ACT.membersave({});await wait(30);ok(store.members.FAC099,'member in store');
 await X.ACT.active({id:'FAC099'});await wait(30);ok(store.members.FAC099.active===false,'inactive (frozen spread ok)');
 const fd=Object.entries(store.fines).find(([i,x])=>x.st==='due');await X.ACT.pay({id:fd[0]});await wait(30);ok(store.fines[fd[0]].st==='paid','pay in store');
 // student viewer
 canEdit=false;
 console.log('pass',pass,'fail',fail);process.exit(fail?1:0)})();
