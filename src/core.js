/*CORE-START*/
const COLS=['books','members','loans','holds','fines','notices','eres','visits','accounts','settings'];
const D={};COLS.forEach(c=>D[c]={});
const DEF={loanStudent:14,loanFaculty:30,maxStudent:5,maxFaculty:10,finePerDay:1,maxRenew:2,holdDays:3,fineBlock:100,bookBankEnd:'2027-05-31',bookBankMax:1,lostFactor:2,hours:'8 AM to 8 PM',
courses:[
['MAT203','Discrete Mathematical Structures','S3'],['CST201','Data Structures','S3'],['CST203','Logic System Design','S3'],['CST205','Object Oriented Programming using Java','S3'],
['CST202','Computer Organisation and Architecture','S4'],['PCCST402','Database Management Systems','S4'],['PCCST403','Operating Systems','S4'],
['CST301','Formal Languages and Automata Theory','S5'],['CST303','Computer Networks','S5'],['CST305','System Software','S5'],['CST309','Management of Software Systems','S5'],
['CST302','Compiler Design','S6'],['CST304','Computer Graphics and Image Processing','S6'],['CST306','Algorithm Analysis and Design','S6'],['CST322','Data Analytics','S6'],
['CST401','Artificial Intelligence','S7'],['CST413','Machine Learning','S7'],['CST428','Block Chain Technologies','S8'],['CST402','Distributed Computing','S8'],
['PY-AI','Python for AI','Elective'],['GATE','GATE CSE preparation','All']]};
const CATS=['Text book','Reference','Book bank','Journal','CD / DVD','Project report'];
const T={now:()=>new Date()};
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>ymd(T.now());
const nowTime=()=>{const d=T.now();return pad(d.getHours())+':'+pad(d.getMinutes())};
const pd=s=>{const [y,m,d]=String(s).split('-').map(Number);return {y,m,d}};
const addD=(s,n)=>{const p=pd(s);return ymd(new Date(p.y,p.m-1,p.d+n))};
const diff=(a,b)=>{const x=pd(a),y=pd(b);return Math.round((Date.UTC(y.y,y.m-1,y.d)-Date.UTC(x.y,x.m-1,x.d))/864e5)};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fmt=s=>{if(!s)return '';const p=pd(s);return p.d+' '+MON[p.m-1]+' '+p.y};
const uid=p=>(p||'')+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const S=()=>({...DEF,...(D.settings.main||{})});
const list=c=>Object.entries(D[c]).map(([id,v])=>({id,...v}));
const norm=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const safeId=s=>String(s||'').trim().toUpperCase().replace(/[^A-Z0-9_.:@+~-]+/g,'-').slice(0,60);

function courseName(code){const c=S().courses.find(x=>x[0]===code);return c?c[1]:code||''}
function findCopy(acc){acc=String(acc||'').trim().toUpperCase();for(const [id,b] of Object.entries(D.books)){const c=(b.copies||[]).find(x=>x.acc===acc);if(c)return {bid:id,book:b,copy:c}}return null}
function bookAvail(b){const cs=b.copies||[];const loanable=b.cat!=='Reference'&&b.cat!=='Journal';return {total:cs.length,inn:cs.filter(c=>c.st==='in'&&!c.held).length,out:cs.filter(c=>c.st==='out').length,held:cs.filter(c=>c.st==='in'&&c.held).length,lost:cs.filter(c=>c.st==='lost'||c.st==='withdrawn').length,loanable,next:cs.filter(c=>c.st==='out'&&c.due).map(c=>c.due).sort()[0]||''}}
function nextAcc(){let m=0;for(const b of Object.values(D.books))for(const c of b.copies||[]){const n=parseInt(String(c.acc).replace(/\D/g,''),10);if(n>m)m=n}return n=>'CSE'+String(m+n).padStart(4,'0')}
function activeLoans(mid){return list('loans').filter(l=>l.member===mid&&!l.ret)}
function overdueDays(l,t){t=t||today();const end=l.ret||t;return Math.max(0,diff(l.due,end))}
function accrued(l,t){return l.ret?0:overdueDays(l,t)*S().finePerDay}
function finesDue(mid){return list('fines').filter(f=>f.member===mid&&f.st==='due').reduce((a,f)=>a+Number(f.amt||0),0)}
function memberOwes(mid,t){return finesDue(mid)+activeLoans(mid).reduce((a,l)=>a+accrued(l,t),0)}
function holdState(h,t){t=t||today();if(h.st==='ready'&&h.expires&&h.expires<t)return 'expired';return h.st}
function queue(bid){return list('holds').filter(h=>h.book===bid&&(h.st==='waiting'||h.st==='ready')).sort((a,b)=>(a.placed+a.id).localeCompare(b.placed+b.id))}
function limitFor(m){const s=S();return m.kind==='faculty'||m.kind==='staff'?s.maxFaculty:s.maxStudent}
function dueFor(m,book,t){const s=S();if(book.cat==='Book bank'&&m.kind==='student'){const e=s.bookBankEnd;return e&&e>t?e:addD(t,s.loanStudent)}return addD(t,m.kind==='student'?s.loanStudent:s.loanFaculty)}

function accountDoc(mid,t){const m=D.members[mid];if(!m)return null;t=t||today();
 return {name:m.name,kind:m.kind,sem:m.sem||'',batch:m.batch||'',active:m.active!==false,
  loans:activeLoans(mid).map(l=>({t:(D.books[l.book]||{}).title||'',acc:l.acc,out:l.out,due:l.due,renew:l.renew||0})),
  fineDue:finesDue(mid),updated:t}}
