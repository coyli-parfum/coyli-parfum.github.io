const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../app-experience.js'),'utf8');
const start=source.indexOf('  function appRoute(){');
const section=source.slice(start,source.indexOf('\n  applyCatalogRoute=appRoute;',start));
function route(hash){
 const calls=[];
 const ctx={location:{hash},infoTitles:{about:'О бренде'},openProduct:(...args)=>calls.push(['product',...args]),showInformation:name=>calls.push(['information',name]),closeTabView(){},unlock(){},goHome:()=>calls.push(['home']),originalRoute:()=>calls.push(['category']),syncPage(){},$:()=>({classList:{remove(){}}})};
 vm.createContext(ctx);
 vm.runInContext('Object.hasOwn=undefined;'+section,ctx);
 ctx.appRoute();return calls;
}
test('Direct product link opens without Object.hasOwn',()=>{
 assert.deepEqual(route('#product-224'),[['product',224,false]]);
});
test('Category and home navigation work without Object.hasOwn',()=>{
 assert.deepEqual(route('#originals'),[['category']]);
 assert.deepEqual(route(''),[['home']]);
});
test('Information routes recognize only own keys in older browsers',()=>{
 assert.deepEqual(route('#about'),[['information','about']]);
 assert.deepEqual(route('#toString'),[['category']]);
});
