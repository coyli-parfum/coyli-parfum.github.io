const test=require('node:test'),assert=require('node:assert/strict'),M=require('../stock-model.js');
const data={products:[{id:1,options:[{format:'spray',volume:'10',pool:'oil',consumption:5},{format:'spray',volume:'30',pool:'oil',consumption:15},{format:'oil',volume:'5',pool:'oil',consumption:5}],branches:{Ньютон:{oil:12},Квант:{oil:0},Городской:{oil:null}}},{id:2,options:[{format:'unit',volume:'75',pool:'units:75',consumption:1},{format:'unit',volume:'150',pool:'units:150',consumption:1}],branches:{Ньютон:{'units:75':1,'units:150':0},Квант:{'units:75':3,'units:150':2},Городской:{'units:75':0,'units:150':0}}}]};
test('stock reflects branch and package without adding branches together',()=>{
 assert.equal(M.check(data,[{id:2,volume:75,format:'unit',count:2}],'Ньютон')[0].status,'out_of_stock');
 assert.equal(M.check(data,[{id:2,volume:75,format:'unit',count:2}],'Квант')[0].status,'in_stock');
 assert.equal(M.check(data,[{id:2,volume:75,format:'unit',count:4}])[0].status,'out_of_stock');
 assert.equal(M.check(data,[{id:2,volume:150,format:'unit'}],'Ньютон')[0].status,'out_of_stock');
});
test('spray and pure oil share consumption across all cart lines and bundles',()=>{
 const spray={id:1,volume:10,format:'spray'},oil={id:1,volume:5,format:'oil'};
 assert.equal(M.check(data,[spray,oil],'Ньютон')[0].status,'in_stock');
 assert(M.check(data,[spray,oil,spray],'Ньютон').every(x=>x.status==='out_of_stock'));
 assert.equal(M.check(data,[{...spray,volume:30}],'Ньютон')[0].status,'out_of_stock');
});
test('missing, unknown and stale snapshots do not claim a product is available',()=>{
 const line={id:1,volume:10,format:'spray'};
 assert.equal(M.check(null,[line])[0].status,'unknown');assert.equal(M.check(data,[line],'Городской')[0].status,'unknown');
 assert.equal(M.check(data,[{...line,volume:100}],'Ньютон')[0].status,'unknown');
 assert.equal(M.summary(data,2,'Ньютон'),'in_stock');assert.equal(M.summary(data,2,'Городской'),'out_of_stock');
});
