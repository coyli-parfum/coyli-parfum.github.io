/* Approved artwork; this composer prepares a request, never an issued certificate. */
(()=>{
'use strict';
const M=window.CoyliGiftCards, U=window.CoyliGiftCustom;
const state={format:'electronic',amount:3000,design:'winter-skate',wish:'',recipient:'',sender:'',step:0,wishGroup:'universal',deliveryTo:'self',messenger:'telegram',contact:'',deliveryNote:'',customImage:'',artRef:'',crop:{zoom:1,x:50,y:50}};
const DRAFT_KEY='coyli-gift-draft-v1';
let customImg=null,customCanvas=null,customFile=null,customBusy=false,uploadSerial=0,exportSerial=0,draftTimer;
let electronicDesign='winter-skate';
// Both formats share the approved full-bleed artwork and the same 1.6:1 frame.
const plastic={1500:'heart',3000:'bow',5000:'gift'};
const descriptions={'winter-skate':'Зимний каток и подарок с вашим настроением.','winter-sled':'Для тех, с кем хочется разделить эту зиму.','winter-snow':'Собрать снеговика. Выбрать новый аромат. Порадовать близкого.',hug:'Тёплые объятия, даже если вы далеко.',love:'Для слов, которые хочется сказать лично.',bloom:'Пусть каждый день будет чуть светлее.',chrome:'Сдержанный блеск. Особенный подарок.',rug:'Знакомое чувство: ты там, где тебя любят.',blanket:'Забота, которую почти можно потрогать.',game:'Новый аромат — новый уровень настроения.',heart:'Когда всё самое важное — от сердца.',bow:'Тот самый повод сделать красиво.',gift:'Большая радость в маленьком подарке.'};
const wishGroups=window.CoyliGiftWishes;
const root=()=>document.getElementById('gift-section');
const el=id=>root().querySelector('#'+id);
const design=()=>M.selectedDesign(state)||M.designs[0];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const reduced=()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let serial=0,wheelValues=[],wheelTimer,paintFrame,ignoreWheel=false,drag=null,customValue=3000,electronicAmount=3000;
function preview(d,amount,thumb=false){
 const value=M.validAmount(amount)?M.money(amount):'Ваша сумма';
 if(d.id==='custom'&&customImg){customCanvas=U.drawCard(customImg,state.crop,value);return `<span class="gift-artwork"><img src="${customCanvas.toDataURL('image/jpeg',.9)}" alt="Ваш дизайн подарочной карты" width="1600" height="1000"></span>`;}
 const size=Math.min(d.size,d.size*7/value.replace(/\s/g,'').length);
 const id='gift-thread-'+(++serial);
 // A live thread pattern keeps every denomination in the textile artwork's material.
 const thread=d.tone==='thread';
 const defs=thread?`<defs><pattern id="${id}" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(-28)"><rect width="9" height="9" fill="#00348a"/><path d="M0 2H9" stroke="#073f9c" stroke-width="4.5"/><path d="M0 1H9" stroke="#4b7dcc" stroke-width="1.5"/><path d="M0 5H9" stroke="#002665" stroke-width="1.1"/><path d="M2 0V9M6 0V9" stroke="#86a4d8" stroke-opacity=".24" stroke-width=".7"/></pattern><filter id="${id}-edge" x="-8%" y="-15%" width="116%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".23" numOctaves="2" seed="7" result="fiber"/><feDisplacementMap in="SourceGraphic" in2="fiber" scale="2" xChannelSelector="R" yChannelSelector="G"/><feDropShadow dx=".8" dy="2" stdDeviation="1.2" flood-color="#28334a" flood-opacity=".38"/></filter></defs>`:'';
 const text=thread?`<text x="${d.x}" y="${d.y}" style="font-size:${size}px;fill:url(#${id});stroke:#12418e;stroke-width:1.5;stroke-dasharray:2 1;paint-order:stroke fill" filter="url(#${id}-edge)">${esc(value)}</text>`:`<text x="${d.x}" y="${d.y}" style="font-size:${size}px">${esc(value)}</text>`;
 return `<span class="gift-artwork"><img ${thumb?'loading="lazy"':''} src="${d.image}" alt="${thumb?'':esc(d.label)}" width="1600" height="1000" decoding="async"><svg class="gift-amount-layer gift-amount-${d.tone||'blue'}" viewBox="0 0 1600 1000" aria-hidden="true">${defs}${text}</svg></span>`;
}
function saveDraft(){
 clearTimeout(draftTimer);draftTimer=setTimeout(()=>{try{sessionStorage.setItem(DRAFT_KEY,JSON.stringify({state,electronicDesign,electronicAmount,savedAt:Date.now()}));}catch{el('gift-draft-note').textContent='Не удалось сохранить черновик. Не закрывайте эту вкладку до отправки заказа.';}},200);
}
function invalidate(){el('gift-order-details').hidden=true;el('gift-copy-status').textContent='';customFile=null;exportSerial++;saveDraft();}
function syncCustom(){
 const own=state.format==='electronic'&&state.design==='custom'&&!!customImg;
 el('gift-custom-editor').hidden=!own;
 if(own)el('gift-crop-preview').innerHTML=el('gift-electronic-preview').innerHTML;
 el('gift-custom-use').hidden=!customImg||own;
 root().querySelectorAll('[data-gift-design]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftDesign===state.design)));
 el('gift-custom-status').textContent=own?'Ваше фото выбрано. Настройте кадр и продолжайте оформление.':'';
 for(const key of ['zoom','x','y'])el('gift-crop-'+key).value=String(state.crop[key]);
}
async function chooseImage(file){
 if(!file)return;
 const token=++uploadSerial;customBusy=true;el('gift-custom-error').hidden=true;el('gift-custom-status').textContent='Подготавливаем фото…';el('gift-next').disabled=true;el('gift-order').disabled=true;
 try{
  const source=await U.readFile(file),img=await U.loadImage(source);if(token!==uploadSerial)return;
  state.customImage=source;customImg=img;state.crop={zoom:1,x:50,y:50};state.artRef='C-'+Array.from(crypto.getRandomValues(new Uint8Array(4)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();if(state.format==='electronic')state.design='custom';electronicDesign='custom';
  updatePreview();syncCustom();
 }catch(error){if(token===uploadSerial){el('gift-custom-error').textContent=error.message;el('gift-custom-error').hidden=false;el('gift-custom-status').textContent='';}}
 finally{if(token===uploadSerial){customBusy=false;el('gift-next').disabled=false;el('gift-order').disabled=false;el('gift-upload').value='';}}
}
async function prepareAttachment(text){
 const serial=++exportSerial;customFile=null;el('gift-custom-handoff').hidden=state.design!=='custom';
 if(state.design!=='custom')return;
 el('gift-download-art').hidden=true;el('gift-share-art').hidden=true;el('gift-art-status').textContent='Готовим файл с изображением и деталями заказа…';
 try{
  await Promise.race([document.fonts.load('26px GiftGolos'),new Promise(resolve=>setTimeout(resolve,1500))]);
  if(serial!==exportSerial)return;
  const card=U.drawCard(customImg,state.crop,M.money(state.amount));
  const canvas=U.orderCanvas(card,text);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
  if(serial!==exportSerial)return;if(!blob)throw new Error('empty image');
  customFile=new File([blob],'COYLI-'+state.artRef+'.png',{type:'image/png'});
  el('gift-download-art').hidden=false;
  el('gift-share-art').hidden=!(navigator.canShare&&navigator.canShare({files:[customFile]}));
  el('gift-art-status').textContent='Файл готов. В нём — ваше оформление и все детали заказа.';
 }catch{if(serial===exportSerial)el('gift-art-status').textContent='Не удалось подготовить файл. Попробуйте ещё раз нажать «Проверить заказ» или отправьте исходное фото менеджеру вместе с текстом заказа.';}
}
async function restoreDraft(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(DRAFT_KEY)||'null');if(!saved||Date.now()-saved.savedAt>86400000)return;
  const d=saved.state;if(!d||!['electronic','physical'].includes(d.format)||(d.amount!==null&&!M.validAmount(d.amount))||!M.selectedDesign(d)||!['self','recipient'].includes(d.deliveryTo)||!Object.hasOwn(M.messengerLabels,d.messenger)||!['recipient','sender','wish','contact','deliveryNote'].every(key=>typeof d[key]==='string'))return;
  const next={...state,...d,crop:{...state.crop,...d.crop}};
  if(next.customImage){if(!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(next.customImage))return;customImg=await U.loadImage(next.customImage);}
  Object.assign(state,next);state.step=Math.max(0,Math.min(3,Number(state.step)||0));
  electronicDesign=M.designs.some(x=>x.id===saved.electronicDesign)||saved.electronicDesign==='custom'&&customImg?saved.electronicDesign:'hug';
  electronicAmount=M.validAmount(saved.electronicAmount)?saved.electronicAmount:state.amount;customValue=electronicAmount;
  for(const key of ['recipient','sender','wish','contact','deliveryNote'])el('gift-'+(key==='deliveryNote'?'delivery-note':key)).value=state[key];
  el('gift-custom-amount').value=String(state.amount);el('gift-wish-group').value=state.wishGroup;
  renderWishes();updateDeliveryFields();updatePreview();updateStep();syncCustom();
  el('gift-draft-note').textContent='Ваш черновик восстановлен в этой вкладке.';
 }catch{/* An unavailable or old browser draft never prevents a new order. */}
}

function updatePreview(){
 const electronic=state.format==='electronic',d=design(),valid=M.validAmount(state.amount);
 el('gift-electronic-preview').hidden=!electronic;el('gift-physical-preview').hidden=electronic;
 el('gift-electronic-preview').innerHTML=preview(d,state.amount);
 el('gift-preview-caption').textContent=electronic?d.label:'Пластиковая подарочная карта';
 el('gift-preview-value').textContent=valid?M.money(state.amount):'Выберите сумму';
 el('gift-design-description').textContent=d.id==='custom'?'Личный подарок с вашим изображением.':descriptions[d.id];
 el('gift-selected-name').textContent=d.label;
 el('gift-design-count').textContent=d.id==='custom'?'Свой дизайн':(M.designs.indexOf(d)+1)+' / '+M.designs.length;
 const physicalAmount=plastic[state.amount]?state.amount:3000;
 el('gift-physical-preview').innerHTML=preview(M.designs.find(item=>item.id===plastic[physicalAmount]),physicalAmount);
 el('gift-live-amount').textContent=valid?M.money(state.amount):'— ₽';
 root().querySelectorAll('[data-gift-format]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftFormat===state.format)));
 root().querySelectorAll('[data-gift-design]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftDesign===state.design)));
 root().querySelectorAll('[data-gift-amount]').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.giftAmount)===state.amount)));
 updateWish();invalidate();syncCustom();
}
function updateWish(){
 const show=state.format==='electronic'&&!!(state.wish.trim()||state.sender.trim());
 el('gift-message-preview').hidden=!show;
 el('gift-message-recipient').textContent=state.recipient.trim()?state.recipient.trim()+(state.wish.trim()?',':''):'';
 el('gift-message-body').textContent=state.wish.trim();
 el('gift-message-sender').textContent=state.sender.trim();
 el('gift-wish-count').textContent=state.wish.length+' / 300';
 root().querySelectorAll('[data-gift-wish]').forEach(b=>{const selected=b.dataset.giftWish===selectedWishId();b.setAttribute('aria-pressed',String(selected));b.querySelector('.gift-wish-use').textContent=selected?'Выбрано ✓':'Выбрать пожелание ↗';});invalidate();
}
function amountError(show){
 el('gift-error').hidden=!show;
 el('gift-custom-amount').setAttribute('aria-invalid',String(show));
}
function updateStep(focus=false){
 const electronic=state.format==='electronic';
 root().querySelectorAll('[data-step-panel]').forEach(p=>p.hidden=Number(p.dataset.stepPanel)!==state.step);
 root().querySelectorAll('[data-gift-step]').forEach(b=>{
  const n=Number(b.dataset.giftStep);b.setAttribute('aria-current',n===state.step?'step':'false');b.classList.toggle('is-complete',n<state.step);b.disabled=!electronic;
 });
 el('gift-steps').hidden=!electronic;el('gift-designs').hidden=!electronic;
 el('gift-wheel-field').hidden=!electronic;el('gift-physical-amounts').hidden=electronic;
 el('gift-back').hidden=!electronic||state.step===0;
 el('gift-next').hidden=electronic&&state.step===3;
 el('gift-order').hidden=electronic&&state.step!==3;
 if(!electronic)el('gift-next').hidden=true;
 el('gift-next').textContent=['Далее · сумма','Далее · поздравление','Далее · получатель'][state.step]||'Далее';
 el('gift-step-count').textContent=electronic?'Шаг '+(state.step+1)+' из 4':'Карта на фирменной подложке';
 el('gift-delivery').textContent=electronic?'Заказ нужно отправить в Telegram. До оплаты согласуйте с менеджером срок готовности и отправки сертификата.':'Пластиковую карту можно забрать в бутике или получить с доставкой. Наличие и срок получения согласуйте с менеджером до оплаты.';
 el('gift-order').textContent=(electronic?'Проверить заказ · ':'Оформить · ')+M.money(state.amount||3000);
 invalidate();
 if(state.step===1&&electronic)requestAnimationFrame(()=>buildWheel());
 if(focus){const h=root().querySelector(`[data-step-panel="${state.step}"] h3`);h?.focus({preventScroll:true});el('gift-steps').scrollIntoView({behavior:'instant',block:'start'});}
}
function goStep(step){
 if(customBusy)return;
 if(step>=2&&!M.validAmount(state.amount)){state.step=1;updateStep();amountError(true);el('gift-custom-amount').focus();return;}
 state.step=step;updateStep(true);
}
function setAmount(n,fromWheel=false){
 state.amount=n;if(state.format==='electronic'&&M.validAmount(n))electronicAmount=n;
 amountError(false);updatePreview();
 if(fromWheel)el('gift-custom-amount').value=n%1000?String(n):'';
}
function paintWheel(){
 const track=el('gift-wheel');if(!track.clientWidth)return;
 const center=track.scrollLeft+track.clientWidth/2;
 [...track.children].forEach(b=>{
  const delta=(b.offsetLeft+b.offsetWidth/2-center)/b.offsetWidth;
  b.firstElementChild.style.transform=`translateY(${Math.min(70,delta*delta*12)}px) rotate(${delta*9}deg)`;
  b.style.opacity=String(Math.max(.20,1-Math.abs(delta)*.23));
 });
}
function nearestWheel(){const track=el('gift-wheel'),center=track.scrollLeft+track.clientWidth/2;return [...track.children].reduce((a,b)=>Math.abs(b.offsetLeft+b.offsetWidth/2-center)<Math.abs(a.offsetLeft+a.offsetWidth/2-center)?b:a);}
function syncWheelSelection(n){
 const track=el('gift-wheel');track.setAttribute('aria-activedescendant','gift-nominal-'+n);
 [...track.children].forEach(b=>b.setAttribute('aria-selected',String(Number(b.dataset.value)===n)));
 el('gift-wheel-prev').disabled=n<=M.MIN_AMOUNT;el('gift-wheel-next').disabled=n>=M.MAX_AMOUNT;
}
function centerWheel(n,animate=false){
 const track=el('gift-wheel'),b=el('gift-nominal-'+n);if(!b)return;
 track.scrollTo({left:b.offsetLeft+b.offsetWidth/2-track.clientWidth/2,behavior:animate&&!reduced()?'smooth':'instant'});
 syncWheelSelection(n);paintWheel();
}
function settleWheel(){
 if(ignoreWheel||drag||state.step!==1||state.format!=='electronic')return;
 const b=nearestWheel();if(!b)return;
 const n=Number(b.dataset.value);setAmount(n,true);syncWheelSelection(n);centerWheel(n);
}
function buildWheel(){
 clearTimeout(wheelTimer);ignoreWheel=true;
 wheelValues=M.wheelAmounts(customValue);
 el('gift-wheel').innerHTML=wheelValues.map(n=>`<div role="option" id="gift-nominal-${n}" data-value="${n}" aria-selected="${n===state.amount}" aria-label="${M.money(n)}"><span>${new Intl.NumberFormat('ru-RU').format(n)}</span></div>`).join('');
 centerWheel(M.validAmount(state.amount)?state.amount:electronicAmount);
 requestAnimationFrame(()=>{paintWheel();requestAnimationFrame(()=>{ignoreWheel=false;});});
}
function moveWheel(delta){
 const current=wheelValues.indexOf(M.validAmount(state.amount)?state.amount:electronicAmount);
 const n=wheelValues[Math.max(0,Math.min(wheelValues.length-1,current+delta))];
 setAmount(n,true);centerWheel(n,true);
}
function selectDesign(id,center=true){state.design=id;electronicDesign=id;updatePreview();if(center){const b=root().querySelector(`[data-gift-design="${id}"]`),rail=el('gift-design-gallery');rail.scrollTo({left:b.offsetLeft-(rail.clientWidth-b.clientWidth)/2,behavior:reduced()?'instant':'smooth'});}}
function selectedWishId(){return wishGroups.flatMap(g=>g.items).find(w=>w.text===state.wish)?.id||'';}
function renderWishes(){
 const group=wishGroups.find(g=>g.id===state.wishGroup)||wishGroups[0];
 el('gift-wish-options').innerHTML=group.items.map(w=>`<button type="button" data-gift-wish="${w.id}" aria-pressed="${w.id===selectedWishId()}"><span class="gift-wish-title">${esc(w.title)}</span><span class="gift-wish-text">${esc(w.text)}</span><span class="gift-wish-use">${w.id===selectedWishId()?'Выбрано ✓':'Выбрать пожелание ↗'}</span></button>`).join('');
}
function showDeliveryErrors(errors){
 ['recipient','contact'].forEach(key=>{const error=el('gift-'+key+'-error');error.textContent=errors[key]||'';error.hidden=!errors[key];el('gift-'+key).setAttribute('aria-invalid',String(!!errors[key]));});
 const other=Object.entries(errors).filter(([key])=>!['recipient','contact'].includes(key)).map(([,value])=>value).filter(Boolean);
 el('gift-delivery-error').textContent=other.join(' ');el('gift-delivery-error').hidden=!other.length;
}
function updateDeliveryFields(){
 root().querySelectorAll('[data-gift-delivery]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftDelivery===state.deliveryTo)));
 root().querySelectorAll('[data-gift-messenger]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftMessenger===state.messenger)));
 const telegram=state.messenger==='telegram';
 el('gift-contact-label').textContent=(state.deliveryTo==='self'?'Ваш контакт в ':'Контакт получателя в ')+M.messengerLabels[state.messenger];
 el('gift-contact').placeholder=telegram?'+7 999 123-45-67 или @username':'+7 999 123-45-67';
 el('gift-contact').setAttribute('inputmode',telegram?'text':'tel');
 el('gift-contact-hint').textContent=telegram?'Укажите номер с кодом страны или @username. Если поиск по номеру закрыт, нужен @username.':'Укажите номер, на котором зарегистрирован WhatsApp, вместе с кодом страны.';
 showDeliveryErrors({});
}
window.renderGiftSection=function(){
 const r=root();if(!r||r.dataset.ready)return;r.dataset.ready='true';
 r.innerHTML=`<div class="gift-heading"><p class="gift-eyebrow">COYLI · ПОДАРОЧНЫЕ КАРТЫ</p><h2>Подарок — даже на расстоянии.</h2><p>Зимняя коллекция карт уже здесь. Выберите дизайн, сумму и добавьте свои слова.</p></div>
 <div class="gift-layout"><div class="gift-preview-col"><div class="gift-preview-stage"><div id="gift-electronic-preview"></div><div id="gift-physical-preview" hidden></div></div>
 <div class="gift-preview-caption"><span id="gift-preview-caption"></span><span id="gift-preview-value"></span></div><p class="gift-preview-note">Предпросмотр · действующую карту с кодом отправим после оплаты</p>
 <div id="gift-message-preview" class="gift-message-preview" hidden><p class="gift-eyebrow">ПОДПИСЬ К СООБЩЕНИЮ</p><p id="gift-message-recipient"></p><p id="gift-message-body"></p><p id="gift-message-sender"></p></div></div>
 <div class="gift-controls"><div class="gift-format" role="group" aria-label="Формат подарочной карты"><button type="button" data-gift-format="electronic" aria-pressed="true">Электронная</button><button type="button" data-gift-format="physical" aria-pressed="false">Пластиковая</button></div>
 <nav class="gift-steps" id="gift-steps" aria-label="Шаги оформления">${['Дизайн','Сумма','Пожелание','Получатель'].map((s,i)=>`<button type="button" data-gift-step="${i}"><span>${i+1}</span>${s}</button>`).join('')}</nav>
 <div class="gift-step-panel" data-step-panel="0"><h3 tabindex="-1">С каким настроением?</h3><p class="gift-panel-intro">Готовый дизайн или ваше фото — выбирайте, что порадует близкого человека.</p><div id="gift-designs"><div class="gift-personal-entry"><label class="gift-upload-button" for="gift-upload">Добавить своё фото</label><input id="gift-upload" type="file" accept="image/jpeg,image/png,image/webp" class="gift-file-input" aria-describedby="gift-upload-hint gift-custom-error"><p id="gift-upload-hint" class="gift-field-hint">Фото вместе, любимый мем или своя картинка. JPG, PNG, WebP — до 20 МБ.</p><p id="gift-custom-status" class="gift-field-hint" role="status"></p><p id="gift-custom-error" class="gift-error" role="alert" hidden></p><button type="button" id="gift-custom-use" class="gift-text-button" hidden>Вернуться к моему фото</button><div id="gift-custom-editor" hidden><div id="gift-crop-preview"></div><p class="gift-label">Настройте кадр в предпросмотре</p><label class="gift-crop-control" for="gift-crop-zoom">Масштаб<input id="gift-crop-zoom" type="range" min="1" max="3" step="0.05" value="1"></label><label class="gift-crop-control" for="gift-crop-x">По горизонтали<input id="gift-crop-x" type="range" min="0" max="100" value="50"></label><label class="gift-crop-control" for="gift-crop-y">По вертикали<input id="gift-crop-y" type="range" min="0" max="100" value="50"></label><button type="button" id="gift-crop-reset" class="gift-text-button">По центру</button></div></div><div class="gift-design-filters" role="group" aria-label="Подборки оформления"><button type="button" data-gift-filter="all" aria-pressed="true">Все</button><button type="button" data-gift-filter="winter" aria-pressed="false">Зима</button><button type="button" data-gift-filter="mom" aria-pressed="false">Маме</button><button type="button" data-gift-filter="friends" aria-pressed="false">Друзьям</button><button type="button" data-gift-filter="warm" aria-pressed="false">С теплом</button></div><div class="gift-design-gallery" id="gift-design-gallery" role="group" aria-label="Выберите дизайн">${M.designs.map(d=>`<button type="button" data-gift-design="${d.id}" aria-pressed="false">${preview(d,3000,true)}<span class="gift-design-name">${esc(d.label)}</span></button>`).join('')}</div><div class="gift-gallery-tools"><span>Листайте, чтобы выбрать</span><div><button type="button" id="gift-design-prev" aria-label="Предыдущий дизайн">←</button><span id="gift-design-count"></span><button type="button" id="gift-design-next" aria-label="Следующий дизайн">→</button></div></div><p id="gift-selected-name" class="gift-selected-name"></p><p id="gift-design-description" class="gift-panel-intro"></p><button type="button" id="gift-show-all" class="gift-text-button" aria-expanded="false">Все дизайны</button></div></div>
 <div class="gift-step-panel" data-step-panel="1" hidden><h3 tabindex="-1">Сколько радости подарим?</h3><div id="gift-wheel-field"><p class="gift-panel-intro">Прокрутите колесо или укажите свою сумму.</p><output id="gift-live-amount" class="gift-live-amount" aria-live="polite"></output><div class="gift-wheel-wrap"><span class="gift-wheel-pointer" aria-hidden="true"></span><div id="gift-wheel" class="gift-wheel" role="listbox" tabindex="0" aria-label="Номинал от 1 000 до 50 000 рублей" aria-orientation="horizontal"></div></div><div class="gift-wheel-tools"><button type="button" id="gift-wheel-prev" aria-label="Уменьшить номинал">←</button><span>от 1 000 до 50 000 ₽</span><button type="button" id="gift-wheel-next" aria-label="Увеличить номинал">→</button></div><label for="gift-custom-amount" class="gift-label">Или своя сумма</label><div class="gift-custom-wrap"><input type="text" id="gift-custom-amount" inputmode="numeric" placeholder="Например, 2 600" maxlength="8" autocomplete="off" aria-describedby="gift-amount-hint gift-error"><span>₽</span></div><p id="gift-amount-hint" class="gift-field-hint">Любая целая сумма от 1 000 до 50 000 ₽.</p><p id="gift-error" class="gift-error" role="alert" hidden>Введите целую сумму от 1 000 до 50 000 ₽.</p></div><div id="gift-physical-amounts" hidden><p class="gift-panel-intro">Готовые карты на фирменной подложке.</p><div class="gift-amount-list" role="group" aria-label="Номиналы пластиковой карты">${[1500,3000,5000].map(n=>`<button type="button" data-gift-amount="${n}" aria-pressed="false">${M.money(n)}</button>`).join('')}</div><img class="gift-holder" src="assets/gifts/holder.png" alt="Фирменная подложка COYLI"></div></div>
 <div class="gift-step-panel" data-step-panel="2" hidden><h3 tabindex="-1">Нужные слова уже здесь.</h3><p class="gift-panel-intro">Выберите, кому дарите, и готовое пожелание. Любой текст можно изменить — или оставить подарок без поздравления.</p><p class="gift-field-hint">Сертификат отправим картинкой, поздравление — в подписи к сообщению.</p><label class="gift-label" for="gift-wish-group">Для кого подбираем слова?</label><select id="gift-wish-group">${wishGroups.map(g=>`<option value="${g.id}">${esc(g.label)}</option>`).join('')}</select><div id="gift-wish-options" class="gift-wish-options" role="group" aria-label="Готовые пожелания"></div><label class="gift-label" for="gift-wish">Ваше поздравление <span>· по желанию</span></label><textarea id="gift-wish" maxlength="300" rows="4" placeholder="Выберите пожелание выше или напишите своё…"></textarea><div class="gift-wish-footer"><button type="button" id="gift-clear-wish" class="gift-text-button">Без поздравления</button><span id="gift-wish-count">0 / 300</span></div></div>
 <div class="gift-step-panel" data-step-panel="3" hidden><h3 tabindex="-1">Кому и куда отправить?</h3><p class="gift-panel-intro">Соберём все детали здесь. В Telegram останется отправить заказ и получить данные для оплаты.</p><div class="gift-name-fields"><label class="gift-label" for="gift-recipient">Имя получателя<input id="gift-recipient" maxlength="40" placeholder="Например, Маша" autocomplete="off" required aria-describedby="gift-recipient-error"><span id="gift-recipient-error" class="gift-error" hidden></span></label><label class="gift-label" for="gift-sender">От кого подарок <span>· необязательно</span><input id="gift-sender" maxlength="40" placeholder="Ваше имя или «Коллеги»" autocomplete="off" aria-describedby="gift-sender-hint"><span id="gift-sender-hint" class="gift-field-hint">Добавим имя дарителя в подпись к сообщению с сертификатом.</span></label></div><p class="gift-label">Кому отправить электронную карту?</p><div class="gift-delivery-choices" role="group" aria-label="Кому отправить карту"><button type="button" data-gift-delivery="self" aria-pressed="true"><span>Мне</span><small>Подарю самостоятельно</small></button><button type="button" data-gift-delivery="recipient" aria-pressed="false"><span>Получателю</span><small>Отправьте подарок за меня</small></button></div><p class="gift-label">Где получить сертификат?</p><p class="gift-field-hint">Telegram или WhatsApp — для получения сертификата. Заказ и оплату согласуем с вами в Telegram.</p><div class="gift-messenger-choices" role="group" aria-label="Мессенджер для отправки"><button type="button" data-gift-messenger="telegram" aria-pressed="true">Telegram</button><button type="button" data-gift-messenger="whatsapp" aria-pressed="false">WhatsApp</button></div><label class="gift-label" id="gift-contact-label" for="gift-contact">Ваш контакт в Telegram</label><input id="gift-contact" type="text" maxlength="60" autocomplete="off" autocapitalize="none" spellcheck="false" required aria-describedby="gift-contact-hint gift-contact-error" placeholder="+7 999 123-45-67 или @username"><p class="gift-field-hint" id="gift-contact-hint"></p><p id="gift-contact-error" class="gift-error" role="alert" hidden></p><label class="gift-label gift-note-label" for="gift-delivery-note">Комментарий к отправке <span>· необязательно</span></label><textarea id="gift-delivery-note" maxlength="200" rows="2" placeholder="Например, к какой дате и времени нужен подарок"></textarea><p class="gift-delivery-explain">Сертификат отправим картинкой в выбранный мессенджер после подтверждения оплаты. Поздравление и имя дарителя добавим в подпись к сообщению. Срок готовности и отправки согласуйте с менеджером до оплаты.</p><p id="gift-delivery-error" class="gift-error" role="alert" hidden></p></div>
 <div class="gift-flow-footer"><p id="gift-step-count"></p><div class="gift-flow-actions"><button type="button" id="gift-back" aria-label="Назад" hidden>←</button><button type="button" id="gift-next" class="gift-primary">Далее · сумма</button><button type="button" id="gift-order" class="gift-primary" hidden></button></div><p id="gift-delivery" class="gift-delivery"></p><p class="gift-footnote">Дизайн и детали — здесь. Оплата и выдача карты — через менеджера.</p></div>
 <div id="gift-order-details" class="gift-order-details" hidden><h3 tabindex="-1">Проверьте подарок</h3><div id="gift-review-art"></div><div id="gift-order-review"></div><div id="gift-custom-handoff" class="gift-custom-handoff" hidden><strong>Передайте своё оформление менеджеру</strong><p>Сохраните макет и прикрепите его в чате COYLI вместе с заказом. Или нажмите «Поделиться» и выберите Telegram, затем чат @coyli_parfum.</p><div class="gift-order-actions"><button type="button" id="gift-download-art" hidden>Сохранить макет заказа</button><button type="button" id="gift-share-art" hidden>Поделиться макетом</button></div><p id="gift-art-status" role="status"></p><p class="gift-field-hint">Фото не прикрепляется к тексту автоматически. Файл содержит изображение и все детали заказа. Если подпись не перенесётся, отправьте текст кнопкой ниже.</p></div><p class="gift-payment-note">Заказ ещё не отправлен. В Telegram откроется готовый текст — нажмите «Отправить». Согласуйте с менеджером срок готовности и отправки, затем получите данные для оплаты.</p><div class="gift-order-actions"><a id="gift-telegram" href="https://t.me/coyli_parfum" target="_blank" rel="noopener noreferrer">Перейти в Telegram для оплаты</a><button type="button" id="gift-copy">Скопировать заказ</button></div><p class="gift-field-hint">Если Telegram открылся без текста, скопируйте заказ и вставьте его в чат.</p><details class="gift-message-details"><summary>Посмотреть текст заказа</summary><label class="gift-sr-only" for="gift-order-text">Текст заказа</label><textarea id="gift-order-text" rows="10" readonly></textarea></details><p id="gift-copy-status" role="status" aria-live="polite"></p></div><p id="gift-draft-note" class="gift-field-hint">Черновик хранится только в этой вкладке до её закрытия.</p><button type="button" id="gift-clear-draft" class="gift-text-button">Очистить форму</button></div></div>`;
 r.querySelectorAll('[data-gift-format]').forEach(b=>b.addEventListener('click',()=>{
  clearTimeout(wheelTimer);state.format=b.dataset.giftFormat;
  if(state.format==='physical'){state.amount=plastic[state.amount]?state.amount:3000;state.design=plastic[state.amount];state.step=1;}else{state.amount=electronicAmount;state.design=electronicDesign;state.step=0;}
  updatePreview();updateStep();
 }));
 r.querySelectorAll('[data-gift-design]').forEach(b=>b.addEventListener('click',()=>selectDesign(b.dataset.giftDesign)));
 ['prev','next'].forEach((side,i)=>el('gift-design-'+side).addEventListener('click',()=>{const index=M.designs.indexOf(design());selectDesign(M.designs[(index+(i?1:-1)+M.designs.length)%M.designs.length].id);}));
 el('gift-show-all').addEventListener('click',e=>{const expanded=e.currentTarget.getAttribute('aria-expanded')!=='true';e.currentTarget.setAttribute('aria-expanded',String(expanded));e.currentTarget.textContent=expanded?'Свернуть коллекцию':'Все дизайны';el('gift-design-gallery').classList.toggle('is-expanded',expanded);});
 r.querySelectorAll('[data-gift-step]').forEach(b=>b.addEventListener('click',()=>goStep(Number(b.dataset.giftStep))));
 el('gift-next').addEventListener('click',()=>goStep(state.step+1));el('gift-back').addEventListener('click',()=>goStep(state.step-1));
 r.querySelectorAll('[data-gift-amount]').forEach(b=>b.addEventListener('click',()=>{setAmount(Number(b.dataset.giftAmount));updateStep();}));
 el('gift-custom-amount').addEventListener('input',e=>{
  clearTimeout(wheelTimer);const raw=e.target.value,n=M.parseAmount(raw);setAmount(n);
  if(n!==null){customValue=n;buildWheel();}else{ignoreWheel=true;}
 });
 el('gift-custom-amount').addEventListener('blur',()=>amountError(!M.validAmount(state.amount)));
 const wheel=el('gift-wheel');
 wheel.addEventListener('scroll',()=>{cancelAnimationFrame(paintFrame);paintFrame=requestAnimationFrame(paintWheel);clearTimeout(wheelTimer);if(!ignoreWheel)wheelTimer=setTimeout(settleWheel,150);},{passive:true});
 wheel.addEventListener('wheel',e=>{if(state.step!==1)return;const change=Math.abs(e.deltaY)>Math.abs(e.deltaX)?e.deltaY:e.deltaX;if((change<0&&wheel.scrollLeft<=0)||(change>0&&wheel.scrollLeft>=wheel.scrollWidth-wheel.clientWidth-1))return;e.preventDefault();ignoreWheel=false;wheel.scrollLeft+=change;},{passive:false});
 wheel.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();ignoreWheel=false;if(e.key==='Home'||e.key==='End'){const n=e.key==='Home'?1000:50000;setAmount(n,true);centerWheel(n,true);}else moveWheel(e.key==='ArrowRight'?1:-1);});
 wheel.addEventListener('click',e=>{if(drag?.moved)return;const b=e.target.closest('[data-value]');if(b){ignoreWheel=false;const n=Number(b.dataset.value);setAmount(n,true);centerWheel(n,true);}});
 wheel.addEventListener('pointerdown',e=>{ignoreWheel=false;if(e.pointerType==='mouse'&&e.button===0){drag={id:e.pointerId,x:e.clientX,left:wheel.scrollLeft,moved:false};wheel.classList.add('is-dragging');}});
 wheel.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const diff=e.clientX-drag.x;if(Math.abs(diff)>4){drag.moved=true;wheel.setPointerCapture(e.pointerId);wheel.scrollLeft=drag.left-diff;}});
 const release=e=>{if(!drag)return;const moved=drag.moved;wheel.classList.remove('is-dragging');if(wheel.hasPointerCapture(e.pointerId))wheel.releasePointerCapture(e.pointerId);setTimeout(()=>{drag=null;if(moved)settleWheel();},0);};
 wheel.addEventListener('pointerup',release);wheel.addEventListener('pointercancel',release);
 el('gift-wheel-prev').addEventListener('click',()=>{ignoreWheel=false;moveWheel(-1);});el('gift-wheel-next').addEventListener('click',()=>{ignoreWheel=false;moveWheel(1);});
 new ResizeObserver(()=>{if(state.step===1&&state.format==='electronic')buildWheel();}).observe(wheel);
 el('gift-wish').addEventListener('input',e=>{state.wish=e.target.value;updateWish();});
 ['recipient','sender'].forEach(key=>el('gift-'+key).addEventListener('input',e=>{state[key]=e.target.value;updateWish();}));
 el('gift-wish-group').addEventListener('change',e=>{state.wishGroup=e.target.value;renderWishes();});
 el('gift-wish-options').addEventListener('click',e=>{const b=e.target.closest('[data-gift-wish]');if(!b)return;const wish=wishGroups.flatMap(g=>g.items).find(w=>w.id===b.dataset.giftWish);if(wish){state.wish=wish.text;el('gift-wish').value=state.wish;updateWish();}});
 r.querySelectorAll('[data-gift-delivery]').forEach(b=>b.addEventListener('click',()=>{if(state.deliveryTo!==b.dataset.giftDelivery){state.contact='';el('gift-contact').value='';}state.deliveryTo=b.dataset.giftDelivery;updateDeliveryFields();invalidate();}));
 r.querySelectorAll('[data-gift-messenger]').forEach(b=>b.addEventListener('click',()=>{state.messenger=b.dataset.giftMessenger;if(!M.normaliseContact(state.contact,state.messenger)){state.contact='';el('gift-contact').value='';}updateDeliveryFields();invalidate();}));
 el('gift-contact').addEventListener('input',e=>{state.contact=e.target.value;showDeliveryErrors({});invalidate();});
 el('gift-contact').addEventListener('blur',()=>{if(state.contact.trim())showDeliveryErrors({contact:M.validateDelivery(state).contact});});
 el('gift-recipient').addEventListener('input',()=>showDeliveryErrors({}));
 el('gift-delivery-note').addEventListener('input',e=>{state.deliveryNote=e.target.value;invalidate();});
 el('gift-clear-wish').addEventListener('click',()=>{state.wish='';el('gift-wish').value='';updateWish();});
 el('gift-order').addEventListener('click',()=>{
  if(customBusy)return;
  if(!M.validAmount(state.amount)){goStep(1);amountError(true);el('gift-custom-amount').focus();return;}
  if(state.format==='physical'&&window.CoyliApp?.request){window.CoyliApp.request({giftText:M.summary(state)},'pickup');return;}
  const errors=M.validateDelivery(state);if(Object.keys(errors).length){goStep(3);showDeliveryErrors(errors);el(errors.recipient?'gift-recipient':'gift-contact').focus();return;}
  const text=M.summary(state);el('gift-order-text').value=text;el('gift-telegram').href='https://t.me/coyli_parfum?text='+encodeURIComponent(text);
  el('gift-order-review').innerHTML=`<dl class="gift-review-list"><dt>Дизайн</dt><dd>${esc(design().label)}</dd><dt>Номинал</dt><dd>${esc(M.money(state.amount))}</dd><dt>Получатель</dt><dd>${esc(state.recipient.trim())}</dd><dt>От кого подарок</dt><dd>${esc(state.sender.trim()||'Не указано')}</dd><dt>Отправка</dt><dd>${state.deliveryTo==='self'?'Вам — подарите самостоятельно':'Получателю напрямую'}<br>${M.messengerLabels[state.messenger]} · ${esc(M.normaliseContact(state.contact,state.messenger))}</dd></dl><div class="gift-review-wish"><span>Поздравление в подписи к сообщению</span><p>${esc(state.wish.trim()||'Без поздравления')}</p></div>${state.deliveryNote.trim()?`<div class="gift-review-wish"><span>Комментарий к отправке</span><p>${esc(state.deliveryNote.trim())}</p></div>`:''}`;
  el('gift-review-art').innerHTML=preview(design(),state.amount);prepareAttachment(text);
  el('gift-order-details').hidden=false;el('gift-copy-status').textContent='';el('gift-order-details').querySelector('h3').focus({preventScroll:true});el('gift-order-details').scrollIntoView({behavior:'instant',block:'nearest'});
 });
 el('gift-copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText(M.summary(state));el('gift-copy-status').textContent='Заявка скопирована.';}catch{root().querySelector('.gift-message-details').open=true;el('gift-order-text').focus();el('gift-order-text').select();el('gift-copy-status').textContent='Выделили заявку — скопируйте её вручную.';}});
 el('gift-upload').addEventListener('change',e=>chooseImage(e.target.files[0]));
 el('gift-custom-use').addEventListener('click',()=>{if(customImg){state.design='custom';electronicDesign='custom';updatePreview();}});
 for(const key of ['zoom','x','y'])el('gift-crop-'+key).addEventListener('input',e=>{state.crop[key]=Number(e.target.value);updatePreview();});
 el('gift-crop-reset').addEventListener('click',()=>{state.crop={zoom:1,x:50,y:50};updatePreview();});
 const groups={all:M.designs.map(d=>d.id),winter:['winter-skate','winter-sled','winter-snow'],mom:['hug','love','bloom','heart','blanket'],friends:['chrome','game','bow','gift'],warm:['hug','rug','blanket']};
 r.querySelectorAll('[data-gift-filter]').forEach(b=>b.addEventListener('click',()=>{
  const ids=groups[b.dataset.giftFilter];r.querySelectorAll('[data-gift-filter]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
  r.querySelectorAll('[data-gift-design]').forEach(x=>x.hidden=!ids.includes(x.dataset.giftDesign));
  el('gift-design-gallery').classList.add('is-expanded');el('gift-show-all').hidden=true;el('gift-design-prev').parentElement.parentElement.hidden=true;
  if(b.dataset.giftFilter==='mom'){state.wishGroup='mom';el('gift-wish-group').value='mom';renderWishes();}
  if(state.design!=='custom'&&!ids.includes(state.design))selectDesign(ids[0],false);
  saveDraft();
 }));
 el('gift-download-art').addEventListener('click',()=>{if(!customFile)return;const url=URL.createObjectURL(customFile),a=document.createElement('a');a.href=url;a.download=customFile.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);el('gift-art-status').textContent='Прикрепите сохранённый файл в чате @coyli_parfum вместе с заказом.';});
 el('gift-share-art').addEventListener('click',async()=>{if(!customFile)return;try{await navigator.share({files:[customFile],title:'Подарочная карта COYLI',text:M.summary(state)});el('gift-art-status').textContent='Проверьте, что файл отправлен в чат @coyli_parfum. Оплату подтвердит менеджер.';}catch(error){el('gift-art-status').textContent=error.name==='AbortError'?'Отправка отменена. Можно поделиться ещё раз или сохранить файл.':'Не получилось поделиться. Сохраните макет и прикрепите его в Telegram вручную.';}});
 el('gift-clear-draft').addEventListener('click',()=>{clearTimeout(draftTimer);try{sessionStorage.removeItem(DRAFT_KEY);}catch{}location.reload();});
 const restored=sessionStorageSafeRead();
 renderWishes();updateDeliveryFields();updatePreview();updateStep();
 if(restored){clearTimeout(draftTimer);restoreDraft();}
};
function sessionStorageSafeRead(){try{return sessionStorage.getItem(DRAFT_KEY);}catch{return null;}}
})();
