const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const model=require('../stock-model.js');
test('refresh reads the public endpoint without credentials; failures and expiry clear availability',async()=>{
 let now=Date.now(),fail=false,calls=0,requestOptions;
 const events={},window={CoyliStockModel:model,addEventListener:(name,fn)=>events[name]=fn,dispatchEvent(){}},document={hidden:false,addEventListener:(name,fn)=>events[name]=fn};
 const data=()=>({schemaVersion:1,updatedAt:new Date(now).toISOString(),products:[{id:1,options:[{format:'unit',volume:'75',pool:'units:75',consumption:1},{format:'unit',volume:'150',pool:'units:150',consumption:1}],branches:{Ньютон:{'units:75':2,'units:150':1},Квант:{'units:75':0,'units:150':0},Городской:{'units:75':null,'units:150':null}}}]});
 const context={window,document,localStorage:{getItem(){return 'Ньютон';},setItem(){}},CustomEvent:class{},AbortController,setTimeout,clearTimeout,setInterval(){},Date:class extends Date{static now(){return now;}},fetch:async(url,options)=>{calls++;assert.equal(url,'https://app.coyli.ru/api/storefront-stock');requestOptions=options;if(fail)throw Error('offline');return{ok:true,json:async()=>data()};}};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../live-stock.js'),'utf8'),context);
 const stock=window.CoyliStock,item={id:1,kind:'body',volumes:[75],price:{75:499,150:949}};
 await stock.refresh();assert.equal(calls,1);assert.equal(requestOptions.credentials,'omit');assert.equal(requestOptions.cache,'no-store');
 assert.equal(stock.selection(item,75).status,'in_stock');assert.deepEqual(Array.from(stock.volumes(item)),['75','150']);
 now+=90001;assert.equal(stock.selection(item,75).status,'unknown');
 await events.focus();assert.equal(stock.selection(item,75).status,'in_stock');
 fail=true;await stock.refresh();assert.equal(stock.ready,false);assert.equal(stock.selection(item,75).status,'unknown');
 assert.deepEqual(Array.from(stock.volumes(item)),['75','150']);
 fail=false;await events.online();assert.equal(stock.ready,true);events.offline();assert.equal(stock.ready,false);
});