const W=(c,id,d)=>({c,id,d});
function acctW(mid,t){const a=accountDoc(mid,t);return a?[W('accounts',mid,a)]:[]}

/* Each operation checks the rules, changes D in a copy and returns {ok,msg,writes} */
function checkIssue(mid,acc,t){t=t||today();const s=S();const e=[],w=[];const m=D.members[mid];
 if(!m){e.push('No member with that register number or ID.');return {e,w}}
 if(m.active===false)e.push(m.name+'\'s membership is inactive.');
 const f=findCopy(acc);if(!f){e.push('No copy with accession number '+String(acc).toUpperCase()+'.');return {e,w,m}}
 const {book,copy}=f;
 if(book.cat==='Reference'||book.cat==='Journal')e.push('This is a '+book.cat.toLowerCase()+' copy, for use inside the library only.');
 if(copy.st==='out'){const l=list('loans').find(x=>x.acc===copy.acc&&!x.ret);e.push('This copy is already issued'+(l&&D.members[l.member]?' to '+D.members[l.member].name:'')+', due '+fmt(copy.due)+'.')}
 if(copy.st==='lost'||copy.st==='withdrawn'||copy.st==='damaged')e.push('This copy is marked '+copy.st+'.');
 if(copy.held&&copy.held!==mid)e.push('This copy is set aside for '+((D.members[copy.held]||{}).name||copy.held)+' (reservation).');
 const al=activeLoans(mid);
 if(al.length>=limitFor(m))e.push(m.name+' already has '+al.length+' books, the limit is '+limitFor(m)+'.');
 if(book.cat==='Book bank'&&m.kind==='student'&&al.filter(l=>(D.books[l.book]||{}).cat==='Book bank').length>=s.bookBankMax)e.push('Students may hold '+s.bookBankMax+' book bank book at a time.');
 if(al.some(l=>l.book===f.bid))w.push(m.name+' already has a copy of this title.');
 const od=al.filter(l=>l.due<t);if(od.length)w.push(m.name+' has '+od.length+' overdue book'+(od.length>1?'s':'')+'.');
 const owe=memberOwes(mid,t);if(owe>=s.fineBlock)w.push(m.name+' owes ₹'+owe+' in fines (block level ₹'+s.fineBlock+').');
 const q=queue(f.bid).filter(h=>h.member!==mid&&h.st==='waiting');if(q.length&&!copy.held&&bookAvail(book).inn<=q.length)w.push(q.length+' member'+(q.length>1?'s are':' is')+' waiting for this title.');
 return {e,w,m,f}}

function issue(mid,acc,opt){opt=opt||{};const t=opt.t||today();const c=checkIssue(mid,acc,t);
 if(c.e.length)return {ok:false,msg:c.e.join(' '),writes:[]};
 if(c.w.length&&!opt.override)return {ok:false,needOverride:true,msg:c.w.join(' '),writes:[]};
 const {m,f}=c;const due=dueFor(m,f.book,t);const id=uid('L');
 const loan={acc:f.copy.acc,book:f.bid,member:mid,out:t,due,ret:null,renew:0,time:nowTime()};
 const book=structuredClone(f.book);const cp=book.copies.find(x=>x.acc===f.copy.acc);cp.st='out';cp.due=due;delete cp.held;
 const ws=[W('loans',id,loan),W('books',f.bid,book)];
 const h=list('holds').find(x=>x.book===f.bid&&x.member===mid&&(x.st==='ready'||x.st==='waiting'));
 if(h){const {id:hid,...hd}=h;ws.push(W('holds',hid,{...hd,st:'done',doneOn:t}))}
 apply(ws);const a=acctW(mid,t);apply(a);
 return {ok:true,msg:'Issued '+f.book.title+' ('+f.copy.acc+') to '+m.name+', due '+fmt(due)+'.',writes:ws.concat(a),loanId:id,due}}

function returnCopy(acc,opt){opt=opt||{};const t=opt.t||today();const s=S();const f=findCopy(acc);
 if(!f)return {ok:false,msg:'No copy with accession number '+String(acc).toUpperCase()+'.',writes:[]};
 const l=list('loans').find(x=>x.acc===f.copy.acc&&!x.ret);
 if(!l)return {ok:false,msg:f.copy.acc+' is not issued to anyone.',writes:[]};
 const {id:lid,...ld}=l;const days=overdueDays(l,t);const ws=[W('loans',lid,{...ld,ret:t,retTime:nowTime()})];let msg='Returned '+f.book.title+' ('+f.copy.acc+').';
 if(days>0){const amt=days*s.finePerDay;ws.push(W('fines',uid('F'),{member:l.member,loan:lid,amt,why:'Overdue '+days+' day'+(days>1?'s':''),book:f.bid,date:t,st:'due'}));msg+=' '+days+' day'+(days>1?'s':'')+' late, fine ₹'+amt+'.'}
 if(opt.damaged){const amt=Math.round(Number(f.book.price||0)*s.lostFactor);ws.push(W('fines',uid('F'),{member:l.member,loan:lid,amt,why:'Damaged book',book:f.bid,date:t,st:'due'}));msg+=' Damage fine ₹'+amt+'.'}
 const book=structuredClone(f.book);const cp=book.copies.find(x=>x.acc===f.copy.acc);cp.st=opt.damaged?'damaged':'in';delete cp.due;
 let holdFor=null;
 if(!opt.damaged){const q=queue(f.bid).filter(h=>h.st==='waiting');if(q.length){const h=q[0];const {id:hid,...hd}=h;cp.held=h.member;ws.push(W('holds',hid,{...hd,st:'ready',readyOn:t,acc:cp.acc,expires:addD(t,s.holdDays)}));holdFor=D.members[h.member];msg+=' Keep it aside: reserved for '+(holdFor?holdFor.name:h.member)+' until '+fmt(addD(t,s.holdDays))+'.'}}
 ws.push(W('books',f.bid,book));
 apply(ws);const a=acctW(l.member,t);apply(a);
 return {ok:true,msg,writes:ws.concat(a),fineDays:days,holdFor}}

