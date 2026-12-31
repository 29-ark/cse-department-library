const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(process.argv[2],'utf8');
const mm=src.match(/\/\*CORE-START\*\/([\s\S]*?)\/\*CORE-END\*\//);
const ctx={structuredClone,console,Math,Date,String,Number,Object,Array,JSON,parseInt};vm.createContext(ctx);
vm.runInContext(mm[1]+';this.API={D,T,S,sampleData,sampleAccounts,issue,returnCopy,renew,markLost,placeHold,setAside,cancelHold,payFine,addFine,checkIn,checkOut,stats,monthly,topBooks,search,importBooks,importMembers,findCopy,bookAvail,queue,holdState,list,COLS,addD,memberOwes,checkIssue,csv,parseCSV,accountDoc};',ctx);
const A=ctx.API;const t='2026-12-31';A.T.now=()=>new Date(2026,11,31,10,30);
let out=A.sampleAccounts(A.sampleData(t),t);
for(const c of A.COLS)A.D[c]=JSON.parse(JSON.stringify(out[c]));
const cnt={};for(const c of A.COLS)cnt[c]=Object.keys(out[c]).length;console.log('counts',cnt);
let pass=0,fail=0;const ok=(c,msg)=>{if(c)pass++;else{fail++;console.log('FAIL',msg)}};
// consistency: every out copy has exactly one active loan
for(const [bid,b] of Object.entries(A.D.books))for(const c of b.copies){const al=A.list('loans').filter(l=>l.acc===c.acc&&!l.ret);ok(c.st==='out'?al.length===1:al.length===0,'copy/loan mismatch '+c.acc+' '+c.st+' '+al.length)}
const st=A.stats(t);console.log('stats',st);
ok(st.over>0,'some overdue');ok(st.ready===1,'one ready hold');
// issue to student
const stu=A.list('members').filter(x=>x.kind==='student')[29].id;const m=A.D.members[stu];console.log('member',stu,m&&m.name);
let f=A.D.books.B017.copies.find(c=>c.st==='in');let r=A.issue(stu,f.acc,{t});console.log(r.msg);ok(r.ok,'issue ok');ok(A.D.books.B017.copies.find(c=>c.acc===f.acc).st==='out','copy out');
ok(A.D.accounts[stu].loans.length>=1,'account sync');
r=A.issue(stu,f.acc,{t});ok(!r.ok&&/already issued/.test(r.msg),'double issue blocked: '+r.msg);
// reference blocked
r=A.issue(stu,A.D.books.B002.copies[0].acc,{t});ok(!r.ok&&/inside the library/.test(r.msg),'reference blocked');
// held copy blocked for others
const held=A.D.books.B013.copies.find(c=>c.held);r=A.issue(stu,held.acc,{t});ok(!r.ok&&/set aside/.test(r.msg),'held blocked '+r.msg);
// held copy issues to its holder and fulfils hold
const hm=held.held;r=A.issue(hm,held.acc,{t,override:true});console.log(r.msg);ok(r.ok,'holder issue');ok(A.D.holds.H003.st==='done','hold done');
// limit
const lim=A.list('members').filter(x=>x.kind==='student')[30].id;for(let i=0;i<6;i++){const bb=Object.entries(A.D.books).find(([id,b])=>b.cat==='Text book'&&b.copies.some(c=>c.st==='in'&&!c.held)&&!A.list('loans').some(l=>l.member===lim&&!l.ret&&l.book===id));const cc=bb[1].copies.find(c=>c.st==='in'&&!c.held);r=A.issue(lim,cc.acc,{t,override:true});if(!r.ok){console.log('stop at',i,r.msg);break}}
ok(/limit is 5/.test(r.msg),'limit enforced');
// return late -> fine
const late=A.list('loans').find(l=>!l.ret&&l.due<t);const before=A.list('fines').length;r=A.returnCopy(late.acc,{t});console.log(r.msg);ok(r.ok&&r.fineDays>0&&A.list('fines').length===before+1,'late fine');
// return Compilers copy -> first waiting hold ready
const comp=A.list('loans').find(l=>!l.ret&&l.book==='B007');r=A.returnCopy(comp.acc,{t});console.log(r.msg);ok(A.D.holds.H001.st==='ready'&&A.D.books.B007.copies.find(c=>c.acc===comp.acc).held===A.D.holds.H001.member,'hold ready on return');
// cancel ready hold -> passes to next
r=A.cancelHold('H001',{t});console.log(r.msg);ok(A.D.holds.H002.st==='ready','passed to next');
// renew blocked by waiting hold? B040 has waiting hold H004
const ln=A.list('loans').find(l=>!l.ret&&l.book==='B040');r=A.renew(ln.id,{t});ok(r.needOverride,'renew needs override due to hold');r=A.renew(ln.id,{t,override:true});ok(r.ok,'renew override '+r.msg);
// renew limit
const l2=A.list('loans').find(l=>!l.ret&&l.book!=='B040'&&l.book!=='B007');A.renew(l2.id,{t});A.renew(l2.id,{t});r=A.renew(l2.id,{t});ok(!r.ok&&/limit/.test(r.msg),'renew limit '+r.msg);
// lost
const l3=A.list('loans').find(l=>!l.ret);r=A.markLost(l3.id,{t});console.log(r.msg);ok(r.ok,'lost');
// pay fine
const fd=A.list('fines').find(x=>x.st==='due');r=A.payFine(fd.id,{t});console.log(r.msg);ok(A.D.fines[fd.id].st==='paid','paid');
// hold place
r=A.placeHold('B007',stu,{t});ok(r.ok,'hold '+r.msg);r=A.placeHold('B007',stu,{t});ok(!r.ok,'dup hold');r=A.placeHold('B002',stu,{t});ok(!r.ok,'ref hold blocked');
// set aside on shelf
const hb=A.placeHold('B017',lim,{t});r=A.setAside(hb.id,{t});ok(r.ok,'set aside '+r.msg);
// gate
r=A.checkIn(stu,'Reading',{t});ok(r.ok,'checkin');r=A.checkIn(stu,'Reading',{t});ok(!r.ok,'double checkin');
// search
ok(A.search('compiler').length>=1,'search compiler');ok(A.search('',{course:'CST301'}).length===4,'course filter');ok(A.search('9780262033848').length===1,'isbn search');ok(A.search('',{sem:'S6'}).length>0,'sem filter');
// import
r=A.importBooks('title,authors\n"Engineering a Compiler","Keith Cooper, Linda Torczon",9780120884780,Morgan Kaufmann,2011,Compilers,CST302,Text book,2,900,Rack 3A\n',t);console.log(r.msg);ok(r.ok&&r.writes.length===1,'import books');
r=A.importMembers('Name,Reg\nTest Student,ASI24CS999,student,2024-28,S6,A\nAditya,ASI23CS010\n',t);console.log(r.msg);ok(r.ok&&/Skipped 1/.test(r.msg),'import members');
ok(A.parseCSV('a,"b,c",d\n1,2,3').length===2,'csv parse');
console.log('monthly',JSON.stringify(A.monthly(t)));console.log('top',A.topBooks(3).map(x=>x.title+':'+x.n));
console.log('pass',pass,'fail',fail);process.exit(fail?1:0);
