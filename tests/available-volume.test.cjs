const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const M=require('../stock-model.js');
const item={id:506,kind:'home',volumes:[75,150],price:{75:499,150:949}};
test('branch selection uses authoritative discounts, including zero and mixed-branch stock',async()=>{
 let next=snapshot(2,4);next.products[0].options.forEach(o=>o.discountPercentByBranch={'Ньютон':50,'Квант':0,'Городской':0});
 next.products[0].branches.Квант['units:75']=1;
 const window={CoyliStockModel:M,dispatchEvent(){},addEventListener(){}};
 const ctx={window,document:{hidden:false,addEventListener(){}},localStorage:{getItem(){return 'Ньютон';},setItem(){}},CustomEvent:class{},AbortController,setTimeout,clearTimeout,setInterval(){},fetch:async()=>({ok:true,json:async()=>next})};
 vm.runInNewContext(fs.readFileSync(require.resolve('../live-stock.js'),'utf8'),ctx);await window.CoyliStock.refresh();
 assert.equal(window.CoyliStock.discount(item,75),50);
 window.CoyliStock.select('Квант');assert.equal(window.CoyliStock.discount(item,75),0);
 window.CoyliStock.select('');assert.equal(window.CoyliStock.discount(item,75),0);assert.equal(window.CoyliStock.discount(item,150),50);
 next.products[0].options.forEach(o=>o.discountPercentByBranch.Ньютон=0);await window.CoyliStock.refresh();assert.equal(window.CoyliStock.discount(item,150),0);
});
function snapshot(small=0,large=4){
 return {schemaVersion:1,updatedAt:new Date().toISOString(),products:[{id:506,
  options:[75,150].map(v=>({format:'unit',volume:String(v),pool:'units:'+v,consumption:1})),
  branches:{'Ньютон':{'units:75':small,'units:150':large},'Квант':{'units:75':0,'units:150':0},'Городской':{'units:75':0,'units:150':0}}
 }]};
}
test('out-of-stock small butter opens the stocked 150 ml option',()=>{
 const stock=snapshot();
 assert.equal(M.preferredVolume(stock,506,[75,150],'unit',75,'Ньютон'),'150');
 assert.equal(M.check(stock,[{id:506,volume:'150',format:'unit'}],'Ньютон')[0].branches['Ньютон'].availableUnits,4);
 assert.equal(M.preferredVolume(stock,506,[75,150],'unit',75,''),'150');
});
test('another branch can be shown without falsely making it available locally',()=>{
 const stock=snapshot(),volume=M.preferredVolume(stock,506,[75,150],'unit',75,'Квант');
 assert.equal(volume,'150');
 assert.equal(M.check(stock,[{id:506,volume,format:'unit'}],'Квант')[0].status,'out_of_stock');
 assert.equal(M.check(stock,[{id:506,volume,format:'unit'}],'')[0].status,'in_stock');
});
test('unknown inventory stays unknown and a stocked preferred volume is preserved',()=>{
 assert.equal(M.preferredVolume(null,506,[75,150],'unit',75),'75');
 assert.equal(M.check(null,[{id:506,volume:'75',format:'unit'}])[0].status,'unknown');
 assert.equal(M.preferredVolume(snapshot(2),506,[75,150],'unit',75),'75');
 assert.equal(M.preferredVolume(snapshot(2),506,[75,150],'unit',150),'150');
 assert.equal(M.preferredVolume(snapshot(0,0),506,[75,150],'unit',75),'75');
});
test('automatic refresh picks up receipts/sales and does not keep stock after a failed refresh',async()=>{
 let next=snapshot(),notify=0,timer;
 const window={CoyliStockModel:M,dispatchEvent(){notify++;},addEventListener(){}};
 const ctx={window,document:{hidden:false,addEventListener(){}},localStorage:{getItem(){return 'Ньютон';},setItem(){}},
  CustomEvent:class{},AbortController,setTimeout,clearTimeout,setInterval(fn,ms){timer={fn,ms};},
  fetch:async()=>({ok:true,json:async()=>next})};
 vm.runInNewContext(fs.readFileSync(require.resolve('../live-stock.js'),'utf8'),ctx);
 await window.CoyliStock.refresh();
 assert.equal(window.CoyliStock.preferredVolume(item,[75,150],'spray',75),'150');
 assert.equal(timer.ms,30000);
 next=snapshot(3,0);await timer.fn();await window.CoyliStock.refresh();
 assert.equal(window.CoyliStock.preferredVolume(item,[75,150],'spray',75),'75');
 assert.equal(window.CoyliStock.selection(item,150,'spray').status,'out_of_stock');
 ctx.fetch=async()=>{throw Error('offline');};await window.CoyliStock.refresh();
 assert.equal(window.CoyliStock.selection(item,75,'spray').status,'unknown');
 assert.ok(notify>=3);
});
test('program volumes and prices refresh together, including a newly priced package',async()=>{
 let next=snapshot();next.products[0].options[0].price=499;next.products[0].options[1].price=949;
 const window={CoyliStockModel:M,dispatchEvent(){},addEventListener(){}};
 const ctx={window,document:{hidden:false,addEventListener(){}},localStorage:{getItem(){return 'Ньютон';},setItem(){}},CustomEvent:class{},AbortController,setTimeout,clearTimeout,setInterval(){},fetch:async()=>({ok:true,json:async()=>next})};
 vm.runInNewContext(fs.readFileSync(require.resolve('../live-stock.js'),'utf8'),ctx);await window.CoyliStock.refresh();
 assert.deepEqual(Array.from(window.CoyliStock.volumes({...item,volumes:[75,50]})),['75','150']);
 assert.equal(window.CoyliStock.prices(item)['150'],949);
 next.products[0].options[1].price=999;await window.CoyliStock.refresh();assert.equal(window.CoyliStock.prices(item)['150'],999);
 next.products[0].options=next.products[0].options.slice(1);await window.CoyliStock.refresh();assert.deepEqual(Array.from(window.CoyliStock.volumes(item)),['150']);
 ctx.fetch=async()=>{throw Error('offline');};await window.CoyliStock.refresh();assert.equal(window.CoyliStock.prices(item),null);
});