function renew(lid,opt){opt=opt||{};const t=opt.t||today();const s=S();const l=D.loans[lid];
 if(!l||l.ret)return {ok:false,msg:'This loan is not active.',writes:[]};
 const m=D.members[l.member]||{};const book=D.books[l.book];
 if((l.renew||0)>=s.maxRenew)return {ok:false,msg:'Already renewed '+(l.renew||0)+' times, the limit is '+s.maxRenew+'.',writes:[]};
 const q=queue(l.book).filter(h=>h.st==='waiting'&&h.member!==l.member);
 if(q.length&&!opt.override)return {ok:false,needOverride:true,msg:q.length+' member'+(q.length>1?'s are':' is')+' waiting for this title.',writes:[]};
 const ws=[];const days=overdueDays(l,t);
 if(days>0)ws.push(W('fines',uid('F'),{member:l.member,loan:lid,amt:days*s.finePerDay,why:'Overdue '+days+' day'+(days>1?'s':'')+' (at renewal)',book:l.book,date:t,st:'due'}));
 const due=dueFor(m,book||{},t);
 ws.push(W('loans',lid,{...l,due,renew:(l.renew||0)+1,lastRenew:t}));
 if(book){const b=structuredClone(book);const cp=b.copies.find(x=>x.acc===l.acc);if(cp)cp.due=due;ws.push(W('books',l.book,b))}
 apply(ws);const a=acctW(l.member,t);apply(a);
 return {ok:true,msg:'Renewed until '+fmt(due)+(days>0?'. Overdue fine ₹'+days*s.finePerDay+' added.':'.'),writes:ws.concat(a),due}}

function markLost(lid,opt){opt=opt||{};const t=opt.t||today();const s=S();const l=D.loans[lid];
 if(!l||l.ret)return {ok:false,msg:'This loan is not active.',writes:[]};
 const book=D.books[l.book];const price=Number((book||{}).price||0);const days=overdueDays(l,t);
 const ws=[W('loans',lid,{...l,ret:t,lost:true})];
 const amt=Math.round(price*s.lostFactor)+days*s.finePerDay;
 ws.push(W('fines',uid('F'),{member:l.member,loan:lid,amt,why:'Lost book ('+s.lostFactor+'× price ₹'+price+(days?' + '+days+' days overdue':'')+')',book:l.book,date:t,st:'due'}));
 if(book){const b=structuredClone(book);const cp=b.copies.find(x=>x.acc===l.acc);if(cp){cp.st='lost';delete cp.due}ws.push(W('books',l.book,b))}
 apply(ws);const a=acctW(l.member,t);apply(a);
 return {ok:true,msg:'Marked lost. Fine ₹'+amt+'.',writes:ws.concat(a)}}

function placeHold(bid,mid,opt){opt=opt||{};const t=opt.t||today();const m=D.members[mid];const b=D.books[bid];
 if(!b)return {ok:false,msg:'Book not found.',writes:[]};
 if(!opt.student&&!m)return {ok:false,msg:'No member with that register number or ID.',writes:[]};
 if(b.cat==='Reference'||b.cat==='Journal')return {ok:false,msg:'Reference books and journals cannot be reserved. They are for use inside the library.',writes:[]};
 if(queue(bid).some(h=>h.member===mid))return {ok:false,msg:'There is already a reservation for this member on this title.',writes:[]};
 const id=uid('H');const ws=[W('holds',id,{book:bid,member:mid,placed:t,st:'waiting',name:opt.name||(m&&m.name)||''})];
 apply(ws);const pos=queue(bid).filter(h=>h.st==='waiting').length;
 return {ok:true,msg:'Reserved. Position '+pos+' in the queue.',writes:ws,id}}

function setAside(hid,opt){opt=opt||{};const t=opt.t||today();const s=S();const h=D.holds[hid];if(!h)return {ok:false,msg:'Reservation not found.',writes:[]};
 const b=D.books[h.book];const cp=b&&b.copies.find(c=>c.st==='in'&&!c.held);if(!cp)return {ok:false,msg:'No copy is on the shelf right now.',writes:[]};
 const nb=structuredClone(b);nb.copies.find(c=>c.acc===cp.acc).held=h.member;
 const ws=[W('books',h.book,nb),W('holds',hid,{...h,st:'ready',readyOn:t,acc:cp.acc,expires:addD(t,s.holdDays)})];apply(ws);
 return {ok:true,msg:'Copy '+cp.acc+' set aside until '+fmt(addD(t,s.holdDays))+'.',writes:ws}}

