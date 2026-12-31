const fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(process.argv[2],'utf8');
const js=html.match(/<script>\{([\s\S]*)\}<\/script>\s*<\/body>/)[1];
// syntax check
new vm.Script('{'+js+'}');
const els={};const mk=id=>({id,_h:'',set innerHTML(v){this._h=v},get innerHTML(){return this._h},textContent:'',classList:{toggle(){}},open:false,showModal(){this.open=true},close(){this.open=false},setAttribute(){},addEventListener(){},focus(){},value:'',dataset:{}});
const handlers={};
const document={getElementById:id=>els[id]||(els[id]=mk(id)),addEventListener:(t,f)=>{(handlers[t]=handlers[t]||[]).push(f)},activeElement:null,querySelectorAll:()=>[]};
const store={};const localStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)}};
const loc={_h:'',get hash(){return this._h},set hash(v){this._h=v?'#'+String(v).replace(/^#/,''):''}};
const ctx={document,localStorage,location:loc,requestAnimationFrame:f=>f(),setTimeout:(f,ms)=>{if(!ms||ms<50)f();return 1},clearTimeout(){},addEventListener(){},scrollTo(){},navigator:{clipboard:{writeText:async()=>{}}},structuredClone,console,Promise,JSON,Math,Date,Number,String,Object,Array,isFinite,parseInt,Intl,MutationObserver:class{observe(){}}};
ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(js+';this.X={D,UI,VIEWS,DLG,ACT,T,sampleData,sampleAccounts,COLS,renderAll,list,exportRows,stats,today};',ctx);
const X=ctx.X;X.T.now=()=>new Date(2026,11,31,10,30);
let pass=0,fail=0;const ok=(c,m)=>{if(c)pass++;else{fail++;console.log('FAIL',m)}};
function tagsBalanced(s){const st=[];const re=/<\/?([a-zA-Z0-9]+)[^>]*?>/g;let m;const voids=new Set(['input','br','img','meta','link','rect','path','hr','option']);
 while((m=re.exec(s))){const t=m[1].toLowerCase();if(voids.has(t)||m[0].endsWith('/>'))continue;if(m[0][1]==='/'){const top=st.pop();if(top!==t)return 'mismatch '+top+' vs '+t+' near '+s.slice(Math.max(0,m.index-80),m.index+20)}else st.push(t)}return st.length?'unclosed '+st.join(','):null}
const flush=()=>new Promise(r=>setImmediate(r));
(async()=>{
 await flush();
 ok(X.UI.mode==='local','local mode '+X.UI.mode);
 // load sample
 const t=X.today();const data=X.sampleAccounts(X.sampleData(t),t);for(const c of X.COLS)X.D[c]=JSON.parse(JSON.stringify(data[c]));
 const libRoutes=['dashboard','circulation','catalogue','members','holds','fines','gate','reports','eresources','notices','settings','home','rules'];
 const stuRoutes=['home','catalogue','account','eresources','notices','rules'];
 for(const role of ['librarian','student']){X.UI.role=role;for(const r of (role==='librarian'?libRoutes:stuRoutes)){loc.hash=r;try{X.renderAll();const out=els.main.innerHTML;ok(out.length>200,role+' '+r+' rendered');const b=tagsBalanced(out);ok(!b,role+' '+r+' html '+b);ok(X.UI.route===r,'route '+r+' -> '+X.UI.route);ok(!/undefined|NaN|\[object/.test(out.replace(/data-[a-z]+="[^"]*"/g,'')),role+' '+r+' has undefined/NaN: '+(out.match(/.{60}(undefined|NaN|\[object).{40}/)||[''])[0])}catch(e){fail++;console.log('ERR',role,r,e.stack)}}}
 // dialogs
 X.UI.role='librarian';loc.hash='dashboard';X.renderAll();
 const bid='B007',mid=Object.keys(X.D.members)[5];
 for(const [k,id] of [['book',bid],['bookedit',bid],['bookedit',undefined],['bookimport'],['memberimport'],['memberedit',mid],['memberedit'],['member',mid],['fineadd',mid],['eresedit','E001'],['eresedit'],['noticeedit','N001'],['noticeedit'],['restore']]){try{const r=X.DLG[k](id);const bb=tagsBalanced(r[1]);ok(!bb,'dlg '+k+' '+bb);ok(!/undefined|NaN/.test(r[1].replace(/data-[a-z]+="[^"]*"/g,'')),'dlg '+k+' undefined: '+(r[1].match(/.{60}(undefined|NaN).{40}/)||[''])[0])}catch(e){fail++;console.log('DLG ERR',k,e.stack)}}
 X.UI.role='student';const r=X.DLG.book(bid);ok(/Reserve this book/.test(r[1]),'student reserve box');X.UI.role='librarian';
 // actions through UI
 const f=X.UI.f;loc.hash='circulation';X.renderAll();
 const stu=X.list('members').find(m=>m.kind==='student'&&X.list('loans').filter(l=>l.member===m.id&&!l.ret).length===0);
 const b=X.list('books').find(b=>b.cat==='Text book'&&b.copies.some(c=>c.st==='in'&&!c.held)&&!X.list('holds').some(h=>h.book===b.id&&h.st==='waiting'));const acc=b.copies.find(c=>c.st==='in'&&!c.held).acc;
 f['iss-m']=stu.id;f['iss-a']=acc;X.renderAll();ok(/Due date if issued now/.test(els.main.innerHTML),'issue preview');
 await X.ACT.issue({});await flush();ok(X.list('loans').some(l=>l.acc===acc&&!l.ret&&l.member===stu.id),'issued via UI');ok(f['iss-a']==='','acc cleared');
 ok(/Books with/.test(els.main.innerHTML),'member loans shown');
 f['ret-a']=acc;X.renderAll();ok(/on time/.test(els.main.innerHTML),'return preview');await X.ACT.return({});await flush();ok(X.list('loans').some(l=>l.acc===acc&&l.ret),'returned via UI');
 // persisted to localStorage
 ok(store['cselib-data-v1']&&JSON.parse(store['cselib-data-v1']).loans,'saved local');
 // renew flow
 const al=X.list('loans').find(l=>!l.ret&&l.book!=='B040'&&l.book!=='B007');await X.ACT.renew({id:al.id});await flush();ok(X.D.loans[al.id].renew>=1,'renewed');
 const hl=X.list('loans').find(l=>!l.ret&&l.book==='B040');await X.ACT.renew({id:hl.id});ok(X.UI.dlg&&X.UI.dlg.kind==='confirm','renew needs confirm');await X.ACT.confirmyes();await flush();ok(X.D.loans[hl.id].renew>=1,'renew override');
 // book add
 X.ACT.bookedit({});f['d-title']='Engineering a Compiler';f['d-authors']='Keith Cooper';f['d-n']='2';f['d-course']='CST302';await X.ACT.booksave({});await flush();const nb=X.list('books').find(x=>x.title==='Engineering a Compiler');ok(nb&&nb.copies.length===2,'book added '+(nb&&nb.copies.map(c=>c.acc)));
 ok(X.UI.dlg.kind==='book','opened book after add');
 await X.ACT.addcopy({id:nb.id});ok(X.D.books[nb.id].copies.length===3,'copy added');
 // member add
 X.ACT.memberedit({});f['d-name']='Test Student';f['d-reg']='asi24cs999';f['d-sem']='S6';await X.ACT.membersave({});await flush();ok(X.D.members['ASI24CS999']&&X.D.accounts['ASI24CS999'],'member added');
 // hold via dialog
 X.ACT.book({id:'B007'});f['d-hm']='ASI24CS999';await X.ACT.hold({id:'B007'});await flush();ok(X.list('holds').some(h=>h.book==='B007'&&h.member==='ASI24CS999'),'hold placed');
 // student hold
 X.UI.role='student';X.ACT.book({id:'B040'});f['d-hm']='ASI24CS999';await X.ACT.hold({id:'B040'});await flush();ok(X.list('holds').some(h=>h.book==='B040'&&h.member==='ASI24CS999'),'student hold placed');
 f.me='ASI24CS999';await X.ACT.meset();loc.hash='account';X.renderAll();ok(/Hello, Test Student/.test(els.main.innerHTML),'account view');ok(/Your reservations/.test(els.main.innerHTML)&&/Waiting, position/.test(els.main.innerHTML),'account holds');
 X.UI.role='librarian';
 // fines
 const fd=X.list('fines').find(x=>x.st==='due');await X.ACT.pay({id:fd.id});await flush();ok(X.D.fines[fd.id].st==='paid','pay');
 const fd2=X.list('fines').find(x=>x.st==='due');X.ACT.waive({id:fd2.id});await X.ACT.confirmyes();await flush();ok(X.D.fines[fd2.id].st==='waived','waive');
 X.ACT.fineadd({id:'ASI24CS999'});f['d-fm']='ASI24CS999';f['d-fa']='50';await X.ACT.fineaddgo();await flush();ok(X.list('fines').some(x=>x.member==='ASI24CS999'&&x.amt===50),'fine added');
 // gate
 f['g-m']='ASI24CS999';await X.ACT.checkin();await flush();const v=X.list('visits').find(x=>x.member==='ASI24CS999');ok(v&&!v.out,'checkin');await X.ACT.checkout({id:v.id});await flush();ok(X.D.visits[v.id].out,'checkout');
 // holds actions
 const w=X.list('holds').find(x=>x.st==='waiting'&&X.D.books[x.book].copies.some(c=>c.st==='in'&&!c.held));if(w){await X.ACT.holdaside({id:w.id});await flush();ok(X.D.holds[w.id].st==='ready','set aside')}
 // notices & eres
 X.ACT.noticeedit({});f['d-nt']='Test notice';f['d-nb']='Body';f['d-np']=true;await X.ACT.noticesave({});await flush();ok(X.list('notices').some(n=>n.title==='Test notice'&&n.pin),'notice');
 X.ACT.eresedit({});f['d-et']='Bad';f['d-eu']='http://x.com';await X.ACT.eressave({});ok(!X.list('eres').some(e=>e.title==='Bad'),'http refused');f['d-eu']='https://nptel.ac.in/courses';await X.ACT.eressave({});await flush();ok(X.list('eres').some(e=>e.title==='Bad'),'https saved');
 // delete
 const en=X.list('eres').find(e=>e.title==='Bad');X.ACT.del({id:en.id,x:'eres'});await X.ACT.confirmyes();await flush();ok(!X.D.eres[en.id],'deleted');
 // settings
 loc.hash='settings';X.renderAll();f['s-finePerDay']='2';await X.ACT.savesettings();await flush();ok(X.D.settings.main.finePerDay===2,'settings saved');ok(X.D.settings.main.courses.length>10,'courses kept');
 // exports
 for(const k of ['books','accession','members','overdue','fines','visits','loans']){const [fn,rows]=X.exportRows(k);ok(rows.length>1,'export '+k+' rows '+rows.length)}
 await X.ACT.export({x:'books'});ok(X.UI.dlg.kind==='text','export shows text');
 // import
 X.ACT.bookimport();f['d-csv']='title,authors\nTest Import Book,Someone,,,2020,Testing,CST302,Text book,1,100,Rack 9';await X.ACT.bookimportgo();await flush();ok(X.list('books').some(b=>b.title==='Test Import Book'),'import');
 // lost
 const ll=X.list('loans').find(l=>!l.ret);X.ACT.lost({id:ll.id});await X.ACT.confirmyes();await flush();ok(X.D.loans[ll.id].lost,'lost');
 // rerender all after changes
 for(const r of libRoutes){loc.hash=r;X.renderAll();const bb=tagsBalanced(els.main.innerHTML);ok(!bb,'after '+r+' '+bb)}
 // search via hero
 loc.hash='home';X.renderAll();f.hq='compiler';X.ACT.hsearch();ok(X.UI.route==='catalogue'&&/Compilers/.test(els.main.innerHTML),'hero search');
 // wipe
 X.ACT.wipe();f['d-typed']='DELETE';await X.ACT.confirmyes();await flush();ok(Object.keys(X.D.books).length===0,'wiped');loc.hash='dashboard';X.renderAll();ok(/catalogue is empty/.test(els.main.innerHTML),'empty dashboard');
 for(const r of libRoutes){loc.hash=r;try{X.renderAll();ok(!tagsBalanced(els.main.innerHTML),'empty '+r)}catch(e){fail++;console.log('EMPTY ERR',r,e.message)}}
 X.ACT.sample();await X.ACT.confirmyes();await flush();await flush();ok(Object.keys(X.D.books).length===52,'sample reload');
 console.log('pass',pass,'fail',fail);process.exit(fail?1:0)})().catch(e=>{console.log('CRASH',e.stack);process.exit(1)});
