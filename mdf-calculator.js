// Independent MDF sheet-price calculator. Reads the existing local material bank.
const DB_NAME='decova_studio_v1', STORE_NAME='records';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ascii=v=>String(v??'').replace(/[۰-۹]/g,c=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(c)).replace(/[٠-٩]/g,c=>'٠١٢٣٤٥٦٧٨٩'.indexOf(c)).replace(/[٬,\s]/g,'').replace(/٫/g,'.');
const num=v=>ascii(v)===''?NaN:Number(ascii(v));
const fmt=v=>new Intl.NumberFormat('fa-IR',{maximumFractionDigits:2}).format(v);
const cash=v=>fmt(Math.round(v))+' تومان';
const positive=v=>Number.isFinite(v)&&v>0&&v<=1e9;
export function calculatePiecePrice(sheetW,sheetH,sheetPrice,pieceW,pieceH,qty=1,wastePercent=0){
 if(!positive(sheetW)||!positive(sheetH)||!Number.isFinite(sheetPrice)||sheetPrice<0||!positive(pieceW)||!positive(pieceH)||!Number.isSafeInteger(qty)||qty<1||qty>100000||!Number.isFinite(wastePercent)||wastePercent<0||wastePercent>1000)throw Error('ابعاد، قیمت، تعداد یا درصد پرت نامعتبر است.');
 if(!((pieceW<=sheetW&&pieceH<=sheetH)||(pieceH<=sheetW&&pieceW<=sheetH)))throw Error('قطعه در ابعاد ورق جا نمی‌شود.');
 const unit=sheetPrice*pieceW*pieceH/(sheetW*sheetH)*(1+wastePercent/100);
 return {unit,total:unit*qty,area:pieceW*pieceH*qty/1e6,qty};
}
const presets=[
 ['preset:mdf366','MDF معمولی ۱۸۳ × ۳۶۶ سانتی‌متر',1830,3660],
 ['preset:mdf280','MDF معمولی ۲۱۰ × ۲۸۰ سانتی‌متر',2100,2800],
 ['preset:color366','ورق رنگی ۱۸۳ × ۳۶۶ سانتی‌متر',1830,3660],
 ['preset:color280','ورق رنگی ۲۱۰ × ۲۸۰ سانتی‌متر',2100,2800],
 ['preset:raw360','MDF خام ۱۸۳ × ۳۶۰ سانتی‌متر',1830,3600],
 ['preset:raw280','MDF خام ۱۸۳ × ۲۸۰ سانتی‌متر',1830,2800],
 ['preset:leto','لترون — ابعاد قابل تنظیم',1830,3660],
 ['preset:highgloss','هایگلاس — ابعاد قابل تنظیم',1830,3660]
];
function openDb(){return new Promise((resolve,reject)=>{if(!('indexedDB'in window)){reject(Error('ذخیره‌ساز محلی در این مرورگر در دسترس نیست.'));return;}const req=indexedDB.open(DB_NAME);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE_NAME))req.result.createObjectStore(STORE_NAME,{keyPath:'id'});};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('بانک اطلاعات ورق باز نشد.'));req.onblocked=()=>reject(Error('بانک اطلاعات در تب دیگری باز مانده است.'));});}
async function readMaterials(){const db=await openDb();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE_NAME,'readonly'),req=tx.objectStore(STORE_NAME).getAll();req.onsuccess=()=>resolve((req.result||[]).filter(x=>x.kind==='material'));req.onerror=()=>reject(req.error||Error('خواندن بانک قیمت ناموفق بود.'));});}finally{db.close();}}
export async function mount(host,api){
 for(const href of ['./mdf-calculator.css']){if(!document.querySelector(`link[data-mdf-style="${href}"]`)){const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.dataset.mdfStyle=href;document.head.append(link);}}
 let materials=[],unitFactor=10;
 const render=()=>{host.innerHTML=`<div class="row"><div><h2 class="title">محاسبه قیمت ورق MDF</h2><p class="st-note">قیمت قطعه بر اساس نسبت مساحت آن به مساحت ورق انتخابی محاسبه می‌شود.</p></div><button id="mdfCalcBack" class="secondary" type="button">⌂ بازگشت</button></div>
 <div class="mdf-calc-card"><label for="mdfMaterial">نوع ورق / قیمت ثبت‌شده</label><select id="mdfMaterial"><option value="">ورود دستی / انتخاب نوع ورق</option>${presets.map(x=>`<option value="${x[0]}">${esc(x[1])}</option>`).join('')}<optgroup label="ورق‌های ثبت‌شده در بانک قیمت">${materials.map(x=>`<option value="${esc(x.id)}">${esc(x.name)} — ${fmt(x.w/10)} × ${fmt(x.h/10)} cm${x.price?' — '+cash(x.price):' — بدون قیمت'}</option>`).join('')}</optgroup></select>
 <div class="mdf-calc-grid"><div><label for="mdfUnit">واحد ابعاد</label><select id="mdfUnit"><option value="10" selected>سانتی‌متر</option><option value="1">میلی‌متر</option></select></div><div><label for="mdfSheetW">عرض ورق</label><input id="mdfSheetW" type="number" min="0.01" step="any" value="183"></div><div><label for="mdfSheetH">طول ورق</label><input id="mdfSheetH" type="number" min="0.01" step="any" value="366"></div><div><label for="mdfSheetPrice">قیمت کامل ورق (تومان)</label><input id="mdfSheetPrice" type="number" min="0" step="1" placeholder="قیمت روز ورق"></div><div><label for="mdfWaste">درصد اضافه بابت پرت (اختیاری)</label><input id="mdfWaste" type="number" min="0" max="1000" step="any" value="0"></div></div></div>
 <div class="mdf-calc-card"><div class="row"><h3 class="title">ابعاد قطعات دلخواه</h3><button id="mdfClearRows" class="secondary" type="button">پاک‌کردن جدول</button></div><p class="st-note">ابعاد هر قطعه را وارد کن؛ با تکمیل ردیف، ردیف خالی بعدی خودکار اضافه می‌شود. چرخش ۹۰ درجه برای جاگیری قطعه مجاز است.</p><div class="st-table-wrap"><table class="st-piece-table"><thead><tr><th>طول</th><th>عرض</th><th>تعداد</th><th>قیمت واحد</th><th>جمع ردیف</th><th></th></tr></thead><tbody id="mdfPieceRows"></tbody><tfoot id="mdfPieceFoot"></tfoot></table></div><div id="mdfCalcResult" class="st-result" role="status"></div><p id="mdfCalcError" class="notice" role="alert"></p></div>`;
 host.querySelector('#mdfCalcBack').onclick=api.back;
 const $=id=>host.querySelector('#'+id), sheetW=$('mdfSheetW'),sheetH=$('mdfSheetH'),sheetPrice=$('mdfSheetPrice'),waste=$('mdfWaste'),rows=$('mdfPieceRows');
 const label=()=>unitFactor===10?'cm':'mm';
 function addRow(){if(rows.children.length>=501)return;const tr=document.createElement('tr');tr.innerHTML=`<td><input data-k="h" inputmode="decimal" aria-label="طول (${label()})" placeholder="طول"></td><td><input data-k="w" inputmode="decimal" aria-label="عرض (${label()})" placeholder="عرض"></td><td><input data-k="qty" inputmode="numeric" aria-label="تعداد" placeholder="تعداد"></td><td data-unit>—</td><td data-total>—</td><td><button type="button" class="secondary" aria-label="حذف ردیف">×</button></td>`;tr.querySelector('button').onclick=()=>{if(rows.children.length===1)tr.querySelectorAll('input').forEach(x=>x.value='');else tr.remove();calculate();};rows.append(tr);}
 function ensureRow(){const last=rows.lastElementChild;if(!last||[...last.querySelectorAll('input')].some(x=>x.value.trim()))addRow();}
 function clearRows(){rows.replaceChildren();addRow();calculate();}
 function setMaterial(id){const m=materials.find(x=>x.id===id),p=presets.find(x=>x[0]===id);if(m){sheetW.value=m.w/unitFactor;sheetH.value=m.h/unitFactor;sheetPrice.value=m.price||'';}else if(p){sheetW.value=p[2]/unitFactor;sheetH.value=p[3]/unitFactor;sheetPrice.value='';}calculate();}
 function calculate(){const error=$('mdfCalcError'),foot=$('mdfPieceFoot'),result=$('mdfCalcResult');error.textContent='';try{const sw=num(sheetW.value)*unitFactor,sh=num(sheetH.value)*unitFactor,price=num(sheetPrice.value),extra=num(waste.value);if(!positive(sw)||!positive(sh)||!Number.isFinite(price)||price<0||!Number.isFinite(extra)||extra<0||extra>1000)throw Error('ابعاد ورق، قیمت و درصد پرت را بررسی کن.');let total=0,totalArea=0,totalQty=0;const trRows=[...rows.children];trRows.forEach((tr,i)=>{const read=k=>tr.querySelector(`[data-k="${k}"]`).value.trim(),h=num(read('h'))*unitFactor,w=num(read('w'))*unitFactor,qty=num(read('qty'));const complete=['h','w','qty'].every(k=>read(k)!=='');if(!complete){tr.querySelector('[data-unit]').textContent='—';tr.querySelector('[data-total]').textContent='—';return;}if(!positive(h)||!positive(w)||!Number.isSafeInteger(qty)||qty<1||qty>100000)throw Error(`ابعاد یا تعداد ردیف ${fmt(i+1)} معتبر نیست.`);let estimate;try{estimate=calculatePiecePrice(sw,sh,price,w,h,qty,extra);}catch(err){throw Error(`ردیف ${fmt(i+1)}: ${err.message}`);}const unit=estimate.unit,line=estimate.total;tr.querySelector('[data-unit]').textContent=cash(unit);tr.querySelector('[data-total]').textContent=cash(line);total+=line;totalArea+=estimate.area;totalQty+=qty;});foot.innerHTML=`<tr><th colspan="2">جمع کل</th><th>${fmt(totalQty)}</th><th></th><th>${cash(total)}</th><th></th></tr>`;result.innerHTML=`<div class="moneyline"><span>تعداد کل قطعات</span><b>${fmt(totalQty)}</b></div><div class="moneyline"><span>مساحت خالص قطعات</span><b>${fmt(totalArea)} مترمربع</b></div><div class="moneyline"><span>قیمت نهایی</span><b>${cash(total)}</b></div>`;}catch(e){error.textContent=e.message;foot.innerHTML='';result.textContent='';}}
 $('mdfMaterial').onchange=e=>setMaterial(e.target.value);
 $('mdfUnit').onchange=e=>{const next=Number(e.target.value);if(next===unitFactor)return;for(const el of [sheetW,sheetH,...rows.querySelectorAll('input[data-k="h"],input[data-k="w"]')]){const v=num(el.value);if(Number.isFinite(v))el.value=v*unitFactor/next;}unitFactor=next;rows.querySelectorAll('input[data-k]').forEach(el=>el.setAttribute('aria-label',el.dataset.k==='qty'?'تعداد':(el.dataset.k==='h'?'طول':'عرض')+' ('+label()+')'));calculate();};
 $('mdfClearRows').onclick=()=>{if(confirm('همه ردیف‌های جدول پاک شوند؟'))clearRows();};
 rows.addEventListener('input',e=>{if(e.target.matches('input')){ensureRow();calculate();}});
 for(const el of [sheetW,sheetH,sheetPrice,waste])el.addEventListener('input',calculate);
 addRow();calculate();
 };
 return {open:async()=>{materials=await readMaterials();render();}};
}