function cancelHold(hid,opt){opt=opt||{};const t=opt.t||today();const s=S();const h=D.holds[hid];if(!h)return {ok:false,msg:'Reservation not found.',writes:[]};
 const ws=[W('holds',hid,{...h,st:opt.expired?'expired':'cancelled',endOn:t})];let msg=opt.expired?'Reservation released.':'Reservation cancelled.';
 if(h.st==='ready'&&h.acc&&!opt.student){const b=D.books[h.book];if(b){const nb=structuredClone(b);const cp=nb.copies.find(c=>c.acc===h.acc);if(cp&&cp.held===h.member){delete cp.held;
  const nxt=queue(h.book).filter(x=>x.st==='waiting'&&x.id!==hid)[0];
  if(nxt){cp.held=nxt.member;const {id:nid,...nd}=nxt;ws.push(W('holds',nid,{...nd,st:'ready',readyOn:t,acc:cp.acc,expires:addD(t,s.holdDays)}));msg+=' Copy passed to '+((D.members[nxt.member]||{}).name||nxt.member)+'.'}}
  ws.push(W('books',h.book,nb))}}
 apply(ws);return {ok:true,msg,writes:ws}}

function payFine(fid,opt){opt=opt||{};const t=opt.t||today();const f=D.fines[fid];if(!f||f.st!=='due')return {ok:false,msg:'This fine is not due.',writes:[]};
 const n=list('fines').filter(x=>x.receipt).length+1;
 const ws=[W('fines',fid,{...f,st:opt.waive?'waived':'paid',paidOn:t,receipt:opt.waive?'':'R'+t.slice(2,4)+String(n).padStart(4,'0'),note:opt.note||''})];apply(ws);const a=acctW(f.member,t);apply(a);
 return {ok:true,msg:opt.waive?'Fine waived.':'Payment of ₹'+f.amt+' recorded, receipt '+ws[0].d.receipt+'.',writes:ws.concat(a)}}
function addFine(mid,amt,why,opt){opt=opt||{};const t=opt.t||today();if(!D.members[mid])return {ok:false,msg:'No member with that ID.',writes:[]};amt=Math.round(Number(amt));if(!(amt>0))return {ok:false,msg:'Enter an amount above zero.',writes:[]};
 const ws=[W('fines',uid('F'),{member:mid,amt,why:why||'Other',date:t,st:'due'})];apply(ws);const a=acctW(mid,t);apply(a);return {ok:true,msg:'Fine of ₹'+amt+' added.',writes:ws.concat(a)}}

function checkIn(mid,purpose,opt){opt=opt||{};const t=opt.t||today();const m=D.members[mid];if(!m)return {ok:false,msg:'No member with that register number or ID.',writes:[]};
 if(list('visits').some(v=>v.member===mid&&v.date===t&&!v.out))return {ok:false,msg:m.name+' is already inside.',writes:[]};
 const ws=[W('visits',uid('V'),{member:mid,date:t,in:opt.time||nowTime(),out:null,purpose:purpose||'Reading'})];apply(ws);return {ok:true,msg:m.name+' checked in.',writes:ws}}
function checkOut(vid,opt){opt=opt||{};const v=D.visits[vid];if(!v||v.out)return {ok:false,msg:'Already checked out.',writes:[]};const ws=[W('visits',vid,{...v,out:opt.time||nowTime()})];apply(ws);return {ok:true,msg:'Checked out.',writes:ws}}

function apply(ws){for(const w of ws){if(w.d===null)delete D[w.c][w.id];else D[w.c][w.id]=w.d}}

/* Reports */
function stats(t){t=t||today();const L=list('loans');const bs=Object.values(D.books);
 const copies=bs.reduce((a,b)=>a+(b.copies||[]).length,0);
 return {titles:bs.length,copies,members:list('members').filter(m=>m.active!==false).length,
  out:L.filter(l=>!l.ret).length,over:L.filter(l=>!l.ret&&l.due<t).length,issuedToday:L.filter(l=>l.out===t).length,returnedToday:L.filter(l=>l.ret===t).length,
  dueToday:L.filter(l=>!l.ret&&l.due===t).length,finesDue:list('fines').filter(f=>f.st==='due').reduce((a,f)=>a+Number(f.amt),0)+L.filter(l=>!l.ret).reduce((a,l)=>a+accrued(l,t),0),
  collected:list('fines').filter(f=>f.st==='paid').reduce((a,f)=>a+Number(f.amt),0),
  ready:list('holds').filter(h=>holdState(h,t)==='ready').length,waiting:list('holds').filter(h=>h.st==='waiting').length,
  inside:list('visits').filter(v=>v.date===t&&!v.out).length,visitsToday:list('visits').filter(v=>v.date===t).length}}
function monthly(t,n){t=t||today();n=n||6;const p=pd(t);const out=[];for(let i=n-1;i>=0;i--){const d=new Date(p.y,p.m-1-i,1);const k=d.getFullYear()+'-'+pad(d.getMonth()+1);out.push({k,label:MON[d.getMonth()]+' '+String(d.getFullYear()).slice(2),n:list('loans').filter(l=>l.out.slice(0,7)===k).length})}return out}
function topBooks(n){const c={};for(const l of list('loans'))c[l.book]=(c[l.book]||0)+1;return Object.entries(c).filter(([b])=>D.books[b]).sort((a,b)=>b[1]-a[1]).slice(0,n||10).map(([b,k])=>({id:b,title:D.books[b].title,n:k}))}
function byKey(fn){const c={};for(const l of list('loans')){const k=fn(l);if(k)c[k]=(c[k]||0)+1}return Object.entries(c).sort((a,b)=>b[1]-a[1])}

