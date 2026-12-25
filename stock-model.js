(function(root,factory){const model=factory();if(typeof module==='object'&&module.exports)module.exports=model;else root.CoyliStockModel=model;})(typeof globalThis==='object'?globalThis:this,function(){
 'use strict';
 const branches=['Ньютон','Квант','Городской'];
 function option(product,line){return product?.options.find(o=>o.format===line.format&&String(o.volume)===String(line.volume));}
 function check(snapshot,lines,branch=''){
  const products=new Map((snapshot?.products||[]).map(p=>[p.id,p]));
  const selected=branches.includes(branch)?[branch]:branches;
  const demands=new Map(),unknown=new Set();
  for(const line of lines){const p=products.get(line.id),o=option(p,line);if(!o){unknown.add(line.id);continue;}const key=line.id+'|'+o.pool;demands.set(key,(demands.get(key)||0)+o.consumption*(line.count||1));}
  return lines.map(line=>{
   const product=products.get(line.id),o=option(product,line);
   const byBranch=Object.fromEntries(selected.map(b=>{
    const raw=o?product?.branches[b]?.[o.pool]:null;
    const quantity=typeof raw==='number'&&Number.isFinite(raw)&&raw>=0?raw:null;
    if(!o||quantity===null||unknown.has(line.id))return [b,{status:'unknown',availableUnits:null}];
    return [b,{status:quantity+1e-7>=(demands.get(line.id+'|'+o.pool)||0)?'in_stock':'out_of_stock',availableUnits:Math.floor((quantity+1e-7)/o.consumption)}];
   }));
   const states=Object.values(byBranch).map(x=>x.status);
   return {id:line.id,status:states.includes('in_stock')?'in_stock':states.includes('unknown')?'unknown':'out_of_stock',branches:byBranch};
  });
 }
 function summary(snapshot,id,branch=''){
  const product=snapshot?.products.find(x=>x.id===id);
  if(!product)return 'unknown';
  const states=product.options.map(o=>check(snapshot,[{id,format:o.format,volume:o.volume}],branch)[0].status);
  return states.includes('in_stock')?'in_stock':!states.length||states.includes('unknown')?'unknown':'out_of_stock';
 }
 function preferredVolume(snapshot,id,volumes,format,preferred,branch=''){
  const options=volumes.map(String),fallback=options.includes(String(preferred))?String(preferred):options[0];
  const available=(volume,where)=>check(snapshot,[{id,volume,format}],where)[0]?.status==='in_stock';
  if(available(fallback,branch))return fallback;
  return options.find(v=>available(v,branch))||
   (branch?(available(fallback,'')?fallback:options.find(v=>available(v,''))):null)||fallback;
 }
 return {branches,check,summary,preferredVolume};
});
