/* Uses the existing catalogue and price functions; cart storage stays backwards compatible. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const paths = {
    home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    catalog:'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
    bag:'M5 7h14l1 14H4ZM8 8V6a4 4 0 0 1 8 0v2',
    more:'M5 12h1m5 0h1m5 0h1',
    bottle:'M9 3h6v4H9zM8 7h8l2 3v10H6V10z', spark:'M12 2c0 6 4 10 10 10-6 0-10 4-10 10 0-6-4-10-10-10 6 0 10-4 10-10Z',
    gift:'M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7C5 7 6 1 9 3C10 3 12 7 12 7ZM12 7C19 7 18 1 15 3C14 3 12 7 12 7Z',
    car:'M5 17v3m14-3v3M3 12l2-6h14l2 6v5H3zM3 12h18m-14 3h2m6 0h2',
    user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 7 0 0 1 16 0',
    pin:'M19 9a7 7 0 1 0-14 0c0 5 7 12 7 12s7-7 7-12ZM14 9a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
    chat:'M3 4h18v13H9l-5 4v-4H3zM7 9h10M7 13h7',
    close:'m6 6 12 12M6 18 18 6', back:'m14 5-7 7 7 7',
    next:'m9 5 7 7-7 7', down:'m6 9 6 6 6-6',
    search:'M21 21l-5-5M18 10a8 8 0 1 1-16 0 8 8 0 0 1 16 0',
    check:'m5 12 4 4L19 6', trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7'
  };
  const icon = name => `<svg class="app-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name] || paths.next}"/></svg>`;
  const J=CoyliJourney, label=J.label, S=window.CoyliStock;
  const stockLine=(x,volume=vol,fmt=format)=>S.line(x,volume,fmt);
  const stockCart=()=>S.cartLines(cart,p);
  const stockBranch=()=>draft.method==='pickup'?draft.branch:'';
  const stockStatus=x=>S.text(S.summary(x));
  const unit = x => `${x.vol}${/[^\d.,\s]/.test(String(x.vol)) ? '' : x.cat === 'Аромасаше' ? ' г' : ' мл'}`;
  const amountTotal = () => {repriceCart();return cart.reduce((s,x) => s + Number(x.amount),0);};
  const money = n => new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2}).format(n) + ' ₽';
  const originalRender = render, originalSaveCart = saveCart, originalSelectCategory = selectCategory;
  const originalRoute = applyCatalogRoute;
  let screen = '', restoreFocus = null, modalReturnHash = '', toastTimer, undoCart = null;
  let draft = {method:'pickup',branch:S.branch,city:'',name:'',comment:''};
  let installPrompt = null;
  let requestBonuses = false;
  let volumeSelectionTouched = false;
  let promoCode = '', promoQuote = null, promoQuoteKey = '', promoRequest = 0;
  try { promoCode = sessionStorage.getItem('coyli-promo-code') || ''; } catch {}

  const nav = document.createElement('nav');
  nav.className = 'app-nav'; nav.setAttribute('aria-label','Основная навигация');
  nav.innerHTML = [['home','Главная'],['catalog','Каталог'],['bag','Корзина'],['more','Ещё']].map(([id,title]) => `<button type="button" data-app-nav="${id}">${icon(id)}<span>${title}</span>${id==='bag'?'<span class="app-nav-badge" id="app-cart-count" hidden></span>':''}</button>`).join('');
  document.body.appendChild(nav);
  const tabViews=new Set(['categories','cart','more','about','stores','delivery','loyalty','contact','coupon-terms']);
  const storefront=document.querySelector('main.wrap');
  const appView=document.createElement('main');appView.className='app-tab-view';appView.hidden=true;
  storefront.after(appView);
  function closeTabView(){
    appView.hidden=true;document.body.removeAttribute('data-app-view');
    if($('panel').parentElement===appView)$('overlay').appendChild($('panel'));
  }
  const toast = document.createElement('div'); toast.className='app-toast'; toast.setAttribute('role','status'); toast.setAttribute('aria-live','polite'); document.body.appendChild(toast);
  const tools = document.createElement('div'); tools.className='app-catalog-tools'; tools.id='app-catalog-tools';
  tools.innerHTML=`<button class="app-category-trigger" type="button" id="app-categories">${icon('catalog')}<span>Все разделы</span></button><button type="button" class="app-reset-search" id="app-reset-search" hidden>Сбросить поиск</button>`;
  $('search').before(tools); const categoryContext=document.createElement('div'); categoryContext.id='app-catalog-context'; tools.after(categoryContext); $('search').setAttribute('aria-label','Поиск по названию, бренду или нотам'); $('search').setAttribute('type','search'); $('search').setAttribute('enterkeyhint','search');
  const searchButton=document.createElement('button'); searchButton.type='button'; searchButton.className='app-search-button'; searchButton.setAttribute('aria-label','Найти аромат'); searchButton.innerHTML=icon('search'); document.querySelector('header .bag').before(searchButton);
  searchButton.onclick=()=>{selectCategory('Все товары');$('search').focus({preventScroll:true});$('search').scrollIntoView({block:'center'});};
  document.querySelector('.brand-link').onclick=e=>{e.preventDefault();goHome();};
  nav.querySelectorAll('button').forEach(b=>b.onclick=()=>{const target=b.dataset.appNav;if(target==='home')goHome();else if(target==='catalog')showCategories();else if(target==='bag')showCart();else showMore();});
  const stockToolbar=document.createElement('div');stockToolbar.className='stock-toolbar';
  stockToolbar.innerHTML='<label>Наличие <select id="stock-branch" aria-label="Бутик для проверки наличия"><option value="">Во всех бутиках</option>'+S.branches.map(b=>'<option value="'+b+'">'+b+'</option>').join('')+'</select></label><small id="stock-refresh-status" role="status"></small>';
  $('search').before(stockToolbar);$('stock-branch').value=S.branch;
  $('stock-branch').onchange=e=>{if(draft.method==='pickup')draft.branch=e.target.value;S.select(e.target.value);};
  $('app-categories').onclick=showCategories;
  $('app-reset-search').onclick=()=>{query='';$('search').value='';render();$('search').focus({preventScroll:true});};

  function notify(text,action,fn){
    clearTimeout(toastTimer);toast.innerHTML=`<span>${esc(text)}</span>${action?`<button type="button">${esc(action)}</button>`:''}`;
    if(action)toast.querySelector('button').onclick=()=>{toast.classList.remove('visible');fn();};
    toast.classList.add('visible');toastTimer=setTimeout(()=>toast.classList.remove('visible'),5500);
  }
  function syncNavigation(){
    const home=!location.hash||location.hash==='#start';
    const active=['cart','checkout','review'].includes(screen)?'bag':['more','about','stores','delivery','loyalty','contact'].includes(screen)?'more':screen==='categories'?'catalog':home?'home':'catalog';
    nav.querySelectorAll('button').forEach(b=>{if(b.dataset.appNav===active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    const count=$('app-cart-count'); count.hidden=!cart.length;count.textContent=cart.length>99?'99+':String(cart.length);
    nav.querySelector('[data-app-nav="bag"]').setAttribute('aria-label',`Корзина, товаров: ${cart.length}`);
  }
  function syncPage(){
    const home=(!location.hash||location.hash==='#start')&&!query.trim();
    document.body.classList.toggle('app-home',home);document.body.classList.toggle('app-catalog',!home);
    document.querySelector('.hero').hidden=!home;
    document.querySelector('.coyli-quick').hidden=!home;
    $('bestsellers').hidden=true;
    $('app-catalog-tools').hidden=cat==='Подарочные карты';
    $('app-reset-search').hidden=!query.trim();
    stockToolbar.hidden=cat==='Подарочные карты';
    $('stock-branch').value=S.branch;
    $('stock-refresh-status').textContent=S.ready?'Наличие обновляется автоматически':'Не удалось подтвердить наличие — уточним у менеджера';
    $('availability-summary').textContent=S.branch?'Наличие · '+S.branch:'Наличие по бутикам';
    document.querySelector('#app-categories span').textContent=cat==='Все товары'?'Все разделы':label(cat);
    if(!home&&!$('grid').hidden&&!$('grid').querySelector('.item, .search-prompt'))$('grid').innerHTML=`<div class="app-empty">${icon('search')}<h3>Пока ничего не нашли</h3><p>Попробуйте название бренда, аромата<br>или любимую ноту.</p><button type="button" class="primary" id="app-search-all">Выбрать раздел</button></div>`;
    const reset=$('app-search-all');if(reset)reset.onclick=showCategories;
    const root=sectionOf(cat),sub=J.children[root]||[];
    categoryContext.hidden=cat==='Оригинал'||cat==='Подарочные карты'||cat!==root||!J.sections.includes(root);
    categoryContext.textContent=J.descriptions[root]||'';
    const submenu=$('shop-submenu');
    submenu.hidden=home||!sub.length;
    submenu.innerHTML=sub.length?[root,...sub].map(c=>`<a href="#${categoryRoutes[c]}"${cat===c?' aria-current="page"':''}>${esc(c===root?'Все':label(c))}</a>`).join(''):'';
    const genderFilters=$('fragrance-filters');
    genderFilters.hidden=home||!J.isFragranceSection(cat)||!!query.trim();
    genderFilters.innerHTML=genderFilters.hidden?'':[['Все','Все'],['Женский','Женские'],['Мужской','Мужские'],['Унисекс','Унисекс']].map(([value,title])=>`<button type="button" data-gender="${value}" aria-pressed="${fragranceGender===value}">${title}</button>`).join('');
    genderFilters.querySelectorAll('[data-gender]').forEach(b=>b.onclick=()=>{fragranceGender=b.dataset.gender;render();genderFilters.querySelector(`[data-gender="${fragranceGender}"]`).focus({preventScroll:true});});
    renderDiscovery(home);
    renderHomeShelves(home);
    syncNavigation();
  }
  function renderHomeShelves(home){
    const container=$('home-shelves');
    container.hidden=!home;
    if(!home){container.replaceChildren();return;}
    const winterScenes={'oil-perfume':'skaters','home':'snowman'};
    const shelves=[
      {title:'хиты парфюмерии',route:'oil-perfume',match:x=>['Оригинал','Селектив','Люкс'].includes(x.cat)},
      {title:'хиты для тела',route:'body',match:x=>['Крем-баттер','Мисты','Скраб для тела'].includes(x.cat)},
      {title:'хиты для дома',route:'home',match:x=>homeCategories.has(x.cat)},
      {title:'хиты автопарфюма',route:'car',match:x=>x.cat==='Автопарфюм'}
    ];
    container.innerHTML=shelves.map(({title,route,match})=>{
      const isNew=route==='new';
      const items=p.filter(item=>isStorefrontProduct(item)&&match(item)&&(isNew||popularity.has(item.id)||item.isHit===true)).sort(isNew?(a,b)=>a.id-b.id:byPopularity).slice(0,8);
      if(!items.length)return '';
      const winterScene=winterScenes[route];
      return `${winterScene?`<div class="winter-divider" aria-hidden="true"><span class="winter-trail"></span><span class="winter-people winter-${winterScene}"><img src="assets/winter-2026/winter-people.webp" alt="" width="1600" height="533" loading="lazy"></span><span class="winter-divider-star">✦</span></div>`:''}<section class="bestsellers" data-home-shelf="${route}" aria-label="${title}"><div class="bestsellers-heading"><h2>${title}</h2><a href="#${route}">все <span aria-hidden="true">›</span></a></div><div class="bestsellers-track">${items.map(item=>productCard(item)).join('')}</div></section>`;
    }).join('');
  }

  render=function(){originalRender();syncPage();};
  saveCart=function(){originalSaveCart();syncNavigation();};
  selectCategory=function(value,push=true){screen='';closeTabView();unlock();originalSelectCategory(value,push);syncPage();};

  function goHome(push=true){
    if(push&&location.hash!=='#start')history.pushState(null,'','#start');screen='';closeTabView();$('overlay').classList.remove('open');unlock();
    cat='Все товары';query='';collectionType='Все';$('search').value='';render();window.scrollTo({top:0,behavior:'smooth'});
  }
  function lock(){
    if(document.body.classList.contains('app-modal-open'))return;
    restoreFocus=document.activeElement;document.body.classList.add('app-modal-open');
    storefront.inert=true;document.querySelector('header').inert=true;nav.inert=true;
  }
  function unlock(){
    document.body.classList.remove('app-modal-open');storefront.inert=false;document.querySelector('header').inert=false;nav.inert=false;
  }
  function routeSheet(name){
    const fromTab=tabViews.has(screen);
    if(!screen||fromTab)modalReturnHash=/^#(?:product-\d+|checkout|review|request|request-review)$/.test(location.hash)?'#'+categoryRoutes[cat]:location.hash;
    if(location.hash!=='#'+name){
      const inTab=tabViews.has(name);
      const state=inTab?null:{appOverlay:true,returnHash:modalReturnHash,fromTab:fromTab||history.state?.fromTab===true};
      if(screen&&!fromTab)history.replaceState(state,'','#'+name);else history.pushState(state,'','#'+name);
    }
    screen=name;syncNavigation();
  }
  function head(title,back){return `<div class="app-sheet-head">${back?`<button type="button" class="app-icon-button" data-sheet-back aria-label="Назад">${icon('back')}</button>`:''}<h2 id="app-sheet-title">${esc(title)}</h2><button type="button" class="app-icon-button" data-sheet-close aria-label="Закрыть">${icon('close')}</button></div>`;}
  function sheet(title,body,footer='',back=null,keep=false){
    const panel=$('panel'),scroll=panel.scrollTop,isTab=tabViews.has(screen),wasTab=appView.dataset.view===screen&&!appView.hidden;
    toast.classList.remove('visible');
    if(isTab){
      unlock();$('overlay').classList.remove('open');appView.appendChild(panel);
      appView.dataset.view=screen;appView.hidden=false;document.body.dataset.appView=screen;
      panel.className='app-tab-panel';panel.removeAttribute('role');panel.removeAttribute('aria-modal');panel.removeAttribute('aria-labelledby');panel.tabIndex=-1;
      panel.innerHTML=`<div class="app-tab-head"><a class="app-page-back" href="#start" aria-label="На главную">${icon('back')}</a><h1 id="app-sheet-title">${esc(title)}</h1>${screen==='cart'&&cart.length?`<span class="app-tab-count" aria-label="Позиций в корзине">${cart.length}</span>`:''}</div><div class="app-tab-body">${body}</div>${footer?`<div class="app-tab-footer">${footer}</div>`:''}`;
      if(!keep||!wasTab){window.scrollTo({top:0,behavior:screen==='categories'||screen.startsWith('collection-')?'instant':'auto'});panel.focus({preventScroll:true});}
    }else{
      closeTabView();lock();panel.className='panel app-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','app-sheet-title');panel.tabIndex=-1;
      panel.innerHTML=head(title,back)+`<div class="app-sheet-body">${body}</div>`+(footer?`<div class="app-sticky-action">${footer}</div>`:'');
      panel.querySelector('[data-sheet-close]').onclick=hide;
      if(back)panel.querySelector('[data-sheet-back]').onclick=back;
      $('overlay').classList.add('open');panel.scrollTop=keep?scroll:0;
      if(!keep)panel.focus({preventScroll:true});
    }
    syncNavigation();
  }
  hide=function(){
    const target=history.state?.returnHash??modalReturnHash;
    if(history.state?.fromTab===true&&tabViews.has((target||'').slice(1))){history.back();return;}
    $('overlay').classList.remove('open');screen='';closeTabView();unlock();
    if(/^#(?:product-\d+|cart|checkout|review|categories|more|request|request-review)$/.test(location.hash))history.replaceState(null,'',location.pathname+location.search+(target||''));
    syncPage();if(restoreFocus?.isConnected&&!restoreFocus.closest('#panel'))restoreFocus.focus({preventScroll:true});
  };
  const shelfAvailable=x=>isStorefrontProduct(x)&&S.summary(x)!=='out_of_stock';
  const coverIds={'Оригинал':231,'Селектив':274,'Люкс':153,'Крем-баттер':5,'Мисты':24,'Диффузор':35,'Рум-спрей':26};
  const designedCovers={'Оригинал':'originals','Крем-баттер':'butters','Мисты':'mists','Диффузор':'diffusers'};
  function categoryArt(id){
    if(id==='Зимняя коллекция'){const item=p.find(x=>x.id===505);return item?productPhoto(item,150):'';}
    if(designedCovers[id]){
      const ids=id==='Оригинал'?[227,231]:[coverIds[id]];
      return ids.map((productId,index)=>{
        const item=p.find(x=>x.id===productId);
        const photo=item&&(id==='Оригинал'?`<img class="app-cover-photo" src="${esc(item.image)}" alt="${esc(item.name)}" loading="lazy" decoding="async">`:productPhoto(item));
        return item?`<span class="app-cover-object app-cover-object-${index+1}">${photo}</span>`:'';
      }).join('');
    }
    if(id==='Подарочные карты')return '<img class="app-cover-gift" src="assets/gifts/electronic/winter-skate.webp" alt="" width="1600" height="1000">';
    const item=p.find(x=>x.id===coverIds[id]&&shelfAvailable(x))||p.find(x=>shelfAvailable(x)&&(id==='Новинки'?x.isNew===true:id==='Скидки'?isDiscountedPerfume(x):x.cat===id));
    return item?productPhoto(item):'';
  }
  const discovery=$('home-discovery');
  function renderDiscovery(home){
    if(!discovery)return;discovery.hidden=!home;if(!home)return;
    const available=p.filter(shelfAvailable);
    const winter=[...winterIds].map(id=>p.find(x=>x.id===id)).filter(isStorefrontProduct);
    const fresh=available.filter(x=>x.isNew===true&&!winterIds.has(x.id)).sort((a,b)=>a.id-b.id).slice(0,8);
    const deals=available.filter(x=>isDiscountedPerfume(x)&&price(x)<basePrice(x)).sort(byPopularity).slice(0,14);
    const shelf=(title,items,route,link)=>items.length?`<section class="bestsellers" aria-label="${title}"><div class="bestsellers-heading"><h2>${title}</h2><a href="#${route}">${link}</a></div><div class="bestsellers-track">${items.map(productCard).join('')}</div></section>`:'';
    discovery.innerHTML=shelf('Зимняя коллекция',winter,'winter','Вся коллекция')+shelf('Новинки',fresh,'new','Все новинки')+shelf('Приятнее по цене',deals,'sale','Все скидки');
  }
  function showCategories(){
    routeSheet('categories');
    const card=(id,name,detail='',wide=false)=>`<button type="button" class="app-category-card${wide?' app-category-wide':''}${designedCovers[id]?' app-category-designed':''}" data-app-category="${esc(id)}"${designedCovers[id]?` data-cover="${designedCovers[id]}"`:''}><span class="app-category-caption"><strong>${esc(name)}</strong>${detail?`<small>${esc(detail)}</small>`:''}</span><span class="app-category-media" aria-hidden="true">${categoryArt(id)}</span></button>`;
    const group=(title,body)=>`<section class="app-directory-group"><h2 class="app-tab-subtitle">${title}</h2><div class="app-directory-grid">${body}</div></section>`;
    sheet('Каталог',`<form class="app-directory-search" role="search"><label for="app-directory-query" class="app-sr">Аромат, бренд или нота</label>${icon('search')}<input type="search" id="app-directory-query" enterkeyhint="search" placeholder="Аромат, бренд или нота" required><button type="submit">Найти</button></form>
      <div class="app-directory-grid app-directory-promos">${card('Зимняя коллекция','Зимняя коллекция','',true)}${card('Новинки','Новинки')}${card('Скидки','Скидки')}</div>
      <div class="app-directory-originals">${card('Оригинал','Оригинальные ароматы','',true)}</div>
      ${group('Масляные концентраты',card('Селектив','Селектив')+card('Люкс','Люкс'))}
      ${group('Для тела',card('Крем-баттер','Крем-баттеры')+card('Мисты','Мисты для тела')+card('Скраб для тела','Скрабы для тела'))}
      ${group('Для дома',card('Свеча','Свечи')+card('Диффузор','Диффузоры')+card('Рум-спрей','Рум-спреи')+card('Аромасаше','Аромасаше'))}
      ${group('Для авто',card('Автопарфюм','Автопарфюм','',true))}
      ${group('В подарок',card('Подарочные карты','Подарочные сертификаты','Электронные и пластиковые',true))}`);
    $('panel').querySelectorAll('[data-app-category]').forEach(b=>b.onclick=()=>selectCategory(b.dataset.appCategory));
    $('panel').querySelector('form').onsubmit=e=>{e.preventDefault();const q=$('app-directory-query').value.trim();if(!q)return;selectCategory('Все товары');$('search').value=q;$('search').dispatchEvent(new Event('input',{bubbles:true}));};
  }
  const infoTitles={about:'О бренде',stores:'Наши бутики',delivery:'Доставка',loyalty:'Бонусная программа',contact:'Связаться с нами','coupon-terms':'Как получить подарок'};
  function showInformation(which){
    routeSheet(which);
    const text=which==='about'?'<div class="app-about-identity"><img src="coyli-logo.png" alt="COYLI PARFUM"><div class="app-info-links"><a href="#categories">Каталог</a><a href="#stores">Наши бутики</a><a href="https://t.me/coyli_parfum" target="_blank" rel="noopener">Связаться с нами</a></div></div>':(coyliInfo[which]||'').replace(/<h2[^>]*>.*?<\/h2>/,'');
    sheet(infoTitles[which],`<article class="app-info-article">${text}</article>`);
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-info]');if(!b)return;
    e.preventDefault();showInformation(b.dataset.info);
  });
  function showMore(){
    routeSheet('more');
    const shortcuts=[['loyalty','Бонусная программа','Карта COYLI','spark'],['stores','Наши бутики','Три адреса','pin']];
    const installed=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
    sheet('Ещё',`<div class="app-more-shortcuts">${shortcuts.map(([id,title,sub,symbol])=>`<button type="button" data-app-info="${id}">${icon(symbol)}<strong>${title}</strong><small>${sub}</small></button>`).join('')}</div>
      <section class="app-more-section" aria-labelledby="app-more-history"><h2 class="app-tab-subtitle" id="app-more-history">История покупок</h2><a class="app-purchases-card" href="https://app.coyli.ru/purchases.html"><span class="app-purchases-mark">${icon('bag')}</span><span><strong>Мои покупки</strong><small>По личной ссылке от продавца</small></span>${icon('next')}</a></section>
      <section class="app-more-section" aria-labelledby="app-more-contact"><h2 class="app-tab-subtitle" id="app-more-contact">Связаться с нами</h2><div class="app-more-pills"><button type="button" data-app-info="contact">${icon('chat')} Написать нам</button></div></section>
      <section class="app-more-section" aria-labelledby="app-more-useful"><h2 class="app-tab-subtitle" id="app-more-useful">Полезное</h2><div class="app-more-pills"><button type="button" data-app-info="delivery">Доставка</button><button type="button" data-app-info="about">О бренде</button></div>
      ${installed?'':`<details class="app-more-install"><summary>Добавить COYLI на экран телефона</summary><p>${/iPad|iPhone|iPod/.test(navigator.userAgent)?'Откройте сайт в Safari → «Поделиться» → «На экран Домой».':'Выберите «Установить приложение» или «Добавить на главный экран» в меню браузера.'}</p>${installPrompt?'<button type="button" id="app-install" class="app-secondary-action">Установить COYLI</button>':''}</details>`}</section>`);
    $('panel').querySelectorAll('[data-app-info]').forEach(b=>b.onclick=()=>{if(b.dataset.appInfo==='contact'){beginRequest(null,'advice');return;}showInformation(b.dataset.appInfo);});
    if($('app-install'))$('app-install').onclick=async()=>{if(installPrompt){await installPrompt.prompt();installPrompt=null;showMore();}};
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});

  productCard=function(x){
    const hit=x.isHit===true;
    const copy=cardCopy(x);
    const meta=copy.meta;
    const previewVolume=S.preferredVolume(x,S.volumes(x),'spray',defaultVolume(x));
    const previewPrice=(x.kind==='perfume'?formatPrices(x,'spray'):itemPrices(x))[previewVolume]??basePrice(x);
    const stock=S.selection(x,previewVolume,'spray');
    const otherBranch=stock.status==='out_of_stock'&&S.selection(x,previewVolume,'spray','').status==='in_stock';
    const stockText=otherBranch?'Есть в другом бутике':S.text(stock.status);
    return `<article class="item${hit||x.isNew===true||x.isRestocked===true?' has-hit':''}"><button class="app-card-link" type="button" aria-label="Открыть ${esc(x.name)}" onclick="openProduct(${x.id})"></button><div class="visual ${x.kind==='home'?'home':x.kind==='car'?'car':''}"><div class="product-label-row">${x.isNew===true?'<span class="hit-badge new-badge">Новинка</span>':hit?'<span class="hit-badge">Хит продаж</span>':''}${saleBadge(x)}</div><div class="product-image-area">${productPhoto(x,previewVolume)}</div></div><div class="name">${esc(copy.name)}</div><div class="meta">${esc(meta)}</div><div class="app-card-stock">${esc(unit({vol:previewVolume,cat:x.cat}))} · ${esc(stockText)}</div><div class="bottom"><span class="price">${priceMarkup(x,previewPrice,!CoyliSale.active()&&(x.kind==='perfume'||x.volumes.length>1)&&Number(previewPrice)>0?'от ':'',previewVolume)}</span><button type="button" class="plus" aria-label="Выбрать ${esc(x.name)}" onclick="openProduct(${x.id})"><svg class="app-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M4 12h16"/></svg></button></div></article>`;
  };
  openProduct=function(id,push=true){
    const requested=p.find(x=>x.id===id);
    const item=requested?.duplicateOf?p.find(x=>x.id===requested.duplicateOf):requested;
    if(!isStorefrontProduct(item))return;
    if(requested!==item&&!push)history.replaceState(history.state,'','#product-'+item.id);
    id=item.id;
    const openedFromCollection=false;
    if(!screen)modalReturnHash=/^#product-/.test(location.hash)?(document.body.classList.contains('app-home')?'#start':'#'+categoryRoutes[cat]):location.hash;
    current=item;format='spray';vol=defaultVolume(item);volumeSelectionTouched=false;
    if(push&&location.hash!=='#product-'+id)history.pushState({appOverlay:true,returnHash:modalReturnHash,fromTab:openedFromCollection},'','#product-'+id);
    screen='product';drawProduct();
  };
  function fragranceNotes(x,open=null){
    const lines=(x.notes||'').split('\n').filter(Boolean);
    const pyramid=lines.length>1&&lines.every(line=>/^[^:]{2,32}:\s*\S/.test(line));
    const expanded=open===null?!!(pyramid&&x.description):open;
    if(!pyramid)return '<details class="app-product-description"'+(expanded?' open':'')+'><summary>Об аромате и ноты '+icon('down')+'</summary><p>'+esc(x.notes||'Описание уточняется.')+'</p></details>';
    const rows=lines.map(line=>{
      const i=line.indexOf(':');
      return '<div><dt>'+esc(line.slice(0,i))+'</dt><dd>'+esc(line.slice(i+1).trim())+'</dd></div>';
    }).join('');
    return '<details class="app-product-description"'+(expanded?' open':'')+'><summary>Ноты аромата '+icon('down')+'</summary><dl class="note-pyramid">'+rows+'</dl></details>';
  }
  drawProduct=function(keep=false){
    const x=current;if(!x)return;
    const previousNotes=keep&&$('panel').querySelector('.app-product-description');
    const notesOpen=previousNotes?previousNotes.open:null;
    let options=S.volumes(x),pr=itemPrices(x);
    if(x.cat==='Селектив'||x.cat==='Люкс'){pr=formatPrices(x,format);options=Object.keys(pr);if(!(vol in pr))vol=String(options[0]);}
    if(!volumeSelectionTouched)vol=S.preferredVolume(x,options,format,vol);
    const regularAmount=pr[vol],amount=saleAmount(x,regularAmount,vol,format),unavailable=S.selection(x,vol,format).status==='out_of_stock';
    const canAdd=Number.isFinite(Number(amount))&&Number(amount)>0&&!unavailable;
    const availability=S.selection(x,vol,format);
    const cartLimited=S.check([...stockCart(),stockLine(x)]).slice(-1)[0].status==='out_of_stock';
    const body=`<div class="app-product-summary"><div class="app-product-photo">${productPhoto(x,vol)}</div><div class="app-product-summary-copy"><p class="app-eyebrow">${esc(J.type(x.cat))}</p><h3 class="app-product-title">${esc(x.name)}</h3>${x.isRestocked===true?'<span class="product-hit-badge new-badge restock-badge">снова в наличии</span>':''}${x.gender?'<p class="app-product-gender">'+esc(x.gender)+'</p>':''}</div></div>${x.description?'<p class="fragrance-story">'+esc(x.description)+'</p>':''}${x.kind==='perfume'?'<p class="app-product-kind-note">Масло или спрей COYLI. На фото — аромат-ориентир.</p>':x.kind==='original'?'<p class="app-product-kind-note">Полный флакон — по запросу.</p>':''}${x.kind==='perfume'?`<h4>Формат</h4><div class="app-format-grid" aria-label="Формат аромата"><button type="button" data-format="spray" aria-pressed="${format==='spray'}">Спрей</button><button type="button" data-format="oil" aria-pressed="${format==='oil'}">Чистое масло</button></div>`:''}<h4>${x.kind==='car'?'Количество в упаковке':x.cat==='Аромасаше'?'Вес':'Объём'}</h4><div class="app-volume-grid" aria-label="Выбор объёма">${options.map(v=>`<button type="button" data-volume="${esc(v)}" ${S.selection(x,v,format).status==='out_of_stock'?'disabled title="Нет этого объёма в выбранном бутике"':''} aria-pressed="${String(vol)===String(v)}">${esc(unit({vol:v,cat:x.cat}))}</button>`).join('')}</div>${stockBranches(x,vol,format)}${saleNote()}${fragranceNotes(x,notesOpen)}<button type="button" class="app-share" id="app-share-product">Скопировать ссылку на товар</button>`;
    sheet('Выбор товара',body,`<div class="app-buy-row"><div class="price">${priceMarkup(x,regularAmount,'',vol,format)}</div><button type="button" class="primary" id="add-to-cart" ${canAdd&&!cartLimited?'':'disabled'}>${unavailable?'Нет в наличии':cartLimited?'Уже всё в корзине':'В корзину'}</button></div><button type="button" class="app-secondary-action app-request-product" id="app-request-product">Наличие, доставка или вопрос</button>`,null,keep);
    $('panel').classList.add('app-product-panel');
    $('panel').querySelectorAll('[data-format]').forEach(b=>b.onclick=()=>{format=b.dataset.format;vol=format==='oil'?'2':defaultVolume(current);volumeSelectionTouched=false;drawProduct(true);$('panel').querySelector(`[data-format="${format}"]`).focus({preventScroll:true});});
    $('panel').querySelectorAll('[data-volume]').forEach(b=>b.onclick=()=>{vol=b.dataset.volume;volumeSelectionTouched=true;drawProduct(true);$('panel').querySelector(`[data-volume="${CSS.escape(vol)}"]`).focus({preventScroll:true});});
    $('app-request-product').onclick=()=>beginRequest({product:{id:x.id,name:x.name,cat:x.cat,vol,format:x.kind==='perfume'?(format==='oil'?'Чистое масло':'Спрей'):'',quantity:1},url:new URL('#product-'+x.id,location.href).href},'availability',()=>{screen='product';history.replaceState(history.state,'','#product-'+x.id);drawProduct();});
    $('app-share-product').onclick=()=>copyProductLink(x.id,$('app-share-product'));
    $('panel').querySelectorAll('[data-stock-branch]').forEach(b=>b.onclick=()=>{if(draft.method==='pickup')draft.branch=b.dataset.stockBranch;volumeSelectionTouched=false;S.select(b.dataset.stockBranch);});
    $('add-to-cart').onclick=()=>{if(!canAdd||S.check([...stockCart(),stockLine(x)]).slice(-1)[0].status==='out_of_stock'){notify('Этого количества нет в выбранном бутике');return;}cart.push({productId:x.id,name:x.name,cat:x.cat,format:x.kind==='perfume'?(format==='spray'?'Спрей':'Масло'):'',vol,amount:Number(saleAmount(x,pr[vol],vol,format))});saveCart();hide();notify('Добавлено в корзину','Открыть',showCart);};
  };

  function stockBranches(x,volume,fmt){
    const states=S.selection(x,volume,fmt,'').branches;
    const elsewhere=S.branch&&states[S.branch]?.status==='out_of_stock'?S.branches.filter(b=>states[b]?.status==='in_stock'):[];
    return '<section class="stock-branches" aria-label="Наличие выбранного объёма"><h4>Наличие · '+esc(unit({vol:volume,cat:x.cat}))+'</h4>'+S.branches.map(branch=>{
      const state=states[branch];
      const detail=state.status==='in_stock'&&x.kind!=='perfume'&&x.kind!=='original'?' · '+state.availableUnits+' шт.':'';
      return '<div class="stock-branch"><button type="button" data-stock-branch="'+branch+'" aria-pressed="'+(S.branch===branch)+'">'+branch+'</button><span class="stock-label" data-state="'+state.status+'">'+esc(S.text(state.status)+detail)+'</span></div>';
    }).join('')+`<small>${elsewhere.length?'В выбранном бутике этого объёма нет. Доступно: '+esc(elsewhere.join(', '))+'. Выберите бутик для заказа.':'Остатки обновляются автоматически. Корзина не резервирует товар.'}</small></section>`;
  }
  function updateCartStock(){
    const results=S.check(stockCart(),stockBranch());
    const shortage=results.some(r=>r.status==='out_of_stock'),unknown=results.some(r=>r.status==='unknown');
    for(const node of document.querySelectorAll('[data-cart-stock]')){
      const indices=node.dataset.cartStock.split(',').map(Number),states=indices.map(i=>results[i]?.status||'unknown');
      const status=states.includes('out_of_stock')?'out_of_stock':states.includes('unknown')?'unknown':'in_stock';
      node.textContent=S.text(status)+(stockBranch()?' · '+stockBranch():'');node.dataset.state=status;
    }
    const note=$('stock-order-warning');
    if(note)note.textContent=shortage?'Некоторых товаров не хватает для этого заказа. Измените количество или выберите другой бутик.':unknown?'Наличие части товаров уточнит менеджер.':'Наличие проверено. Товары пока не зарезервированы.';
    const link=$('app-telegram');if(link){link.setAttribute('aria-disabled',String(shortage));link.onclick=shortage?e=>{e.preventDefault();notify('Измените количество или бутик в корзине');}:null;}
  }
  window.addEventListener('coyli:stock',()=>{repriceCart();render();if(screen==='product')drawProduct(true);if(['cart','checkout','review'].includes(screen))updateCartStock();});
  let requestContext={},requestDraft={},requestBack=null;
  function beginRequest(context=null,purpose='availability',back=null){
    requestContext=context||{};requestBack=back;
    requestDraft={purpose,branch:context?.product?.cat==='Оригинал'?'Ньютон':'',city:'',district:'',deliveryWay:'',name:'',comment:'',visit:'',method:'pickup',bottleVolume:''};
    showRequest();
  }
  function readRequest(){
    const form=$('app-request-form');if(!form)return;
    const data=new FormData(form);for(const key of ['purpose','branch','city','district','deliveryWay','name','comment','visit','method','bottleVolume'])if(data.has(key))requestDraft[key]=String(data.get(key)||'').trim();
  }
  function requestFields(){
    const d=requestDraft,bottle=d.purpose==='bottle',pickup=['availability','pickup'].includes(d.purpose)||(bottle&&d.method==='pickup'),delivery=d.purpose==='delivery'||(bottle&&d.method==='delivery');
    if($('request-product-type'))$('request-product-type').textContent=bottle?'Оригинальный полноразмерный флакон':J.type(requestContext.product.cat);
    if($('request-product-volume'))$('request-product-volume').hidden=bottle;
    const sections={'request-branch-fields':pickup,'request-delivery-fields':delivery,'request-visit-fields':d.purpose==='pickup','request-bottle-fields':bottle};
    for(const [id,visible] of Object.entries(sections)){const el=$(id);el.hidden=!visible;el.querySelectorAll('input,select').forEach(x=>x.disabled=!visible);}
    $('request-branch').required=pickup;$('request-city').required=delivery;$('request-bottleVolume').required=bottle;
    const commentRequired=['advice','question'].includes(d.purpose)||(!requestContext.product&&!requestContext.giftText);
    $('request-comment').required=commentRequired;
    $('request-comment-label').textContent=d.purpose==='advice'?'Что хочется подобрать?':d.purpose==='question'?'Ваш вопрос':!requestContext.product&&!requestContext.giftText?'Какой товар вас интересует?':'Комментарий · необязательно';
    $('request-comment').placeholder=d.purpose==='advice'?'Для кого выбираете, любимые ароматы или ноты, примерный бюджет':d.purpose==='question'?'Что хотите узнать о товаре?':'Пожелания к покупке';
    $('request-branch-help').textContent=requestContext.product?.cat==='Оригинал'?'Оригинальная парфюмерия представлена в ТК «Ньютон».':d.purpose==='pickup'?'Бронь действует только после подтверждения менеджера.':'Проверим наличие именно в этом магазине.';
  }
  function showRequest(){
    if(!requestDraft.purpose)requestDraft={purpose:'advice',method:'pickup'};
    routeSheet('request');
    const d=requestDraft,x=requestContext.product,original=x?.cat==='Оригинал';
    const gift=!!requestContext.giftText;
    const options=gift?[['pickup','Самовывоз','Заберу сертификат в бутике'],['delivery','Доставка','Хочу получить сертификат с доставкой']]:J.purposes.filter(([id])=>id!=='bottle'||original);
    const body=`<p class="app-request-intro">${gift?'Выберите, как получить сертификат. Наличие, срок готовности и условия получения согласуйте с менеджером в Telegram до оплаты.':'Выберите цель обращения — подготовим сообщение с нужными деталями.'}</p>${x?`<div class="app-request-selection"><strong>${esc(x.name)}</strong><span id="request-product-type">${esc(J.type(x.cat))}</span><span id="request-product-volume">${esc([x.format,J.unit(x)].filter(Boolean).join(' · '))}</span></div>`:requestContext.giftText?'<p class="app-request-selection">'+esc(requestContext.giftText).replace(/\n/g,'<br>')+'</p>':''}<form id="app-request-form"><fieldset class="app-intents"><legend>${gift?'Как получить сертификат?':'С чем помочь?'}</legend>${options.map(([id,title,description])=>`<label><input type="radio" name="purpose" value="${id}" ${d.purpose===id?'checked':''}><span><strong>${title}</strong><small>${description}</small></span></label>`).join('')}</fieldset><div id="request-bottle-fields"><label class="app-field"><span>Желаемый объём флакона</span><input id="request-bottleVolume" name="bottleVolume" maxlength="80" value="${esc(d.bottleVolume||'')}" placeholder="Например, 50 или 100 мл"></label><p class="app-field-help">Это запрос цены и возможности привоза. Стоимость распива к полному флакону не применяется.</p><label class="app-field"><span>Как получить?</span><select id="request-method" name="method"><option value="pickup" ${d.method==='pickup'?'selected':''}>Самовывоз</option><option value="delivery" ${d.method==='delivery'?'selected':''}>Доставка</option></select></label></div><div id="request-branch-fields"><label class="app-field"><span>Филиал</span><select id="request-branch" name="branch"><option value="">Выберите филиал</option>${J.branches.map(b=>`<option value="${b}" ${d.branch===b?'selected':''} ${original&&b!=='Ньютон'?'disabled':''}>${b==='Городской'?'ТЦ':'ТК'} «${b}»</option>`).join('')}</select><span class="app-field-help" id="request-branch-help"></span></label></div><div id="request-visit-fields"><label class="app-field"><span>Когда планируете забрать? · необязательно</span><input name="visit" value="${esc(d.visit||'')}" maxlength="100" placeholder="Например, завтра после 18:00"></label></div><div id="request-delivery-fields"><label class="app-field"><span>Город доставки</span><input id="request-city" name="city" value="${esc(d.city||'')}" maxlength="100" autocomplete="address-level2" placeholder="Например, Красноярск"></label><label class="app-field"><span>Район · необязательно</span><input name="district" value="${esc(d.district||'')}" maxlength="100" placeholder="Поможет уточнить доставку по городу"></label><p class="app-field-help">Срок и стоимость доставки подтвердит менеджер. Точный адрес можно сообщить в переписке.</p></div><label class="app-field"><span>Как к вам обращаться · необязательно</span><input name="name" value="${esc(d.name||'')}" maxlength="80" autocomplete="given-name"></label><label class="app-field"><span id="request-comment-label"></span><textarea id="request-comment" name="comment" maxlength="600" rows="3">${esc(d.comment||'')}</textarea></label><p id="request-error" class="app-form-error" role="alert"></p></form>`;
    sheet(gift?'Получение сертификата':'Написать в COYLI',body,'<button class="primary" type="submit" form="app-request-form">Подготовить сообщение</button><p class="app-hint">Вы увидите текст перед переходом в Telegram.</p>',requestBack);
    requestFields();const form=$('app-request-form');form.oninput=readRequest;
    form.querySelectorAll('[name="purpose"], [name="method"]').forEach(input=>input.onchange=()=>{readRequest();requestFields();$('request-error').textContent='';});
    form.onsubmit=e=>{e.preventDefault();readRequest();const error=J.validate(d,{original,product:!!x||!!requestContext.giftText});if(error){$('request-error').textContent=error.message;form.querySelector(`[name="${error.field}"]`)?.focus();return;}showRequestReview();};
  }
  function showRequestReview(){
    routeSheet('request-review');const text=J.message(requestDraft,requestContext),link=J.telegram(text);
    sheet('Ваше сообщение',`<p class="app-request-intro">Всё верно? Можно вернуться и изменить детали.</p><label class="app-sr" for="app-request-text">Сообщение менеджеру</label><textarea id="app-request-text" class="app-order-text app-request-text" readonly>${esc(text)}</textarea><p class="app-checkout-note">Сообщение ещё не отправлено. В Telegram проверьте текст и нажмите «Отправить».</p>`,`${link.long?'<p class="app-order-warning">Сообщение длинное: скопируйте его и вставьте в чат.</p>':''}<a class="primary app-telegram-link" href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">${requestContext.giftText?'Отправить заказ в Telegram':'Открыть сообщение в Telegram'}</a><button class="app-secondary-action" type="button" id="app-copy-request">Скопировать сообщение</button><p class="app-hint">Если Telegram открылся без текста, вставьте скопированное сообщение.</p>`,showRequest);
    $('app-copy-request').onclick=async()=>{try{await navigator.clipboard.writeText(text);notify('Сообщение скопировано');}catch{$('app-request-text').focus();$('app-request-text').select();notify('Выделили текст — скопируйте сообщение');}};
  }

  function groups(){
    const result=[],byKey=new Map();
    cart.forEach((x,i)=>{const key=x.bundleInstance?'bundle:'+x.bundleInstance:JSON.stringify([x.name,x.cat,x.format||'',String(x.vol),x.amount]);let group=byKey.get(key);if(!group){group={key,item:x,indices:[],total:0};byKey.set(key,group);result.push(group);}group.indices.push(i);group.total+=Number(x.amount);});return result;
  }
  function productFor(x){return p.find(y=>y.id===x.productId)||p.find(y=>y.name===x.name&&y.cat===x.cat);}
  function groupTitle(g){return g.item.bundleInstance?'Набор «'+(g.item.bundle||'Подарок')+'»':g.item.name;}
  function groupDetails(g){return g.item.bundleInstance?g.indices.map(i=>cart[i].name+' · '+unit(cart[i])).join(', '):[J.type(g.item.cat),g.item.format,unit(g.item)].filter(Boolean).join(' · ');}
  function removeGroup(g){
    undoCart=g.indices.map(i=>({index:i,item:{...cart[i]}}));const removed=new Set(g.indices);cart=cart.filter((_,i)=>!removed.has(i));saveCart();showCart(true);
    notify('Товар удалён','Вернуть',()=>{if(undoCart){for(const entry of undoCart)cart.splice(Math.min(entry.index,cart.length),0,entry.item);undoCart=null;saveCart();showCart(true);}});
  }
  const fulfilmentBranches=[['Ньютон','ТК «Ньютон» · Партизана Железняка, 17'],['Квант','ТК «Квант» · Красной Армии, 10'],['Городской','ТЦ «Городской» · Красноярский рабочий, 8']];
  function hasOriginals(){return cart.some(x=>x.cat==='Оригинал');}
  function syncOriginalBranch(){
    if(hasOriginals()&&draft.method==='pickup')draft.branch='Ньютон';
  }
  function branchOptions(){
    const originals=hasOriginals();
    return '<option value="">Выберите филиал</option>'+fulfilmentBranches.map(([id,text])=>`<option value="${id}" ${draft.branch===id?'selected':''} ${originals&&id!=='Ньютон'?'disabled':''}>${text}</option>`).join('');
  }
  function cartFulfilment(){
    return `<fieldset class="app-cart-fulfilment" aria-labelledby="cart-fulfilment-title"><span class="app-sr" id="cart-fulfilment-title">Как получить заказ?</span><div class="app-choice-grid"><label><input type="radio" name="cart-method" value="pickup" ${draft.method==='pickup'?'checked':''}>Самовывоз</label><label><input type="radio" name="cart-method" value="delivery" ${draft.method==='delivery'?'checked':''}>Доставка</label></div><div id="cart-pickup-fields" ${draft.method==='pickup'?'':'hidden'}><label class="app-field"><span>Бутик</span><select id="cart-branch">${branchOptions()}</select></label>${hasOriginals()?'<p class="app-field-help">Оригиналы можно забрать только в «Ньютоне».</p>':''}</div><div id="cart-delivery-fields" ${draft.method==='delivery'?'':'hidden'}><label class="app-field"><span>Город доставки</span><input id="cart-city" value="${esc(draft.city)}" placeholder="Например, Красноярск" autocomplete="address-level2" maxlength="100"></label><p class="app-field-help">Адрес и срок согласуем с менеджером.</p></div><details class="app-cart-comment" ${draft.comment?'open':''}><summary><span aria-hidden="true">+</span> Комментарий к заказу</summary><label class="app-field"><span class="app-sr">Комментарий к заказу</span><textarea id="cart-comment" rows="2" maxlength="500" placeholder="Например, когда удобно забрать">${esc(draft.comment)}</textarea></label></details></fieldset>`;
  }
  function cartFee(total){
    return draft.method==='pickup'?'Бесплатно':total>=5000?'Бесплатно':'Уточнит менеджер';
  }
  function refreshCartFulfilment(total){
    const pickup=draft.method==='pickup';
    syncOriginalBranch();
    $('cart-branch').value=draft.branch;
    $('cart-pickup-fields').hidden=!pickup;$('cart-delivery-fields').hidden=pickup;
    $('cart-delivery-progress').hidden=pickup;
    $('cart-method-summary').textContent=pickup?'Самовывоз':'Доставка';
    $('cart-fee-summary').textContent=cartFee(total);
    $('cart-order-title').textContent=pickup?'Ваш заказ':'Доставка';
    $('cart-total-label').textContent=!pickup&&total<5000?'Итого без доставки':'Итого';
    updateCartStock();
  }

  showCart=function(keep=false){
    repriceCart();routeSheet('cart');const rows=groups(),total=amountTotal();
    if(!rows.length){sheet('Корзина',`<div class="app-empty app-tab-empty">${savedWebOrder()?'<button type="button" id="web-last-order" class="app-secondary-action">Мой последний заказ</button>':''}${icon('bag')}<h2>Корзина пока пустая</h2><p>Добавьте то, что хочется попробовать.</p></div><button type="button" class="primary app-tab-continue" id="app-empty-catalog">В каталог</button>`);$('app-empty-catalog').onclick=showCategories;if($('web-last-order'))$('web-last-order').onclick=()=>showWebOrder();return;}
    syncOriginalBranch();
    const body=(savedWebOrder()?'<button type="button" id="web-last-order" class="app-secondary-action">Мой последний заказ</button>':'')+cartFulfilment()+saleNote()+'<section class="app-cart-items" aria-labelledby="cart-order-title"><h2 id="cart-order-title"></h2><div class="app-cart-lines">'+rows.map((g,i)=>{const x=g.item,item=productFor(x),bundle=!!x.bundleInstance;return `<div class="app-cart-row"><div class="app-cart-thumb">${item?productPhoto(item,x.vol):icon('bag')}</div><div class="app-cart-content"><h3>${esc(groupTitle(g))}</h3><button class="app-remove" type="button" data-remove-group="${i}" aria-label="Удалить ${esc(groupTitle(g))}">${icon('trash')}</button><p class="app-cart-detail">${esc(groupDetails(g))}</p><p class="stock-label" data-cart-stock="${g.indices.join(',')}"></p>${bundle&&x.packaging?'<p class="app-cart-detail">Фирменный пакет в комплекте</p>':''}<div class="app-cart-row-bottom">${bundle?'':`<div class="app-quantity"><button type="button" data-minus="${i}" aria-label="Уменьшить количество ${esc(x.name)}">−</button><output aria-label="Количество ${esc(x.name)}">${g.indices.length}</output><button type="button" data-plus="${i}" aria-label="Увеличить количество ${esc(x.name)}">+</button></div>`}<strong>${money(g.total)}</strong></div></div></div>`;}).join('')+`</div><div class="app-delivery-progress" id="cart-delivery-progress" ${draft.method==='pickup'?'hidden':''}>${total>=5000?'Доставка бесплатно':`До бесплатной доставки: ${money(5000-total)}`}<div class="app-progress-track"><span style="width:${Math.min(total/5000*100,100)}%"></span></div></div></section><section class="app-cart-promo"><label class="app-field" for="cart-promo-code"><span>Промокод</span><input id="cart-promo-code" maxlength="40" autocomplete="off" value="${esc(promoCode)}" placeholder="Введите промокод"></label><button type="button" class="app-secondary-action" id="cart-promo-apply">Применить</button><button type="button" class="app-secondary-action" id="cart-promo-remove" ${promoCode?'':'hidden'}>Убрать промокод</button><p id="cart-promo-status" role="status" class="app-hint"></p></section><section class="app-cart-bonuses" aria-label="Бонусы COYLI"><label class="app-cart-bonus-option"><span><strong>Списать бонусы</strong><small id="cart-bonus-help">Менеджер подтвердит сумму списания</small></span><input id="cart-request-bonuses" type="checkbox" role="switch" aria-label="Списать бонусы" aria-describedby="cart-bonus-help" ${requestBonuses?'checked':''}><span class="app-cart-switch" aria-hidden="true"></span></label><a class="app-cart-bonus-link" href="https://t.me/Coyly_Bot?start=ref=ckzVnuj2N4" target="_blank" rel="noopener noreferrer"><span><strong>Бонусная карта COYLI</strong><small>Открыть в Telegram</small></span>${icon('next')}</a></section><p class="app-checkout-note">Товары закрепляются после полной оплаты. Пока онлайн-оплата не подключена, способ оплаты согласует менеджер.</p>`;
    sheet('Корзина',body,`<div class="app-cart-fee"><span id="cart-method-summary"></span><strong id="cart-fee-summary"></strong></div><div class="app-cart-total"><span id="cart-total-label"></span><strong id="cart-pay-total">${money(total)}</strong></div><button type="button" class="primary" id="app-checkout">К оформлению</button>`,null,keep);
    refreshCartFulfilment(total);if($('web-last-order'))$('web-last-order').onclick=()=>showWebOrder();
    $('panel').querySelectorAll('[name="cart-method"]').forEach(r=>r.onchange=()=>{draft.method=r.value;refreshCartFulfilment(total);if(promoCode)applyCartPromo();});
    $('cart-branch').onchange=e=>{draft.branch=e.target.value;S.select(draft.branch);updateCartStock();if(promoCode)applyCartPromo();};
    $('cart-city').oninput=e=>{draft.city=e.target.value.trim();};
    $('cart-comment').oninput=e=>{draft.comment=e.target.value;};
    $('cart-request-bonuses').onchange=e=>{requestBonuses=e.target.checked;};
    $('cart-promo-apply').onclick=()=>applyCartPromo(true);
    $('cart-promo-code').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyCartPromo(true);}};
    $('cart-promo-code').oninput=()=>{promoRequest++;promoQuote=null;promoQuoteKey='';$('cart-promo-status').textContent='Нажмите «Применить», чтобы проверить код';$('cart-pay-total').textContent=money(total);refreshCartFulfilment(total);};
    $('cart-promo-remove').onclick=()=>{promoRequest++;promoCode='';promoQuote=null;promoQuoteKey='';try{sessionStorage.removeItem('coyli-promo-code');}catch{}showCart(true);};
    $('app-checkout').onclick=async()=>{if($('cart-promo-code').value.trim()||promoCode){if(!await applyCartPromo(true))return;}showCheckout();};
    if(promoCode)applyCartPromo();
    $('panel').querySelectorAll('[data-remove-group]').forEach(b=>b.onclick=()=>removeGroup(rows[Number(b.dataset.removeGroup)]));
    $('panel').querySelectorAll('[data-minus]').forEach(b=>b.onclick=()=>{const index=b.dataset.minus,g=rows[Number(index)];if(g.indices.length===1){removeGroup(g);return;}cart.splice(g.indices.slice(-1)[0],1);saveCart();showCart(true);$('panel').querySelector(`[data-minus="${index}"]`)?.focus({preventScroll:true});});
    $('panel').querySelectorAll('[data-plus]').forEach(b=>b.onclick=()=>{const index=b.dataset.plus,item=rows[Number(index)].item;const candidate=S.cartLines([item],p)[0];if(S.check([...stockCart(),candidate],stockBranch()).slice(-1)[0].status==='out_of_stock'){notify('Этого количества нет в выбранном бутике');return;}cart.push({...item});saveCart();showCart(true);$('panel').querySelector(`[data-plus="${index}"]`)?.focus({preventScroll:true});});
  };

  function detailsForm(){
    const originals=hasOriginals();syncOriginalBranch();
    return `<div class="app-checkout-steps"><b>1. Получение</b><span></span>2. Проверка</div><h3>Как вам удобно?</h3><form id="app-checkout-form"><div class="app-choice-grid"><label><input type="radio" name="method" value="pickup" ${draft.method==='pickup'?'checked':''}>Самовывоз</label><label><input type="radio" name="method" value="delivery" ${draft.method==='delivery'?'checked':''}>Доставка</label></div><div id="app-pickup-fields" ${draft.method==='pickup'?'':'hidden'}><label class="app-field"><span>Филиал</span><select name="branch" id="app-branch" ${draft.method==='pickup'?'required':''}>${branchOptions()}</select><span class="app-field-help">${originals?'Оригинальная парфюмерия представлена в ТК «Ньютон».':'Наличие товаров в выбранном филиале подтвердит менеджер.'}</span></label></div><div id="app-delivery-fields" ${draft.method==='delivery'?'':'hidden'}><label class="app-field"><span>Город доставки</span><input name="city" id="app-city" value="${esc(draft.city)}" placeholder="Например, Красноярск" autocomplete="address-level2" maxlength="100" ${draft.method==='delivery'?'required':''}><span class="app-field-help">Адрес и способ доставки согласует сотрудник.${amountTotal()>=5000?' Доставка бесплатно.':' Стоимость доставки уточнит менеджер.'}</span></label></div><label class="app-field"><span>Как к вам обращаться</span><input name="customerName" required minlength="2" value="${esc(draft.name)}" autocomplete="given-name" maxlength="80" placeholder="Ваше имя"></label><label class="app-field"><span>Телефон для подтверждения</span><input name="phone" type="tel" required autocomplete="tel" placeholder="+7 999 123-45-67" maxlength="25" value="${esc(draft.phone||'')}"></label><label class="app-field"><span>Комментарий <small>· необязательно</small></span><textarea name="comment" maxlength="500" rows="3" placeholder="Пожелания к заказу или вопрос">${esc(draft.comment)}</textarea></label></form>`;
  }
  function readDraft(){
    const f=$('app-checkout-form');if(!f)return;
    const data=new FormData(f);draft={method:data.get('method')==='delivery'?'delivery':'pickup',branch:String(data.get('branch')||''),city:String(data.get('city')||'').trim(),name:String(data.get('customerName')||'').trim(),phone:String(data.get('phone')||'').trim(),comment:String(data.get('comment')||'').trim()};
  }
  function showCheckout(){
    if(!cart.length){showCart();return;}routeSheet('checkout');
    sheet('Оформление',detailsForm(),`<button type="submit" form="app-checkout-form" class="primary">Проверить заказ · ${money(checkoutTotal())}</button><p class="app-hint">Следующий шаг — проверка заказа перед отправкой менеджеру.</p>`,()=>{if(history.state?.fromTab&&history.state.returnHash==='#cart')history.back();else showCart();});
    const form=$('app-checkout-form');form.oninput=readDraft;
    form.querySelectorAll('[name="method"]').forEach(r=>r.onchange=()=>{readDraft();const pickup=draft.method==='pickup';syncOriginalBranch();$('app-branch').value=draft.branch;$('app-pickup-fields').hidden=!pickup;$('app-delivery-fields').hidden=pickup;$('app-branch').required=pickup;$('app-city').required=!pickup;});
    form.onsubmit=e=>{e.preventDefault();readDraft();if(draft.method==='delivery'&&!draft.city){$('app-city').setCustomValidity('Укажите город доставки');$('app-city').reportValidity();return;}$('app-city').setCustomValidity('');showReview();};
    $('app-city').addEventListener('input',()=>{$('app-city').setCustomValidity('');});
  }
  cartText=function(){repriceCart();
    const rows=groups();
    const lines=rows.map((g,i)=>`${i+1}. ${groupTitle(g)}\n${groupDetails(g)}${g.item.bundleInstance?'':' · '+g.indices.length+' шт.'} — ${money(g.total)}`);
    return J.message({...draft,purpose:draft.method},{itemsText:lines.join('\n\n'),total:money(amountTotal())})+(requestBonuses?'\n\nХочу списать бонусы COYLI. Подскажите, сколько бонусов доступно для этого заказа.':'')+(cart.some(x=>x.packaging)?'\n\nФирменный пакет к каждому подарку — бесплатно.':'');
  };
  async function copyOrder(){
    try{await navigator.clipboard.writeText(cartText());notify('Заказ скопирован');}
    catch{const field=$('app-order-text');field.closest('details').open=true;field.focus();field.select();notify('Выделили заказ — скопируйте текст');}
  }
  const orderEndpoint='https://app.coyli.ru/api/storefront-orders';
  const promoKey=()=>JSON.stringify({items:stockCart(),method:draft.method,branch:draft.branch,promoCode});
  const checkoutTotal=()=>promoQuote&&promoQuoteKey===promoKey()?promoQuote.total/100:amountTotal();
  async function applyCartPromo(fromInput=false){
    const request=++promoRequest;
    if(fromInput)promoCode=($('cart-promo-code')?.value||'').trim().toUpperCase();
    promoQuote=null;promoQuoteKey='';
    try{sessionStorage.setItem('coyli-promo-code',promoCode);}catch{}
    const status=$('cart-promo-status');if(!status)return false;
    $('cart-pay-total').textContent=money(amountTotal());refreshCartFulfilment(amountTotal());
    $('cart-promo-remove').hidden=!promoCode;
    if(!promoCode){status.textContent='';$('cart-pay-total').textContent=money(amountTotal());refreshCartFulfilment(amountTotal());return true;}
    if(cart.some(x=>x.bundleInstance)){status.textContent='Промокод не применяется к готовым наборам. Добавьте свечи отдельными товарами.';return false;}
    const key=promoKey();status.textContent='Проверяем промокод…';
    try{
      const {quote}=await orderAPI({...JSON.parse(key),action:'quote'});
      if(request!==promoRequest||key!==promoKey()||screen!=='cart')return false;
      if(quote.promoCode!==promoCode||!quote.promoDiscount)throw Error('Промокод не применился');
      promoQuote=quote;promoQuoteKey=key;
      $('cart-promo-status').textContent='Промокод '+quote.promoCode+' применён · скидка '+money(quote.promoDiscount/100)+(quote.bonusExcluded?'. Бонусы на акционные товары не списываются.':'');
      $('cart-pay-total').textContent=money(quote.total/100);refreshCartFulfilment(quote.total/100);return true;
    }catch(e){if(request===promoRequest&&key===promoKey()&&screen==='cart'){$('cart-promo-status').textContent=e.message||'Не удалось проверить промокод';$('cart-pay-total').textContent=money(amountTotal());refreshCartFulfilment(amountTotal());}return false;}
  }
  async function orderAPI(data){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),20000);
    try{const response=await fetch(orderEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),credentials:'omit',mode:'cors',signal:controller.signal});const value=await response.json();if(!response.ok)throw Error(value.message||'Не удалось проверить заказ');return value;}
    finally{clearTimeout(timer);}
  }
  function orderDate(value){return new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Krasnoyarsk',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
  function savedWebOrder(){try{return JSON.parse(sessionStorage.getItem('coyli-web-order')||'null');}catch{return null;}}
  function rememberWebOrder(value){try{sessionStorage.setItem('coyli-web-order',JSON.stringify(value));}catch{}}
  async function showWebOrder(saved=savedWebOrder()){
    if(!saved)return;try{const {order}=await orderAPI({action:'status',id:saved.id,token:saved.token});renderWebOrder(order);}catch(e){notify(e.message||'Не удалось обновить заказ');}
  }
  function webOrderMessage(order,details={}){
    const parts=['Здравствуйте! Заказ с сайта COYLI '+order.number, 'Филиал: '+order.branch];
    if(details.method==='delivery')parts.push('Доставка'+(details.city?' · '+details.city:''));
    else if(details.method==='pickup')parts.push('Самовывоз');
    if(details.name)parts.push('Имя: '+details.name);
    if(details.phone)parts.push('Телефон: '+details.phone);
    parts.push(order.items.map((x,i)=>`${i+1}. ${x.name} · ${x.volume}${x.format?' · '+x.format:''} — ${money(x.amount/100)}`).join('\n'));
    parts.push('Товары: '+money(order.total/100));
    if(order.promoCode)parts.push('Промокод '+order.promoCode+' · скидка '+money(order.promoDiscount/100)+(order.bonusExcluded?' · Без списания бонусов на акционные товары':''));
    if(details.requestBonuses)parts.push('Хочу списать бонусы. Сумму согласуем при подтверждении.');
    if(details.comment)parts.push('Комментарий: '+details.comment);
    parts.push(order.paymentStatus==='paid'?'Оплата получена.':'Заказ не оплачен. Подтвердите, пожалуйста, наличие и способ оплаты.');
    return parts.join('\n\n');
  }
  function webOrderTelegram(order,details={}){
    const text=webOrderMessage(order,details),link=J.telegram(text);
    // Long baskets still send the order number; staff have the full saved order.
    if(link.long)link.url=J.telegram('Здравствуйте! Заказ с сайта COYLI '+order.number+'\nФилиал: '+order.branch+'\nТовары: '+money(order.total/100)+'\nПолный состав сохранён в программе. Подтвердите, пожалуйста, заказ.').url;
    return {...link,text};
  }
  function completeWebOrder(order,command){
    const {method,city,name,phone,comment,requestBonuses}=command;
    const details={method,city,name,phone,comment,requestBonuses};
    rememberWebOrder({id:command.id,token:command.token,details});
    try{sessionStorage.removeItem('coyli-web-pending');}catch{}
    cart=[];promoCode='';promoQuote=null;promoQuoteKey='';try{sessionStorage.removeItem('coyli-promo-code');}catch{}saveCart();renderWebOrder(order,details);
    // Same-tab navigation works without a popup after the asynchronous API call.
    // The rendered confirmation and its link remain available when going back.
    try{location.assign(webOrderTelegram(order,details).url);}catch{}
  }
  function renderWebOrder(order,details){
    routeSheet('review');
    if(!details){const saved=savedWebOrder();details=saved?.id===order.id?saved.details||{}:{};}
    const telegram=webOrderTelegram(order,details);
    const labels={new:'Заказ сохранён',confirmed:'Заказ проверен сотрудником',ready:'Заказ готов',expired:'Заказ закрыт',cancelled:'Заказ отменён',completed:'Заказ оформлен в магазине'},active=['new','confirmed','ready'].includes(order.status);
    const handoff=order.status==='new';
    sheet(labels[order.status]||'Ваш заказ',`<h3>${esc(order.number)}</h3><p>${esc(order.branch)}</p>${handoff?'<p class="app-checkout-note">Заказ сохранён в программе. Чтобы сообщить о нём менеджеру, откройте Telegram и нажмите «Отправить» в чате COYLI. Сам сайт сообщение в Telegram не отправляет.</p>':''}${active?`<p>${order.paymentStatus==='paid'?'Оплата получена. Товары закреплены за вами. Подготовим заказ и сообщим о готовности.':'Заказ пока не оплачен. Товары не закреплены и могут закончиться. Наличие и способ оплаты согласуем в переписке. Готовить заказ начнём после полной оплаты.'}</p>`:order.status==='expired'?'<p>Этот заказ закрыт по прежним условиям. Для покупки проверьте наличие и оформите новый заказ.</p>':''}<div class="app-review-items">${order.items.map(x=>`<div class="app-review-line"><span>${esc(x.name)}<small>${esc(x.volume)} · ${esc(x.format)}</small></span><strong>${money(x.amount/100)}</strong></div>`).join('')}</div><div class="app-cart-total"><span>Товары</span><strong>${money(order.total/100)}</strong></div>${order.promoCode?'<p>Промокод '+esc(order.promoCode)+' · скидка '+money(order.promoDiscount/100)+'</p>':''}<p class="app-hint">Сохраните номер заказа для обращения к менеджеру.</p>${handoff?`<details class="app-product-description"><summary>Текст для Telegram</summary><label class="app-sr" for="web-order-text">Сообщение менеджеру</label><textarea id="web-order-text" class="app-order-text" readonly>${esc(telegram.text)}</textarea></details>`:''}`,`${handoff?`<a class="primary app-telegram-link" href="${esc(telegram.url)}">Открыть заказ в Telegram</a><p class="app-hint">В Telegram нажмите «Отправить». ${telegram.long?'В чат передадим номер заказа — полный состав уже есть у менеджера в программе.':'Если чат открылся без текста, скопируйте заказ и вставьте его в сообщение.'}</p><button type="button" class="app-secondary-action" id="web-order-copy">Скопировать заказ</button>`:`<a class="primary app-telegram-link" href="https://t.me/coyli_parfum?text=${encodeURIComponent('Здравствуйте! По заказу '+order.number)}">Написать менеджеру</a>`}<button type="button" class="app-secondary-action" id="web-order-refresh">Обновить статус</button>`);
    $('web-order-refresh').onclick=()=>showWebOrder();
    if($('web-order-copy'))$('web-order-copy').onclick=async()=>{
      try{await navigator.clipboard.writeText(telegram.text);notify('Заказ скопирован');}
      catch{const field=$('web-order-text');field.closest('details').open=true;field.focus();field.select();notify('Выделили заказ — скопируйте текст');}
    };
  }
  async function showReview(){
    if(!cart.length){showCart();return;}
    if(cart.some(x=>x.bundleInstance)){if(promoCode){notify('Промокод не применяется к готовым наборам');showCart();return;}showManagerReview();return;}
    const source={items:stockCart(),method:draft.method,branch:draft.branch,name:draft.name,phone:draft.phone,city:draft.city,comment:draft.comment,requestBonuses,promoCode};
    const submit=$('panel').querySelector('[form="app-checkout-form"]');if(submit)submit.disabled=true;
    try{
      // A lost response may have created the unpaid request before a page reload.
      let recovery=null;try{const old=JSON.parse(sessionStorage.getItem('coyli-web-pending')||'null');if(old){const {quoteHash,...previous}=JSON.parse(old.signature);if(JSON.stringify(previous)===JSON.stringify(source))recovery=old.command;}}catch{}
      if(recovery){try{const {order}=await orderAPI({action:'status',id:recovery.id,token:recovery.token});completeWebOrder(order,recovery);return;}catch{}}
      const {quote}=await orderAPI({...source,action:'quote'});
      if(screen!=='checkout'&&screen!=='review')return;routeSheet('review');
      sheet('Проверка заказа',`<div class="app-checkout-steps">1. Получение<span></span><b>2. Проверка</b></div><h3>Всё верно?</h3><div class="app-review-items">${quote.items.map(x=>`<div class="app-review-line"><span>${esc(x.name)}<small>${esc(x.volume)} · ${esc(x.format)}</small></span><strong>${money(x.amount/100)}</strong></div>`).join('')}</div><div class="app-cart-total"><span>Товары</span><strong>${money(quote.total/100)}</strong></div>${quote.promoCode?'<p class="app-hint">Промокод '+esc(quote.promoCode)+' · скидка '+money(quote.promoDiscount/100)+(quote.bonusExcluded?'. Бонусы на акционные товары не списываются.':'')+'</p>':''}${!quote.promoCode&&quote.total!==Math.round(amountTotal()*100)?'<p class="app-order-warning">Сумма уточнена по действующему прайсу. Проверьте её перед оформлением.</p>':''}<p>${draft.method==='delivery'?'Доставка · '+esc(draft.city)+' · сборка в филиале '+esc(quote.branch):'Самовывоз · '+esc(quote.branch)}</p><p>${esc(draft.name)} · ${esc(draft.phone)}</p>${requestBonuses?'<p>Списание бонусов согласуем при подтверждении.</p>':''}${draft.method==='delivery'?'<p>Адрес и стоимость доставки согласует сотрудник. Они не включены в сумму товаров.</p>':''}<p>Оформление заказа не резервирует товары. Начнём готовить их только после полной оплаты. Пока онлайн-оплата не подключена, наличие и способ оплаты согласует сотрудник.</p><label class="app-field"><span><input id="web-contact-consent" type="checkbox"> Разрешаю COYLI использовать указанные имя и телефон для связи и обработки этого заказа.</span></label><p id="web-order-error" role="alert"></p>`,`<button type="button" class="primary" id="web-order-submit">Оформить и перейти в Telegram</button><p class="app-hint">Заказ сохранится на сайте. Затем в Telegram нажмите «Отправить», чтобы сообщить о нём менеджеру.</p>`,showCheckout);
      let pending=null;const signature=JSON.stringify({...source,quoteHash:quote.quoteHash});
      try{const old=JSON.parse(sessionStorage.getItem('coyli-web-pending')||'null');if(old?.signature===signature)pending=old.command;}catch{}
      $('web-order-submit').onclick=async()=>{
        if(!$('web-contact-consent').checked){$('web-order-error').textContent='Подтвердите использование контактов для обработки заказа.';return;}
        const button=$('web-order-submit');button.disabled=true;$('web-order-error').textContent='Отправляем заказ…';
        if(!pending){const token=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');pending={...source,action:'create',quoteHash:quote.quoteHash,id:crypto.randomUUID(),token,contactConsent:true};rememberWebOrder({id:pending.id,token:pending.token});try{sessionStorage.setItem('coyli-web-pending',JSON.stringify({signature,command:pending}));}catch{}}
        try{const {order}=await orderAPI(pending);completeWebOrder(order,pending);}
        catch(e){$('web-order-error').textContent=(e.name==='AbortError'?'Не получили подтверждение. Нажмите ещё раз — повторного заказа не будет.':e.message);button.disabled=false;}
      };
    }catch(e){
      if(screen!=='checkout'&&screen!=='review')return;
      if(promoCode){notify(e.message||'Не удалось проверить промокод. Попробуйте ещё раз или уберите его в корзине.');showCart();return;}
      await showManagerReview();const warning=document.createElement('p');warning.className='app-order-warning';warning.textContent=(e.message||'Автоматическая проверка недоступна')+'. Резерв не создан. Заказ можно согласовать с менеджером.';$('panel').prepend(warning);
    }finally{if(submit)submit.disabled=false;}
  }
  async function showManagerReview(){
    await S.refresh();
    if(screen!=='checkout'&&screen!=='review')return;
    if(S.check(stockCart(),stockBranch()).some(r=>r.status==='out_of_stock')){notify('Некоторых товаров не хватает. Проверьте количество и бутик в корзине.');showCart();return;}
    if(!cart.length){showCart();return;}routeSheet('review');
    const text=cartText(),long=[...text].length>3800||encodeURIComponent(text).length>14000;
    const url='https://t.me/coyli_parfum'+(long?'':'?text='+encodeURIComponent(text));
    const body=`<p id="stock-order-warning" class="stock-cart-warning" role="status"></p><div class="app-checkout-steps">1. Получение<span></span><b>2. Проверка</b></div><h3>Всё верно?</h3><div class="app-review-items">${groups().map(g=>`<div class="app-review-line"><span>${esc(groupTitle(g))}<small>${esc(groupDetails(g))}${g.item.bundleInstance?'':' · '+g.indices.length+' шт.'}</small></span><strong>${money(g.total)}</strong></div>`).join('')}</div><div class="app-cart-total"><span>Товары</span><strong>${money(amountTotal())}</strong></div><dl class="app-review-info"><dt>Получение</dt><dd>${draft.method==='delivery'?'Доставка · '+esc(draft.city):'Самовывоз · '+esc(draft.branch)}</dd>${draft.method==='delivery'?`<dt>Доставка</dt><dd>${amountTotal()>=5000?'Бесплатно':'Стоимость уточнит менеджер'}</dd>`:''}${requestBonuses?'<dt>Бонусы COYLI</dt><dd>Запрос на списание. Сумму подтвердит менеджер.</dd>':''}${draft.name?'<dt>Имя</dt><dd>'+esc(draft.name)+'</dd>':''}${draft.comment?'<dt>Комментарий</dt><dd>'+esc(draft.comment)+'</dd>':''}</dl><p class="app-checkout-note">Автоматический резерв не создан. Заказ ещё не отправлен. В Telegram проверьте сообщение и нажмите «Отправить». Менеджер подтвердит наличие, итоговую сумму и оплату.</p><details class="app-product-description"><summary>Текст сообщения ${icon('down')}</summary><label class="app-sr" for="app-order-text">Сообщение менеджеру</label><textarea id="app-order-text" class="app-order-text" readonly>${esc(text)}</textarea></details>`;
    sheet('Проверка заказа',body,`${long?'<p class="app-order-warning">Заказ получился длинным. Скопируйте текст и отправьте его менеджеру частями.</p>':''}<a class="primary app-telegram-link" id="app-telegram" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Открыть заказ в Telegram</a><button type="button" class="app-secondary-action" id="app-copy-order">Скопировать заказ</button><p class="app-hint">Если текст не появился в Telegram, скопируйте его и вставьте в чат.</p>`,showCheckout);
    $('app-copy-order').onclick=copyOrder;updateCartStock();
  }

  // Browser Back closes sheets and restores category/product deep links.
  window.removeEventListener('popstate',originalRoute);window.removeEventListener('hashchange',originalRoute);
  function appRoute(){
    const hash=location.hash;
    if(hash==='#cart'){showCart();return;}
    if(hash==='#categories'){showCategories();return;}
    if(hash==='#more'){showMore();return;}
    if(Object.prototype.hasOwnProperty.call(infoTitles,hash.slice(1))){showInformation(hash.slice(1));return;}
    if(['#collection-sweet','#collection-hits'].includes(hash)){history.replaceState(null,'','#categories');showCategories();return;}
    if(hash==='#checkout'||hash==='#review'){showCheckout();return;}
    if(hash==='#request'||hash==='#request-review'){showRequest();return;}
    if(/^#product-\d+$/.test(hash)){openProduct(Number(hash.slice(9)),false);return;}
    screen='';closeTabView();$('overlay').classList.remove('open');unlock();if(!hash||hash==='#start')goHome(false);else originalRoute();syncPage();
  }
  applyCatalogRoute=appRoute;
  window.addEventListener('popstate',appRoute);window.addEventListener('hashchange',appRoute);
  document.addEventListener('keydown',e=>{
    if(!$('overlay').classList.contains('open'))return;
    if(e.key==='Escape'){e.preventDefault();hide();return;}
    if(e.key==='Tab'){
      const items=[...$('panel').querySelectorAll('button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),textarea,summary,[tabindex="0"]')].filter(x=>x.getClientRects().length);
      const first=items[0],last=items.slice(-1)[0];if(!first)return;
      if(e.shiftKey&&(document.activeElement===first||document.activeElement===$('panel'))){e.preventDefault();last.focus();}
      else if(!e.shiftKey&&(document.activeElement===last||document.activeElement===$('panel'))){e.preventDefault();first.focus();}
    }
  });
  // Backdrop dismissal also restores focus and page scrolling.
  $('overlay').onclick=e=>{if(e.target===$('overlay'))hide();};
  window.addEventListener('storage',e=>{if(e.key!=='coyli-cart')return;try{const next=JSON.parse(e.newValue||'[]');if(Array.isArray(next)){cart=next.filter(x=>x&&typeof x.name==='string'&&Number.isFinite(x.amount)&&x.amount>0&&x.vol!=null);originalSaveCart();syncNavigation();if(screen==='cart')showCart(true);else if(screen==='checkout'||screen==='review')showCart();}}catch{}});
  window.CoyliApp={notify,sync:syncPage,request:beginRequest};

  render();if(location.hash)appRoute();
  const track=document.querySelector('.season-track');
  if(track){
    const hero=track.parentElement, controls=hero.querySelector('.season-controls');
    const slides=[...track.children];
    controls.innerHTML=slides.map((slide,i)=>`<button type="button" class="season-dot" aria-label="Слайд ${i+1}: ${esc(slide.querySelector('h1,h2').textContent)}" data-slide="${i}"><span></span></button>`).join('');
    const position=()=>Math.max(0,Math.min(slides.length-1,Math.round(track.scrollLeft/Math.max(1,track.clientWidth))));
    let selected=0;
    const update=()=>{
      selected=position();
      controls.querySelectorAll('button').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===selected)));
    };
    const goTo=i=>track.scrollTo({left:i*track.clientWidth,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    track.addEventListener('scroll',update,{passive:true});
    controls.querySelectorAll('button').forEach(button=>{
      button.onclick=()=>goTo(Number(button.dataset.slide));
      button.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const next=e.key==='Home'?0:e.key==='End'?slides.length-1:Math.max(0,Math.min(slides.length-1,Number(button.dataset.slide)+(e.key==='ArrowRight'?1:-1)));goTo(next);controls.children[next].focus();};
    });
    new ResizeObserver(()=>{track.scrollTo({left:selected*track.clientWidth,behavior:'instant'});update();}).observe(track);
    track.querySelectorAll('a[href^="#product-"]').forEach(link=>link.onclick=e=>{e.preventDefault();openProduct(Number(link.hash.slice(9)));});
    update();
  }
  let lastSaleActive=CoyliSale.active();
  function refreshSaleBoundary(){
    const active=CoyliSale.active();if(active===lastSaleActive)return;
    lastSaleActive=active;repriceCart();render();
    if(screen==='product')drawProduct(true);
    else if(['cart','checkout','review'].includes(screen))showCart(true);
  }
  setInterval(refreshSaleBoundary,30000);
  window.addEventListener('focus',refreshSaleBoundary);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshSaleBoundary();});
})();