/* Search */
function search(q,f){f=f||{};const words=norm(q).split(' ').filter(Boolean);
 const sc=f.scope&&f.scope!=='all'?f.scope:'';return list('books').filter(b=>{const hay=norm(sc==='title'?b.title:sc==='author'?b.authors:sc==='isbn'?b.isbn:sc==='course'?b.course+' '+courseName(b.course):sc==='subject'?b.subject:[b.title,b.authors,b.isbn,b.publisher,b.subject,b.course,courseName(b.course),(b.copies||[]).map(c=>c.acc).join(' ')].join(' '));
  if(words.some(w=>!hay.includes(w)))return false;
  if(f.course&&b.course!==f.course)return false;if(f.cat&&b.cat!==f.cat)return false;
  if(f.sem){const c=S().courses.find(x=>x[0]===b.course);if(!c||c[2]!==f.sem)return false}
  if(f.avail&&bookAvail(b).inn===0)return false;return true})
 .sort((a,b)=>f.sort==='new'?String(b.added).localeCompare(String(a.added)):f.sort==='year'?(b.year||0)-(a.year||0):a.title.localeCompare(b.title))}

/* CSV */
function csv(rows){return rows.map(r=>r.map(v=>{v=v==null?'':String(v);return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v}).join(',')).join('\n')}
function parseCSV(text){const rows=[];let row=[],v='',q=false;for(let i=0;i<text.length;i++){const ch=text[i];
 if(q){if(ch==='"'){if(text[i+1]==='"'){v+='"';i++}else q=false}else v+=ch}
 else if(ch==='"')q=true;else if(ch===','||ch==='\t'){row.push(v);v=''}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&text[i+1]==='\n')i++;row.push(v);rows.push(row);row=[];v=''}else v+=ch}
 if(v!==''||row.length){row.push(v);rows.push(row)}return rows.filter(r=>r.some(x=>x.trim()!==''))}
function importBooks(text,t){t=t||today();const rows=parseCSV(text);if(!rows.length)return {ok:false,msg:'Nothing to import.',writes:[]};
 let start=0;if(/title/i.test(rows[0][0]||''))start=1;const na=nextAcc();let k=0;const ws=[];
 for(const r of rows.slice(start)){const [title,authors,isbn,publisher,year,subject,course,cat,copies,price,shelf]=r.map(x=>(x||'').trim());if(!title)continue;
  const n=Math.max(1,Math.min(50,parseInt(copies,10)||1));const cs=[];for(let i=0;i<n;i++)cs.push({acc:na(++k),st:'in'});
  ws.push(W('books',uid('B'),{title,authors,isbn,publisher,year:parseInt(year,10)||'',subject,course,cat:CATS.includes(cat)?cat:'Text book',price:Number(price)||0,shelf,added:t,copies:cs}))}
 apply(ws);return {ok:true,msg:'Imported '+ws.length+' title'+(ws.length===1?'':'s')+' with '+k+' copies.',writes:ws}}
function importMembers(text,t){t=t||today();const rows=parseCSV(text);let start=0;if(rows[0]&&/name/i.test(rows[0][0]||''))start=1;const ws=[];const skip=[];
 for(const r of rows.slice(start)){const [name,reg,kind,batch,sem,div,email,phone]=r.map(x=>(x||'').trim());if(!name||!reg)continue;const id=safeId(reg);
  if(D.members[id]){skip.push(id);continue}
  const k=/fac|teach|staff/i.test(kind)?(/staff/i.test(kind)?'staff':'faculty'):'student';
  ws.push(W('members',id,{name,reg:id,kind:k,batch,sem,div,email,phone,active:true,joined:t}))}
 apply(ws);const a=ws.flatMap(w=>acctW(w.id,t));apply(a);
 return {ok:ws.length>0,msg:'Added '+ws.length+' member'+(ws.length===1?'':'s')+(skip.length?'. Skipped '+skip.length+' already on the list ('+skip.slice(0,5).join(', ')+(skip.length>5?'…':'')+').':'.'),writes:ws.concat(a)}}

