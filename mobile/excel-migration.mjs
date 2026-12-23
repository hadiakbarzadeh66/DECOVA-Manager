// Private Excel review format -> DECOVA version 8. No network calls.
const prefix='excel:';
const clone=x=>JSON.parse(JSON.stringify(x));
const arr=(v,label)=>{if(!Array.isArray(v))throw Error('فهرست نامعتبر: '+label);return v;};
const text=v=>String(v??'');
const money=v=>{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<0)throw Error('مبلغ نامعتبر یا نامعلوم');return v;};
const dateOK=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00Z'))&&new Date(v+'T12:00:00Z').toISOString().slice(0,10)===v;
const sum=(a,f)=>a.reduce((s,x)=>s+f(x),0);
const sourceID=v=>{if(typeof v!=='string'||!v.trim()||v.length>150)throw Error('شناسه منبع نامعتبر');return prefix+v;};
export function inspect(raw){
 if(raw?.format!=='DECOVA-excel-migration-review'||raw.version!==1)throw Error('این فایل، فایل بازبینی اکسل دکووا نیست.');
 if(!['تومان','Toman'].includes(raw.currency))throw Error('واحد پول نامعتبر');
 const d=clone(raw),ids=new Set();
 const id=x=>{let k=sourceID(x.id);if(ids.has(k))throw Error('شناسه تکراری: '+k);ids.add(k);};
 const expense=e=>{id(e);money(e.amount);money(e.initial_paid);money(e.later_paid);if(e.initial_paid+e.later_paid!==e.amount)throw Error('وضعیت پرداخت نیازمند تطبیق دستی: '+e.id);};
 for(const p of arr(d.projects,'پروژه')){id(p);if(!text(p.customer_name).trim()||!text(p.title).trim())throw Error('عنوان یا مشتری نامعتبر');if(p.contract_toman!==null)money(p.contract_toman);for(const r of arr(p.payments,'دریافت')){id(r);money(r.amount);}for(const e of arr(p.expenses,'هزینه'))expense(e);}
 for(const e of arr(d.general_expenses,'عمومی'))expense(e);
 if(arr(d.installments,'اقساط').length)throw Error('اقساط نیازمند بررسی جداگانه هستند.');
 return d;
}
export function summary(d){return {projects:d.projects.length,receipts:sum(d.projects,p=>p.payments.length),expenses:sum(d.projects,p=>p.expenses.length),general:d.general_expenses.length,contracts:sum(d.projects,p=>p.contract_toman??0),receiptsTotal:sum(d.projects,p=>sum(p.payments,x=>x.amount)),cost:sum(d.projects,p=>sum(p.expenses,x=>x.amount)),generalCost:sum(d.general_expenses,x=>x.amount)};}
export function issues(d,opts={},today=new Date().toISOString().slice(0,10)){
 const issues=[];
 for(const p of d.projects){if(p.contract_toman===null)issues.push(p.id+' — مبلغ قرارداد نامعلوم');if(!['در انتظار شروع','در حال اجرا','متوقف','تکمیل شده','تحویل شده','لغوشده'].includes(p.status_original))issues.push(p.id+' — وضعیت ناشناخته');if(['تکمیل شده','تحویل شده'].includes(p.status_original)&&!dateOK(p.closed_date))issues.push(p.id+' — تاریخ واقعی پایان');for(const r of [...p.payments,...p.expenses])if(!dateOK(r.date)||r.date>today)issues.push(r.id+' — تاریخ تراکنش');for(const k of ['registered_date','due_date','closed_date'])if(p[k]&&!dateOK(p[k]))issues.push(p.id+' — تاریخ پروژه نامعتبر');}
 for(const r of d.general_expenses){if(!dateOK(r.date)||r.date>today)issues.push(r.id+' — تاریخ هزینه عمومی');if(!['ثابت','متغیر'].includes(r.migrationNature))issues.push(r.id+' — نوع هزینه عمومی');}
 if([...d.general_expenses,...d.projects.flatMap(p=>p.expenses)].some(x=>x.payment_mode_original==='پرداخت قبلی')&&!opts.priorReviewed)issues.push('تاریخ واقعی پرداخت‌های قبلی را تأیید کنید.');
 if(!Number.isSafeInteger(opts.openingCash)||opts.openingCash<0)issues.push('مانده نقد و بانک اول دوره مشخص نشده است.');
 if(!opts.reviewed)issues.push('تأیید نهایی اطلاعات و موارد ناقص ثبت نشده است.');
 return issues;
}
export function convert(raw,opts,today){
 const d=inspect(raw),unresolved=issues(d,opts,today);if(unresolved.length)throw Error(unresolved.join('\n'));
 const notes=['انتقال از اکسل؛ فایل منبع و سوابق آرشیوی تکمیلی را جداگانه نگه دارید.','موجودی انبار، دارایی، بدهی اولیه و مانده‌های خارج از فایل اکسل منتقل نشده‌اند؛ تراز مالی تا تکمیل آنها موقت است.','تاریخ ثبت پروژه‌های بدون تاریخ خالی باقی مانده است.','وضعیت بسته مالی اکسل فقط در توضیحات حفظ شد و مبنای بایگانی خودکار نیست.','مشتریانی که شماره ندارند یا نام متفاوت دارند خودکار ادغام نشده‌اند.','دسته‌بندی پروژه و گروه هزینه اصلی در توضیحات قابل مشاهده است.'];
 const clients=new Map();const note=(...parts)=>parts.map(text).filter(v=>v.trim()).join(' | ');
 const projectCostCategory=c=>({'مواد اولیه / MDF':'مواد اولیه','دستمزد مستقیم':'دستمزد مستقیم','یراق‌آلات':'یراق‌آلات','یراق عمومی کارگاه':'سایر هزینه‌ها','نصب':'نصب و اجرا'}[c]||'سایر هزینه‌ها');
 const generalCategory=c=>c==='اجاره کارگاه'?'اجاره':'سایر هزینه عمومی';
 const projects=d.projects.map(p=>{const phone=text(p.phone_original).trim(),name=text(p.customer_name).trim(),ck=phone?name+'|'+phone:sourceID(p.id);if(!clients.has(ck))clients.set(ck,{id:prefix+'client:'+p.id,name,phone});const payments=p.payments.map(r=>({id:sourceID(r.id),amount:r.amount,date:r.date,note:note(r.note,'روش اصلی: '+text(r.method),'شناسه اکسل: '+r.id),method:r.method==='کارت'?'کارت به کارت':'واریز بانکی'}));
 const expenses=p.expenses.map(e=>({id:sourceID(e.id),amount:e.amount,date:e.date,category:projectCostCategory(e.category),vendor:text(e.vendor),note:note(e.note,'دسته اصلی: '+text(e.category),'روش اصلی: '+text(e.payment_mode_original),'شناسه اکسل: '+e.id),paid:true,settlements:[]}));
 return {id:sourceID(p.id),customerId:clients.get(ck).id,customer:name,phone,description:text(p.title).trim(),category:'سایر',contract:p.contract_toman,paid:sum(payments,r=>r.amount),payments,expenses,status:['تکمیل شده','تحویل شده'].includes(p.status_original)?'تکمیل‌شده':p.status_original,date:text(p.registered_date),due:text(p.due_date),closedDate:text(p.closed_date),archived:false,notes:note(p.notes,'شناسه اکسل: '+p.id,'وضعیت منبع: '+p.status_original,p.financially_closed?'در اکسل بسته مالی':'در اکسل بسته مالی نشده',p.address?'نشانی: '+p.address:'',!p.registered_date?'تاریخ ثبت نامعلوم؛ نیازمند تکمیل':'',p.migrationOriginalStatus?'وضعیت اولیه اکسل: '+p.migrationOriginalStatus:'',p.migrationOriginalPhone?'شماره اصلی اکسل: '+p.migrationOriginalPhone:'',p.quantity!=null?'تعداد: '+p.quantity:'',p.unit_price!=null?'نرخ واحد: '+p.unit_price:'',p.discount!=null?'تخفیف: '+p.discount:''),checks:[]};});
 const debts=d.general_expenses.map(e=>({id:sourceID(e.id),general:true,category:generalCategory(e.category),nature:e.migrationNature,amount:e.amount,date:e.date,due:'',name:note('هزینه عمومی',e.category,e.vendor),note:note(e.note,'دسته اصلی: '+text(e.category),'شناسه اکسل: '+e.id,'روش اصلی: '+text(e.payment_mode_original)),noncash:false,templateId:'',period:'',settlements:[{id:sourceID(e.id)+':payment',amount:e.amount,date:e.date,note:'پرداخت ثبت‌شده در اکسل'}]}));
 return {app:'DECOVA',version:8,exportedAt:new Date().toISOString(),projects,clients:[...clients.values()],debts,inventory:[],assets:[],ledger:[],production:[],movements:[],migrationNotes:notes,invoices:[],generalTemplates:[],customCategories:[],bankImports:[],liabilities:{openingCash:opts.openingCash,amount:0,note:'بدهی اول دوره در فایل اکسل مشخص نشده؛ نیازمند بررسی.'}};
}
