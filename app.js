(function(){
  var $=function(s,r){return (r||document).querySelector(s)}, $$=function(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))};
  var STEP=.041;
  var SAMPLE=['هذه صفحة تجريبية تُظهر شكل الكتاب في الدرس.','يرفع الشيخ كتابه بصيغة PDF من جهازه،','ويبقى الملف عنده ولا يصل إلى أي خادم.','يظهر الكتاب في وسط الشاشة بخطه الأصلي،','وتظهر كاميرا الشيخ في إحدى الزوايا.','المؤشر الأصفر يلتصق بالسطر الجاري،','ويحركه الشيخ بالأسهم أو بمفاتيح W و S.','إذا انتقل الشيخ إلى سطر آخر ذهب معه المؤشر،','فلا يضيع الطالب بين الأسطر الطويلة.','تتغير الصفحة بالسهمين الأيمن والأيسر،','ويبدأ المؤشر من أول سطر في الصفحة الجديدة.','يمكن تكبير الكتاب أو تصغيره قبل البدء،','واختيار خلفية هادئة تريح العين.','بعد المعاينة يضغط الشيخ زر بدء البث،','ثم يشارك هذا التبويب في زوم أو جوجل ميت.','يرى الطلاب ما يراه الشيخ بوضوح تام،','والنص العربي بتشكيله يظهر حاداً غير مضغوط.','أما الأسئلة فتُحفظ في قائمة مغلقة،','حتى يفتح الشيخ بابها متى شاء،','فتصله مجتمعة في نص واحد مرتب.','هذه الصفحة للتجربة فقط وليست من أي كتاب.','ارفع ملف PDF لترى كتابك هنا.'];
  var SAMPLE_LINES=SAMPLE.map(function(_,i){return {t:.05+i*STEP,b:.05+(i+1)*STEP}});
  var BOOKS=[{id:'daa',t:'الداء والدواء',c:'#2B2B2A',h:230},{id:'mad',t:'مدارج السالكين',c:'#4F5A52',h:250},{id:'zad',t:'زاد المعاد',c:'#6B5B45',h:215},{id:'mif',t:'مفتاح دار السعادة',c:'#3A4350',h:240}];
  /* unit = one book page. The pointer always lives on one unit and one line of it. */
  var S={step:0,live:false,book:null,unit:1,li:0,lines:null,total:1,zoom:1,cam:'tr',bg:'paper',q:true,remember:true,qOpen:false,twoUp:false,cover:true};
  var stages=new Set(), bookId=0;
  var CAM='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="8.5" r="3.6"/><path d="M4.5 20c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/></svg>';
  var nf=function(n){try{return Number(n).toLocaleString('ar-EG')}catch(e){return String(n)}};

  /* ---------- units and layout ---------- */
  function isHalfBook(){ return S.book&&(S.book.type==='sample'||S.book.native); } /* each sheet holds two book pages */
  function nUnits(){ var b=S.book; if(!b) return 1; if(b.type==='sample') return 6; return b.native?b.doc.numPages*2:b.doc.numPages; }
  function info(u){
    if(isHalfBook()) return {page:Math.ceil(u/2),half:(u%2===1)?'r':'l'};
    return {page:u,half:null};
  }
  function layout(){
    var f=info(S.unit), b=S.book;
    if(isHalfBook()) return S.twoUp?{t:'spread',pages:[f.page],side:f.half}:{t:'focus',pages:[f.page],half:f.half};
    if(!S.twoUp) return {t:'single',pages:[f.page]};
    var n=b.doc.numPages, p=f.page, g;
    if(S.cover) g=(p===1)?1:(p%2===0?p:p-1); else g=(p%2===1)?p:p-1;
    return {t:'pair',pages:[g,(S.cover&&g===1)?0:(g+1<=n?g+1:0)],side:(p===g)?'r':'l'};
  }

  /* ---------- line detection: the pointer reads the page ---------- */
  function fallbackLines(){ var a=[]; for(var i=0;i<23;i++) a.push({t:.04+i*.04,b:.04+(i+1)*.04}); return a; }
  function detectLines(data,w,h){
    var hist=new Uint32Array(256), n=0, i, l;
    for(i=0;i<data.length;i+=28){ l=((data[i]*299+data[i+1]*587+data[i+2]*114)/1000)|0; hist[l]++; n++; }
    var acc=0, paper=255; for(i=0;i<256;i++){ acc+=hist[i]; if(acc>=n*.9){ paper=i; break; } }
    var dk=paper*.68, rows=new Float32Array(h), x, y, c, j;
    for(y=0;y<h;y++){ c=0; j=y*w*4; for(x=0;x<w;x++,j+=4){ if((data[j]*299+data[j+1]*587+data[j+2]*114)/1000<dk) c++; } rows[y]=c; }
    var sm=new Float32Array(h); for(y=0;y<h;y++){ sm[y]=((rows[y-1]||0)+rows[y]+(rows[y+1]||0))/3; }
    var srt=Array.prototype.slice.call(sm).sort(function(a,b){return a-b}), p90=srt[Math.floor(h*.9)];
    var th=Math.max(w*.012,p90*.2), lo=Math.floor(h*.015), hi=Math.floor(h*.985), bands=[], s=-1;
    for(y=lo;y<=hi;y++){ if(sm[y]>th){ if(s<0) s=y; } else if(s>=0){ bands.push({s:s,e:y-1}); s=-1; } }
    if(s>=0) bands.push({s:s,e:hi});
    if(bands.length<3) return null;
    var hs=bands.map(function(b){return b.e-b.s+1}).sort(function(a,b){return a-b}), mh=hs[Math.floor(hs.length/2)];
    var m=[{s:bands[0].s,e:bands[0].e}];
    for(i=1;i<bands.length;i++){ var last=m[m.length-1]; if(bands[i].s-last.e-1<mh*.35) last.e=bands[i].e; else m.push({s:bands[i].s,e:bands[i].e}); }
    m=m.filter(function(b){return b.e-b.s+1>=mh*.3});
    if(m.length<3) return null;
    var out=[];
    for(i=0;i<m.length;i++){
      var top=i===0?Math.max(0,m[i].s-mh*.25):(m[i-1].e+m[i].s)/2;
      var bot=i===m.length-1?Math.min(h,m[i].e+mh*.25):(m[i].e+m[i+1].s)/2;
      out.push({t:top/h,b:(bot+1)/h});
    }
    return out;
  }
  function linesFor(u){
    var b=S.book; if(b.type==='sample') return Promise.resolve(SAMPLE_LINES);
    var f=info(u), key=f.page+'|'+(f.half||'');
    if(b.cache[key]) return b.cache[key];
    b.cache[key]=(async function(){
      try{
        var p=await b.doc.getPage(f.page), v1=p.getViewport({scale:1}), v=p.getViewport({scale:1500/v1.height});
        var cv=document.createElement('canvas'); cv.width=Math.floor(v.width); cv.height=Math.floor(v.height);
        await p.render({canvasContext:cv.getContext('2d'),viewport:v}).promise;
        var x0=0, x1=1; if(f.half==='r'){ x0=.5; } else if(f.half==='l'){ x1=.5; }
        var sp=x1-x0, ix0=Math.floor(cv.width*(x0+sp*.14)), ix1=Math.floor(cv.width*(x1-sp*.14));
        var img=cv.getContext('2d').getImageData(ix0,0,ix1-ix0,cv.height);
        return detectLines(img.data,ix1-ix0,cv.height)||fallbackLines();
      }catch(e){ return fallbackLines(); }
    })();
    return b.cache[key];
  }
  function loadUnit(){
    var u=S.unit;
    return linesFor(u).then(function(L){ if(u!==S.unit) return; S.lines=L; if(S.li>=L.length) S.li=L.length-1; updateMeta(); renderAll(); });
  }
  function resetReading(){ S.unit=1; S.li=0; S.lines=null; S.total=nUnits(); return loadUnit(); }

  var chain=Promise.resolve();
  async function stepLine(k){
    var L=S.lines; if(!L) return;
    var i=S.li+k;
    if(i>=L.length){
      if(S.unit<S.total){ var over=i-L.length; S.unit++; L=await linesFor(S.unit); S.lines=L; i=Math.min(over,L.length-1); }
      else i=L.length-1;
    } else if(i<0){
      if(S.unit>1){ var under=-i; S.unit--; L=await linesFor(S.unit); S.lines=L; i=Math.max(L.length-under,0); }
      else i=0;
    }
    S.li=i; updateMeta(); renderAll();
  }
  function moveLine(k){ chain=chain.then(function(){return stepLine(k)}).catch(function(){}); }
  function gotoUnit(d){
    chain=chain.then(async function(){
      var u=Math.min(Math.max(S.unit+d,1),S.total); if(u===S.unit) return;
      S.unit=u; S.lines=await linesFor(u); S.li=0; updateMeta(); renderAll();
    }).catch(function(){});
  }

  /* ---------- stage ---------- */
  function mountStage(host,demo){
    host.textContent='';
    var st=document.createElement('div'); st.className='stage'; st._demo=!!demo;
    st.innerHTML='<div class="cam" aria-hidden="true">'+CAM+'<span>كاميرتك</span></div><div class="area"><div class="pg"><canvas class="c1"></canvas><canvas class="c2" hidden></canvas><div class="sample"></div><div class="bar"></div></div></div>';
    var sm=$('.sample',st);
    var half=function(arr,n){return '<div class="half">'+arr.map(function(l){return '<div>'+l+'</div>'}).join('')+'<div class="no">'+n+'</div></div>'};
    sm.innerHTML=half(SAMPLE,'٣٥')+half(SAMPLE.slice(11).concat(SAMPLE.slice(0,11)),'٣٤');
    host.appendChild(st); stages.add(st);
    if(window.ResizeObserver) new ResizeObserver(function(){queue(st)}).observe(st);
    queue(st); return st;
  }
  function queue(st){ if(st._raf) return; st._raf=requestAnimationFrame(function(){st._raf=0; renderStage(st)}); }
  function renderAll(){ stages.forEach(function(st){ if(!st.isConnected){stages.delete(st);return;} queue(st); }); }

  async function renderStage(st){
    if(!st.isConnected) return;
    var demo=st._demo;
    st.dataset.bg=demo?'paper':S.bg;
    var cam=$('.cam',st), pos=demo?'tr':S.cam; cam.hidden=(pos==='off'); cam.dataset.pos=pos;
    var area=$('.area',st), pg=$('.pg',st), bar=$('.bar',st), cv=$('.c1',st), cv2=$('.c2',st), sm=$('.sample',st);
    var W=area.clientWidth, H=area.clientHeight; if(W<=0||H<=0) return;
    var bk=demo?{type:'sample'}:S.book; if(!bk) return;
    var zoom=demo?1:S.zoom;
    var lay=demo?{t:'spread',side:'r',pages:[1]}:layout();
    var halfBar=(lay.t==='pair'||lay.t==='spread');
    bar.style.left=(halfBar&&lay.side==='r')?'50%':'0'; bar.style.width=halfBar?'50%':'100%';
    if(demo){ bar.style.height=(STEP*100)+'%'; }
    else {
      var ln=S.lines&&S.lines[S.li];
      if(ln){ bar.hidden=false; bar.style.top=(ln.t*100)+'%'; bar.style.height=((ln.b-ln.t)*100)+'%'; } else bar.hidden=true;
    }
    if(bk.type==='sample'){
      cv.hidden=true; cv2.hidden=true; sm.hidden=false;
      var full=(lay.t==='spread');
      var ph=Math.min(H,W/(full?1.68:.84))*zoom, pwF=ph*1.68;
      pg.dataset.two=''; pg.style.width=(full?pwF:pwF/2)+'px'; pg.style.height=ph+'px';
      sm.style.width=pwF+'px'; sm.style.fontSize=(ph*.034)+'px'; sm.style.lineHeight=(ph*STEP)+'px';
      sm.style.transform=(lay.t==='focus'&&lay.half==='l')?'translateX('+(pwF/2)+'px)':'none';
      $$('.half',sm).forEach(function(h){h.style.paddingTop=(ph*.05)+'px'});
      return;
    }
    sm.hidden=true; cv.hidden=false;
    var my=st._seq=(st._seq||0)+1;
    try{
      var doc=bk.doc, pgs=lay.pages;
      var pA=await doc.getPage(pgs[0]);
      var pB=(lay.t==='pair'&&pgs[1])?await doc.getPage(pgs[1]):null;
      if(!st.isConnected||st._seq!==my) return;
      var v1=pA.getViewport({scale:1});
      var totW=lay.t==='pair'?v1.width*2:(lay.t==='focus'?v1.width/2:v1.width);
      var fit=Math.min(W/totW,H/v1.height)*zoom;
      var dpr=Math.min(window.devicePixelRatio||1,2);
      var v=pA.getViewport({scale:fit*dpr});
      var cw=v.width/dpr, ch=v.height/dpr;
      pg.style.width=(lay.t==='pair'?cw*2:(lay.t==='focus'?cw/2:cw))+'px'; pg.style.height=ch+'px';
      pg.dataset.two=(lay.t==='pair'||lay.t==='spread')?'1':'';
      cv.style.transform=(lay.t==='focus'&&lay.half==='l')?'translateX('+(cw/2)+'px)':'none';
      var key=pgs.join(',')+'|'+lay.t+'|'+Math.round(v.width)+'x'+Math.round(v.height);
      if(st._key===key) return;
      st._key=key;
      (st._tasks||[]).forEach(function(t){ try{t.cancel()}catch(e){} });
      [cv,cv2].forEach(function(c){ c.width=Math.floor(v.width); c.height=Math.floor(v.height); c.style.width=cw+'px'; c.style.height=ch+'px'; });
      cv.hidden=false; cv2.hidden=(lay.t!=='pair');
      var tasks=[pA.render({canvasContext:cv.getContext('2d'),viewport:v})];
      if(pB){
        var vb=pB.getViewport({scale:fit*dpr*(v1.width/pB.getViewport({scale:1}).width)});
        tasks.push(pB.render({canvasContext:cv2.getContext('2d'),viewport:vb}));
      }
      st._tasks=tasks;
      await Promise.all(tasks.map(function(t){ return t.promise.catch(function(){}); }));
    }catch(e){}
  }

  /* ---------- steps ---------- */
  var views=$$('.step'), dots=$$('#dots li');
  function go(n){
    S.step=n;
    views.forEach(function(v,i){ v.classList.toggle('on',i===n); v.classList.toggle('past',i<n); v.inert=(i!==n); });
    $('#app').classList.toggle('home',n===0);
    $('#dots').classList.toggle('on',n>=1);
    dots.forEach(function(d,i){ d.classList.toggle('cur',i===n-1); });
    $('#foot').classList.toggle('hide',n===0);
    var nx=$('#next'); nx.textContent = n===3?'ابدأ البث':(n===2?'المعاينة':'التالي');
    nx.disabled = (n===1 && !S.book);
    if(n===0) mountStage($('#demo'),true);
    if(n===3) mountStage($('#prevHost'),false);
    syncUI(); updateMeta();
  }
  $('#start').onclick=function(){go(1)};
  $('#back').onclick=function(){ if(S.step>0) go(S.step-1); };
  $('#next').onclick=function(){ if(S.step<3) go(S.step+1); else startLive(); };

  /* ---------- shelf ---------- */
  var booksEl=$('#books'), fileEl=$('#file'), note=$('#bookNote');
  function buildShelf(){
    var up='<button class="upload" id="upBtn" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 16V4M7 9l5-5 5 5M5 20h14"/></svg><span>ارفع كتابك</span><small id="upName">PDF من جهازك</small></button>';
    booksEl.innerHTML=up+BOOKS.map(function(b){return '<button class="spine" type="button" data-id="'+b.id+'" style="height:'+b.h+'px;background:'+b.c+'">'+b.t+'</button>'}).join('');
    $('#upBtn').onclick=function(){fileEl.click()};
    $$('.spine').forEach(function(s){ s.onclick=function(){
      var b=BOOKS.filter(function(x){return x.id===s.dataset.id})[0];
      S.book={type:'sample',name:b.t,id:++bookId,cache:{}}; resetReading(); markSel(s);
      note.className='note'; note.textContent='نموذج للتجربة: «'+b.t+'». سيظهر نص تجريبي بدل الكتاب.'; $('#next').disabled=false;
    };});
  }
  function markSel(el){ $$('.spine,.upload').forEach(function(x){x.classList.remove('sel')}); if(el) el.classList.add('sel'); }
  fileEl.onchange=function(){
    var f=fileEl.files&&fileEl.files[0]; if(!f) return;
    if(!/pdf$/i.test(f.type)&&!/\.pdf$/i.test(f.name)){ note.className='note err'; note.textContent='الملف ليس PDF. اختر ملفاً بصيغة PDF.'; return; }
    if(!window.pdfjsLib){ note.className='note err'; note.textContent='تعذّر تحميل قارئ PDF. تحقق من الاتصال وأعد المحاولة.'; return; }
    note.className='note'; note.textContent='جارٍ فتح الكتاب...';
    pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    f.arrayBuffer().then(function(buf){
      return pdfjsLib.getDocument({data:new Uint8Array(buf)}).promise;
    }).then(function(doc){
      return doc.getPage(1).then(function(p){ var v=p.getViewport({scale:1}); return {doc:doc,native:v.width/v.height>1.15}; });
    }).then(function(r){
      S.book={type:'pdf',name:f.name,doc:r.doc,native:r.native,id:++bookId,cache:{}};
      resetReading(); markSel($('#upBtn')); $('#upName').textContent=f.name;
      note.className='note'; note.textContent='تم فتح الكتاب: '+nf(r.doc.numPages)+' صفحة. الملف لم يغادر جهازك.'; $('#next').disabled=false;
    }).catch(function(){ note.className='note err'; note.textContent='تعذّر فتح هذا الملف. جرّب ملف PDF آخر.'; });
  };

  /* ---------- settings + preview controls ---------- */
  function syncUI(){
    $$('.switch').forEach(function(b){
      var k=b.dataset.opt, on = k==='cam'?S.cam!=='off':S[k];
      b.setAttribute('aria-checked',on?'true':'false');
    });
    $$('#camSeg button').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.cam===S.cam?'true':'false'); });
    $$('#bgSw button').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.bg===S.bg?'true':'false'); });
    $('#viewBox').hidden=!S.book;
    $$('#viewSeg button').forEach(function(b){ b.setAttribute('aria-pressed',(b.dataset.v==='two')===S.twoUp?'true':'false'); });
    $$('#coverSeg button').forEach(function(b){ b.setAttribute('aria-pressed',(b.dataset.c==='1')===S.cover?'true':'false'); });
    $('#coverSeg').hidden=!(S.book&&S.book.type==='pdf'&&!S.book.native&&S.twoUp);
    $('#zoom').value=Math.round(S.zoom*100); $('#zoomOut').textContent=nf(Math.round(S.zoom*100))+'٪';
  }
  $$('.switch').forEach(function(b){ b.onclick=function(){
    var k=b.dataset.opt;
    if(k==='cam'){ S.cam = S.cam==='off'?'tr':'off'; } else { S[k]=!S[k]; }
    syncUI(); updateMeta(); renderAll();
  };});
  $$('#camSeg button').forEach(function(b){ b.onclick=function(){ S.cam=b.dataset.cam; syncUI(); renderAll(); }; });
  $$('#bgSw button').forEach(function(b){ b.onclick=function(){ S.bg=b.dataset.bg; syncUI(); renderAll(); }; });
  $$('#viewSeg button').forEach(function(b){ b.onclick=function(){ S.twoUp=(b.dataset.v==='two'); syncUI(); updateMeta(); renderAll(); }; });
  $$('#coverSeg button').forEach(function(b){ b.onclick=function(){ S.cover=(b.dataset.c==='1'); syncUI(); updateMeta(); renderAll(); }; });
  $('#zoom').oninput=function(e){ S.zoom=e.target.value/100; syncUI(); renderAll(); };

  /* ---------- keys ---------- */
  function act(a,big){
    var m=big?3:1;
    if(a==='down') moveLine(m); else if(a==='up') moveLine(-m);
    else if(a==='next') gotoUnit(1); else if(a==='prev') gotoUnit(-1);
  }
  $$('[data-act]').forEach(function(b){ b.onclick=function(){ act(b.dataset.act,false); }; });
  document.addEventListener('keydown',function(e){
    if(!(S.live||S.step===3)) return;
    if(e.ctrlKey||e.metaKey||e.altKey) return;
    var t=e.target; if(t&&(t.tagName==='TEXTAREA'||(t.tagName==='INPUT'&&t.type!=='range'))) return;
    var k=e.key.length===1?e.key.toLowerCase():e.key, a=null;
    if(k==='ArrowDown'||k==='s') a='down';
    else if(k==='ArrowUp'||k==='w') a='up';
    else if(k==='ArrowLeft'||k==='a') a='next';
    else if(k==='ArrowRight'||k==='d') a='prev';
    else if(k==='q'||k==='ض'){ if(S.q){ S.qOpen=!S.qOpen; updateMeta(); showHint(); e.preventDefault(); } return; }
    else if((k==='g'||k==='ج')&&S.live){ openGoto(); e.preventDefault(); return; }
    else if(k==='Escape'&&S.live){ exitLive(); return; }
    if(!a) return;
    if(t&&t.tagName==='INPUT') t.blur();
    e.preventDefault(); act(a,e.shiftKey); if(S.live) showHint();
  });

  /* ---------- go to page ---------- */
  var AR='٠١٢٣٤٥٦٧٨٩';
  function parsePage(v){ return parseInt(String(v).replace(/[٠-٩]/g,function(d){return AR.indexOf(d)}).replace(/\D/g,''),10); }
  function totalPages(){ return S.book?(S.book.type==='pdf'?S.book.doc.numPages:3):1; }
  function goPage(v){
    if(!S.book) return;
    var n=parsePage(v); if(!n) return;
    n=Math.min(Math.max(n,1),totalPages());
    var u=isHalfBook()?(n-1)*2+1:n;
    chain=chain.then(async function(){ S.unit=u; S.lines=await linesFor(u); S.li=0; updateMeta(); renderAll(); }).catch(function(){});
  }
  function openGoto(){ var f=$('#gotoL'); f.hidden=false; var i=$('#gotoLI'); i.value=''; i.focus(); }
  function closeGoto(){ $('#gotoL').hidden=true; if(document.activeElement&&document.activeElement.blur) document.activeElement.blur(); }
  $('#gotoF').onsubmit=function(e){ e.preventDefault(); goPage($('#gotoI').value); $('#gotoI').select(); };
  $('#gotoL').onsubmit=function(e){ e.preventDefault(); goPage($('#gotoLI').value); closeGoto(); };
  $('#gotoLI').onkeydown=function(e){ if(e.key==='Escape'){ e.stopPropagation(); closeGoto(); } };
  $('#gotoI').onkeydown=function(e){ if(e.key==='Escape') e.target.blur(); };

  function updateMeta(){
    var lbl='—', tot=S.total, line='—';
    if(S.book){
      var f=info(S.unit), lay=layout();
      if(lay.t==='pair') lbl=lay.pages[1]?nf(lay.pages[0])+'–'+nf(lay.pages[1]):nf(lay.pages[0]);
      else if(lay.t==='focus') lbl=nf(f.page)+' ('+(f.half==='r'?'اليمنى':'اليسرى')+')';
      else lbl=nf(f.page);
      tot=S.book.type==='pdf'?S.book.doc.numPages:3;
      if(S.lines){
        line='السطر '+nf(S.li+1)+' من '+nf(S.lines.length);
        if(lay.t==='pair'||lay.t==='spread') line+=' · الصفحة '+(lay.side==='r'?'اليمنى':'اليسرى');
      }
    }
    $$('[data-meta=page]').forEach(function(e){e.textContent=lbl});
    $$('[data-meta=total]').forEach(function(e){e.textContent=nf(tot)});
    $$('[data-meta=line]').forEach(function(e){e.textContent=line});
    $('#gotoI').placeholder=nf(1)+'–'+nf(totalPages());
    $('#qPill').textContent='الأسئلة: '+(S.q?(S.qOpen?'مفتوحة':'مغلقة'):'متوقفة');
  }

  /* ---------- live ---------- */
  var hintT;
  function showHint(){ var h=$('#hint'); h.classList.add('show'); clearTimeout(hintT); hintT=setTimeout(function(){h.classList.remove('show')},4500); }
  function startLive(){
    S.live=true; var l=$('#live'); l.inert=false; l.classList.add('on');
    mountStage($('#liveHost'),false); updateMeta(); showHint();
  }
  function exitLive(){
    S.live=false; $('#gotoL').hidden=true; var l=$('#live'); l.classList.remove('on'); l.inert=true; $('#liveHost').textContent=''; clearTimeout(hintT); $('#hint').classList.remove('show');
  }
  $('#end').onclick=exitLive;
  $('#live').addEventListener('mousemove',showHint);

  /* ---------- decoration: star-lattice tile (our own pattern) and floating letters ---------- */
  function star(cx,cy,R,r){
    var p=[]; for(var k=0;k<16;k++){ var a=(k*22.5-90)*Math.PI/180, d=(k%2===0)?R:r; p.push((cx+d*Math.cos(a)).toFixed(1)+','+(cy+d*Math.sin(a)).toFixed(1)); }
    return p.join(' ');
  }
  (function(){
    var corners=[[0,0],[100,0],[0,100],[100,100]].map(function(c){return '<polygon points="'+star(c[0],c[1],15,8)+'"/>'}).join('');
    var svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">'
      +'<defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="1.6" dy="2.2" stdDeviation="1.4" flood-color="#3a3326" flood-opacity=".38"/></filter></defs>'
      +'<g filter="url(#s)" fill="#F3EEE2" stroke="#FFFDF6" stroke-width="1.2" stroke-linejoin="miter">'
      +'<polygon points="'+star(50,50,43,25)+'"/>'+corners+'</g>'
      +'<polygon points="'+star(50,50,28,16)+'" fill="none" stroke="#CFC6B0" stroke-width="1"/>'
      +'<circle cx="50" cy="50" r="5" fill="#E4DCC8"/></svg>';
    document.documentElement.style.setProperty('--pat','url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
  })();

  /* ---------- الخطبة (قريبًا) ---------- */
  var KH={ur:{t:'ایمانی بھائی چارہ',v:'مومن تو آپس میں بھائی بھائی ہیں۔',b:'اللہ تعالیٰ نے مومنوں کے درمیان بھائی چارے کا رشتہ قائم کیا ہے۔ ہمیں چاہیے کہ ایک دوسرے کا خیال رکھیں۔',d:'rtl'},
    bn:{t:'ঈমানি ভ্রাতৃত্ব',v:'মুমিনরা তো পরস্পর ভাই।',b:'আল্লাহ মুমিনদের মধ্যে ভ্রাতৃত্বের বন্ধন গড়ে দিয়েছেন। আমাদের উচিত একে অপরের খেয়াল রাখা।',d:'ltr'},
    hi:{t:'ईमानी भाईचारा',v:'मोमिन तो आपस में भाई-भाई हैं।',b:'अल्लाह ने ईमान वालों के बीच भाईचारे का रिश्ता बनाया है। हमें एक-दूसरे का ख़याल रखना चाहिए।',d:'ltr'},
    en:{t:'Brotherhood in faith',v:'The believers are but brothers.',b:'Allah has joined the believers in a bond of brotherhood. We should look after one another.',d:'ltr'}};
  function khLang(l){
    var k=KH[l]; $('#khT').textContent=k.t; $('#khT').dir=k.d;
    [$('#khV'),$('#khB')].forEach(function(e,i){ e.textContent=i?k.b:k.v; e.dir=k.d; });
    $$('#khChips button').forEach(function(b){ b.setAttribute('aria-pressed',b.dataset.l===l?'true':'false'); });
  }
  $$('#khChips button').forEach(function(b){ b.onclick=function(){ khLang(b.dataset.l); }; });
  khLang('ur');
  var khI=0, khT=null, khPaused=false, DUR=6000, reduce=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches;
  function khShow(i){
    khI=(i+4)%4;
    $$('#kh .ps').forEach(function(e,j){ e.classList.toggle('cur',j===khI); });
    $$('#steps2 button').forEach(function(e,j){ e.classList.toggle('cur',j===khI); var b=$('i',e); if(b){ b.style.animation='none'; void b.offsetWidth; b.style.animation=''; } });
    clearTimeout(khT); if(!khPaused&&!reduce) khT=setTimeout(function(){ khShow(khI+1); },DUR);
  }
  $$('#steps2 button').forEach(function(b){ b.onclick=function(){ khPaused=true; $('#demo2').classList.add('paused'); khShow(+b.dataset.i); }; });
  function openKh(){ khPaused=false; $('#demo2').classList.remove('paused'); $('#kh').inert=false; $('#kh').classList.add('on'); $('#app').inert=true; $('#kh').scrollTop=0; khShow(0); }
  function closeKh(){ $('#kh').classList.remove('on'); $('#kh').inert=true; $('#app').inert=false; clearTimeout(khT); }
  $('#khOpen').onclick=openKh; $('#khClose').onclick=closeKh;
  document.addEventListener('keydown',function(e){ if(e.key==='Escape'&&$('#kh').classList.contains('on')) closeKh(); });
  document.documentElement.style.setProperty('--dur',(DUR/1000)+'s');

  buildShelf(); go(0);
})();