/* Sample data: plausible CSE books for KTU courses, made-up members and loans */
function sampleData(t){t=t||today();let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;const pick=a=>a[Math.floor(rnd()*a.length)];
 const B=[
 ['Operating System Concepts','Abraham Silberschatz, Peter B. Galvin, Greg Gagne','9781118063330','Wiley',2012,'Operating systems','PCCST403','Text book',4,950],
 ['Modern Operating Systems','Andrew S. Tanenbaum, Herbert Bos','9780133591620','Pearson',2014,'Operating systems','PCCST403','Reference',2,1150],
 ['The Design of the UNIX Operating System','Maurice J. Bach','9780132017992','Prentice Hall',1986,'Operating systems','PCCST403','Text book',2,520],
 ['Database System Concepts','Abraham Silberschatz, Henry F. Korth, S. Sudarshan','9780078022159','McGraw Hill',2019,'Databases','PCCST402','Text book',4,1050],
 ['Fundamentals of Database Systems','Ramez Elmasri, Shamkant B. Navathe','9780133970777','Pearson',2015,'Databases','PCCST402','Text book',3,980],
 ['Database Management Systems','Raghu Ramakrishnan, Johannes Gehrke','9780072465631','McGraw Hill',2003,'Databases','PCCST402','Reference',1,890],
 ['Compilers: Principles, Techniques, and Tools','Alfred V. Aho, Monica S. Lam, Ravi Sethi, Jeffrey D. Ullman','9780321486813','Pearson',2006,'Compilers','CST302','Text book',4,899],
 ['System Software: An Introduction to Systems Programming','Leland L. Beck','9780201423006','Pearson',1997,'System software','CST305','Text book',3,640],
 ['Introduction to the Theory of Computation','Michael Sipser','9781133187790','Cengage',2012,'Theory of computation','CST301','Text book',3,760],
 ['Introduction to Automata Theory, Languages, and Computation','John E. Hopcroft, Rajeev Motwani, Jeffrey D. Ullman','9780321455369','Pearson',2006,'Theory of computation','CST301','Text book',3,720],
 ['An Introduction to Formal Languages and Automata','Peter Linz','9781284077247','Jones & Bartlett',2016,'Theory of computation','CST301','Book bank',2,690],
 ['Elements of the Theory of Computation','Harry R. Lewis, Christos H. Papadimitriou','9780132624787','Pearson',1997,'Theory of computation','CST301','Reference',1,560],
 ['Introduction to Algorithms','Thomas H. Cormen, Charles E. Leiserson, Ronald L. Rivest, Clifford Stein','9780262033848','MIT Press',2009,'Algorithms','CST306','Text book',4,1250],
 ['Algorithm Design','Jon Kleinberg, Éva Tardos','9780321295354','Pearson',2005,'Algorithms','CST306','Reference',1,880],
 ['Introduction to the Design and Analysis of Algorithms','Anany Levitin','9780132316811','Pearson',2011,'Algorithms','CST306','Book bank',3,650],
 ['Data Structures and Algorithm Analysis in C','Mark Allen Weiss','9780201498400','Pearson',1996,'Data structures','CST201','Text book',3,610],
 ['The C Programming Language','Brian W. Kernighan, Dennis M. Ritchie','9780131103627','Prentice Hall',1988,'Programming','CST201','Text book',3,390],
 ['Java: The Complete Reference','Herbert Schildt','9781260440232','McGraw Hill',2018,'Programming','CST205','Text book',3,760],
 ['Computer Networking: A Top-Down Approach','James F. Kurose, Keith W. Ross','9780133594140','Pearson',2016,'Networks','CST303','Text book',4,990],
 ['Computer Networks','Andrew S. Tanenbaum, David J. Wetherall','9780132126953','Pearson',2010,'Networks','CST303','Text book',3,870],
 ['Data Communications and Networking','Behrouz A. Forouzan','9780073376226','McGraw Hill',2012,'Networks','CST303','Book bank',2,720],
 ['Computer Organization and Design','David A. Patterson, John L. Hennessy','9780124077263','Morgan Kaufmann',2013,'Computer architecture','CST202','Text book',3,980],
 ['Computer System Architecture','M. Morris Mano','9780131755635','Pearson',1992,'Computer architecture','CST202','Book bank',2,560],
 ['Digital Design','M. Morris Mano, Michael D. Ciletti','9780132774208','Pearson',2012,'Digital logic','CST203','Text book',3,640],
 ['Discrete Mathematics and Its Applications','Kenneth H. Rosen','9780073383095','McGraw Hill',2011,'Mathematics','MAT203','Text book',4,830],
 ['Advanced Engineering Mathematics','Erwin Kreyszig','9780470458365','Wiley',2010,'Mathematics','MAT203','Reference',2,990],
 ['Artificial Intelligence: A Modern Approach','Stuart Russell, Peter Norvig','9780134610993','Pearson',2020,'Artificial intelligence','CST401','Text book',3,1190],
 ['Machine Learning','Tom M. Mitchell','9780070428072','McGraw Hill',1997,'Machine learning','CST413','Text book',3,620],
 ['Pattern Recognition and Machine Learning','Christopher M. Bishop','9780387310732','Springer',2006,'Machine learning','CST413','Reference',1,1450],
 ['Deep Learning','Ian Goodfellow, Yoshua Bengio, Aaron Courville','9780262035613','MIT Press',2016,'Machine learning','CST413','Reference',2,1350],
 ['Hands-On Machine Learning with Scikit-Learn, Keras, and TensorFlow','Aurélien Géron','9781492032649','O\'Reilly',2019,'Machine learning','PY-AI','Text book',3,1250],
 ['The Elements of Statistical Learning','Trevor Hastie, Robert Tibshirani, Jerome Friedman','9780387848570','Springer',2009,'Machine learning','CST322','Reference',1,1290],
 ['Data Mining: Concepts and Techniques','Jiawei Han, Micheline Kamber, Jian Pei','9780123814791','Morgan Kaufmann',2011,'Data analytics','CST322','Text book',3,890],
 ['Mining of Massive Datasets','Jure Leskovec, Anand Rajaraman, Jeffrey D. Ullman','9781107077232','Cambridge University Press',2014,'Data analytics','CST322','Text book',2,780],
 ['Python for Data Analysis','Wes McKinney','9781491957660','O\'Reilly',2017,'Data analytics','CST322','Text book',3,990],
 ['Hadoop: The Definitive Guide','Tom White','9781491901632','O\'Reilly',2015,'Big data','CST322','Reference',1,1100],
 ['Learning Python','Mark Lutz','9781449355739','O\'Reilly',2013,'Programming','PY-AI','Text book',3,1150],
 ['Speech and Language Processing','Daniel Jurafsky, James H. Martin','9780131873216','Pearson',2008,'Natural language processing','PY-AI','Reference',1,1050],
 ['Introduction to Information Retrieval','Christopher D. Manning, Prabhakar Raghavan, Hinrich Schütze','9780521865715','Cambridge University Press',2008,'Information retrieval','PY-AI','Reference',1,820],
 ['Bitcoin and Cryptocurrency Technologies','Arvind Narayanan, Joseph Bonneau, Edward Felten, Andrew Miller, Steven Goldfeder','9780691171692','Princeton University Press',2016,'Blockchain','CST428','Text book',3,690],
 ['Mastering Blockchain','Imran Bashir','','Packt',2020,'Blockchain','CST428','Text book',2,890],
 ['Cryptography and Network Security','William Stallings','9780134444284','Pearson',2017,'Security','CST428','Text book',3,830],
 ['Distributed Systems: Concepts and Design','George Coulouris, Jean Dollimore, Tim Kindberg, Gordon Blair','','Pearson',2011,'Distributed systems','CST402','Text book',2,920],
 ['Mastering Cloud Computing','Rajkumar Buyya, Christian Vecchiola, S. Thamarai Selvi','9780124114548','Morgan Kaufmann',2013,'Cloud computing','CST402','Text book',2,640],
 ['Cloud Computing: Concepts, Technology & Architecture','Thomas Erl, Zaigham Mahmood, Ricardo Puttini','9780133387520','Pearson',2013,'Cloud computing','CST402','Reference',1,780],
 ['Computer Graphics: C Version','Donald Hearn, M. Pauline Baker','9780135309247','Pearson',1997,'Computer graphics','CST304','Text book',3,590],
 ['Digital Image Processing','Rafael C. Gonzalez, Richard E. Woods','9780133356724','Pearson',2017,'Image processing','CST304','Text book',3,980],
 ['Software Engineering: A Practitioner\'s Approach','Roger S. Pressman, Bruce R. Maxim','9780078022128','McGraw Hill',2014,'Software engineering','CST309','Text book',3,870],
 ['Software Engineering','Ian Sommerville','9780133943030','Pearson',2015,'Software engineering','CST309','Book bank',2,760],
 ['GATE CSE Previous Year Solved Papers','Department of CSE collection','','Department copy',2026,'GATE preparation','GATE','Reference',2,450],
 ['IEEE Transactions on Knowledge and Data Engineering (bound volume 2025)','IEEE','','IEEE',2025,'Journals','CST322','Journal',1,0],
 ['B.Tech project reports 2025-26 (CSE)','Final year students, Department of CSE','','Department copy',2026,'Project reports','','Project report',2,0]];
 const out={books:{},members:{},loans:{},holds:{},fines:{},notices:{},eres:{},visits:{},accounts:{},settings:{main:{...DEF}}};
 let acc=0;const ids=[];
 B.forEach((r,i)=>{const id='B'+String(i+1).padStart(3,'0');ids.push(id);const cs=[];for(let k=0;k<r[8];k++)cs.push({acc:'CSE'+String(++acc).padStart(4,'0'),st:'in'});
  out.books[id]={title:r[0],authors:r[1],isbn:r[2],publisher:r[3],year:r[4],subject:r[5],course:r[6],cat:r[7],price:r[9],shelf:'Rack '+(1+Math.floor(i/6))+String.fromCharCode(65+i%3),added:addD(t,-Math.floor((B.length-i)*5.5)),copies:cs}});
 const NM=['Aditya Menon','Anagha S','Abhinav Krishna','Fathima Rinsha','Gokul Das','Sreelakshmi P','Alan Joseph','Devika Nair','Muhammed Shafi','Nandana R','Rohit Varma','Sneha Thomas','Arjun K S','Gayathri M','Jithin George','Keerthana V','Midhun Raj','Navya Sunil','Pranav P','Riya Mathew','Sachin Babu','Teresa Paul','Vishnu Prasad','Akhila Suresh','Basil Eldho','Christy Varghese','Diya Anil','Ebin Jose','Hridya K','Irfan Ali','Jyothika S','Kiran Mohan'];
 const BT=[['2023-27','S8','23'],['2024-28','S6','24'],['2025-29','S4','25'],['2026-30','S2','26']];
 const mids=[];NM.forEach((n,i)=>{const b=BT[i%4];const div='ABC'[i%3];const reg='ASI'+b[2]+'CS'+String(10+i*3).padStart(3,'0');mids.push(reg);
  out.members[reg]={name:n,reg,kind:'student',batch:b[0],sem:b[1],div,email:'',phone:'',active:true,joined:'2026-07-01'}});
 ['Meera Krishnan','Rahul Varghese','Lakshmi Narayanan','Thomas Kurian','Anitha Raj','Sanjay Pillai'].forEach((n,i)=>{const id='FAC'+String(i+1).padStart(3,'0');mids.push(id);out.members[id]={name:n,reg:id,kind:'faculty',batch:'',sem:'',div:'',email:'',phone:'',active:true,joined:'2026-07-01'}});
 /* history from 1 Jul, plus active loans */
 const loanable=ids.filter(id=>!['Reference','Journal'].includes(out.books[id].cat));
 const holdOut=(id)=>out.books[id].copies.find(c=>c.st==='in');
 let start='2026-07-01';let li=0;
 for(let day=0;diff(start,t)>day+12;day+=2){const d=addD(start,day);const n=1+Math.floor(rnd()*2);
  for(let k=0;k<n;k++){const b=pick(loanable);const m=pick(mids);const mem=out.members[m];const len=mem.kind==='student'?14:30;const late=rnd()<0.22?1+Math.floor(rnd()*9):0;const ret=addD(d,Math.min(len+late,diff(d,t)-1)-Math.floor(rnd()*4));
   const lid='L'+String(++li).padStart(4,'0');const due=addD(d,len);const c=out.books[b].copies[Math.floor(rnd()*out.books[b].copies.length)];
   out.loans[lid]={acc:c.acc,book:b,member:m,out:d,due,ret:ret<d?d:ret,renew:0,time:'1'+Math.floor(rnd()*6)+':'+pad(Math.floor(rnd()*60))};
   const od=Math.max(0,diff(due,out.loans[lid].ret));if(od>0){const fid='F'+lid.slice(1);out.fines[fid]={member:m,loan:lid,amt:od*DEF.finePerDay,why:'Overdue '+od+' day'+(od>1?'s':''),book:b,date:out.loans[lid].ret,st:rnd()<0.7?'paid':'due'};if(out.fines[fid].st==='paid'){out.fines[fid].paidOn=out.loans[lid].ret;out.fines[fid].receipt='R26'+String(li).padStart(4,'0')}}}}
 /* active loans: some overdue */
 const act=[[0,-20],[1,-18],[2,-16],[3,-15],[4,-13],[5,-12],[6,-10],[7,-9],[8,-8],[9,-7],[10,-6],[11,-5],[12,-4],[13,-3],[14,-2],[15,-1],[16,0],[32,-25],[33,-12],[34,-3],[17,-14]];
 const actBooks=['B007','B007','B007','B007','B013','B001','B010','B040','B004','B019','B016','B033','B027','B022','B046','B041','B025','B030','B013','B044','B009'];
 act.forEach(([mi,off],i)=>{const m=mids[mi];const b=actBooks[i];const c=holdOut(b);if(!c)return;const mem=out.members[m];const d=addD(t,off);const due=out.books[b].cat==='Book bank'&&mem.kind==='student'?DEF.bookBankEnd:addD(d,mem.kind==='student'?14:30);
  const lid='L'+String(++li).padStart(4,'0');out.loans[lid]={acc:c.acc,book:b,member:m,out:d,due,ret:null,renew:i%5===0?1:0,time:'10:'+pad(10+i)};c.st='out';c.due=due});
 /* reservations: Compilers all out, so a queue; one ready */
 out.holds.H001={book:'B007',member:mids[20],placed:addD(t,-6),st:'waiting',name:out.members[mids[20]].name};
 out.holds.H002={book:'B007',member:mids[22],placed:addD(t,-4),st:'waiting',name:out.members[mids[22]].name};
 const rb=out.books.B013;const rc=rb.copies.find(c=>c.st==='in');if(rc){rc.held=mids[21];out.holds.H003={book:'B013',member:mids[21],placed:addD(t,-3),st:'ready',readyOn:addD(t,-1),acc:rc.acc,expires:addD(t,2),name:out.members[mids[21]].name}}
 out.holds.H004={book:'B040',member:mids[23],placed:addD(t,-2),st:'waiting',name:out.members[mids[23]].name};
 out.fines.FX01={member:mids[3],amt:120,why:'Lost book (sample)',book:'B024',date:addD(t,-30),st:'due'};
 out.notices.N001={title:'New arrivals for Compiler Design and Block Chain Technologies',body:'Fresh copies of Aho, Lam, Sethi and Ullman and of Narayanan et al. are on the new arrivals rack. Reserve from the catalogue if all copies are out.',date:addD(t,-2),pin:true};
 out.notices.N002={title:'Return borrowed books before the series test',body:'Please return or renew books that are due. Overdue books are charged ₹'+DEF.finePerDay+' a day.',date:addD(t,-5),pin:false};
 out.notices.N003={title:'Book bank issue for S4 students',body:'S4 students can take one book bank book for the whole semester. Bring your ID card.',date:addD(t,-9),pin:false};
 out.notices.N004={title:'GATE CSE question bank available',body:'Solved previous year GATE CSE papers are kept in the reference section for use inside the library.',date:addD(t,-14),pin:false};
 const ER=[['NPTEL online courses','Course','https://nptel.ac.in','','Video lectures and notes from the IITs and IISc'],['SWAYAM','Course','https://swayam.gov.in','','Free online courses, many with certificates'],['National Digital Library of India','Repository','https://ndl.iitkgp.ac.in','','E-books, theses and question papers'],['DELNET','Database','https://delnet.in','','Inter-library loan and union catalogue'],['IEEE Xplore','Database','https://ieeexplore.ieee.org','','Journals and conference papers'],['ACM Digital Library','Database','https://dl.acm.org','','ACM journals and proceedings'],['KTU university website','Question papers','https://ktu.edu.in','','Syllabus, notifications and exam material'],['arXiv computer science','Repository','https://arxiv.org/list/cs/recent','','Recent preprints in computer science'],['Introduction to Information Retrieval (free online edition)','E-book','https://nlp.stanford.edu/IR-book/','PY-AI','Full text from the authors']];
 ER.forEach((e,i)=>out.eres['E'+String(i+1).padStart(3,'0')]={title:e[0],kind:e[1],url:e[2],course:e[3],note:e[4]});
 [[0,'09:05','11:20'],[5,'09:40',null],[9,'10:15',null],[33,'11:00','12:30'],[14,'13:10',null]].forEach(([mi,i1,o],k)=>{out.visits['V'+String(k+1).padStart(3,'0')]={member:mids[mi],date:t,in:i1,out:o,purpose:k%2?'Reference':'Reading'}});
 [[2,'09:00','15:00'],[7,'10:00','12:00'],[11,'14:00','16:30']].forEach(([mi,i1,o],k)=>{out.visits['V'+String(k+10)]={member:mids[mi],date:addD(t,-1),in:i1,out:o,purpose:'Reading'}});
 return out}
function sampleAccounts(out,t){const keep={};COLS.forEach(c=>{keep[c]=D[c];D[c]=out[c]});for(const id of Object.keys(out.members))out.accounts[id]=accountDoc(id,t);COLS.forEach(c=>D[c]=keep[c]);return out}
/*CORE-END*/
