/* Overlap QC Assistant - client-side analytics + secure AI gateway */
(() => {
  "use strict";
  const $ = (s, root=document) => root.querySelector(s);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const unitName = () => $("#unitSelect")?.value === "mm" ? "mm" : "thou";
  const toMM = v => Number(v) * 0.0254;
  const toThou = v => Number(v) / 0.0254;
  const fmt = (v, digits=2) => Number.isFinite(v) ? v.toFixed(digits) : "—";
  const endpointKey = "overlapAiEndpoint";
  let latestRecords = [];

  function getRecords(){
    if (typeof templatesData === "undefined") return [];
    const headers = [...document.querySelectorAll("#headerRow > th")].slice(1);
    return headers.map(th => {
      const idx = Number(th.querySelector(".editCheck")?.dataset.idx);
      const raw = templatesData[idx];
      if (!raw) return null;
      const L=Number(raw.L), ST=Number(raw.ST), CH=Number(raw.CH), BH=Number(raw.BH), Te=Number(raw.Te), Tb=Number(raw.Tb);
      const denom = L - (2.2*Te + 1.1*Tb);
      const overlap = denom ? Math.abs((L-(CH+BH+1.1*Te))/denom*100) : 0;
      const diff = Math.abs(CH-BH);
      const free = Math.abs(ST-(3*Te+2*Tb));
      const limits = typeof LIMITS_T !== "undefined" ? LIMITS_T : {CH_MIN:70,BH_MIN:70,DIFF_MAX:7.8,FREE_MAX:7.5,OL_MIN:45};
      const warnings = [];
      if(CH<limits.CH_MIN) warnings.push("قلاب درب کمتر از حد مرجع");
      if(BH<limits.BH_MIN) warnings.push("قلاب بدنه کمتر از حد مرجع");
      if(diff>limits.DIFF_MAX) warnings.push("اختلاف قلاب بیش از حد مرجع");
      if(free>limits.FREE_MAX) warnings.push("فضای آزاد بیش از حد مرجع");
      if(overlap<limits.OL_MIN) warnings.push("درصد درگیری کمتر از حد مرجع");
      return {name:th.textContent.trim().split("\n")[0],L,ST,CH,BH,Te,Tb,diff,free,overlap,warnings};
    }).filter(Boolean);
  }

  function summarize(records){
    if(!records.length) return null;
    const avg = key => records.reduce((sum,r)=>sum+r[key],0)/records.length;
    const min = key => Math.min(...records.map(r=>r[key]));
    const max = key => Math.max(...records.map(r=>r[key]));
    return {
      count:records.length, flagged:records.filter(r=>r.warnings.length).length,
      avgOverlap:avg("overlap"), minOverlap:min("overlap"), maxOverlap:max("overlap"),
      avgFree:avg("free"), avgDiff:avg("diff"),
      best:records.reduce((a,b)=>a.overlap>b.overlap?a:b),
      worst:records.reduce((a,b)=>a.overlap<b.overlap?a:b)
    };
  }

  function renderRecords(records){
    const body=$("#aiqcRows");
    body.innerHTML=records.map(r=>'<tr><td>'+esc(r.name)+'</td><td>'+fmt(r.overlap,1)+'%</td><td>'+fmt(r.diff)+'</td><td>'+fmt(r.free)+'</td><td>'+(r.warnings.length?'<span style="color:#b91c1c">نیازمند بررسی ('+r.warnings.length+')</span>':'<span style="color:#15803d">بدون هشدار ثبت‌شده</span>')+'</td></tr>').join("");
  }

  function renderAnalysis(){
    latestRecords=getRecords();
    const s=summarize(latestRecords);
    if(!s){
      $("#aiqcStatus").textContent="هنوز داده‌ای برای تحلیل وجود ندارد. ابتدا یک یا چند قالب را در جدول اصلی محاسبه کنید.";
      $("#aiqcStatus").className="aiqc-status warn";
      $("#aiqcStats").innerHTML="";
      $("#aiqcRows").innerHTML="";
      return;
    }
    $("#aiqcStatus").textContent="تحلیل محلی بر اساس "+s.count+" رکورد جدول انجام شد. اعداد از موتور محاسباتی خود برنامه خوانده شده‌اند.";
    $("#aiqcStatus").className="aiqc-status good";
    $("#aiqcStats").innerHTML=[
      ["تعداد رکوردها",s.count],["رکوردهای دارای هشدار",s.flagged],
      ["میانگین درگیری",fmt(s.avgOverlap,1)+"%"],["کمترین درگیری",fmt(s.minOverlap,1)+"%"]
    ].map(x=>'<div class="aiqc-stat"><small>'+x[0]+'</small><strong>'+x[1]+'</strong></div>').join("");
    renderRecords(latestRecords);
    return s;
  }

  function addMessage(text, role){
    const node=document.createElement("div");
    node.className="aiqc-message "+role;
    node.textContent=text;
    $("#aiqcMessages").appendChild(node);
    $("#aiqcMessages").scrollTop=$("#aiqcMessages").scrollHeight;
  }

  function offlineAnswer(question, records){
    const s=summarize(records);
    if(!s) return "برای تحلیل، ابتدا حداقل یک قالب را در جدول اصلی ثبت کنید.";
    const q=question.toLowerCase();
    if(q.includes("بیشترین") || q.includes("بهترین")) return "بیشترین درصد درگیری ثبت‌شده مربوط به "+s.best.name+" با مقدار "+fmt(s.best.overlap,1)+"٪ است. این مقدار به‌تنهایی به معنی تأیید کیفیت دوخت نیست و باید سایر پارامترها و حدود مصوب نیز بررسی شوند.";
    if(q.includes("کمترین") || q.includes("ضعیف") || q.includes("ریسک")) return "کمترین درصد درگیری مربوط به "+s.worst.name+" با مقدار "+fmt(s.worst.overlap,1)+"٪ است. تعداد رکوردهای دارای هشدار "+s.flagged+" از "+s.count+" مورد است. جزئیات هشدارها را در جدول تحلیل مشاهده کنید.";
    if(q.includes("گزارش")) return makeSummaryText(records);
    return "خلاصه تحلیل فعلی: "+s.count+" رکورد بررسی شده؛ میانگین درصد درگیری "+fmt(s.avgOverlap,1)+"٪؛ کمترین مقدار "+fmt(s.minOverlap,1)+"٪؛ بیشترین مقدار "+fmt(s.maxOverlap,1)+"٪؛ تعداد رکوردهای دارای هشدار "+s.flagged+" مورد. برای پاسخ‌گویی مولد و تحلیل متنی پیشرفته، نشانی درگاه امن هوش مصنوعی را در تنظیمات این بخش وارد کنید.";
  }

  function makeSummaryText(records){
    const s=summarize(records);
    if(!s) return "داده‌ای برای گزارش وجود ندارد.";
    const lines=[
      "گزارش خلاصه کنترل کیفیت دربندی قوطی فلزی",
      "تعداد رکوردها: "+s.count,
      "رکوردهای دارای هشدار: "+s.flagged,
      "میانگین درصد درگیری: "+fmt(s.avgOverlap,2)+"%",
      "کمترین درصد درگیری: "+fmt(s.minOverlap,2)+"%",
      "بیشترین درصد درگیری: "+fmt(s.maxOverlap,2)+"%",
      "میانگین اختلاف قلاب: "+fmt(s.avgDiff,2),
      "میانگین فضای آزاد: "+fmt(s.avgFree,2),
      "",
      ...records.map(r=>r.name+": OL="+fmt(r.overlap,2)+"% | ΔH="+fmt(r.diff,2)+" | FS="+fmt(r.free,2)+" | "+(r.warnings.length?r.warnings.join("، "):"هشدار ثبت نشده"))
    ];
    return lines.join("\n");
  }

  async function askAssistant(question){
    const endpoint=(localStorage.getItem(endpointKey)||"").trim().replace(/\/$/,"");
    const records=latestRecords.length?latestRecords:getRecords();
    if(!endpoint) return offlineAnswer(question,records);
    const limits=typeof LIMITS_T!=="undefined"?LIMITS_T:{CH_MIN:70,BH_MIN:70,DIFF_MAX:7.8,FREE_MAX:7.5,OL_MIN:45};
    const response=await fetch(endpoint+"/api/assistant",{
      method:"POST",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({question,container:$("#containerType")?.value||"نامشخص",unit:unitName(),limits,records,summary:summarize(records)})
    });
    if(!response.ok) throw new Error("درگاه هوش مصنوعی پاسخ مناسبی نداد ("+response.status+").");
    const data=await response.json();
    if(!data.answer) throw new Error("پاسخ معتبر از درگاه دریافت نشد.");
    return data.answer;
  }

  async function loadXLSX(){
    if(window.XLSX) return window.XLSX;
    await new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.src="https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js";
      script.onload=resolve;script.onerror=()=>reject(new Error("بارگذاری کتابخانه Excel انجام نشد."));
      document.head.appendChild(script);
    });
    return window.XLSX;
  }

  function parseCSV(text){
    const rows=[];let row=[],cell="",quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i],n=text[i+1];
      if(c==='"'&&quoted&&n==='"'){cell+='"';i++;}
      else if(c==='"') quoted=!quoted;
      else if((c===","||c===";"||c==="\t")&&!quoted){row.push(cell.trim());cell="";}
      else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&n==="\n")i++;row.push(cell.trim());if(row.some(v=>v!==""))rows.push(row);row=[];cell="";}
      else cell+=c;
    }
    row.push(cell.trim());if(row.some(v=>v!==""))rows.push(row);
    return rows;
  }

  const aliases={
    L:["sl","length","lengthsl","seam length","طول دوخت","طول دوخت sl"],
    ST:["st","seam thickness","seamthicknessst","ضخامت دوخت","دوخت ضخامت"],
    CH:["ch","cover hook","coverhookch","قلاب درب","قلاب سر"],
    BH:["bh","body hook","bodyhookbh","قلاب بدنه"],
    Te:["te","head thickness","headthicknesste","ضخامت سر","ضخامت ورق سر"],
    Tb:["tb","body thickness","bodythicknesstb","ضخامت بدنه","ضخامت ورق بدنه"]
  };
  function normalizeHeader(s){return String(s||"").toLowerCase().replace(/[\s_\-()]/g,"").replace(/[۰-۹]/g,d=>"۰۱۲۳۴۵۶۷۸۹".indexOf(d));}
  function mapRows(matrix){
    if(!matrix.length) throw new Error("فایل خالی است.");
    const first=matrix[0].map(normalizeHeader);
    const mapping={};
    for(const key of Object.keys(aliases)){
      const found=first.findIndex(h=>aliases[key].some(a=>normalizeHeader(a)===h));
      if(found>=0) mapping[key]=found;
    }
    const mappedCount=Object.keys(mapping).length;
    if(mappedCount>0&&mappedCount<6) throw new Error("ستون‌های فایل باید هر شش پارامتر SL، ST، CH، BH، Te و Tb را داشته باشند.");
    const hasHeader=mappedCount===6;
    const start=hasHeader?1:0;
    return matrix.slice(start).map((r,i)=>{
      const obj={};for(const k of ["L","ST","CH","BH","Te","Tb"]) obj[k]=Number(String(r[mapping[k]]??"").replace(/,/g,"."));
      if(Object.values(obj).some(v=>!Number.isFinite(v)||v<0)) return null;
      return obj;
    }).filter(Boolean);
  }

  function importRows(rows){
    if(!rows.length) throw new Error("ردیف معتبر در فایل پیدا نشد.");
    const unit=unitName();
    rows.forEach(r=>{
      for(const [key,id] of Object.entries({L:"length",ST:"seamThickness",CH:"coverHook",BH:"bodyHook",Te:"headThickness",Tb:"bodyThickness"})){
        const value=unit==="mm"?r[key]:r[key];
        $("#"+id).value=String(value);
      }
      if(typeof addTemplate==="function") addTemplate();
    });
    renderAnalysis();
    return rows.length;
  }

  async function handleDataFile(file){
    const ext=file.name.split(".").pop().toLowerCase();
    let matrix;
    if(ext==="csv"||ext==="txt") matrix=parseCSV(await file.text());
    else if(ext==="xlsx"||ext==="xls"){
      const XLSX=await loadXLSX();
      const book=XLSX.read(await file.arrayBuffer(),{type:"array"});
      matrix=XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]],{header:1,raw:true,defval:""});
    } else throw new Error("فرمت پشتیبانی‌شده: CSV، XLSX و XLS.");
    const rows=mapRows(matrix);
    return importRows(rows);
  }

  async function extractImage(file){
    const endpoint=(localStorage.getItem(endpointKey)||"").trim().replace(/\/$/,"");
    if(!endpoint) throw new Error("برای OCR تصویر ابتدا نشانی درگاه امن هوش مصنوعی را تنظیم کنید.");
    if(file.size>8*1024*1024) throw new Error("حجم تصویر باید کمتر از ۸ مگابایت باشد.");
    const dataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
    const response=await fetch(endpoint+"/api/extract",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({image:dataUrl})});
    if(!response.ok) throw new Error("استخراج تصویر ناموفق بود ("+response.status+").");
    const data=await response.json();
    const fields=data.fields||{};
    const map={SL:"length",L:"length",ST:"seamThickness",CH:"coverHook",BH:"bodyHook",Te:"headThickness",Tb:"bodyThickness"};
    let count=0;
    Object.entries(fields).forEach(([key,value])=>{
      const id=map[key];const n=Number(value);
      if(id&&Number.isFinite(n)&&n>=0){$("#"+id).value=String(n);count++;}
    });
    if(data.unit==="mm"||data.unit==="thou") $("#unitSelect").value=data.unit;
    $("#unitSelect").dispatchEvent(new Event("input",{bubbles:true}));
    if(typeof updateProgress==="function") updateProgress();
    if(!count) throw new Error("هیچ مقدار عددی قابل‌اعتمادی از تصویر استخراج نشد. لطفاً تصویر واضح‌تر ارسال کنید.");
    return "تعداد "+count+" مقدار استخراج شد. مقادیر را با برگه اصلی تطبیق دهید و سپس محاسبه را انجام دهید. "+(data.notes||"");
  }

  function downloadReport(){
    const records=latestRecords.length?latestRecords:getRecords();
    if(!records.length){alert("ابتدا داده‌ها را محاسبه کنید.");return;}
    const rows=records.map(r=>"<tr><td>"+esc(r.name)+"</td><td>"+fmt(r.L)+"</td><td>"+fmt(r.ST)+"</td><td>"+fmt(r.CH)+"</td><td>"+fmt(r.BH)+"</td><td>"+fmt(r.Te)+"</td><td>"+fmt(r.Tb)+"</td><td>"+fmt(r.overlap,2)+"%</td><td>"+esc(r.warnings.join("، ")||"بدون هشدار ثبت‌شده")+"</td></tr>").join("");
    const html='<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>گزارش Overlap QC</title><style>body{font-family:Tahoma,Arial;margin:28px;color:#183047}h1{color:#075985}table{border-collapse:collapse;width:100%}td,th{border:1px solid #9aa8b5;padding:8px;text-align:center;font-size:12px}th{background:#eaf2f7}.note{line-height:2;color:#64748b}</style><h1>گزارش تحلیل کنترل کیفیت دربندی</h1><p>تاریخ: '+esc(new Date().toLocaleDateString("fa-IR"))+' | نوع ظرف: '+esc($("#containerType")?.value||"—")+'</p><p class="note">'+esc(makeSummaryText(records)).replace(/\n/g,"<br>")+'</p><table><thead><tr><th>قالب</th><th>SL</th><th>ST</th><th>CH</th><th>BH</th><th>Te</th><th>Tb</th><th>OL%</th><th>هشدارها</th></tr></thead><tbody>'+rows+'</tbody></table><p class="note">این گزارش ابزار پشتیبان تصمیم است؛ تأیید نهایی کیفیت باید مطابق مشخصات فنی مصوب و روش اجرایی کنترل کیفیت انجام شود.</p></html>';
    const url=URL.createObjectURL(new Blob([html],{type:"text/html;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="Overlap-QC-Report.html";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }

  function init(){
    if(!$("#warnings")) return;
    const panel=document.createElement("section");
    panel.className="aiqc-panel";
    panel.id="aiqcPanel";
    panel.innerHTML=`
      <div class="aiqc-head"><div><h3 class="aiqc-title">تحلیل هوشمند کنترل کیفیت | Overlap AI</h3><p class="aiqc-subtitle">تحلیل پارامترهای دربندی، روند قالب‌ها، ورود داده و دستیار تخصصی</p></div><button class="aiqc-btn secondary" id="aiqcRefresh" type="button">به‌روزرسانی تحلیل</button></div>
      <div class="aiqc-status" id="aiqcStatus">برای شروع، داده‌های قالب را در جدول اصلی ثبت کنید.</div>
      <div class="aiqc-grid" id="aiqcStats"></div>
      <div class="aiqc-table-wrap"><table class="aiqc-table"><thead><tr><th>قالب</th><th>درصد درگیری</th><th>اختلاف قلاب</th><th>فضای آزاد</th><th>وضعیت</th></tr></thead><tbody id="aiqcRows"></tbody></table></div>
      <div class="aiqc-actions"><button class="aiqc-btn" id="aiqcReport" type="button">دریافت گزارش HTML</button><button class="aiqc-btn secondary" id="aiqcAnalyze" type="button">تحلیل داده‌های فعلی</button></div>
      <div class="aiqc-chat"><div class="aiqc-chat-head">دستیار تخصصی دربندی قوطی</div><div class="aiqc-messages" id="aiqcMessages"><div class="aiqc-message assistant">سلام. می‌توانم داده‌های ثبت‌شده را خلاصه کنم و درباره هشدارهای محاسباتی توضیح بدهم. برای پاسخ مولد آنلاین، درگاه امن AI را تنظیم کنید.</div></div><form class="aiqc-chat-form" id="aiqcChatForm"><input id="aiqcQuestion" aria-label="سؤال از دستیار" placeholder="مثلاً کدام قالب کمترین درصد درگیری را دارد؟" required><button class="aiqc-btn" type="submit">ارسال سؤال</button></form></div>
      <div class="aiqc-tools">
        <div class="aiqc-tool"><h4>ورود فایل اندازه‌گیری</h4><p>فایل CSV یا Excel با ستون‌های SL، ST، CH، BH، Te و Tb انتخاب کنید. واحد اعداد باید با واحد انتخاب‌شده در فرم اصلی یکسان باشد. ردیف‌های معتبر به جدول اضافه می‌شوند.</p><input type="file" id="aiqcDataFile" accept=".csv,.txt,.xlsx,.xls"><button class="aiqc-btn secondary" id="aiqcImport" type="button">وارد کردن داده‌ها</button></div>
        <div class="aiqc-tool"><h4>استخراج مقادیر از تصویر</h4><p>تصویر برگه اندازه‌گیری یا جدول کنترل کیفیت را انتخاب کنید. تصویر فقط پس از فشردن دکمه ارسال به درگاه AI فرستاده می‌شود.</p><input type="file" id="aiqcImage" accept="image/png,image/jpeg,image/webp"><button class="aiqc-btn secondary" id="aiqcOCR" type="button">استخراج با OCR هوشمند</button></div>
      </div>
      <div class="aiqc-tool" style="margin-top:12px"><h4>اتصال امن به هوش مصنوعی آنلاین</h4><p>نشانی Cloudflare Worker یا درگاه سازگار را وارد کنید. کلید API فقط باید روی سرور نگهداری شود، نه در این صفحه.</p><input type="url" id="aiqcEndpoint" aria-label="نشانی درگاه هوش مصنوعی" placeholder="https://your-worker.example.workers.dev"><button class="aiqc-btn secondary" id="aiqcSaveEndpoint" type="button">ذخیره نشانی درگاه</button><span id="aiqcEndpointStatus" class="aiqc-footnote"></span></div>
      <p class="aiqc-footnote">هشدارها بر اساس حدود فعلی برنامه محاسبه می‌شوند. پیشنهادهای نرم‌افزار جایگزین استاندارد مصوب، آزمون مخرب/غیرمخرب، تأیید مسئول کنترل کیفیت یا دستورالعمل ایمنی ماشین نیستند. OCR باید پیش از ثبت نهایی با سند اصلی تطبیق داده شود.</p>`;
    $("#warnings").insertAdjacentElement("afterend",panel);
    const saved=localStorage.getItem(endpointKey)||"";
    $("#aiqcEndpoint").value=saved;
    $("#aiqcEndpointStatus").textContent=saved?"نشانی درگاه ذخیره شده است.":"درگاه آنلاین تنظیم نشده؛ تحلیل محلی فعال است.";
    $("#aiqcRefresh").addEventListener("click",renderAnalysis);
    $("#aiqcAnalyze").addEventListener("click",renderAnalysis);
    $("#aiqcReport").addEventListener("click",downloadReport);
    $("#aiqcSaveEndpoint").addEventListener("click",()=>{
      const value=$("#aiqcEndpoint").value.trim();
      if(value&&!/^https:\/\//i.test(value)){alert("نشانی باید با https:// شروع شود.");return;}
      try{localStorage.setItem(endpointKey,value);}catch(e){alert("ذخیره تنظیمات در این مرورگر ممکن نیست.");return;}
      $("#aiqcEndpointStatus").textContent=value?"نشانی درگاه ذخیره شد.":"نشانی درگاه پاک شد؛ تحلیل محلی فعال است.";
    });
    $("#aiqcChatForm").addEventListener("submit",async e=>{
      e.preventDefault();const q=$("#aiqcQuestion").value.trim();if(!q)return;
      $("#aiqcQuestion").value="";addMessage(q,"user");
      const button=$("#aiqcChatForm button");button.disabled=true;button.textContent="در حال تحلیل…";
      try{const answer=await askAssistant(q);addMessage(answer,"assistant");}
      catch(err){addMessage("خطا در ارتباط با دستیار: "+err.message,"assistant");}
      finally{button.disabled=false;button.textContent="ارسال سؤال";}
    });
    $("#aiqcImport").addEventListener("click",async()=>{
      const file=$("#aiqcDataFile").files[0];if(!file){alert("ابتدا فایل را انتخاب کنید.");return;}
      const btn=$("#aiqcImport");btn.disabled=true;btn.textContent="در حال پردازش…";
      try{const count=await handleDataFile(file);alert(count+" ردیف معتبر وارد شد.");}
      catch(err){alert("خطا در ورود فایل: "+err.message);}
      finally{btn.disabled=false;btn.textContent="وارد کردن داده‌ها";}
    });
    $("#aiqcOCR").addEventListener("click",async()=>{
      const file=$("#aiqcImage").files[0];if(!file){alert("ابتدا تصویر را انتخاب کنید.");return;}
      const btn=$("#aiqcOCR");btn.disabled=true;btn.textContent="در حال استخراج…";
      try{const message=await extractImage(file);alert(message);}
      catch(err){alert("خطا در OCR: "+err.message);}
      finally{btn.disabled=false;btn.textContent="استخراج با OCR هوشمند";}
    });
    renderAnalysis();
    const originalAdd=window.addTemplate;
    if(typeof originalAdd==="function") window.addTemplate=function(){const result=originalAdd.apply(this,arguments);renderAnalysis();return result;};
    const observer=new MutationObserver(()=>{if($("#aiqcPanel"))renderAnalysis();});
    observer.observe($("#headerRow"),{childList:true});
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
