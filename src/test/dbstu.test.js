const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(process.argv[2],'utf8');const js=html.match(/<script>\{([\s\S]*)\}<\/script>\s*<\/body>/)[1];
const els={};const mk=id=>({id,_h:'',set innerHTML(v){this._h=v},get innerHTML(){return this._h},textContent:'',classList:{toggle(){}},open:false,showModal(){this.open=true},close(){this.open=false},setAttribute(){},addEventListener(){},focus(){},value:'',dataset:{}});
const document={getElementById:id=>els[id]||(els[id]=mk(id)),addEventListener(){},activeElement:null,querySelectorAll:()=>[]};
const loc={_h:'',get hash(){return this._h},set hash(v){this._h=v?'#'+String(v).replace(/^#/,''):''}};
// fake db
const store={};const subs={};let writes=0;const deepFreeze=o=>{Object.values(o).forEach(v=>v&&typeof v==='object'&&deepFreeze(v));return Object.freeze(o)};
function emit(col){const docs=Object.entries(store[col]||{}).map(([id,d])=>({id,exists:true,data:()=>d,metadata:{fromCache:false}}));(subs[col]||[]).forEach(f=>f({docs,size:docs.length,empty:!docs.length,metadata:{fromCache:false,hasPendingWrites:false},docChanges:()=>[]}))}
const db={doc(p){const [c,id]=p.split('/');return {set:async d=>{writes++;JSON.stringify(d);(store[c]=store[c]||{})[id]=deepFreeze(JSON.parse(JSON.stringify(d)));setImmediate(()=>emit(c))},delete:async()=>{writes++;delete (store[c]||{})[id];setImmediate(()=>emit(c))}}},collection(c){return {onSnapshot(f){(subs[c]=subs[c]||[]).push(f);setImmediate(()=>emit(c));return()=>{}}}}};
let canEdit=false;
const claude={use:async n=>n==='db'?db:n==='user'?{canEdit:async()=>canEdit}:n==='downloads'?null:null};
const ctx={document,localStorage:{getItem:()=>null,setItem(){}},location:loc,requestAnimationFrame:f=>setImmediate(f),setTimeout:(f,ms)=>ms>=5000?0:setTimeout(f,ms),clearTimeout,addEventListener(){},scrollTo(){},navigator:{},structuredClone,console,Promise,JSON,Math,Date,Number,String,Object,Array,isFinite,parseInt,Intl,claude};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(js+';this.X={D,UI,ACT,T,sampleData,sampleAccounts,COLS,renderAll,list,today};',ctx);
const X=ctx.X;X.T.now=()=>new Date(2026,11,31,10,30);
const wait=ms=>new Promise(r=>setTimeout(r,ms));let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
(async()=>{await wait(50);
 ok(X.UI.role==='student','student role');ok(!subs.loans&&!subs.members&&subs.books&&subs.accounts,'only public subscriptions');
 const t=X.today();const data=X.sampleAccounts(X.sampleData(t),t);for(const c of ['books','holds','notices','eres','settings','accounts']){store[c]={};for(const [id,d] of Object.entries(data[c]))store[c][id]=deepFreeze(JSON.parse(JSON.stringify(d)));emit(c)}
 await wait(30);loc.hash='dashboard';X.renderAll();ok(X.UI.route==='home','dashboard blocked for student');
 loc.hash='catalogue';X.renderAll();ok(/All 4 out/.test(els.main.innerHTML),'availability from book docs');ok(!/Add a book/.test(els.main.innerHTML),'no admin buttons');
 const me=Object.keys(data.accounts).find(id=>data.accounts[id].loans.length);X.UI.f.me=me;X.ACT.meset();loc.hash='account';X.renderAll();ok(/Hello,/.test(els.main.innerHTML)&&/Due|late/.test(els.main.innerHTML),'student account');
 X.ACT.book({id:'B007'});X.UI.f['d-hm']=me;await X.ACT.hold({id:'B007'});await wait(30);ok(Object.values(store.holds).some(h=>h.member===me&&h.book==='B007'),'student hold stored');
 console.log('pass',pass,'fail',fail);process.exit(fail?1:0)})();
