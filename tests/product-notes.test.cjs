const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../app-experience.js'),'utf8');
const section=source.slice(source.indexOf('  function fragranceNotes('),source.indexOf('\n  function stockBranches('));
function harness({legacy=false,description='',notes='Ноты: кедр, бергамот'}={}){
 const nodes={},views=[],events={};
 let details=null;
 const panel={classList:{add(){}},querySelector:selector=>selector==='.app-product-description'?details:null,querySelectorAll:()=>[]};
 const ctx={
  current:{id:1,name:'Test perfume',cat:'Оригинал',kind:'original',price:{5:1000,10:2000},notes,description},
  vol:'5',format:'spray',cart:[],screen:'product',
  $:id=>id==='panel'?panel:(nodes[id]||(nodes[id]={})),
  S:{volumes:()=>['5','10'],selection:()=>({status:'in_stock'})},
  J:{type:()=>''},esc:String,icon:()=>'',productPhoto:()=>'',unit:x=>x.vol,
  saleAmount:(x,n)=>n,stockCart:()=>[],stockLine:()=>({}),stockBranches:()=>'',saleNote:()=>'',priceMarkup:()=>'',copyProductLink(){},
  sheet:(title,body,footer,back,keep)=>{views.push({body,footer,keep});details={open:/<details class="app-product-description" open>/.test(body)};},
  saveCart(){ctx.saved=true;},hide(){ctx.hidden=true;},notify(message){ctx.notice=message;},showCart(){},
  render(){},updateCartStock(){},window:{addEventListener:(name,fn)=>events[name]=fn}
 };
 vm.createContext(ctx);
 vm.runInContext("S.check=()=>[{status:'in_stock'}];",ctx);
 if(legacy)vm.runInContext('Array.prototype.at=undefined;',ctx);
 vm.runInContext(section,ctx);
 const listener=source.split('\n').find(line=>line.includes("window.addEventListener('coyli:stock',"));
 vm.runInContext(listener,ctx);
 return {ctx,nodes,views,events,details:()=>details};
}
test('Card opens and adds to cart without Array.prototype.at',()=>{
 const h=harness({legacy:true});
 h.ctx.drawProduct();
 assert.equal(h.views.length,1);
 assert.match(h.views[0].body,/Ноты: кедр, бергамот/);
 h.nodes['add-to-cart'].onclick();
 assert.equal(h.ctx.cart.length,1);
 assert.equal(h.ctx.cart[0].amount,1000);
 assert.equal(h.ctx.saved,true);
});
test('Stock refresh preserves expanded flat notes',()=>{
 const h=harness();h.ctx.drawProduct();h.details().open=true;
 h.events['coyli:stock']();
 assert.equal(h.details().open,true);
 assert.equal(h.views[1].keep,true);
 assert.match(h.views[1].body,/Ноты: кедр, бергамот/);
});
test('Stock refresh preserves a manually collapsed pyramid with a description',()=>{
 const h=harness({description:'Описание',notes:'Верхние ноты: бергамот\nСердце: кедр\nБаза: мускус'});
 h.ctx.drawProduct();assert.equal(h.details().open,true);
 h.details().open=false;h.events['coyli:stock']();
 assert.equal(h.details().open,false);
 assert.match(h.views[1].body,/note-pyramid/);
});
test('Changing volume preserves expanded notes and updates selected volume',()=>{
 const h=harness();h.ctx.drawProduct();h.details().open=true;
 h.ctx.vol='10';h.ctx.drawProduct(true);
 assert.equal(h.details().open,true);
 assert.match(h.views[1].body,/data-volume="10"[^>]*aria-pressed="true"/);
});
test('Opening another product resets notes to that product default',()=>{
 const h=harness();h.ctx.drawProduct();h.details().open=true;
 h.ctx.current={...h.ctx.current,id:2,notes:'Ноты: жасмин'};
 h.ctx.drawProduct();
 assert.equal(h.details().open,false);
 assert.match(h.views[1].body,/Ноты: жасмин/);
});
test('Legacy browser stock check still blocks unavailable additional quantity',()=>{
 const h=harness({legacy:true});h.ctx.drawProduct();
 vm.runInContext("S.check=()=>[{status:'out_of_stock'}]",h.ctx);
 h.nodes['add-to-cart'].onclick();
 assert.equal(h.ctx.cart.length,0);
 assert.match(h.ctx.notice,/Этого количества нет/);
});
