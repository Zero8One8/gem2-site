const main = document.querySelector('#main');
const root = 'https://101-gem.ru';
const money = new Intl.NumberFormat('ru-RU', {style:'currency',currency:'RUB',maximumFractionDigits:2});
const number = new Intl.NumberFormat('ru-RU');
const byId = id => document.getElementById(id);
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const normalize = value => String(value ?? '').toLocaleLowerCase('ru').replaceAll('ё','е');
const legacyHashes = {'#catalog':'/catalog/','#collection':'/catalog/','#atelier':'/constructor/','#museum':'/o-nas/','#delivery':'/dostavka-i-oplata/'};
const siteBase = '/gem2-site';
const siteUrl = url => url.startsWith('/') && !url.startsWith('//') && !url.startsWith(siteBase+'/') ? siteBase+url : url;
const path = location.pathname.slice(siteBase.length).replace(/\/$/,'') || '/';
if (path==='/' && legacyHashes[location.hash]) location.replace(siteUrl(legacyHashes[location.hash]));
const params = new URLSearchParams(location.search);
const productUrl = product => siteUrl('/product/?id=') + encodeURIComponent(product.id);
const catalogUrl = category => siteUrl('/catalog/') + (category ? '?category='+encodeURIComponent(category) : '');
const isBead = product => product.categories.some(([category]) => category === 'Бусины из камня');
let photoCache = {};
const photoUrl = path => siteUrl(photoCache[path] || '/placeholder.webp');
const picture = (product, index) => {
  if(product?.cover && index===undefined) return product.cover;
  const photos=product?.photos || [];
  return photoUrl(index===undefined ? photos.find(path=>photoCache[path]) : photos[index]);
};
const price = product => money.format(product.price);
const btn = (label, href, primary=false) => '<a class="button '+(primary?'primary':'')+'" href="'+esc(siteUrl(href))+'">'+esc(label)+'</a>';
const page = (title, content) => {
  document.title = title+' — 101 GEM';
  main.innerHTML = '<div class="wrap"><div class="breadcrumbs"><a href="/gem2-site/">Главная</a><span> / </span>'+esc(title)+'</div><h1>'+esc(title)+'</h1>'+content+'</div>';
};
document.addEventListener('error', event => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.getAttribute('src') !== siteUrl('/placeholder.webp')) img.src = siteUrl('/placeholder.webp');
}, true);
function read(key, fallback) {
  try {return JSON.parse(localStorage.getItem('101gem-v3-'+key)) ?? fallback;} catch {return fallback;}
}
function readList(key) {
  const value=read(key,[]);
  return Array.isArray(value)?value:[];
}
function write(key, value) {
  try {localStorage.setItem('101gem-v3-'+key, JSON.stringify(value));} catch {}
}
let products = [];
let content = {};
let inventory;
let bag;
function readBag() {
  const entries=readList('bag')
    .filter(pair=>Array.isArray(pair)&&pair.length===2)
    .filter(([id,qty])=>inventory.has(id)&&Number.isInteger(qty)&&qty>0)
    .map(([id,qty])=>[id,Math.min(qty,Math.floor(inventory.get(id).stock))])
    .filter(([,qty])=>qty>0);
  return new Map(entries);
}
function updateCount() {
  byId('bag-count').textContent = [...bag.values()].reduce((sum, qty) => sum + qty, 0);
  if(byId('total53'))byId('total53').textContent=bag.size?byId('bag-count').textContent:'';
}
function changeBag(id, quantity) {
  const stock = Math.floor(inventory.get(id)?.stock || 0);
  const next = Math.max(0, Math.min(stock, quantity));
  if (next) bag.set(id,next);
  else bag.delete(id);
  write('bag', [...bag]);
  updateCount();
  const counter=byId('bag-count');
  counter.classList.remove('pulse53');void counter.offsetWidth;counter.classList.add('pulse53');
}
function availability(stock){
  if(stock<=0) return 'Нет в наличии';
  return stock>100000 ? 'В наличии' : 'В наличии · '+number.format(stock);
}
const storeLink=relative=>new URL(relative,new URL('.',document.querySelector('script[src*="store.js"]').src)).href;
// Collections and exhibition use the same inventory and prices as the store.
const library={
  'Аметист':'Фиолетовая разновидность кварца. В одном кристалле могут соседствовать прозрачные и густо окрашенные зоны.',
  'Агат':'Слои халцедона образуют тонкие ленты, дуги или концентрические кольца. Рисунок зависит от направления среза.',
  'Малахит':'Зелёный минерал меди. На полированной поверхности видны волны и кольца разных оттенков зелёного.',
  'Аквамарин':'Голубая или зеленовато-голубая разновидность берилла. За оттенок отвечают примеси железа.',
  'Тигровый глаз':'Параллельные волокна создают подвижную светлую полосу. Она особенно хорошо заметна на округлой поверхности.',
  'Флюорит':'Кристаллы часто имеют форму куба. На срезе одного образца могут чередоваться фиолетовые, зелёные и бесцветные зоны.',
  'Нефрит':'Плотно переплетённые волокна придают нефриту необычную прочность. Тонкие края нередко просвечивают.',
  'Лазурит':'Насыщенный синий камень часто соседствует с белым кальцитом и золотистыми вкраплениями пирита.',
  'Сердолик':'Оранжево-красная разновидность халцедона. Тёплую окраску создают соединения железа.',
  'Лунный камень':'Внутри полевого шпата свет рассеивается на тонких слоях. При повороте появляется мягкое белое или голубоватое сияние.',
  'Кварц':'Минерал со стеклянным блеском. Включения и примеси меняют его прозрачность и цвет.',
  'Цитрин':'Жёлтая разновидность кварца. Оттенки варьируются от светло-соломенного до медового.',
  'Лабрадор':'Полевой шпат с цветными вспышками. Под разными углами на тёмном фоне проявляются синие, зелёные или золотистые полосы.',
  'Гранат':'Группа минералов, среди которых встречаются бордовые, оранжевые и даже зелёные кристаллы.',
  'Турмалин':'У одного кристалла могут быть разноцветные зоны. Цвет также меняется в зависимости от направления взгляда.',
  'Пирит':'Сульфид железа с металлическим блеском. Часто образует кубы с тонкими параллельными штрихами на гранях.',
  'Янтарь':'Ископаемая смола. Внутри иногда сохраняются пузырьки воздуха и крошечные фрагменты растений.',
  'Обсидиан':'Вулканическое стекло, возникшее при быстром охлаждении лавы. На сколе видны гладкие дугообразные линии.',
  'Гематит':'Оксид железа. Несмотря на стальной блеск отполированного камня, его порошок красно-бурый.',
  'Яшма':'Плотная мелкозернистая порода с кварцем. Включения других минералов образуют пёстрые пятна и полосы.',
  'Аммонит':'Раковина вымершего морского головоногого моллюска. Рассмотрите спираль и перегородки между камерами.',
  'Морион':'Очень тёмный дымчатый кварц. На тонких краях иногда виден коричневый просвет.',
  'Эвдиалит':'Красный или малиновый минерал, который часто встречается в виде ярких участков в более светлой или тёмной породе.',
  'Хризоколла':'Минерал меди с голубыми и зелёными оттенками. В этом образце голубые участки соседствуют с зелёным малахитом.'
};
const exhibitNotes={'4922':'Аммонит','5408':'Морион','5419':'Эвдиалит','5449':'Хризоколла'};
const photosOf=p=>p.photos.filter(k=>photoCache[k]).map(photoUrl);
const collection=new Set(readList('keeps').filter(id=>typeof id==='string'));
const destinations={atlas:'Энциклопедия',museum:'Музей',saved:'Моя коллекция'};
const exploreUrl=view=>catalogUrl()+'?view='+view;
const stoneUrl=name=>catalogUrl()+'?stone='+encodeURIComponent(name);
const drawing={
  home:'M3 11 12 3l9 8v10h-6v-7H9v7H3Z',
  catalog:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  saved:'M12 21 3.9 13C-2 6 7 0 12 7 17 0 26 6 20.1 13Z',
  ring:'M9 4a9 9 0 1 0 6 0M12 2l3 3-3 3-3-3Z',
  bag:'M4 8h16l1 13H3ZM8 10V6a4 4 0 0 1 8 0v4',
  lens:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M7 10h6M10 7v6'
};
const symbol=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="'+drawing[k]+'"/></svg>';
function heart(p){
  return '<button type="button" class="keep53" data-keep="'+esc(p.id)+'" aria-label="В коллекцию · '+esc(p.name)+'" aria-pressed="'+collection.has(p.id)+'">'+symbol('saved')+'</button>';
}
const activeView=path==='/catalog'?params.get('view'):'';
function savedPage(){
  const items=[...collection].reverse().map(id=>inventory.get(id)).filter(Boolean);
  page(destinations.saved,'<p>Нажмите на сердце, чтобы сохранить товар или убрать его из коллекции. Подборка хранится в этом браузере.</p><div class="grid">'+items.map(card).join('')+'</div>'+(!items.length?'<p>Пока здесь пусто.</p>':'')+'<div class="actions">'+btn('Открыть каталог',catalogUrl(),true)+'</div>');
}
function photoViewer(p,host){
  const photos=photosOf(p);
  const missing=!photos.length;
  if(missing)photos.push(picture(p));
  host.innerHTML='<button class="frame53" aria-label="Увеличить фотографию" aria-pressed="false"><img alt="'+esc(p.name)+'">'+symbol('lens')+'</button><div class="strip53">'+photos.map((url,i)=>'<button aria-label="Ракурс '+(i+1)+'" data-i="'+i+'"><img src="'+esc(url)+'" alt=""></button>').join('')+'</div>';
  const frame=host.firstElementChild,img=frame.firstElementChild;
  if(missing){img.src=photos[0];frame.disabled=true;frame.querySelector('svg').remove();host.lastElementChild.hidden=true;return}
  let index=0,start;
  function show(i){
    index=(i+photos.length)%photos.length;
    img.src=photos[index];frame.setAttribute('aria-pressed','false');
    host.querySelectorAll('[data-i]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.i)===index));
  }
  show(0);
  function focusAt(e){
    const r=frame.getBoundingClientRect();
    img.style.transformOrigin=e.clientX?((e.clientX-r.left)/r.width*100)+'% '+((e.clientY-r.top)/r.height*100)+'%':'center';
  }
  frame.onpointermove=focusAt;
  frame.onclick=e=>{focusAt(e);frame.setAttribute('aria-pressed',frame.getAttribute('aria-pressed')!=='true')};
  frame.ontouchstart=e=>start=e.touches[0].clientX;
  frame.ontouchend=e=>{const dx=e.changedTouches[0].clientX-start;if(Math.abs(dx)>42){if(e.cancelable)e.preventDefault();show(index-Math.sign(dx))}};
  host.lastElementChild.onclick=e=>{const b=e.target.closest('button');if(b)show(+b.dataset.i)};
}
function quickLook(p){
  const dialog=byId('quick53');
  const max=Math.max(0,Math.floor(p.stock)-(bag.get(p.id)||0));
  dialog.innerHTML='<form method="dialog"><button class="button">Закрыть ×</button></form><div class="duo53"><div class="viewer53"></div><div><p class="eyebrow">'+esc(p.stone||p.categories[0]?.[0])+'</p><h2 id="quick-title">'+esc(p.name)+'</h2><p>'+esc([p.shape,p.size,p.color].filter(Boolean).join(' · '))+'</p><strong class="price">'+price(p)+(isBead(p)?' / шт.':'')+'</strong><p>'+availability(p.stock)+'</p><div class="actions">'+heart(p)+(max?'<button id="buy53" class="button primary">В корзину</button>':'')+'</div><p id="added53" role="status"></p>'+btn('Подробнее',productUrl(p))+'</div></div>';
  photoViewer(p,dialog.querySelector('.viewer53'));
  const buy=byId('buy53');
  if(buy)buy.onclick=()=>{
    changeBag(p.id,(bag.get(p.id)||0)+1);
    buy.disabled=bag.get(p.id)>=Math.floor(p.stock);
    byId('added53').innerHTML='В корзине · '+bag.get(p.id)+' шт. '+btn('Перейти',storeLink('personal/cart/'));
  };
  dialog.showModal();
}
function museumPage(){
  const exhibits=products.filter(p=>p.categories.some(c=>c[0]==='Камни интерьерные')&&photosOf(p).length);
  page(destinations.museum,'<p>Интерьерные камни из каталога · Жуковский</p><section id="exhibit53" class="duo53"></section>');
  const stage=byId('exhibit53');
  if(!exhibits.length){stage.textContent='Витрина обновляется.';return}
  function show(i){
    const p=exhibits[i],name=exhibitNotes[p.id]||p.stone;
    stage.innerHTML='<div class="viewer53"></div><div><p class="eyebrow">ВИТРИНА · '+(i+1)+' / '+exhibits.length+'</p><h2>'+esc(name||p.name)+'</h2><p>'+esc(library[name]||p.description)+'</p><p class="muted">Нажмите на фото, чтобы рассмотреть детали. Меняйте ракурс миниатюрами или листайте фото пальцем.</p><div class="actions">'+heart(p)+btn('Карточка образца',productUrl(p))+'</div><div class="actions"><button class="button" id="back53">← Назад</button><button class="button primary" id="next53">Далее →</button></div></div>';
    photoViewer(p,stage.firstElementChild);
    byId('back53').onclick=()=>show((i+exhibits.length-1)%exhibits.length);
    byId('next53').onclick=()=>show((i+1)%exhibits.length);
    if(stage.getBoundingClientRect().top<0)stage.scrollIntoView({block:'start'});
  }
  show(0);
}
function featuredMinerals(){
  const entries=Object.keys(library).map(name=>{
    const goods=products.filter(p=>p.stone===name&&photosOf(p).length);
    const p=goods.find(p=>p.stock>0&&wholeBead(p)&&beadSize(p))||goods.find(p=>p.stock>0)||goods[0];
    return p&&{name,p};
  }).filter(Boolean);
  return entries;
}
function atlasPage(){
  const list=featuredMinerals().sort((a,b)=>a.name.localeCompare(b.name,'ru'));
  page(destinations.atlas,'<p>Как узнать камень по цвету, блеску и рисунку</p><label class="find53">Поиск по названию или описанию<input type="search" id="filter53" placeholder="Например, кварц"></label><p id="hits53" role="status"></p><div class="grid" id="books53"></div>');
  const input=byId('filter53');
  function refresh(){
    const hits=list.filter(({name})=>normalize(name+' '+library[name]).includes(normalize(input.value.trim())));
    byId('hits53').textContent='Статей найдено · '+hits.length;
    byId('books53').innerHTML=hits.map(({name,p})=>'<article class="book53"><a href="'+stoneUrl(name)+'"><img loading="lazy" alt="'+esc(name)+'" src="'+esc(picture(p))+'"></a><h2>'+esc(name)+'</h2><p>'+esc(library[name])+'</p>'+btn('В каталог →',stoneUrl(name))+'</article>').join('');
  }
  input.oninput=refresh;refresh();
}
function homeGallery(){
  const list=featuredMinerals();
  if(!list.length)return;
  const {name,p}=list[Math.floor((Date.now()+10800000)/86400000)%list.length];
  byId('minerals').insertAdjacentHTML('afterend','<section class="wrap"><div class="day53"><a href="'+stoneUrl(name)+'"><img loading="lazy" src="'+esc(picture(p))+'" alt="'+esc(name)+'"></a><div><p class="eyebrow">КАМЕНЬ ДНЯ</p><h2>'+esc(name)+'</h2><p>'+esc(library[name])+'</p><div class="actions">'+btn('Изделия из камня',stoneUrl(name),true)+btn('Энциклопедия',exploreUrl('atlas'))+btn('Музей',exploreUrl('museum'))+'</div></div></div></section>');
}
function visualFilters(){
  const colors={'Белый':'#fffcf0','Черный':'#24202a','Синий':'#294da5','Желтый':'#edc455','Фиолетовый':'#7e49ad','Зеленый':'#23765d','Розовый':'#eba1ad','Голубой':'#92cce3','Коричневый':'#925646','Бежевый':'#e0c3aa','Разноцветный':'conic-gradient(#9c699c,#89bbb4,#ebbc76,#9c699c)'};
  const filters=document.querySelector('.filters');
  const group=document.createElement('div');group.className='chips53';
  for(const [key,map] of [['color',colors],['stone',Object.fromEntries(['Аметист','Агат','Нефрит','Кварц','Цитрин','Лазурит'].map(n=>[n,null]))]]){
    const select=byId(key);
    for(const [name,color] of Object.entries(map)){
      if(![...select.options].some(o=>o.value===name))continue;
      const b=document.createElement('button');
      b.type='button';b.title=name;b.setAttribute('aria-label',name);b.dataset.key=key;
      if(color)b.style.background=color;else b.textContent=name;
      b.onclick=()=>{select.value=select.value===name?'':name;select.dispatchEvent(new Event('input',{bubbles:true}))};
      group.append(b);
    }
  }
  filters.after(group);
  const sync=()=>group.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',byId(b.dataset.key).value===b.title));
  filters.addEventListener('input',sync);byId('reset').addEventListener('click',sync);sync();
}
function galleries(){
  document.body.insertAdjacentHTML('beforeend','<dialog id="quick53" aria-labelledby="quick-title"></dialog>');
  const links=Object.entries(destinations).map(([key,name])=>'<a href="'+exploreUrl(key)+'">'+name+'</a>').join('');
  document.querySelector('footer').insertAdjacentHTML('beforeend','<nav class="links53" aria-label="Подборки">'+links+'</nav>');
  const actions=document.querySelector('.header-actions');
  actions?.insertAdjacentHTML('afterbegin','<a class="my53" href="'+exploreUrl('saved')+'" aria-label="Моя коллекция">'+symbol('saved')+'</a>');
  const items=[['home','Главная',storeLink('')],['catalog','Каталог',catalogUrl()],['ring','Собрать',storeLink('constructor/')],['saved','Избранное',exploreUrl('saved')],['bag','Корзина',storeLink('personal/cart/')]];
  document.body.insertAdjacentHTML('beforeend','<nav id="dock53" aria-label="Быстрый доступ">'+items.map(([k,label,href])=>'<a '+((k==='saved'?activeView==='saved':!(k==='catalog'&&activeView==='saved')&&new URL(href,location.href).pathname===location.pathname)?'aria-current="page"':'')+' href="'+href+'">'+symbol(k)+label+(k==='bag'?'<span id="total53"></span>':'')+'</a>').join('')+'</nav>');
  updateCount();
  if(path==='/')homeGallery();
  if(byId('grid')&&byId('color')){
    visualFilters();
    document.querySelector('.catalog-layout').insertAdjacentHTML('beforebegin','<nav class="links53 explore53" aria-label="Открыть подборки">'+links+'</nav>');
  }
  if(byId('photo')){
    const p=inventory.get(params.get('id'))||products.find(p=>p.original?.replace(/\/$/,'')===path);
    if(p)document.querySelector('.detail .actions')?.insertAdjacentHTML('afterbegin',heart(p));
  }
  document.addEventListener('click',e=>{
    const button=e.target.closest('[data-keep],[data-quick]');
    if(!button)return;
    if(button.dataset.quick){quickLook(inventory.get(button.dataset.quick));return}
    const id=button.dataset.keep;
    if(collection.has(id))collection.delete(id);else collection.add(id);
    write('keeps',[...collection]);
    document.querySelectorAll('[data-keep]').forEach(b=>b.setAttribute('aria-pressed',collection.has(b.dataset.keep)));
    if(activeView==='saved')savedPage();
  });
}

function card(product) {
  const url = productUrl(product);
  return '<article class="card">'+heart(product)+'<a class="card-image" href="'+url+'"><img loading="lazy" decoding="async" src="'+esc(picture(product))+'" alt="'+esc(product.name)+'"></a><div class="card-content"><p class="muted subtle">'+esc(product.stone || product.categories[0]?.[0])+'</p><h3><a href="'+url+'">'+esc(product.name)+'</a></h3><p class="price">'+price(product)+(isBead(product)?' / шт.':'')+'</p><p class="status '+(product.stock>0?'':'unavailable')+'">'+availability(product.stock)+'</p><button class="button peek53" type="button" data-quick="'+esc(product.id)+'">'+symbol('lens')+'Быстрый просмотр</button></div></article>';
}
function sample(category) {
  return products.find(p => p.stock > 0 && p.photos.length && p.categories.some(([group])=>group===category));
}
function home() {
  const categories = ['Бусины из камня','Браслеты','Подвески','Изделия из камня'];
  main.innerHTML = '<section class="hero hero-assembly"><div class="wrap"><p class="eyebrow">МАГАЗИН-МУЗЕЙ · ЖУКОВСКИЙ</p><h1>Камни, к которым <em>хочется прикоснуться</em></h1><p>Натуральные камни, украшения ручной работы и бусины поштучно. Для коллекции, подарка или браслета по собственному эскизу.</p><div class="actions">'+btn('Собрать браслет','#atelier-home',true)+btn('Выбрать камень','#minerals')+'</div></div>'+homeBracelet()+'</section>'+
  '<section class="wrap stone-discovery"><div><p class="eyebrow">ПОДБОР ПО КАМНЮ</p><h2>Какой камень ваш?</h2><p class="muted">Откройте подборку по минералу и рассмотрите камни в каталоге.</p></div><div class="stone-picks">'+[['Аметист','#7e509d'],['Агат','#ad6856'],['Лазурит','#364e9b'],['Гранат','#8e334a'],['Амазонит','#408c88']].map(([name,color])=>{
    const product=products.find(p=>p.stock>0&&p.photos.length&&normalize(p.name).startsWith(normalize(name)));
    return '<a href="/gem2-site/catalog/?q='+encodeURIComponent(name)+'" style="--stone:'+color+'"><img loading="lazy" src="'+esc(picture(product))+'" alt=""><span>'+name+'</span></a>';
  }).join('')+'</div></section>'+
  `<section class="gem-selection" id="minerals"><div class="wrap">
  <p class="eyebrow">ИЗ КАТАЛОГА</p>
  <div class="journal-heading"><h2>Выберите камень</h2><div class="journal-controls">
  <button class="button" id="goods-prev" aria-label="Предыдущий товар" aria-controls="goods-track">‹</button>
  <button class="button" id="goods-next" aria-label="Следующий товар" aria-controls="goods-track">›</button></div></div>
  <div class="gem-tools"><label>Минерал<select id="mineral"></select></label>
  <label><input id="stock-only" type="checkbox" checked> Только в наличии</label>
  <span id="goods-count" aria-live="polite"></span></div>
  <div class="journal-carousel" id="goods-track" tabindex="0" role="group" aria-label="Товары из выбранного камня"></div>
  <div class="journal-actions"><a class="button primary" id="all-goods"></a></div></div></section>`+
  '<section class="wrap"><p class="eyebrow">КАТАЛОГ</p><h2>Выберите, с чего начать</h2><div class="showcase">'+categories.map(category=>'<a href="'+catalogUrl(category)+'"><img loading="lazy" src="'+esc(picture(sample(category)))+'" alt=""><span>'+category+'</span></a>').join('')+'</div></section>'+
  '<section class="feature"><div class="wrap split"><img loading="lazy" src="/gem2-site/hero.webp" alt="Эскиз браслета из натуральных камней"><div><p class="eyebrow">КОНСТРУКТОР</p><h2>Браслет, который придумали вы</h2><p>Подберите камни по дате рождения или соберите сочетание вручную. Посмотрите, как бусины выглядят вместе, и перенесите состав в корзину.</p>'+btn('Открыть мастерскую','/constructor/?example=1',true)+'</div></div></section>'+
  '<section id="atelier-home" class="wrap"><h2>Конструктор браслета</h2><div id="atelier-body"></div></section>'+
  '<section class="feature"><div class="wrap split"><div><p class="eyebrow">МАГАЗИН-МУЗЕЙ</p><h2>Приходите знакомиться с камнями</h2><p>В Жуковском можно рассмотреть камни вживую, подобрать бусины и обсудить украшение на заказ.</p><div class="actions">'+btn('Адрес и часы работы','/o-nas/',true)+btn('Мастер-классы','/master-classes/')+'</div></div><img loading="lazy" src="'+esc(picture(sample('Изделия из камня')))+'" alt="Камень из каталога"></div></section>'+
  '<section class="wrap" aria-labelledby="journal-title"><div class="journal-heading"><h2 id="journal-title">Журнал о камнях</h2>'+
  '<div class="journal-controls"><button class="button" type="button" id="journal-prev" aria-label="Предыдущая статья" aria-controls="journal-track"><span aria-hidden="true">‹</span></button>'+
  '<button class="button" type="button" id="journal-next" aria-label="Следующая статья" aria-controls="journal-track"><span aria-hidden="true">›</span></button></div></div>'+
  '<div class="journal-carousel" id="journal-track" role="group" aria-label="Карточки статей" tabindex="0">'+articleTiles()+'</div>'+
  '<div class="journal-actions">'+btn('Все статьи магазина','/articles/')+'</div></section>';
  constructorPage(byId("atelier-body"));
  setupSelection();
  if(['#atelier-home','#minerals'].includes(location.hash)) byId(location.hash.slice(1))?.scrollIntoView();
  setupJournalCarousel();
  const scene = byId('home-bracelet');
  const visual = scene.closest('.hero-visual');
  const replay = byId('replay-bracelet');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!Element.prototype.animate) return;
  let autoplay, engine, run=0;
  const ready=import(new URL('gem-scene.mjs?v=52',document.querySelector('script[src*="store.js"]').src))
    .then(module=>module.mount(visual,scatterHeroStones))
    .then(controller=>engine=controller).catch(()=>null);
  function play() {
    autoplay?.disconnect();
    const id=++run;
    ready.then(controller=>{
      if(id!==run) return;
      if(controller && visual.classList.contains('has-3d')) controller.play();
      else animateHomeBracelet(scene,visual);
      visual.classList.add("running");
    });
  }
  replay.hidden = false;
  replay.addEventListener('click',play);
  motion.addEventListener('change',()=>{
    if (!motion.matches) return;
    autoplay?.disconnect();
    run++;engine?.stop();visual.classList.add("running");
    for (const animation of visual.getAnimations({subtree:true})) animation.cancel();
  });
  if (!motion.matches) {
    const threshold = Math.min(.58,.8*innerHeight/visual.offsetHeight);
    autoplay = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio>=threshold && !motion.matches) play();
    },{threshold});
    autoplay.observe(visual);
  }
}
function homeBracelet() {
  const count = 22;
  const beads = Array.from({length:count}, (_,index) => {
    const angle = index/count*2*Math.PI-Math.PI/2;
    const x = 50+36*Math.cos(angle);
    const y = 50+33*Math.sin(angle);
    return '<span class="hero-stone" data-texture="'+index+'" style="--x:'+x+'%;--y:'+y+'%"></span>';
  }).join('');
  return '<div class="hero-visual"><div class="hero-camera"><img class="hero-artwork" src="/gem2-site/hero-oak-mineral-ring.webp" width="1536" height="1024" alt="" fetchpriority="high">'+
    '<div class="hero-scene"><div id="home-bracelet" role="img" aria-label="Браслет из натуральных камней">'+beads+
    '</div></div></div><button id="replay-bracelet" class="button" type="button" hidden>Повторить сборку</button></div>';
}
function scatterHeroStones(stones, size, spatial=false) {
  const bodies = stones.map((stone,index) => {
    const direction = index*2.399963+Math.random()*.5;
    const speed = .005+Math.random()*.011;
    return {
      landingFrame:35+index*2+Math.floor(Math.random()*18),
      x:.5+(Math.random()-.5)*.22,
      y:.51+(Math.random()-.5)*.12,
      vx:Math.cos(direction)*speed,
      vy:Math.sin(direction)*speed,
      radius:stone.offsetWidth/(2*size)+.0025,
      angle:(Math.random()-.5)*240,
      bounce:0,
      track:[]
    };
  });
  const endFrame = 158;
  for (let step=0;step<=endFrame;step++) {
    const active = bodies.filter(body => body.landingFrame<=step);
    for (const body of active) {
      body.x += body.vx;
      body.y += body.vy;
      body.angle += (body.vx+body.vy)*370;
      body.vx *= .944;
      body.vy *= .944;
      body.bounce *= .79;
    }
    // Separate contacting circles, then transfer momentum along the contact normal.
    const passes = step===endFrame ? 26 : 5;
    for (let pass=0;pass<passes;pass++) {
      for (let i=0;i<active.length;i++) {
        const a = active[i];
        for (let j=i+1;j<active.length;j++) {
          const b = active[j];
          const dx = b.x-a.x;
          const dy = b.y-a.y;
          const distance = Math.hypot(dx,dy);
          const overlap = a.radius+b.radius-distance;
          if (overlap<=0) continue;
          const nx = distance ? dx/distance : 1;
          const ny = distance ? dy/distance : 0;
          a.x -= nx*overlap/2;
          a.y -= ny*overlap/2;
          b.x += nx*overlap/2;
          b.y += ny*overlap/2;
          const approach = (a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
          if (approach<=0) continue;
          const impulse = approach*.81;
          a.vx -= nx*impulse;
          a.vy -= ny*impulse;
          b.vx += nx*impulse;
          b.vy += ny*impulse;
          a.bounce = Math.max(a.bounce,Math.min(.028,approach*1.45));
          b.bounce = Math.max(b.bounce,Math.min(.028,approach*1.45));
        }
      }
      for (const body of active) {
        const min = body.radius+.035;
        const max = 1-min;
        if (body.x<min || body.x>max) body.vx *= -.5;
        if (body.y<min || body.y>max) body.vy *= -.5;
        body.x = Math.max(min,Math.min(max,body.x));
        body.y = Math.max(min,Math.min(max,body.y));
      }
    }
    for (const body of active) {
      if (step===body.landingFrame || step%2===0 || step===endFrame) {
        const elapsed = step-body.landingFrame;
        const landingBounce = elapsed<17 ? Math.sin(elapsed/17*Math.PI)**2*.043 : 0;
        const lift = step===endFrame ? 0 : Math.max(landingBounce,body.bounce);
        body.track.push({step,x:body.x,y:body.y-(spatial?0:lift),lift,angle:body.angle});
      }
    }
  }
  return bodies.map(body => body.track);
}
function animateHomeBracelet(scene,card) {
  for (const animation of card.getAnimations({subtree:true})) animation.cancel();
  const size = scene.clientWidth;
  const stones = [...scene.children];
  const tracks = scatterHeroStones(stones,size);
  const frameMs = 1000/41;
  const duration = 8000;
  const assemblyStart = 4000;
  const cameraEase = 'cubic-bezier(.42,0,.58,1)';
  card.querySelector('.hero-camera').animate([
    {transform:'translateZ(108px)',easing:cameraEase},
    {transform:'translateZ(2px)',offset:2000/duration},
    {transform:'translateZ(2px)',offset:5650/duration,easing:cameraEase},
    {transform:'translateZ(108px)'}
  ],{duration,fill:'backwards'});
  stones.forEach((stone,index) => {
    const track = tracks[index];
    const first = track[0];
    const last = track.at(-1);
    const impact = first.step*frameMs;
    const entryX = first.x+(Math.random()-.5)*.24;
    const move = assemblyStart+Math.random()*220;
    const arrive = move+1820+Math.random()*300;
    const left = stone.offsetLeft/size;
    const top = stone.offsetTop/size;
    const frame = (time,x,y,angle,easing='linear',opacity=1) => ({
      offset:time/duration,
      translate:'calc(-50% + '+(x-left)*size+'px) calc(-50% + '+(y-top)*size+'px)',
      rotate:angle+'deg',
      opacity,
      easing
    });
    const entry = -.15;
    stone.animate([
      frame(0,entryX,entry,first.angle-150,'linear',0),
      frame(impact-625,entryX,entry,first.angle-150,'cubic-bezier(.45,.05,.85,.6)',0),
      frame(impact-465,entryX,-.055,first.angle-112,'cubic-bezier(.52,.05,.9,.57)'),
      ...track.map(({step,x,y,angle})=>frame(step*frameMs,x,y,angle)),
      frame(move,last.x,last.y,last.angle,'cubic-bezier(.36,0,.69,.53)'),
      frame(move+(arrive-move)*.56,(last.x+left)*.5,(last.y+top)*.5-.03,last.angle*.34,'cubic-bezier(.29,.42,.59,1)'),
      {offset:arrive/duration,translate:'-50% -50%',rotate:'0deg',opacity:1},
      {offset:1,translate:'-50% -50%',rotate:'0deg',opacity:1}
    ],{duration,fill:'backwards'});
  });
}
function unique(values) {
  return [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ru',{numeric:true}));
}
const option = (label,value=label) => '<option value="'+esc(value)+'">'+esc(label)+'</option>';
function catalog() {
  const category = params.get('category') || '';
  const groups = unique(products.flatMap(p=>p.categories.map(parts=>parts[0])));
  const subset = category ? products.filter(p=>p.categories.some(parts=>parts[0]===category)) : products;
  const facets = [['stone','Камень'],['color','Цвет'],['shape','Форма'],['size','Размер']];
  page(category || 'Каталог', '<div class="catalog-layout"><nav class="category-list" aria-label="Разделы каталога">'+['',...groups].map(group=>'<a '+(category===group?'aria-current="page"':'')+' href="'+catalogUrl(group)+'">'+esc(group || 'Все товары')+'</a>').join('')+'</nav><div><div class="filters"><label class="wide">Поиск<input id="search" type="search" placeholder="Например, аметист 8 мм"></label><label>Подкатегория<select id="sub">'+option('Все','')+unique(subset.flatMap(p=>p.categories.filter(parts=>!category || parts[0]===category).map(parts=>parts[1]))).map(value=>option(value)).join('')+'</select></label><label>Порядок<select id="sort">'+option('Сначала в наличии','stock')+option('По возрастанию цены','asc')+option('По убыванию цены','desc')+option('По названию','name')+'</select></label>'+
  facets.map(([key,label])=>'<label>'+label+'<select id="'+key+'">'+option('Все','')+unique(subset.map(p=>p[key])).map(value=>option(value)).join('')+'</select></label>').join('')+
  '<label class="check"><input id="available" type="checkbox"> В наличии</label><button id="reset" class="button" type="button">Сбросить фильтры</button></div><p id="results" class="muted" aria-live="polite"></p><div id="grid" class="grid"></div><div id="pager" class="pager"></div></div></div>');
  if(params.get('stone')) byId('stone').value=params.get('stone');
  byId('available').checked=params.get('available')==='1';
  byId('search').value = params.get('q') || '';
  let offset = 0;
  const perPage = 24;
  const sorters = {stock:(a,b)=>Number(b.stock>0)-Number(a.stock>0)||Number(b.photos.some(k=>photoCache[k]))-Number(a.photos.some(k=>photoCache[k])),asc:(a,b)=>a.price-b.price,desc:(a,b)=>b.price-a.price,name:(a,b)=>a.name.localeCompare(b.name,'ru')};
  function render() {
    const query = normalize(byId('search').value).trim().split(/\s+/).filter(Boolean);
    const sub = byId('sub').value;
    const items = subset.filter(product => {
      const match = normalize([product.name,product.stone,product.color,product.shape,product.size,...product.categories.flat()].join(' '));
      return query.every(word=>match.includes(word)) && (!sub || product.categories.some(parts=>(!category || parts[0]===category) && parts[1]===sub)) && facets.every(([key])=>!byId(key).value || product[key]===byId(key).value) && (!byId('available').checked || product.stock>0);
    }).sort(sorters[byId('sort').value]);
    byId('results').textContent = items.length ? 'Найдено: '+number.format(items.length)+' · показаны '+(offset+1)+'–'+Math.min(offset+perPage,items.length) : 'Ничего не найдено. Измените запрос или сбросьте фильтры.';
    byId('grid').innerHTML = items.slice(offset,offset+perPage).map(card).join('');
    byId('pager').innerHTML = items.length>perPage ? '<button class="button" id="prev" '+(!offset?'disabled':'')+'>Назад</button><span>Страница '+(Math.floor(offset/perPage)+1)+' из '+Math.ceil(items.length/perPage)+'</span><button class="button" id="next" '+(offset+perPage>=items.length?'disabled':'')+'>Дальше</button>' : '';
  }
  function resetPage() {offset=0; render();}
  document.querySelector('.filters').addEventListener('input',resetPage);
  byId('reset').onclick = () => {document.querySelectorAll('.filters input').forEach(input=>{input.value='';input.checked=false;});document.querySelectorAll('.filters select').forEach(select=>select.selectedIndex=0);resetPage();};
  byId('pager').onclick = event => {
    if (!['next','prev'].includes(event.target.id)) return;
    offset += event.target.id==='next' ? perPage : -perPage;
    render();
    byId('results').scrollIntoView({block:'start'});
  };
  render();
}
function productPage() {
  const product = inventory.get(params.get('id')) || products.find(p=>p.original && p.original.replace(/\/$/,'')===path);
  if (!product) return page('Товар не найден',btn('Смотреть каталог','/catalog/',true));
  const recent = readList('recent').filter(id=>id!==product.id);
  write('recent',[product.id,...recent].slice(0,24));
  const quantity = Math.max(0,Math.floor(product.stock)-(bag.get(product.id)||0));
  const properties = [['Камень',product.stone],['Цвет',product.color],['Форма',product.shape],['Размер',product.size],['Код товара',product.id]];
  page(product.name,'<div class="split detail"><div class="gallery"><img id="photo" class="gallery-main" src="'+esc(picture(product))+'" alt="'+esc(product.name)+'"><div class="thumbs">'+product.photos.map((path,index)=>photoCache[path]?'<button type="button" data-index="'+index+'" aria-label="Фото '+(index+1)+'"><img loading="lazy" src="'+esc(picture(product,index))+'" alt=""></button>':'').join('')+'</div></div><div><p class="eyebrow">'+esc(product.categories[0]?.join(' · '))+'</p><h2>'+price(product)+(isBead(product)?' <small>/ шт.</small>':'')+'</h2><p class="status">'+availability(product.stock)+'</p><p>'+esc(product.description)+'</p><dl class="specs">'+properties.filter(([,value])=>value).map(([label,value])=>'<dt>'+label+'</dt><dd>'+esc(value)+'</dd>').join('')+'</dl><div class="actions">'+(quantity?'<form id="add-form" class="quantity"><label for="quantity">Кол-во</label><input id="quantity" type="number" min="1" max="'+quantity+'" value="1" required><button class="button primary">В корзину</button></form>':'')+(wholeBead(product)&&beadSize(product)&&product.stock>0?btn('В конструктор','/constructor/?bead='+encodeURIComponent(product.id)):'')+'</div><p id="product-status" role="status" class="status"></p><div class="actions">'+btn('К разделу',catalogUrl(product.categories[0]?.[0]))+(product.original?btn('На действующем сайте',root+product.original):'')+'</div></div></div>');
  document.querySelector('.thumbs').onclick = event => {
    const button = event.target.closest('button');
    if (button) byId('photo').src = picture(product,Number(button.dataset.index));
  };
  const form = byId('add-form');
  if (form) form.onsubmit = event => {
    event.preventDefault();
    changeBag(product.id,(bag.get(product.id)||0)+Number(byId('quantity').value));
    const remaining = Math.floor(product.stock)-(bag.get(product.id)||0);
    byId('product-status').textContent='Добавлено в корзину. Сейчас в корзине: '+bag.get(product.id)+'.';
    if (!remaining) form.hidden=true;
    else {byId('quantity').max=remaining;byId('quantity').value=1;}
  };
}
function cart() {
  if (!bag.size) return page('Корзина','<p>Корзина пока пуста.</p>'+btn('Смотреть каталог','/catalog/',true));
  const total = [...bag].reduce((sum,[id,qty])=>sum+inventory.get(id).price*qty,0);
  page('Корзина','<div id="cart-list">'+[...bag].map(([id,qty])=>{
    const p = inventory.get(id);
    return '<div class="cart-row">'+(wholeBead(p)?materialSwatch(p):'<img src="'+esc(picture(p))+'" alt="">')+'<div><a href="'+productUrl(p)+'"><strong>'+esc(p.name)+'</strong></a><p class="muted">'+price(p)+(wholeBead(p)?' / бусина':'')+'</p></div><div class="quantity" data-id="'+esc(id)+'"><button class="button" aria-label="Уменьшить количество" data-step="-1">−</button><span>'+qty+'</span><button class="button" aria-label="Увеличить количество" data-step="1" '+(qty>=Math.floor(p.stock)?'disabled':'')+'>+</button></div><strong class="row-total">'+money.format(p.price*qty)+'</strong></div>';
  }).join('')+'</div><div class="cart-summary"><h2>Итого '+money.format(total)+'</h2><div class="actions">'+btn('Перейти к оформлению','/checkout/',true)+btn('Продолжить покупки','/catalog/')+'</div></div>');
  byId('cart-list').onclick = event => {
    const button = event.target.closest('button[data-step]');
    if (!button) return;
    const id = button.parentElement.dataset.id;
    changeBag(id,(bag.get(id)||0)+Number(button.dataset.step));
    cart();
    const next = [...document.querySelectorAll('[data-id]')].find(row=>row.dataset.id===id);
    (next?.querySelector('[data-step="'+button.dataset.step+'"]:not(:disabled)') || document.querySelector('.cart-summary .button, main .button'))?.focus();
  };
}
function checkout() {
  if (!bag.size) return page('Оформление','<p>Сначала добавьте товары в корзину.</p>'+btn('Смотреть каталог','/catalog/',true));
  const submittedItems=[...bag].map(([id,quantity])=>({id,quantity}));
  page('Оформление','<p class="notice">Демонстрационное оформление. Данные не отправляются, оплата не списывается.</p><div class="split detail"><form class="form" id="checkout"><label>Имя<input name="name" autocomplete="given-name" required></label><label>Телефон<input type="tel" name="phone" autocomplete="tel" required></label><label>Получение<select name="delivery" id="method"><option value="pickup">Самовывоз · Жуковский, Гастелло, 1</option><option value="ship">Доставка</option></select></label><label id="address-label" hidden>Город и адрес<input id="address" name="address" autocomplete="street-address" disabled></label><button class="button primary">Проверить заказ</button><p role="status" id="checkout-result"></p></form><div><h2>Ваш заказ</h2>'+[...bag].map(([id,qty])=>'<p>'+esc(inventory.get(id).name)+' × '+qty+'</p>').join('')+'<strong>Товары: '+money.format([...bag].reduce((sum,[id,qty])=>sum+inventory.get(id).price*qty,0))+'</strong></div></div>');
  const method=byId('method');
  const address=byId('address');
  function syncAddress() {
    const ship=method.value==='ship';
    byId('address-label').hidden=!ship;
    address.disabled=!ship;
    address.required=ship;
  }
  method.onchange=syncAddress;
  syncAddress();
  const localCrm=false;
  let requestId;
  byId('checkout').onsubmit = async event => {
    event.preventDefault();
    const form=event.target;
    const result=byId('checkout-result');
    if(!localCrm) {
      result.textContent='Данные заполнены. Тестовый сценарий завершён, заказ в магазин не отправлен.';
      return;
    }
    const button=form.querySelector('button');
    button.disabled=true;
    try {
      const capability=await fetch('/api/crm/capabilities');
      if(!capability.ok || !(await capability.json()).checkout) {
        result.textContent='Тестовый сценарий завершён. Локальная CRM сейчас недоступна.';
        button.disabled=false;
        return;
      }
      requestId ||= crypto.randomUUID();
      const fields=Object.fromEntries(new FormData(form));
      const response=await fetch('/api/crm/orders',{
        method:'POST',headers:{'Content-Type':'application/json','X-Gem-CRM':'1'},
        body:JSON.stringify({...fields,request_id:requestId,items:submittedItems})
      });
      const saved=await response.json();
      if(!response.ok) throw new Error(saved.error);
      bag=readBag();
      for(const {id,quantity} of submittedItems) {
        const remaining=(bag.get(id)||0)-quantity;
        if(remaining>0) bag.set(id,remaining);
        else bag.delete(id);
      }
      write('bag',[...bag]);
      updateCount();
      result.innerHTML='Тестовый заказ №'+Number(saved.id)+' сохранён в локальной CRM. '+btn('Открыть CRM','/crm/');
      for(const field of form.querySelectorAll('input,select')) field.disabled=true;
      return;
    } catch(error) {
      result.textContent=error.message || 'Не удалось сохранить заказ.';
    }
    button.disabled=false;
  };
}
const articleEntries = [
  ['agat','Агат','Как природные слои создают рисунок, по которому легко узнать агат.','/product-2.webp'],
  ['zhemchug-mayorka','Жемчуг Майорка','Из чего делают жемчуг Майорка и за что его ценят в украшениях.','/product-1.webp'],
  ['cherepakhovyy-agat-turitella','Черепаховый агат Турителла','О камне, в рисунке которого сохранились следы древних раковин.','/product-5.webp']
];
function articleTiles() {
  return articleEntries.map(([slug,title,summary,image])=>'<article class="article-tile"><a href="/gem2-site/articles/'+slug+'/"><img src="'+esc(content.articles?.[slug]?.photo ? photoUrl(content.articles[slug].photo) : image)+'" alt="" loading="lazy"><h3>'+title+'</h3></a><p>'+summary+'</p><a href="/gem2-site/articles/'+slug+'/">Читать</a></article>').join('');
}
function minerals() {
  const names = new Map();
  const clean = s=>s.trim().replace(/\s*-\s*\d+.*$/,'').replace(/^Дикий Янтарь$|^Янтарь \(пресс\)$/i,'Янтарь').replace(/^Празеолит$/i,'Празиолит');
  const extra='Берилл Корунд Амазонит Бирюза Родохрозит Хризоколла Чароит Изумруд Празиолит Гагат Серафинит Фосфосидерит Алмаз Сапфир Хиастолит Морион Сугилит Ауралит Индиголит Лепидолит Целестин Ангелит Астрофиллит Гелиодор Серпентинит Кахолонг Везувиан Халцедон Хризоберилл Сколецит Арагонит Ставролит Эвдиалит'.split(' ');
  for(const value of [...extra,'Бычий глаз','Горный хрусталь',...products.map(p=>p.stone)]) {
    const s=clean(value);
    if(s) names.set(normalize(s),s[0].toUpperCase()+s.slice(1));
  }
  const keys=[...names.keys()].sort((a,b)=>b.length-a.length);
  for(const p of products) {
    const title=' '+normalize(p.name).replace(/[^а-яa-z0-9]+/g,' ').replace(/корунды/g,'корунд').replace(/бериллы/g,'берилл').replace(/тигровое око/g,'тигровый глаз')+' ';
    const key=p.stone ? normalize(clean(p.stone)) : keys.find(k=>title.includes(' '+k+' '));
    p.stone=names.get(key)||'';
  }
}
function setupSelection(){
  const select=byId('mineral'), stock=byId('stock-only'), track=byId('goods-track');
  const list=unique(products.map(p=>p.stone));
  select.innerHTML=option('Все камни','')+list.map(s=>option(s+' · '+products.filter(p=>p.stone===s&&p.stock>0).length+' в наличии',s)).join('');
  const refresh=setupJournalCarousel('goods');
  function render(){
    const matches=products.filter(p=>!select.value||p.stone===select.value);
    const available=matches.filter(p=>p.stock>0);
    const items=(stock.checked?available:matches).sort((a,b)=>Number(b.stock>0)-Number(a.stock>0)||Number(b.photos.some(x=>photoCache[x]))-Number(a.photos.some(x=>photoCache[x])));
    byId('goods-count').textContent='В наличии '+available.length+' из '+matches.length;
    track.innerHTML=items.slice(0,16).map(card).join('')||'<p>Нет в наличии. Снимите фильтр, чтобы посмотреть все товары.</p>';
    track.scrollTo({left:0,behavior:'instant'});
    byId('all-goods').href=catalogUrl()+'?stone='+encodeURIComponent(select.value)+'&available='+Number(stock.checked);
    byId('all-goods').textContent='В каталог · '+items.length;
    refresh();
  }
  select.onchange=stock.onchange=render;
  render();
}
function setupJournalCarousel(prefix='journal') {
  const track=byId(prefix+'-track');
  const previous=byId(prefix+'-prev');
  const next=byId(prefix+'-next');
  function update() {
    previous.setAttribute('aria-disabled',String(track.scrollLeft<=1));
    next.setAttribute('aria-disabled',String(track.scrollLeft+track.clientWidth>=track.scrollWidth-1));
  }
  function step(direction) {
    const button=direction<0 ? previous : next;
    if(button.getAttribute('aria-disabled')==='true') return;
    const gap=parseFloat(getComputedStyle(track).columnGap);
    const width=track.firstElementChild.getBoundingClientRect().width;
    track.scrollBy({left:direction*(width+gap)});
  }
  previous.addEventListener('click',()=>step(-1));
  next.addEventListener('click',()=>step(1));
  track.addEventListener('keydown',event=>{
    if(event.target!==track || !['ArrowLeft','ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    step(event.key==='ArrowLeft'?-1:1);
  });
  track.addEventListener('scroll',update,{passive:true});
  new ResizeObserver(update).observe(track);
  update();
  return update;
}
const editorial = {
  '/o-nas':['Магазин-музей','<div class="split"><div><p>Магазин-музей 101 GEM находится в Жуковском. Здесь можно рассмотреть камни, выбрать бусины поштучно и обсудить украшение на заказ.</p><h2>Как нас найти</h2><p>Жуковский, ул. Гастелло, 1<br>Пн–пт 10:00–18:00 · сб–вс по звонку</p><p><a href="tel:+79253933700">+7 (925) 393-37-00</a><br><a href="tel:+74993933700">+7 (499) 393-37-00</a></p><div class="actions">'+btn('Посмотреть на карте','https://yandex.ru/maps/?text='+encodeURIComponent('Жуковский, улица Гастелло, 1'),true)+btn('Мастер-классы','/master-classes/')+'</div></div><img src="/gem2-site/product-5.webp" alt="Друза аметиста"></div>'],
  '/master-classes':['Мастер-классы','<div class="split"><div><p>В мастерской 101 GEM проводят занятия по созданию украшений. Уточнить формат, свободные даты и условия участия можно по телефону.</p><div class="actions">'+btn('Уточнить расписание','tel:+79253933700',true)+btn('Попробовать конструктор','/constructor/')+'</div></div><img src="/gem2-site/hero.webp" alt="Браслет из камней"></div>'],

  '/otzyvy':['Отзывы покупателей','<div class="prose"><p>Отзывы о магазине, украшениях и камнях собраны на действующем сайте 101 GEM.</p>'+btn('Открыть опубликованные отзывы',root+'/otzyvy/',true)+'</div>'],
  '/login':['Личный кабинет','<div class="prose"><p>Вход в существующий аккаунт и история заказов доступны на действующем сайте магазина.</p>'+btn('Войти на 101-gem.ru',root+'/login/',true)+'</div>'],
  '/novinki':['Новинки','<div class="prose"><p>Последние поступления публикуются в разделе новинок магазина. В выгрузке каталога даты поступления отсутствуют.</p><div class="actions">'+btn('Открыть новинки',root+'/novinki/',true)+btn('Выбрать камень','#minerals')+'</div></div>'],

};
const stones = ['Аметист','Лунный камень','Цитрин','Горный хрусталь','Агат','Авантюрин','Лазурит','Гранат','Розовый кварц'];
const missing = [3,1,0,4,2,5,6,7,8];
const sum = list => list.reduce((total,x)=>total+x,0);
const asDigits = value => String(value).split('').map(Number);
function parseBirthDate(value, today = new Date()) {
  const input = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(input);
  const local = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(input) || /^(\d{2})(\d{2})(\d{4})$/.exec(input);
  if (!iso && !local) return null;
  const [year, month, day] = (iso ? iso.slice(1) : [local[3], local[2], local[1]]).map(Number);
  const date = new Date(year, month - 1, day);
  if (year < 1900 || date > today || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return [year, month, day];
}
function matchDate([year,month,day]) {
  const digits = asDigits(String(day).padStart(2,'0')+String(month).padStart(2,'0')+year);
  const first = sum(digits);
  const third = Math.abs(first - 2*digits[0]);
  const matches = [...digits,first,sum(asDigits(first)),third,sum(asDigits(third))].filter(n=>n>=1&&n<=9).map(n=>n-1);
  missing.forEach((stone,index)=>{if(!digits.includes(index+1)) matches.push(stone);});
  return [...new Set(matches)].slice(0,5).map(index=>stones[index]);
}
const roundDiameters = [6,8,10,12,14];
function beadSize(product) {
  if(isBead(product)){
    if(!/(?:^|\s)(?:шар|круглая)(?:\s|$)/iu.test(product.name)) return null;
    const exact = value => String(value).trim().match(/(?:^|(?<![\d\s.,*×±+–—-])(?<!\d[хx])\s+)(\d+)\s*мм/iu);
    const diameter = Number(exact(product.name)?.[1]);
    if(!roundDiameters.includes(diameter)) return null;
    if(product.size && Number(exact(product.size.trim())?.[1])!==diameter) return null;
    return diameter;
  }
  const measure = value => String(value).match(/(\d+(?:[.,]\d+)?)\s*(?:[-–—]\s*(\d+(?:[.,]\d+)?))?\s*мм/i);
  const match = measure(product.size) || measure(product.name);
  if (!match) return null;
  const values = match.slice(1).filter(Boolean).map(value=>Number(value.replace(',','.')));
  const result = sum(values)/values.length;
  return result >= 2 && result <= 60 ? result : null;
}
function wholeBead(product) {
  return isBead(product) && !/(?:браслет|подвеска|колье|серьги|ч[её]тки|набор|комплект|\bлот|нить|[½¼¾]|\d+\s*шт\b|\d+\s*шт\.)/iu.test(product.name);
}
const mineralTones = [
  [/аметист/, '#a980cd', '#462260'],
  [/лунн|адуляр|селенит/, '#ebe8f1', '#898198'],
  [/цитрин|янтар/, '#e6b959', '#9c561e'],
  [/горн.{0,4}хрустал|кварц прозрач|прозрачн.{0,4}кварц/, '#eef3f8', '#a8a6bc'],
  [/розов.{0,4}кварц|кварц розов/, '#e5aac5', '#985773'],
  [/авантюрин|нефрит|малахит/, '#77ad8a', '#245e48'],
  [/лазурит|содалит/, '#607cc5', '#273765'],
  [/гранат|рубин/, '#a95270', '#541934'],
  [/амазонит|бирюз/, '#81c5ba', '#347770'],
  [/агат|яшм/, '#c99f90', '#71485c']
];
const colorTones = [
  [/черн|сер|графит/, '#8c7c97', '#3c2a48'],
  [/розов/, '#e8a7c7', '#91476c'],
  [/фиолет|сирен/, '#b082cb', '#55326e'],
  [/зелен/, '#80af8a', '#325e46'],
  [/син|голуб/, '#88b1d8', '#37577d'],
  [/желт|золот|оранж/, '#e7bf74', '#a46436'],
  [/красн|бордо/, '#c67d8c', '#74283e'],
  [/бел|прозрач/, '#f0eaf4', '#a9a0b7']
];
function beadAppearance(product) {
  const matchTone = (tones, value) => tones.find(([pattern])=>pattern.test(normalize(value)));
  const [,light,dark] = matchTone(colorTones,product.color) ||
    matchTone(mineralTones,product.stone || product.name) || [null,'#b49abd','#6a4f77'];
  const shape=normalize(product.shape+' '+product.name);
  const type=/куб/.test(shape)?'cube':/овал|бочонок|рондел/.test(shape)?'oval':'round';
  return {light,dark,type};
}
let calibrated={};
const beadPhotoCrops = {
  '2870':['86.25% 25.66%','500% 603.33%'],
  '2935':['62.5% 24.71%','500% 666.67%'],
  '1355':['40.83% 44.29%','1300.00% 1733.33%',0],
  '2823':['53.75% 42.73%','900.00% 1200.00%'],
  '2941':['78.85% 46.30%','750.00% 1000.00%'],
  '3446':['93.43% 63.52%','1237.21% 1625.00%',0],
  '3491':['50.18% 11.84%','616.89% 812.50%',1]
};
function beadPhotoStyle(product) {
  const sample=calibrated[product.id];
  const crop=product.cover?null:(beadPhotoCrops[product.id] || (sample &&
    [sample[0]+'% '+sample[1]+'%', sample[2]+'% '+sample[3]+'%']));
  const croppedSource=crop && (crop[2] ? product.photos[crop[2]] : product.photos.find(path=>photoCache[path]));
  const hasCrop=Boolean(photoCache[croppedSource]);
  const source=hasCrop ? croppedSource : product.photos.find(path=>photoCache[path]);
  if(!source) return '';
  const path=photoUrl(source);
  const [position,size]=hasCrop ? crop : ['50% 50%','850% auto'];
  return ';--catalog-bead-photo:url(&quot;'+esc(path)+'&quot;);--catalog-bead-position:'+position+';--catalog-bead-size:'+size;
}
const beadMaterials = [
  /аметист/, /агат.*голуб|голуб.*агат/, /хрустал|кварц.*прозрач|прозрач.*кварц/, /кварц.*розов|розов.*кварц/,
  /лунн|селенит|адуляр/, /сердолик|карнеол|яшм.*красн/, /лазурит|содалит/, /малахит/,
  /тигров|бычий глаз|соколиный глаз/, /гранат|рубин/, /амазонит|бирюз|хризоколл/, /лабрадор|обсидиан|гематит/,
  /цитрин|янтарь|гелиодор/, /родонит|родохрозит|опал.*розов/, /нефрит|жадеит|авантюрин|хризопраз/, /флюорит|аквамарин/];
const beadColorSamples = [
  [/фиолет|сирен/,0], [/голуб/,1], [/прозрач/,2], [/розов/,3],
  [/бел|молочн/,4], [/оранж|красн/,5], [/син/,6], [/бордо/,9],
  [/бирюз/,10], [/черн|серый|серебр/,11], [/желт|золот/,12], [/зелен/,14]
];
const beadTextureCenters = [
  [156,168],[469,169],[782,168],[1094,169],
  [152,475],[468,475],[781,474],[1092,475],
  [154,785],[469,785],[779,786],[1095,788],
  [156,1091],[469,1091],[779,1091],[1093,1092]
];
function beadTextureStyle(product) {
  if(product.id==='4918' && !product.photos.some(k=>photoCache[k])) return ';--pearl:1;--bead-light:#e2cbea;--bead-dark:#796182;--catalog-bead-photo:radial-gradient(ellipse at 37% 32%,#fffbfa,#d9c7e3 35%,#796182 76%,#e9ddd9);--catalog-bead-size:100% 100%;--catalog-bead-position:center';
  const reference={'4295':'1519','5159':'3126'}[product.id];
  const actual=beadPhotoStyle(product) || (reference && inventory.has(reference) && beadPhotoStyle(inventory.get(reference)));
  if(actual) return actual;
  const mineral=normalize(product.stone+' '+product.name);
  const found=beadMaterials.findIndex(pattern=>pattern.test(mineral));
  const sample=found>=0 ? found : (beadColorSamples.find(([pattern])=>pattern.test(normalize(product.color)))?.[1] ?? 11);
  const centers=beadTextureCenters[sample];
  const position=zoom=>centers.map(pixel=>((pixel/1254*zoom-.5)/(zoom-1)*100).toFixed(2)+'%').join(' ');
  return ';--bead-texture-round:'+position(5.3)+';--bead-texture-shaped:'+position(7.2);
}
function materialSwatch(product, useNaturalTexture=false) {
  const {light,dark,type}=beadAppearance(product);
  const texture=useNaturalTexture ? beadTextureStyle(product) : beadPhotoStyle(product);
  return '<span class="material-swatch" aria-hidden="true"><span data-gem="'+esc(product.id)+'" class="bead bead-'+type+
    (useNaturalTexture?' bead-natural':'')+'" style="--bead-light:'+light+';--bead-dark:'+dark+texture+'"></span></span>';
}
// Project the catalog sample onto the front hemisphere. Keep the studio
// lighting in screen space while the grain rotates independently.
const stoneSamples=new Map(), beadRenders=new Map();
function remember(cache,key,value,limit){
  if(cache.size>=limit) cache.delete(cache.keys().next().value);
  cache.set(key,value);
  return value;
}
const mineralLibrary=new Image();
mineralLibrary.src=new URL('bracelet-mineral-textures.webp',document.querySelector('script[src*="store.js"]').src);
async function mineralDetail(p){
  const index=beadMaterials.findIndex(re=>re.test(normalize(p.name)));
  if(index<0)return null;
  await mineralLibrary.decode();
  const [x,y]=beadTextureCenters[index];
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=112;
  const ctx=canvas.getContext('2d');
  ctx.drawImage(mineralLibrary,x-100,y-100,200,200,0,0,112,112);
  return ctx.getImageData(0,0,112,112).data;
}
function sampleStone(product){
  if(stoneSamples.has(product.id))return stoneSamples.get(product.id);
  const task=(async()=>{
    const reference={'4295':'1519','5159':'3126'}[product.id];
    const p=product.photos.some(k=>photoCache[k])?product:inventory.get(reference);
    if(!p)return null;
    const crop=beadPhotoCrops[p.id];
    const name=(!p.cover && crop?.[2] && photoCache[p.photos[crop[2]]])?p.photos[crop[2]]:p.photos.find(k=>photoCache[k]);
    if(!name)return null;
    const image=new Image();
    image.src=photoUrl(name);
    await image.decode();
    const [x,y,sx,sy]=p.cover?[50,50,400,400]:crop?
      (crop[0]+' '+crop[1]).split(' ').map(parseFloat):calibrated[p.id]||[50,50,500,500];
    const canvas=document.createElement('canvas');
    canvas.width=canvas.height=112;
    const ctx=canvas.getContext('2d');
    const w=image.width*100/sx,h=image.height*100/sy;
    ctx.drawImage(image,(image.width-w)*x/100,(image.height-h)*y/100,w,h,0,0,112,112);
    const pixels=ctx.getImageData(0,0,112,112).data;
    // Suppress small white reflections baked into the original product shot.
    const original=pixels.slice();
    for(let y=5;y<107;y++)for(let x=5;x<107;x++){
      const j=4*(y*112+x);
      if(Math.min(original[j],original[j+1],original[j+2])<196)continue;
      for(let c=0;c<3;c++){
        const a=j+c;
        const local=(original[a-20]+original[a+20]+original[a-2240]+original[a+2240])/4;
        pixels[a]=Math.min(original[a],local+18);
      }
    }
    return pixels;
  })().catch(()=>null);
  return remember(stoneSamples,product.id,Promise.all([task,mineralDetail(product).catch(()=>null)]).then(([photo,detail])=>{
    if(!photo||!detail)return photo||detail;
    // Transfer grain as luminance only, preserving the product's own colour.
    let mean=0;
    for(let i=0;i<detail.length;i+=4)mean+=(detail[i]+2*detail[i+1]+detail[i+2])/detail.length;
    for(let i=0;i<detail.length;i+=4){
      const grain=((detail[i]+2*detail[i+1]+detail[i+2])*.25-mean)*.36;
      for(let c=0;c<3;c++)photo[i+c]+=grain;
    }
    return photo;
  }),48);
}
function sphere(product,pixels,variant){
  const name=normalize(product.name);
  const pearl=/жемчуг|перламутр/.test(name);
  const translucent=/кварц|флюорит|аметист|аквамарин|хрусталь|опал|цитрин|янтарь|турмалин|гранат/.test(name);
  const silk=/тигров|соколиный|бычий глаз/.test(name);
  const matte=/матов|лава |неполирован/.test(name);
  const tilt=variant*2.39996,cos=Math.cos(tilt),sin=Math.sin(tilt);
  const canvas=document.createElement('canvas'),size=128;
  canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),out=ctx.createImageData(size,size);
  const scale=46-variant%4*3;
  for(let i=0;i<size*size;i++){
    const x=(i%size+.5)/64-1,y=(Math.floor(i/size)+.5)/64-1;
    const z=Math.sqrt(Math.max(0,1-x*x-y*y));
    const bend=scale*(1-.24*z);
    const u=Math.round(55+8*sin+bend*(x*cos-y*sin));
    const v=Math.round(55+8*cos+bend*(y*cos+x*sin));
    const j=4*(v*112+u);
    const diffuse=Math.max(0,.77*z-.48*y-.42*x);
    const rim=(1-z)**3;
    const band=silk ? .21*Math.exp(-26*(x*sin+y*cos+.13)**2):0;
    const fill=translucent ? .29*Math.exp(-6*((x-.33)**2+(y-.51)**2)):0;
    const light=.44+.55*diffuse+.19*z+fill+band;
    const highlight=(x+.28)**2+(y+.36)**2;
    const windowLight=Math.exp(-((x+.29+y*.17)**4*18000+(y+.37)**4*2600));
    const edgeLight=Math.exp(-100*(z-.48)**2)*Math.max(0,-x-y);
    const gloss=matte ? .08 : pearl ? .46 : .82;
    const specular=gloss*(.74*windowLight+.48*Math.exp(-85*highlight)+.22*Math.exp(-14*highlight)+.19*edgeLight
      +.24*Math.exp(-75*((x-.42)**2+(y+.53)**2)));
    const reflection=.21*rim+.10*Math.exp(-65*(z-.33)**2)*Math.max(0,y);
    for(let c=0;c<3;c++){
      const raw=pixels?pixels[j+c]:[194,162,209][c];
      const base=raw>215?215+(raw-215)*.45:raw;
      const shaded=base*light+reflection*(235-c*12);
      out.data[4*i+c]=shaded+(255-shaded)*specular;
    }
    out.data[4*i+3]=255;
  }
  ctx.putImageData(out,0,0);
  return canvas.toDataURL();
}
async function lightBeads(root){
  if(!root)return;
  for(const node of root.querySelectorAll('[data-gem]')){
    const p=inventory.get(node.dataset.gem);
    if(!p)continue;
    const variant=Number(node.dataset.variant||0);
    const key=p.id+'-'+variant;
    let src=beadRenders.get(key);
    if(!src){
      const pixels=await sampleStone(p);
      if(!root.isConnected)return;
      if(!node.isConnected || (!pixels&&p.id!=='4918'))continue;
      src=remember(beadRenders,key,sphere(p,pixels,variant),128);
    }
    node.style.background='center / cover no-repeat url("'+src+'")';
    node.classList.add('lit-stone');
  }
}

// Proportions from the component sizes and photographs in the store catalog.
const clasps={
  '2603':{pieces:['bail'],tone:'bronze',note:'Замок предназначен для подвесок. Уточните у мастера, подходит ли он для браслета.'},
  '2607':{pieces:['hook','heart','hook'],center:18},
  '2608':{pieces:['hook','heart','hook'],center:17,tone:'black'},
  '2609':{previewScale:0.36,pieces:['hook','oval','hook'],center:30},
  '2613':{pieces:['chain'],rows:2},
  '2615':{pieces:['chain'],rows:3},
  '2625':{pieces:['ring','hook'],center:14,tone:'steel'},
  '2626':{pieces:['hook','ring','hook'],center:17}
};
function claspParts(fitting,length){
  if(!fitting)return [];
  const model=clasps[fitting.id]||{pieces:['hook']};
  const angles=model.pieces.length;
  if(model.rows){
    const links=Math.max(1,Math.round(length/4));
    return Array.from({length:links},(_,i)=>({kind:i===0?'start':i===links-1?'end':'link',length:length/links,rows:model.rows}));
  }
  return model.pieces.map(kind=>({kind,length:angles===1?length:kind==='hook'?(length-model.center)/(angles-1):model.center}));
}
function metalPart({kind,rows}){
  const eye='<circle cx="9" cy="0" r="7"/>';
  const hook='<path d="M17 0Q19 -12 31 -13L64 -28C89 -35 105 -5 90 14Q76 34 55 24L31 13Q20 12 17 0Z M41 -17L78 -25 M44 -16l-6 -14" />'+eye;
  switch(kind){
    case 'ring':return '<circle cx="50" cy="0" r="43"/>';
    case 'oval':return '<ellipse cx="50" cy="0" rx="46" ry="25"/>';
    case 'heart':return '<path d="M50 35C38 23 5 4 6 -16C7 -41 35 -45 50 -25C65 -45 93 -41 94 -16C95 4 62 23 50 35Z"/>';
    case 'bail':return eye+'<path d="M17 0L35 -10L87 -19Q104 -9 87 0L35 7L81 18L96 11M30 -5L34 12"/>';
    case 'link':return '<ellipse cx="50" cy="0" rx="54" ry="25"/>';
    case 'start':case 'end':{
      const half=(rows-1)*35;
      return '<path d="M50 '+(-half)+'V'+half+'M0 0H100"/>'+Array.from({length:rows},(_,i)=>'<circle cx="50" cy="'+(i*70-half)+'" r="17"/>').join('');
    }
    default:return hook;
  }
}
function claspSVG(fitting,parts,radius,scale,gap){
  const colors={
    bronze:['#472912','#bc8545','#ffedaf','#986028'],
    black:['#08080a','#484450','#bebbc5','#272332'],
    steel:['#403e3b','#adaea8','#fffde9','#797e81'],
    silver:['#393a43','#c5cbd5','#fff','#77808c']
  }[clasps[fitting.id]?.tone||'silver'];
  const distance=radius*scale;
  let angle=-gap/2;
  const markup=parts.map((part,i)=>{
    const turn=2*Math.asin(part.length/(2*radius));
    const mid=angle+turn/2;
    angle+=turn;
    const x=50+distance*Math.sin(mid)*Math.cos(turn/2);
    const y=50-distance*Math.cos(mid)*Math.cos(turn/2);
    const size=part.length*scale/100;
    const stroke=part.rows?18:part.kind==='oval'?7:part.kind==='ring'?13:10;
    const shape=metalPart(part);
    const mirrored=part.kind==='hook'&&i===0&&parts.length>1;
    return '<g transform="translate('+x+' '+y+') rotate('+mid*180/Math.PI+') scale('+size+' '+size+') translate(-50 0)'+(mirrored?' translate(100 0) scale(-1 1)':'')+'">'+
      [colors[0],colors[1],colors[3],colors[2],'#fffaf0'].map((c,j)=>'<g stroke="'+c+'" stroke-width="'+stroke*[1.28,1,.52,.32,.12][j]+'" transform="translate(0 '+stroke*[0,-.04,.18,-.21,-.32][j]+')">'+shape+'</g>').join('')+'</g>';
  }).join('');
  return '<svg viewBox="0 0 100 100" class="clasp-art" fill="none" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><title>'+esc(fitting.name)+'</title>'+markup+'</svg>';
}
// Fit bead centres and the individual clasp chords on one circle.
function ringLayout(items,fitting,length){
  if(items.length<2)return null;
  const radii=items.map(p=>p.diameter/2);
  // Compact only the illustration, including the gap between end beads.
  const previewScale=clasps[fitting?.id]?.previewScale ?? 0.522;
  const parts=claspParts(fitting,length).map(part=>({...part,length:part.length*previewScale}));
  const spans=radii.slice(1).map((r,i)=>r+radii[i]);
  const gapSpans=parts.map(part=>part.length);
  const closure=parts.length?[radii[0],...gapSpans,radii.at(-1)]:[radii[0]+radii.at(-1)];
  const all=spans.concat(closure);
  let lo=Math.max(...all)/2,hi=sum(all);
  const turn=(d,r)=>2*Math.asin(Math.min(1,d/(2*r)));
  for(let i=0;i<32;i++){
    const mid=(lo+hi)/2;
    if(sum(all.map(d=>turn(d,mid)))>2*Math.PI)lo=mid;
    else hi=mid;
  }
  const gap=sum(gapSpans.map(d=>turn(d,hi)));
  const scale=Math.min(38/hi,48/(hi+Math.max(...radii,...gapSpans.map(d=>d*.46))));
  let angle=-Math.PI/2+(parts.length?gap/2+turn(radii[0],hi):0);
  const points=radii.map((radius,i)=>{
    const point={x:50+hi*scale*Math.cos(angle),y:50+hi*scale*Math.sin(angle),width:2*radius*scale};
    if(i<spans.length)angle+=turn(spans[i],hi);
    return point;
  });
  return {points,art:parts.length?claspSVG(fitting,parts,hi,scale,gap):''};
}
function drawBracelet(sequence,fitting,length){
  const layout=ringLayout(sequence,fitting,length);
  const seen=new Map();
  return (layout?.art||'')+sequence.map((product,i)=>{
    const variant=(seen.get(product.id)||0)%10;
    seen.set(product.id,variant+1);
    const {light,dark}=beadAppearance(product);
    const {x,y,width}=layout?.points[i]||{x:sequence.length===1?50:36+i*28,y:50,width:24};
    return '<span class="bead bead-round bead-natural" data-gem="'+esc(product.id)+'" data-variant="'+variant+
      '" aria-hidden="true" style="--width:'+width+'%;--x:'+x+'%;--y:'+y+
      '%;--bead-light:'+light+';--bead-dark:'+dark+beadTextureStyle(product)+'"></span>';
  }).join('');
}
function estimateBracelet(items, targetMm) {
  const sequence = [];
  let length = 0;
  if (items.length) {
    for(let i=0;i<150;i++){
      const index=i%items.length;
      const item=items[index];
      const next=length+item.diameter;
      if(i>=items.length && Math.abs(next-targetMm)>=Math.abs(length-targetMm)) break;
      sequence.push(item);
      length=next;
    }
  }
  return {sequence,length};
}
function constructorPage(host=null) {
  const beads = products.filter(p=>wholeBead(p) && p.stock>=1 && beadSize(p) !== null)
    .map(p=>({...p,diameter:beadSize(p)}));
  const beadMap = new Map(beads.map(p=>[p.id,p]));
  const fittings = products.filter(p=>p.stock>=1 && p.categories.some(([group,type])=>group==='Фурнитура' && /замоч|заст[её]ж/i.test(type || p.name)));
  const saved = read('design',[]);
  const initial = params.get('bead');
  const design = new Set((Array.isArray(saved) ? saved : []).filter(id=>beadMap.has(id)).slice(0,8));
  if (initial && beadMap.has(initial)) {
    if (design.size>=8) design.delete([...design].at(-1));
    design.add(initial);
  }
  if(host && !design.size && saved.length===0){
    for(const key of ['2825','2935']) if(beadMap.has(key)) design.add(key);
  }
  const studio=`
  <div class="gem-tabs"><button type="button" aria-pressed="true" id="manual-tab">Вручную</button><button type="button" aria-pressed="false" id="date-tab">По дате рождения</button></div>
  <p class="muted">Выберите бусины из каталога или начните с подбора по дате рождения.</p>
  <div class="studio split">
    <div class="stage" id="design-preview" tabindex="-1">
      <div class="jewel-board" id="jewel-board">
        <div class="board-brand" aria-hidden="true">101 <span>GEM</span></div>
        <div class="bracelet drilled-beads" id="bracelet" role="img" aria-label="Эскиз браслета"></div>
        <div class="board-caption"><p id="design-count" aria-live="polite"></p><div id="design-palette" class="design-palette"></div></div>
      </div>
      <div id="ring-tools" hidden>
        <label>Поворот <input type="range" id="ring-turn" min="-180" max="180" value="0"></label>
        <div><button type="button" class="button" id="ring-wrist">На руке</button><button type="button" class="button" id="ring-png">Скачать PNG</button><button type="button" class="button" id="gift-btn">Открытка</button><button type="button" class="button" id="reset-ring">Сбросить вид</button></div>
        <small>Перетащите бусину на другую, чтобы поменять их местами.</small>
      </div>
      <button type="button" id="preview-example" class="button">Показать пример браслета</button>
      <p class="muted sketch-note">Фактура подобрана по типу минерала. Форма и оттенок конкретной бусины могут отличаться.</p>
      <button type="button" id="enlarge-design" class="button">Рассмотреть крупнее</button>
    </div>
    <div class="controls">
      <form class="form" id="date-form" novalidate>
        <label>Дата рождения<input type="text" id="birth" placeholder="Например, 15.04.1990" maxlength="10" aria-describedby="suggestions" required></label>
        <div class="actions"><button type="submit" class="button primary">Подобрать камни</button><button type="button" class="button" id="try-example">Попробовать на примере</button></div>
      </form>
      <p class="muted" id="suggestions" role="status">Введите дату в формате ДД.ММ.ГГГГ. Она остаётся в браузере.</p>

      <form class="form" id="bead-form">
        <div class="diameters" aria-label="Размер бусины"><button type="button" aria-pressed="true" data-mm="">Все</button>${roundDiameters.map(d=>'<button type="button" aria-pressed="false" data-mm="'+d+'">'+d+' мм</button>').join('')}</div>
        <label>Найти бусину<input type="search" id="bead-search" placeholder="Например, аметист 14 мм"></label>
        <label>Круглая бусина из каталога<select id="bead-select"></select></label>
        <button class="button" type="submit" id="add-bead">Добавить в сочетание</button>
        <p id="bead-result" class="muted" role="status"></p>
        <a href="#design-preview" class="preview-jump">Посмотреть эскиз</a>
      </form>
      <div class="fastener">
        <label for="fitting">Застёжка</label>
        <select id="fitting">${option('Без застёжки','')}${fittings.map(p=>option(p.name+' · '+price(p),p.id)).join('')}</select>
        <label id="chain-control" hidden>Рабочая длина замка с цепочкой <output id="chain-mm" for="chain"></output>
        <input type="range" min="10" max="60" step="1" value="20" id="chain"></label>
        <p id="clasp-note" class="muted" role="status"></p>
      </div>
      <details class="adjust"><summary>Размер и припуск</summary><div class="form">
        <label>Обхват запястья <output id="measure" for="size"></output><input type="range" min="12" max="25" step=".5" value="16" id="size"></label>
        <label>Припуск, см<input type="number" min="0" max="4" step=".5" value="1.5" id="allowance"></label>

      </div>
      </details><label class="arrangement">Порядок бусин<select id="arrangement"><option value="alternate">Чередовать камни</option><option value="grouped">Собрать по цветам</option></select></label>

      <div id="composition"></div>
      <div class="actions"><button type="button" class="button primary" id="design-cart">Состав в корзину</button><button type="button" class="button" id="download-design">Скачать состав</button><button type="button" class="button" id="clear-design">Очистить</button></div>
      <p class="status" id="design-status" role="status"></p>
    </div>
  </div>
  <dialog class="design-dialog" id="design-dialog" aria-label="Эскиз браслета крупным планом">
    <form method="dialog"><button class="button" type="submit">Закрыть</button></form>
    <div id="design-large"></div>
  </dialog>`;
  if(host) host.innerHTML=studio;
  else page('Конструктор браслетов',studio);
  function mode(date){
    byId('manual-tab').setAttribute('aria-pressed',String(!date));
    byId('date-tab').setAttribute('aria-pressed',String(date));
    byId('date-form').hidden=byId('suggestions').hidden=!date;
    byId('bead-form').hidden=date;
  }
  byId('manual-tab').onclick=()=>mode(false);
  byId('date-tab').onclick=()=>mode(true);
  mode(false);
  const remaining = id => Math.max(0,Math.floor(inventory.get(id)?.stock || 0)-(bag.get(id)||0));
  const stonesFor = product => normalize([product.stone,product.name,...product.categories.flat()].join(' '));
  const aliases = {
    'Горный хрусталь': ['горный хрусталь','кварц прозрачный','прозрачный кварц'],
    'Розовый кварц': ['розовый кварц','кварц розовый']
  };
  function choices() {
    const query=normalize(byId('bead-search').value).trim();
    const words=query.split(/\s+/).filter(Boolean);
    const select=byId('bead-select');
    const previous=select.value;
    const diameter=Number(byId('bead-form').querySelector('[data-mm][aria-pressed=true]').dataset.mm);
    const available=beads.filter(p=>(!diameter||p.diameter===diameter)&&words.every(word=>normalize(stonesFor(p)+' '+p.size).includes(word)));
    const unselected=available.filter(p=>!design.has(p.id));
    select.innerHTML=unselected.length ? unselected.map(p=>option(p.name+' · '+price(p),p.id)).join('') :
      option(available.length?'Все найденные уже в сочетании':'Нет совпадений','');
    if(unselected.some(p=>p.id===previous)) select.value=previous;
    return {available,unselected};
  }
  const prefs=read('bracelet-settings',{})||{};
  if(fittings.some(p=>p.id===prefs.fitting))byId('fitting').value=prefs.fitting;
  for(const field of ['size','allowance','chain','arrangement']){
    if(prefs[field]!=null)byId(field).value=prefs[field];
  }
  function claspLength(fitting){
    if(!fitting)return 0;
    return clasps[fitting.id]?.rows ? Number(byId('chain').value) : beadSize(fitting)||0;
  }
  function calculate() {
    const wrist=Number(byId('size').value);
    const field=byId('allowance');
    const allowance=field.value!=='' && field.validity.valid ? Number(field.value) : null;
    const target=(wrist+(allowance ?? 0))*10;
    const fitting=fittings.find(p=>p.id===byId('fitting').value);
    const fittingSize=claspLength(fitting);
    const {sequence,length}=estimateBracelet([...design].map(id=>beadMap.get(id)),Math.max(1,target-(fittingSize || 0)));
    const quantities=new Map();
    for(const bead of sequence) quantities.set(bead.id,(quantities.get(bead.id)||0)+1);
    if(fitting && sequence.length) quantities.set(fitting.id,1);
    const shortages=[...quantities].filter(([id,qty])=>qty>remaining(id));
    const total=sum([...quantities].map(([id,qty])=>inventory.get(id).price*qty));
    return {wrist,target,sequence,fittingSize,length:length+(sequence.length?fittingSize:0),quantities,shortages,total,fitting,valid:allowance!==null};
  }
  const ringNode=byId('bracelet');
  let arranged=[],custom=read('manual-order',{}),signature='',drag=null;
  const turn=byId('ring-turn');
  turn.oninput=()=>ringNode.style.setProperty('--turn',turn.value+'deg');
  function swap(a,b){
    if(a===b||!arranged[a]||!arranged[b])return;
    const ids=arranged.map(p=>p.id);
    [ids[a],ids[b]]=[ids[b],ids[a]];
    custom={signature,ids};
    write('manual-order',custom);
    render();
  }
  ringNode.onkeydown=e=>{
    const bead=e.target.closest('[data-gem]');
    if(!bead||!['ArrowLeft','ArrowRight'].includes(e.key))return;
    e.preventDefault();
    const i=[...ringNode.querySelectorAll('[data-gem]')].indexOf(bead);
    const j=(i+arranged.length+(e.key==='ArrowLeft'?-1:1))%arranged.length;
    swap(i,j);
    ringNode.querySelectorAll('[data-gem]')[j].focus({preventScroll:true});
  };
  ringNode.onpointerdown=e=>{
    const bead=e.target.closest('[data-gem]');
    if(!bead||!e.isPrimary||e.button!==0)return;
    const nodes=[...ringNode.querySelectorAll('[data-gem]')];
    drag={bead,nodes,x:e.clientX,y:e.clientY,id:e.pointerId};
    ringNode.setPointerCapture(e.pointerId);
    bead.style.zIndex=5;
  };
  ringNode.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const angle=-turn.value*Math.PI/180,x=e.clientX-drag.x,y=e.clientY-drag.y;
    drag.bead.style.translate=(x*Math.cos(angle)-y*Math.sin(angle))+'px '+(x*Math.sin(angle)+y*Math.cos(angle))+'px';
  };
  ringNode.onlostpointercapture=ringNode.onpointercancel=ringNode.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {bead,nodes}=drag;
    drag=null;
    bead.style.translate=bead.style.zIndex='';
    if(e.type!=='pointerup')return;
    const target=nodes.findIndex(n=>{
      const r=n.getBoundingClientRect();
      return Math.hypot(e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)<r.width*.65;
    });
    swap(nodes.indexOf(bead),target);
  };
  byId('reset-ring').onclick=()=>{
    custom={};write('manual-order',custom);turn.value=0;turn.oninput();render();
  };
  async function illustration(wristView){
    const clone=ringNode.cloneNode(true);
    const list=arranged.slice(),angle=turn.value*Math.PI/180;
    const caption=byId('design-count').textContent;
    const wrist=Number(byId('size').value);
    const canvas=document.createElement('canvas');
    canvas.width=1200; canvas.height=wristView?880:1400;
    const ctx=canvas.getContext('2d');
    const bg=ctx.createLinearGradient(0,0,1050,1300);
    bg.addColorStop(0,'#fffcf6');bg.addColorStop(1,'#f1e3d5');
    ctx.fillStyle=bg;ctx.fillRect(0,0,1200,1400);
    function label(text,y,size){
      ctx.fillStyle='#48285b';ctx.textAlign='center';ctx.font=size+'px Georgia, serif';
      ctx.fillText(text,600,y,1100);
    }
    const sprites=await Promise.all(list.map(async(p,i)=>{
      const variant=+clone.querySelectorAll('[data-gem]')[i].dataset.variant;
      const img=new Image();
      img.src=beadRenders.get(p.id+'-'+variant)||sphere(p,await sampleStone(p),variant);
      await img.decode();return img;
    }));
    function stone(i,x,y,d){
      ctx.save();ctx.beginPath();ctx.arc(x,y,d/2,0,2*Math.PI);
      ctx.shadowColor='#40201387';ctx.shadowBlur=d*.13;ctx.shadowOffsetY=d*.08;
      ctx.fillStyle='#573925';ctx.fill();ctx.clip();ctx.shadowColor='transparent';
      ctx.drawImage(sprites[i],x-d/2,y-d/2,d,d);ctx.restore();
    }
    if(wristView){
      const hand=new Image();
      hand.src=storeLink('wrist53.webp');
      try{
        await hand.decode();
        ctx.drawImage(hand,160,323,900,660,0,0,1200,880);
      }catch{
      const skin=ctx.createLinearGradient(220,0,980,0);
      ['#9f6349','#de9f77','#efbc97','#e7ad83','#b77556','#82503f'].forEach((c,i)=>skin.addColorStop(i/5,c));
      ctx.fillStyle=skin;
      ctx.beginPath();ctx.moveTo(155,0);ctx.bezierCurveTo(330,320,233,625,202,880);
      ctx.lineTo(998,880);ctx.bezierCurveTo(970,635,864,330,1045,0);ctx.fill();
      }
      const mm=700*Math.PI/(wrist*10);
      // Project the outward half of the strand, centred opposite the clasp.
      const visible=[],middle=sum(list.map(p=>p.diameter))/2;
      let arc=0;
      for(const [i,p] of list.entries()){
        const distance=arc+p.diameter/2-middle;
        arc+=p.diameter;
        const a=distance/(wrist*10/(2*Math.PI)+7);
        if(Math.abs(a)<Math.PI/2)visible.push({i,a});
      }
      for(const {i,a} of visible.sort((a,b)=>Math.abs(b.a)-Math.abs(a.a))){
        const d=mm*list[i].diameter;
        stone(i,600+(345+d*.16)*Math.sin(a),399+75*Math.cos(a),d*(.72+.30*Math.cos(a)));
      }
      return canvas;
    }
    label('101   G E M',104,44);
    ctx.save();ctx.translate(600,690);ctx.rotate(angle);
    const svg=clone.querySelector('svg');
    if(svg){
      svg.setAttribute('width',1100);svg.setAttribute('height',1100);
      const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));
      await img.decode();ctx.drawImage(img,-550,-550,1100,1100);
    }
    ctx.restore();
    clone.querySelectorAll('[data-gem]').forEach((n,i)=>{
      const val=k=>11*parseFloat(n.style.getPropertyValue('--'+k));
      const x=val('x')-550,y=val('y')-550;
      stone(i,600+x*Math.cos(angle)-y*Math.sin(angle),690+x*Math.sin(angle)+y*Math.cos(angle),val('width'));
    });
    label(caption,1315,34);
    return canvas;
  }
  byId('ring-png').onclick=async()=>{
    const link=document.createElement('a');
    link.href=(await illustration(false)).toDataURL();link.download='101-gem.png';link.click();
  };
  byId('gift-btn').onclick=async()=>{
    const host=byId('design-large');
    const art=await illustration(false);
    host.innerHTML='<div id="gift53"><label>Для кого<input maxlength="36" id="recipient53" placeholder="Например, для Анны"></label><label>Ваше пожелание<input id="wish53" maxlength="64" placeholder="Пусть каждый день приносит радость"></label><img alt="Готовая подарочная открытка"><a class="button primary" download="101-gem-card.png">Скачать открытку</a></div>';
    const form=byId('gift53'),sheet=document.createElement('canvas');
    const stones=unique(arranged.map(p=>p.stone||p.categories[0]?.[1]||p.name));
    sheet.width=1200;sheet.height=1800;
    const pen=sheet.getContext('2d');
    function drawCard(){
      pen.fillStyle='#fff9f1';pen.fillRect(0,0,1200,1800);
      pen.drawImage(art,0,140,1200,1100,46,275,1108,1016);
      pen.strokeStyle='#a17537';pen.lineWidth=3;pen.strokeRect(32,32,1136,1736);
      function textLine(text,y,size,color='#4c245b'){
        pen.font=size+'px Georgia, serif';pen.textAlign='center';pen.fillStyle=color;pen.fillText(text,600,y,1020);
      }
      textLine('1 0 1   G E M',114,31,'#886029');
      textLine(byId('recipient53').value.trim()||'Для тебя',219,68);
      textLine(byId('wish53').value.trim()||'Пусть каждый день приносит радость',1382,45);
      textLine(stones.join('  ·  '),1490,40,'#846128');
      const featured=stones.filter(n=>library[n]);
      if(featured.length){
        const notes=featured.map(n=>n+' · '+library[n].split('.')[0]);
        const height=Math.min(75,210/notes.length);
        notes.forEach((note,i)=>textLine(note,1540+height*(i+.65),Math.min(29,height*.79)));
      }
      form.querySelector('a').href=form.querySelector('img').src=sheet.toDataURL();
    }
    drawCard();let frame;form.oninput=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(drawCard)};byId('design-dialog').showModal();
  };
  byId('ring-wrist').onclick=async()=>{
    const view=byId('design-large');
    view.replaceChildren(await illustration(true));
    const note=document.createElement('p');
    note.textContent='Условный вид сверху · обхват '+byId('size').value+' см. Видна лицевая часть браслета. Посадка приблизительная.';
    view.append(note);byId('design-dialog').showModal();
  };
  let firstRender=true;
  function render() {
    const {wrist,target,sequence,length,fittingSize,quantities,shortages,total,fitting,valid}=calculate();
    if(!host||!firstRender) write('design',[...design]);
    if(!firstRender && valid)write('bracelet-settings',Object.fromEntries(
      ['fitting','chain','size','allowance','arrangement'].map(key=>[key,byId(key).value])));
    firstRender=false;
    const model=clasps[fitting?.id];
    byId('chain-control').hidden=!model?.rows;
    byId('chain-mm').textContent=number.format(fittingSize)+' мм';
    byId('clasp-note').textContent=!fitting?'':model?.rows?
      'Цепочка 6 см. Для расчёта задайте расстояние между точками крепления в застёгнутом виде. Исходные 20 мм — пример. Замок рассчитан на '+model.rows+' нити, на эскизе один ряд.':
      'В расчёте '+number.format(fittingSize)+' мм. '+(model?.note||'На эскизе показана примерная форма замка.');
    byId('measure').value=number.format(wrist)+' см';
    const order=new Map([...design].map((id,index)=>[id,index]));
    const arrangement=byId('arrangement').value;
    const displayed=arrangement==='grouped' ? [...sequence].sort((a,b)=>order.get(a.id)-order.get(b.id)) : sequence;
    signature=arrangement+':'+displayed.map(p=>p.id).join(',');
    arranged=custom?.signature===signature && Array.isArray(custom.ids) &&
      [...custom.ids].sort().join(',')===displayed.map(p=>p.id).sort().join(',')
      ? custom.ids.map(id=>beadMap.get(id)) : displayed;
    byId('ring-tools').hidden=!arranged.length;
    ringNode.innerHTML=drawBracelet(arranged,fitting,fittingSize);
    ringNode.setAttribute('role','group');
    ringNode.querySelectorAll('[data-gem]').forEach((node,i)=>{
      node.tabIndex=0;
      node.setAttribute('aria-label',(i+1)+'. '+arranged[i].name+'. Стрелки влево и вправо меняют порядок.');
    });
    byId('design-palette').innerHTML=[...design].map(id=>{
      const product=beadMap.get(id);
      return '<span class="palette-label">'+materialSwatch(product,true)+'<span>'+esc(product.stone || product.categories.find(parts=>parts[1])?.[1] || product.name)+'</span></span>';
    }).join('');
    byId('preview-example').hidden=Boolean(sequence.length);
    byId('enlarge-design').disabled=!sequence.length;
    byId('bracelet').setAttribute('aria-label',sequence.length ? 'Эскиз браслета из '+sequence.length+' бусин'+(fitting?', '+fitting.name:'') : 'Эскиз пока пуст');
    byId('design-count').textContent=sequence.length ? sequence.length+' бусин'+(fitting?' + замок '+number.format(fittingSize)+' мм':'')+' · '+money.format(total)+' · длина около '+number.format(length/10)+' см' : 'Выберите бусины, чтобы собрать эскиз';
    byId('composition').innerHTML=[...quantities].map(([id,qty])=>{
      const product=inventory.get(id);
      const missing=!product.photos.some(path=>photoCache[path]);
      return '<div class="design-line"><a href="'+productUrl(product)+'"><img class="source-photo" src="'+esc(picture(product))+'" alt="">'+(wholeBead(product)?materialSwatch(product,true):'')+'<span>'+esc(product.name)+(missing?'<small>Примерный вид</small>':'')+'</span></a><strong>'+qty+' шт.</strong>'+ ('<button class="button" type="button" data-remove="'+esc(id)+'" aria-label="Убрать '+esc(product.name)+'">×</button>')+'</div>';
    }).join('');
    lightBeads(byId('jewel-board'));
    lightBeads(byId('composition'));
    const messages=[];
    if(!valid) messages.push('Укажите припуск от 0 до 4 см с шагом в 0,5 см.');
    if(sequence.length && Math.abs(length-target)>3) messages.push('Расчётная длина отличается от выбранной. Подберите другой размер бусин.');
    if(fitting && !beadSize(fitting)) messages.push('Размер застёжки не указан в каталоге, её длина не учтена.');
    if(shortages.length) messages.push('Не хватает с учётом корзины: '+shortages.map(([id,qty])=>inventory.get(id).name+' ('+remaining(id)+' из '+qty+' шт.)').join(', ')+'.');
    if(!sequence.length) messages.push('Сначала подберите камни по дате или добавьте бусину из списка.');
    byId('design-status').textContent=messages.join(' ');
    byId('design-cart').setAttribute('aria-describedby','design-status');
    byId('design-cart').disabled=!valid||!sequence.length||shortages.length>0;
    byId('download-design').disabled=!valid||!sequence.length;
    byId('clear-design').disabled=!design.size&&!fitting;
  }
  function recommend() {
    const date=parseBirthDate(byId('birth').value);
    byId('birth').setAttribute('aria-invalid',String(!date));
    if(!date){
      byId('suggestions').textContent='Введите существующую дату рождения в формате ДД.ММ.ГГГГ, например 15.04.1990.';
      byId('birth').focus();
      return;
    }
    const names=matchDate(date);
    design.clear();
    const unavailable=[];
    const braceletMm=(Number(byId('size').value)+(Number(byId('allowance').value)||0))*10;
    const workingMm=braceletMm-claspLength(fittings.find(p=>p.id===byId('fitting').value));
    const hasEnough = p=>remaining(p.id)>=Math.ceil(workingMm/(Math.max(1,names.length-1)*p.diameter));
    for(const stone of names){
      const terms=aliases[stone] || [normalize(stone)];
      const alternatives=beads.filter(p=>terms.some(term=>stonesFor(p).includes(term)) && remaining(p.id)>0 && !design.has(p.id))
        .sort((a,b)=>Number(hasEnough(b))-Number(hasEnough(a))||Math.abs(a.diameter-8)-Math.abs(b.diameter-8));
      const available=alternatives[0];
      if(available) design.add(available.id);
      else unavailable.push(stone);
    }
    byId('suggestions').textContent='По дате: '+names.join(', ')+'.'+(unavailable.length?' Нет подходящих круглых бусин указанных размеров: '+unavailable.join(', ')+'.':'')+
      (design.size?' Эскиз обновлён.':' Попробуйте выбрать бусину вручную.');
    byId('bead-result').textContent='';
    choices();
    render();
  }
  byId('date-form').onsubmit=event=>{event.preventDefault();recommend();};
  function showExample() {
    byId('birth').value='15.04.1990';
    recommend();
  }
  byId('try-example').onclick=showExample;
  byId('preview-example').onclick=()=>{
    showExample();
    mode(true);
    byId('design-preview').focus();
  };
  byId('bead-form').querySelector('.diameters').onclick=event=>{
    const selected=event.target.closest('[data-mm]');
    if(!selected)return;
    for(const button of selected.parentNode.children)button.setAttribute('aria-pressed',String(button===selected));
    byId('bead-search').oninput();
  };
  byId('bead-search').oninput=()=>{
    const {unselected}=choices();
    byId('bead-result').textContent=unselected.length ? 'Подходящих позиций: '+unselected.length+'.' : 'Других бусин по этому запросу нет. Измените поиск.';
  };
  byId('birth').oninput=()=>byId('birth').removeAttribute('aria-invalid');
  byId('size').oninput=render;
  byId('arrangement').onchange=()=>{custom={};write('manual-order',custom);render()};
  byId('enlarge-design').onclick=()=>{
    const board=byId('jewel-board').cloneNode(true);
    board.removeAttribute('id');
    board.querySelectorAll('[tabindex]').forEach(n=>n.removeAttribute('tabindex'));
    board.querySelectorAll('[id]').forEach(node=>node.removeAttribute('id'));
    board.querySelectorAll('[aria-live]').forEach(node=>node.removeAttribute('aria-live'));
    byId('design-large').replaceChildren(board);
    lightBeads(board);
    byId('design-dialog').showModal();
  };
  byId('allowance').oninput=render;
  byId('fitting').onchange=render;
  byId('chain').oninput=render;
  byId('bead-form').onsubmit=event=>{
    event.preventDefault();
    const id=byId('bead-select').value;
    const bead=beadMap.get(id);
    const status=byId('bead-result');
    if(!bead){
      status.textContent='Выберите другую бусину. По текущему запросу добавить нечего.';
      mode(false);byId('bead-search').focus();
      return;
    }
    if(design.size>=8){
      status.textContent='В сочетании уже восемь видов. Уберите один из состава, чтобы добавить новый.';
      return;
    }
    design.add(id);
    status.textContent='Добавлено в эскиз: '+bead.name+'.';
    choices();
    render();
  };
  byId('composition').onclick=event=>{
    const button=event.target.closest('[data-remove]');
    if(button){
      const removeFitting=button.dataset.remove===byId('fitting').value;
      if(removeFitting)byId('fitting').value='';
      else design.delete(button.dataset.remove);
      choices();render();
      byId(removeFitting?'fitting':byId('bead-form').hidden?'birth':'add-bead').focus();
    }
  };
  byId('clear-design').onclick=()=>{
    custom={};write('manual-order',custom);turn.value=0;turn.oninput();
    design.clear();byId('fitting').value='';byId('bead-result').textContent='Сочетание очищено.';choices();render();byId('bead-search').focus();
  };
  byId('design-cart').onclick=()=>{
    const {quantities,shortages,sequence,valid}=calculate();
    if(!valid||!sequence.length||shortages.length) {
      const status=byId('design-status');
      status.tabIndex=-1;
      status.focus();
      return;
    }
    for(const [id,qty] of quantities) changeBag(id,(bag.get(id)||0)+qty);
    location.href=siteUrl('/personal/cart/');
  };
  byId('download-design').onclick=()=>{
    const {wrist,length,quantities,total,fitting,fittingSize}=calculate();
    const lines=['101 GEM — состав браслета','Обхват: '+number.format(wrist)+' см','Расчётная длина: '+number.format(length/10)+' см',...(fitting?['Рабочая длина замка: '+number.format(fittingSize)+' мм']:[]),...[...quantities].map(([id,qty])=>inventory.get(id).name+' — '+qty+' шт.'),'Итого: '+money.format(total)];
    lines.push('Порядок бусин по часовой стрелке',...arranged.map((p,i)=>(i+1)+'. '+p.name));
    const url=URL.createObjectURL(new Blob([lines.join('\n')],{type:'text/plain;charset=utf-8'}));
    const link=document.createElement('a');link.href=url;link.download='101-gem-bracelet.txt';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  choices();render();
  if(params.get('example')==='1' && !initial){
    mode(true);
    byId('birth').value='15.04.1990';
    recommend();
  }
  if(initial && !beadMap.has(initial)) byId('design-status').textContent='Для этой позиции нет поштучной бусины с указанным размером. Выберите другую из списка.';
}

