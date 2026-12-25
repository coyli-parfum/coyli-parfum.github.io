(() => {
 'use strict';
 const M=window.CoyliStockModel,STALE_MS=90000;
 let data=null,metadata=null,selected='',pending=null;
 try{const saved=localStorage.getItem('coyli-stock-branch');if(M.branches.includes(saved))selected=saved;}catch{}
 const snapshot=()=>data&&Date.now()-Date.parse(data.updatedAt)<STALE_MS?data:null;
 const emit=()=>window.dispatchEvent(new CustomEvent('coyli:stock'));
 async function refresh(){
  if(pending)return pending;
  pending=(async()=>{
   const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
   try{
    const r=await fetch('https://app.coyli.ru/api/storefront-stock',{cache:'no-store',credentials:'omit',mode:'cors',signal:controller.signal});
    if(!r.ok)throw Error('stock');const next=await r.json();
    const age=Date.now()-Date.parse(next.updatedAt);
    if(next.schemaVersion!==1||!Array.isArray(next.products)||!Number.isFinite(age)||age>STALE_MS||age< -600000)throw Error('stale');
    if(next.products.some(p=>!Number.isInteger(p.id)||!Array.isArray(p.options)||!p.branches))throw Error('shape');
    data=next;metadata=next;return true;
   }catch{data=null;return false;}
   finally{clearTimeout(timeout);emit();}
  })();
  try{return await pending;}finally{pending=null;}
 }
 const canonicalFormat=(item,format)=>item.kind==='original'?'original':item.kind==='perfume'?(format==='oil'||/масло/i.test(format||'')?'oil':'spray'):'unit';
 function line(item,volume,format){return {id:item.id,volume:String(volume),format:canonicalFormat(item,format)};}
 function cartLines(cart,products){return cart.map(x=>{const p=products.find(p=>p.id===x.productId)||products.find(p=>p.name===x.name&&p.cat===x.cat);return p?line(p,x.vol,x.format):{id:-1,volume:String(x.vol),format:'unit'};});}
 const text=status=>status==='in_stock'?'В наличии':status==='out_of_stock'?'Нет в наличии':'Уточняем наличие';
 window.CoyliStock={
  branches:M.branches,refresh,text,line,cartLines,
  get branch(){return selected;},get ready(){return !!snapshot();},
  select(branch){selected=M.branches.includes(branch)?branch:'';try{localStorage.setItem('coyli-stock-branch',selected);}catch{}emit();},
  prices(item,format='spray'){
   const product=snapshot()?.products.find(x=>x.id===item.id),type=canonicalFormat(item,format);
   if(!product)return null;
   const options=product.options.filter(o=>o.format===type&&Number.isFinite(o.price)&&o.price>0);
   return options.length?Object.fromEntries(options.map(o=>[String(o.volume),o.price])):null;
  },
  discount(item,volume,format='spray',branch=selected){
   const product=snapshot()?.products.find(x=>x.id===item.id),type=canonicalFormat(item,format);
   const option=product?.options.find(o=>o.format===type&&o.volume===String(volume)),rates=option?.discountPercentByBranch;
   if(!rates)return null;
   if(M.branches.includes(branch))return Number.isFinite(rates[branch])?rates[branch]:null;
   // Before branch selection, do not promise a discount unavailable at a stocked branch.
   const stocked=M.branches.filter(b=>Number.isFinite(product.branches[b]?.[option.pool])&&product.branches[b][option.pool]>=option.consumption);
   const values=(stocked.length?stocked:M.branches).map(b=>rates[b]).filter(Number.isFinite);
   return values.length?Math.min(...values):null;
  },
  volumes(item){
   const product=snapshot()?.products.find(x=>x.id===item.id),type=canonicalFormat(item,'spray');
   if(product)return product.options.filter(o=>o.format===type).map(o=>String(o.volume)).sort((a,b)=>parseFloat(a)-parseFloat(b));
   return (item.volumes||[]).map(String);
  },
  summary(item,branch=selected){return M.summary(snapshot(),item.id,branch);},
  preferredVolume(item,volumes,format,preferred,branch=selected){return M.preferredVolume(snapshot(),item.id,volumes,canonicalFormat(item,format),preferred,branch);},
  check(lines,branch=selected){return M.check(snapshot(),lines,branch);},
  selection(item,volume,format,branch=selected){return M.check(snapshot(),[line(item,volume,format)],branch)[0];}
 };
 setInterval(()=>{if(!document.hidden)refresh();},30000);
 window.addEventListener('focus',refresh);
 window.addEventListener('online',refresh);
 window.addEventListener('offline',()=>{data=null;emit();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 refresh();
})();
