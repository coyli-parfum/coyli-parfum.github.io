const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {webcrypto}=require('node:crypto');
const J=require('../catalog-journey.js');
const source=fs.readFileSync(require.resolve('../app-experience.js'),'utf8');
const section=source.slice(source.indexOf("  const orderEndpoint="),source.indexOf('  async function showManagerReview(){'));
const order={id:'a1234567-1234-1234-1234-123456789012',number:'C-A1234567',branch:'Ньютон',status:'new',paymentStatus:'unpaid',items:[{name:'Xerjoff XJ 1861 Naxos',volume:'10',format:'Спрей',amount:160000}],total:160000};
function harness(){
 const storage=new Map(),nodes={},requests=[],navigations=[],views=[];
 const ctx={J,crypto:webcrypto,AbortController,setTimeout,clearTimeout,Intl,Date,JSON,encodeURIComponent,
  sessionStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},
  location:{assign:url=>navigations.push(url)},navigator:{clipboard:{writeText:async text=>{ctx.copied=text;}}},
  money:n=>n+' ₽',esc:s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;'),
  promoCode:'',promoQuote:null,promoQuoteKey:'',promoRequest:0,refreshCartFulfilment:()=>{},cart:[{id:1}],draft:{method:'pickup',branch:'Ньютон',name:'Юлия',phone:'+79990000000',comment:'Упаковать',city:''},requestBonuses:true,screen:'checkout',
  stockCart:()=>[{id:1,volume:'10',format:'spray'}],amountTotal:()=>1600,saveCart:()=>{ctx.cartSaved=true;},showCheckout:()=>{},showCart:()=>{},showManagerReview:()=>{},notify:text=>{ctx.notice=text;},
  routeSheet:s=>{ctx.screen=s;},
  sheet:(title,body,footer)=>{views.push({title,body,footer});for(const match of (body+footer).matchAll(/id="([^"]+)"/g))nodes[match[1]]={checked:false,disabled:false,textContent:''};},
  $:id=>id==='panel'?{querySelector:()=>({disabled:false})}:nodes[id]||null,
  fetch:async(url,options)=>{const data=JSON.parse(options.body);requests.push(data);return ctx.reply(data);},
  reply:data=>({ok:true,json:async()=>data.action==='quote'?{quote:{...order,quoteHash:'quote-hash'}}:{order}})
 };
 vm.createContext(ctx);vm.runInContext(section,ctx);
 return {ctx,storage,nodes,requests,navigations,views};
}
test('Confirmed order opens the exact store chat with server prices, details and no status secret',async()=>{
 const h=harness();await h.ctx.showReview();assert.match(h.views.at(-1).footer,/Оформить и перейти в Telegram/);
 await h.nodes['web-order-submit'].onclick();assert.equal(h.requests.length,1);assert.equal(h.navigations.length,0);
 h.nodes['web-contact-consent'].checked=true;await h.nodes['web-order-submit'].onclick();
 assert.equal(h.ctx.cart.length,0);assert.equal(h.ctx.cartSaved,true);assert.equal(h.navigations.length,1);
 const url=new URL(h.navigations[0]);assert.equal(url.origin+url.pathname,'https://t.me/coyli_parfum');
 const text=url.searchParams.get('text');for(const part of ['C-A1234567','Naxos','1600 ₽','Самовывоз','Ньютон','Юлия','+79990000000','Упаковать','бонусы','не оплачен'])assert.ok(text.includes(part),part);
 assert.ok(!text.includes(h.requests[1].token));assert.ok(!text.includes('quote-hash'));
 assert.match(h.views.at(-1).body,/нажмите «Отправить»/);
 assert.match(h.views.at(-1).footer,/Открыть заказ в Telegram/);
 await h.nodes['web-order-copy'].onclick();assert.equal(h.ctx.copied,text);
 assert.ok(!h.storage.has('coyli-web-pending'));
});
test('A failed create preserves basket and retries with the same id and token before opening Telegram',async()=>{
 const h=harness();await h.ctx.showReview();h.nodes['web-contact-consent'].checked=true;
 h.ctx.reply=()=>({ok:false,json:async()=>({message:'Нет связи'})});
 await h.nodes['web-order-submit'].onclick();const first=h.requests.at(-1);
 assert.equal(h.navigations.length,0);assert.equal(h.ctx.cart.length,1);assert.equal(h.nodes['web-order-submit'].disabled,false);
 h.ctx.reply=()=>({ok:true,json:async()=>({order})});await h.nodes['web-order-submit'].onclick();
 assert.equal(h.requests.at(-1).id,first.id);assert.equal(h.requests.at(-1).token,first.token);assert.equal(h.navigations.length,1);
});
test('Lost response recovery opens the saved order without a second create',async()=>{
 const h=harness();await h.ctx.showReview();h.nodes['web-contact-consent'].checked=true;
 h.ctx.reply=()=>{throw new Error('Connection lost');};await h.nodes['web-order-submit'].onclick();
 h.ctx.reply=()=>({ok:true,json:async()=>({order})});await h.ctx.showReview();
 assert.deepEqual(h.requests.map(x=>x.action),['quote','create','status']);assert.equal(h.navigations.length,1);assert.equal(h.ctx.cart.length,0);
});
test('Status refresh restores only matching order contact details and never redirects',async()=>{
 const h=harness();h.storage.set('coyli-web-order',JSON.stringify({id:order.id,token:'private-token',details:{name:'Юлия',phone:'+79990000000'}}));
 await h.ctx.showWebOrder();assert.equal(h.navigations.length,0);assert.match(h.views.at(-1).body,/Юлия/);
 h.ctx.renderWebOrder({...order,id:'different-id'});assert.doesNotMatch(h.views.at(-1).body,/Юлия|79990000000/);
 h.ctx.renderWebOrder({...order,status:'cancelled'});assert.doesNotMatch(h.views.at(-1).footer,/Открыть заказ/);
});
test('Oversized orders get a short, populated chat message and keep the full text for copying',()=>{
 const h=harness();const large={...order,items:Array.from({length:30},()=>({...order.items[0],name:'Аромат '.repeat(30)}))};
 const t=h.ctx.webOrderTelegram(large,{method:'delivery',city:'Красноярск'});
 assert.equal(t.long,true);assert.ok(t.text.includes('Доставка · Красноярск'));
 const draft=new URL(t.url).searchParams.get('text');assert.ok(draft.includes(order.number));assert.ok(draft.length<1000);
 assert.ok(t.text.length>3800);
});
test('Blocked storage or navigation leaves a usable saved confirmation instead of a false create error',()=>{
 const h=harness();h.ctx.sessionStorage.setItem=()=>{throw new Error('storage blocked');};h.ctx.location.assign=()=>{throw new Error('navigation blocked');};
 assert.doesNotThrow(()=>h.ctx.completeWebOrder(order,{id:order.id,token:'secret',name:'Юлия'}));
 assert.equal(h.ctx.cart.length,0);assert.match(h.views.at(-1).body,/Юлия/);assert.match(h.views.at(-1).footer,/Открыть заказ в Telegram/);
});
test('Customer text is escaped on the confirmation page',()=>{
 const h=harness();h.ctx.renderWebOrder(order,{comment:'<img src=x onerror=alert(1)>'});
 assert.doesNotMatch(h.views.at(-1).body,/<img/);assert.match(h.views.at(-1).body,/&lt;img/);
});


