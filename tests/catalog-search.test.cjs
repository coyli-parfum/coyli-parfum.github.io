const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const source=html.slice(html.indexOf('function normalizeProductSearch('),html.indexOf('function render(){'));
const context=vm.createContext({});vm.runInContext(source,context);
const matches=context.matchesProductSearch;
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,'../catalog.json'),'utf8'));
const erba=catalog.find(p=>p.id===140);
test('Erba Pura is found by full brand name, reordered words, Russian and mixed spelling',()=>{
 for(const query of ['Sospiro Erba Pura','Sospiro Perfumes Erba Pura','Erba Pura Sospiro','Соспиро Эрба Пура','Sospiro Эрба Pura','  SOSPIRO   ERBA-PURA  '])assert(matches(erba,query),query);
 for(const query of ['Sospiro Erba Pura Magica','Sospiro Erba Leather','Xerjoff Erba Pura','Erba Pura отсутствует'])assert(!matches(erba,query),query);
});
test('every catalogue product can be found by its own full name, including accents',()=>{
 for(const product of catalog)assert(matches(product,product.name),product.name);
 assert(matches({name:'Tom Ford Ombré Leather'},'Tom Ford Ombre Leather'));
 assert(matches({name:'Крем-баттер «Чимилка»'},'чимилка крем баттер'));
});
test('search preserves edition words and supports explicit aliases without mutating records',()=>{
 const product={name:'Gentleman Eau de Parfum',searchAliases:['Джентльмен парфюмерная вода']};
 const original=structuredClone(product);
 assert(matches(product,'Gentleman Eau de Parfum'));
 assert(!matches(product,'Gentleman Eau de Toilette'));
 assert(matches(product,'Джентльмен вода'));
 assert.deepEqual(product,original);
 assert(!matches(product,'Perfumes'));
});
