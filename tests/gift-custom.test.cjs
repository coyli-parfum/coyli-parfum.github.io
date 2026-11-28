const test=require('node:test');
const assert=require('node:assert/strict');
const U=require('../gift-custom.js');
const M=require('../gift-card-model.js');
test('image crop stays inside portrait, landscape and square sources at all slider limits',()=>{
 for(const [w,h] of [[400,1200],[2400,800],[1000,1000],[1,1]])for(const zoom of [1,1.5,3])for(const x of [0,50,100])for(const y of [0,50,100]){
  const r=U.cropRect(w,h,zoom,x,y);
  assert.ok(r.sx>=0&&r.sy>=0);assert.ok(r.sx+r.sw<=w+1e-9&&r.sy+r.sh<=h+1e-9);assert.ok(Math.abs(r.sw/r.sh-1600/780)<1e-9);
 }
});
test('unsupported, empty and oversized images get a readable error before decoding',()=>{
 for(const type of ['image/jpeg','image/png','image/webp'])assert.equal(U.fileError({type,size:1024}), '');
 for(const f of [null,{type:'image/svg+xml',size:100},{type:'image/heic',size:100},{type:'image/png',size:0},{type:'image/jpeg',size:21*1024*1024}])assert.ok(U.fileError(f));
});
test('a custom artwork order carries its attachment reference, never image bytes or an issued code',()=>{
 const s={format:'electronic',design:'custom',customImage:'data:image/jpeg;base64,AAAA',artRef:'C-01AB12EF',amount:2600,recipient:'Мама',sender:'Юля',wish:'С Днём матери!',deliveryTo:'self',messenger:'telegram',contact:'@coyli_test'};
 const text=M.summary(s);assert.match(text,/Своё изображение/);assert.match(text,/C-01AB12EF/);assert.match(text,/отдельным файлом/);assert.match(text,/С Днём матери!/);assert.ok(!text.includes('base64'));assert.ok(!text.includes('Номер карты:'));
 for(const change of [{customImage:''},{customImage:'https://external.example/image.jpg'},{artRef:''},{artRef:'<script>'},{amount:999}])assert.throws(()=>M.summary({...s,...change}));
});