function route() {
  if(path==='/') return home();
  if(path==='/catalog') return catalog();
  if(path==='/product' || products.some(p=>p.original && p.original.replace(/\/$/,'')===path)) return productPage();
  if(path.startsWith('/catalog/')) {
    const category=content.sections?.[path+'/'];
    if(category) {
      const isRoot=products.some(p=>p.categories.some(([group])=>group===category));
      params.set(isRoot?'category':'q',category);
      return catalog();
    }
  }
  if(path==='/personal/cart') return cart();
  if(path==='/checkout') return checkout();
  if(path==='/constructor') return constructorPage();
  if(path==='/look') {
    const recent=readList('recent').map(id=>inventory.get(id)).filter(Boolean);
    return page('Недавно смотрели',recent.length?'<div class="grid">'+recent.map(card).join('')+'</div>':'<p>Здесь появятся просмотренные товары.</p>'+btn('Открыть каталог','/catalog/',true));
  }
  if(path==='/novinki') {
    const incoming = (content.new || []).map(url=>products.find(p=>p.original===url)).filter(Boolean);
    return page('Новинки', (incoming.length?'<div class="grid">'+incoming.map(card).join('')+'</div>':'<p>Актуальные поступления доступны на действующем сайте.</p>')+btn('Все поступления',root+'/novinki/'));
  }
  if(path==='/otzyvy' && content.reviews?.length) return page('Отзывы покупателей','<div class="grid review-grid">'+content.reviews.map(([photo,label])=>'<a class="card" href="'+esc(photoUrl(photo))+'"><img loading="lazy" src="'+esc(photoUrl(photo))+'" alt="'+esc(label)+'"></a>').join('')+'</div>');
  if(path==='/articles') return page('Все статьи магазина','<div class="article-list">'+articleTiles()+'</div>');
  const entry=articleEntries.find(([slug])=>path==='/articles/'+slug);
  if(entry) {
    const article=content.articles?.[entry[0]];
    const body=article?.body.length ? article.body.map(paragraph=>'<p>'+esc(paragraph)+'</p>').join('') : '<p>'+entry[2]+'</p><p class="notice">Текст статьи не загрузился. Обновите страницу, чтобы повторить попытку.</p>';
    return page(entry[1],'<div class="prose">'+(article?.photo?'<img class="article-photo" src="'+esc(photoUrl(article.photo))+'" alt="">':'')+body+btn('К журналу','/articles/')+'</div>');
  }
  if(path==='/news') {
    const news=Object.entries(content.news || {});
    return page('Новости',news.length ? '<div class="article-list">'+news.map(([url,entry])=>
      '<article class="article-tile"><h3><a href="'+esc(siteUrl(url))+'">'+esc(entry.title)+'</a></h3><p>'+esc(entry.body[0])+'</p>'+btn('Читать',url)+'</article>').join('')+'</div>' : '<p>Новости пока не загрузились.</p>');
  }
  const news=content.news?.[path+'/'];
  if(news) return page(news.title,'<div class="prose">'+(news.photo?'<img class="article-photo" src="'+esc(siteUrl(news.photo))+'" alt="">':'')+
    news.body.map(paragraph=>'<p>'+esc(paragraph)+'</p>').join('')+btn('К новостям','/news/')+'</div>');
  const renderCopy=entries=>entries.map(([tag,value])=>{
    const allowedTag=['h2','h3'].includes(tag)?tag:'p';
    return '<'+allowedTag+'>'+esc(value)+'</'+allowedTag+'>';
  }).join('');
  if(path==='/dostavka-i-oplata') return page('Доставка и оплата','<div class="prose">'+renderCopy(content.delivery || [])+
    '<p>По вопросам оплаты и доставки можно связаться с магазином.</p>'+btn('Позвонить в 101 GEM','tel:+79253933700',true)+'</div>');
  if(path==='/o-nas') return page(editorial[path][0],editorial[path][1]+(content.about?.length?
    '<section class="prose studio-story">'+renderCopy(content.about)+'</section>':''));
  if(editorial[path]) return page(...editorial[path]);
  return page('Страница не найдена',btn('На главную','/',true));
}
async function startStore() {
  try {
    const fetchOptional = async url => {
      try {const response=await fetch(url);return response.ok ? await response.json() : {};} catch {return {};}
    };
    const [response, extra, photos, crops]=await Promise.all([fetch(siteUrl('/catalog-data.json')),fetchOptional(siteUrl('/editorial.json')),fetchOptional(siteUrl('/photo-cache.json')),fetchOptional(new URL('bead-crops.json',document.querySelector('script[src*="store.js"]').src))]);
    calibrated=crops;
    content=extra;
    photoCache=photos;
    if(!response.ok) throw new Error('Catalog unavailable');
    products=(await response.json()).filter(p=>!p.archived);
    for(const p of products){
      if(!p.photos.length && ['3686','3748','4067','4896','5105'].includes(p.id)){
        const path='/photos/mineral-'+p.id+'.jpg';
        photoCache[path]=path;
        p.photos=[path];
      }
    }
    for(const p of products) if(p.cover){
      photoCache[p.cover]=p.cover;
      p.photos=[p.cover,...p.photos];
    }
    minerals();
    inventory=new Map(products.map(product=>[product.id,product]));
    bag=readBag();
    updateCount();
    const actions=document.querySelector('.header-actions');
    if(actions){
      const icon=d=>'<svg viewBox="0 0 24 24" width="25" height="25" fill="none" stroke="currentColor" stroke-width="1.45" aria-hidden="true"><path d="'+d+'"/></svg>';
      const user=actions.querySelector('a'), bagLink=actions.querySelector('.bag');
      if(user && bagLink){
        user.setAttribute('aria-label','Кабинет');
        user.innerHTML=icon('M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 8 0 0 1 16 0');
        bagLink.setAttribute('aria-label','Корзина');
        bagLink.firstChild.remove();
        user.insertAdjacentHTML('beforeend','<span>Кабинет</span>');
        bagLink.insertAdjacentHTML('afterbegin','<span>Корзина</span>');
        bagLink.insertAdjacentHTML('afterbegin',icon('M4 7h16l1 15H3L4 7ZM8 9V6a4 4 0 1 1 8 0v3'));
        actions.insertAdjacentHTML('afterbegin','<a aria-label="Поиск" href="/gem2-site/catalog/#search">'+icon('M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l7 7')+'</a>');
      }
    }
    if(['localhost','127.0.0.1'].includes(location.hostname) && path==='/'){
      const materials=await fetchOptional('/api/pages');
      if(Array.isArray(materials) && (materials.length||params.has('materials'))){
        if(params.has('materials')) return showMaterials(materials);
        home();
        main.insertAdjacentHTML('beforeend','<section class="wrap"><h2>Страницы и события</h2>'+btn('Все материалы','/?materials=1')+'</section>');
        return;
      }
    }
    if(activeView==='saved')savedPage();
    else if(activeView==='atlas')atlasPage();
    else if(activeView==='museum')museumPage();
    else route();
    galleries();
    if(path==='/personal/cart')lightBeads(main);
  } catch(error) {
    console.error(error);
    main.innerHTML='<div class="wrap"><h1>Не удалось загрузить каталог</h1><p>Попробуйте загрузить его снова.</p><button class="button primary" id="retry-store" type="button">Загрузить снова</button></div>';
      byId('retry-store').onclick=startStore;
  }
}
startStore();

function showMaterials(items){
  const current=items.find(x=>x.id===params.get('materials'));
  const parent=current?.parent||'1';
  const children=items.filter(x=>x.parent===(current?.id||''));
  const links=children.map(x=>btn((x.date?x.date+' · ':'')+x.title,'/?materials='+x.id)).join('');
  page(current?.title||'Страницы и события',
    (current?btn('На уровень выше','/?materials='+parent)+'<p>'+esc(current.date)+'</p><p>'+esc(current.body).replaceAll('\n','<br>')+'</p>':'')+
    '<div class="actions">'+links+'</div>'+(!items.length?'<p>Нет опубликованных материалов.</p>':''));
}