test('promo reaches both quote and create, review and saved Telegram handoff',async()=>{
 const h=harness();h.ctx.promoCode='ТЕПЛО20';
 const discounted={...order,total:79200,items:[{name:'Свеча',volume:'110',format:'',amount:79200}],promoCode:'ТЕПЛО20',promoDiscount:19800,bonusExcluded:true};
 h.ctx.reply=data=>({ok:true,json:async()=>data.action==='quote'?{quote:{...discounted,quoteHash:'discounted-hash'}}:{order:discounted}});
 await h.ctx.showReview();assert.equal(h.requests[0].promoCode,'ТЕПЛО20');assert.match(h.views.at(-1).body,/ТЕПЛО20/);assert.match(h.views.at(-1).body,/Бонусы на акционные товары не списываются/);
 h.nodes['web-contact-consent'].checked=true;await h.nodes['web-order-submit'].onclick();assert.equal(h.requests[1].promoCode,'ТЕПЛО20');assert.equal(h.requests[1].quoteHash,'discounted-hash');assert.equal(h.ctx.promoCode,'');
 assert.match(new URL(h.navigations[0]).searchParams.get('text'),/ТЕПЛО20 · скидка 198 ₽/);
});

test('invalid promo blocks manager fallback and keeps basket',async()=>{
 const h=harness();h.ctx.promoCode='WRONG';let fallback=false,cart=false;h.ctx.showManagerReview=()=>{fallback=true;};h.ctx.showCart=()=>{cart=true;};
 h.ctx.reply=()=>({ok:false,json:async()=>({message:'Промокод не применился'})});await h.ctx.showReview();assert.equal(fallback,false);assert.equal(cart,true);assert.equal(h.ctx.cart.length,1);assert.match(h.ctx.notice,/Промокод/);
});

test('cart promo uses server totals, resets invalid totals and ignores stale requests',async()=>{
 const h=harness();h.ctx.screen='cart';for(const id of ['cart-promo-code','cart-promo-remove','cart-promo-status','cart-pay-total'])h.nodes[id]={value:' тепло20 ',textContent:''};
 h.ctx.reply=()=>({ok:true,json:async()=>({quote:{promoCode:'ТЕПЛО20',promoDiscount:19800,total:129100,bonusExcluded:true}})});
 assert.equal(await h.ctx.applyCartPromo(true),true);assert.equal(h.requests[0].promoCode,'ТЕПЛО20');assert.equal(h.nodes['cart-pay-total'].textContent,'1291 ₽');assert.match(h.nodes['cart-promo-status'].textContent,/Бонусы/);
 h.ctx.reply=()=>({ok:false,json:async()=>({message:'Срок закончился'})});assert.equal(await h.ctx.applyCartPromo(),false);assert.equal(h.nodes['cart-pay-total'].textContent,'1600 ₽');assert.equal(h.ctx.promoQuote,null);
 let release;h.ctx.reply=()=>new Promise(resolve=>{release=resolve;});const pending=h.ctx.applyCartPromo();h.ctx.promoRequest++;h.nodes['cart-promo-status'].textContent='Новый ввод';release({ok:true,json:async()=>({quote:{promoCode:'ТЕПЛО20',promoDiscount:19800,total:129100}})});assert.equal(await pending,false);assert.equal(h.nodes['cart-promo-status'].textContent,'Новый ввод');assert.equal(h.ctx.promoQuote,null);
 h.nodes['cart-promo-code'].value='';assert.equal(await h.ctx.applyCartPromo(true),true);assert.equal(h.ctx.promoCode,'');assert.equal(h.nodes['cart-promo-remove'].hidden,true);
});
