(() => {
  'use strict';
  const files = {
    home:'index.html', catalog:'catalog_Aleriya.html', cart:'cart_Aleriya.html',
    profile:'profile_Aleriya.html', 'admin-orders':'admin_orders_Aleriya.html',
    'admin-catalog':'admin_catalog_Aleriya.html', login:'login_Aleriya.html', success:'success_Aleriya.html'
  };
  const dishes = [
    {id:'salmon', name:'Стейк из лосося', description:'Брокколи, киноа, соус песто', calories:450, price:890, category:'Горячее', lactose:false},
    {id:'bowl', name:'Боул с курицей', description:'Авокадо, булгур, свежие овощи', calories:500, price:650, category:'Горячее', lactose:false},
    {id:'ricotta', name:'Сырники из рикотты', description:'Малиновый соус и сметана', calories:290, price:450, category:'Десерты', lactose:true},
    {id:'soup', name:'Овощной суп-пюре', description:'Тыква, морковь, имбирь', calories:150, price:320, category:'Супы', lactose:false},
    {id:'pasta', name:'Паста карбонара', description:'Бекон, сливочный соус, пармезан', calories:650, price:720, category:'Горячее', lactose:true},
    {id:'buckwheat', name:'Гречка с грибами', description:'Шампиньоны, лук, зелень', calories:320, price:380, category:'Горячее', lactose:false}
  ];
  const byId = Object.fromEntries(dishes.map(dish => [dish.id,dish]));
  const statuses = ['Принят','Готовится','В пути','Доставлен'];
  const key = 'fresh-food-lab8';
  const page = document.body.dataset.page;
  const role = sessionStorage.getItem(key + ':role');
  const required = {'admin-orders':'admin','admin-catalog':'admin',profile:'client',cart:'client',success:'client'};
  const params = new URLSearchParams(location.search);
  const $ = selector => document.querySelector(selector);
  const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
  const rub = value => new Intl.NumberFormat('ru-RU').format(value) + ' ₽';
  const normalize = value => value.trim().toLocaleLowerCase('ru-RU').replaceAll('ё','е');
  const options = values => values.map(value => '<option>' + escape(value) + '</option>').join('');
  const go = (name, query = '') => {location.href = files[name] + query};

  if (required[page] && role !== required[page]) {
    $('#main').hidden = true;
    location.replace(files.login + '?next=' + page);
    return;
  }

  function lines(counts) {
    return Object.entries(counts).map(([id, count]) => {
      const {name,price} = byId[id];
      return {id, name, price, count};
    });
  }
  function seed() {
    return {cart:{}, stock:{}, nextId:48296, orders:[
      {id:47810, label:'Корпоративный обед · неделю назад', items:lines({salmon:3,bowl:4,soup:3}), customer:'Анна Иванова', phone:'+7 917 555-35-35', address:'Уфа, ул. Ленина, д. 10', slot:'14:00–16:00', payment:'При получении', status:'Доставлен'},
      {id:46102, items:lines({buckwheat:2,ricotta:2}), customer:'Анна Иванова', phone:'+7 917 555-35-35', address:'Уфа, ул. Дагестанская, д. 10/2', slot:'18:00–20:00', payment:'При получении', status:'Доставлен'},
      {id:48291, eta:'13:45', items:lines({soup:2,bowl:1}), customer:'Анна Иванова', phone:'+7 917 555-35-35', address:'Уфа, ул. Ленина, д. 10', slot:'12:00–14:00', payment:'При получении', status:'В пути'},
      {id:48295, items:lines({salmon:2,bowl:1}), customer:'Анна Иванова', phone:'+7 917 555-35-35', address:'Уфа, ул. Ленина, д. 10', slot:'14:00–16:00', payment:'При получении', status:'Принят'}
    ]};
  }
  const read = () => JSON.parse(localStorage.getItem(key)) ?? seed();
  const save = state => localStorage.setItem(key, JSON.stringify(state));
  const cartCount = () => Object.values(read().cart).reduce((sum,count) => sum + count, 0);
  const sum = items => items.reduce((total,item) => total + item.price * item.count, 0);
  const list = items => items.map(item => escape(item.name) + ' × ' + item.count).join(', ');
  const unavailable = (state,id) => state.stock[id] === false;
  function navigation() {
    const links = role === 'admin' ? [['admin-orders','Заказы'],['admin-catalog','Стоп-лист'],['home','На сайт']]
      : [['home','Главная'],['catalog','Каталог меню'],['cart','Корзина (' + cartCount() + ')'],['profile','Личный кабинет']];
    if (!role) links.push(['login','Войти']);
    $('#navigation').innerHTML = links.map(([name,label]) => '<a class="nav-link' +
      (page === name ? ' nav-current" aria-current="page' : '') + '" href="' + files[name] + '">' + label + '</a>').join('') +
      (role ? '<button class="nav-button" type="button" id="logout">Выйти</button>' : '');
    $('#logout')?.addEventListener('click', () => {
      sessionStorage.removeItem(key + ':role');
      go('home');
    });
  }
  navigation();

  function catalog() {
    const form = $('#filters');
    const grid = $('#menu-grid');
    const result = $('#category-result');
    const feedback = $('#catalog-feedback');
    const details = $('#dish-details');
    let openedFrom;
    details.addEventListener('close', () => {if (openedFrom?.isConnected) openedFrom.focus()});
    function render() {
      const state = read();
      const data = new FormData(form);
      const query = normalize(data.get('q'));
      const minimum = data.get('min') === '' ? 0 : Number(data.get('min'));
      const maximum = data.get('max') === '' ? Infinity : Number(data.get('max'));
      const budget = data.get('price') === '' ? Infinity : Number(data.get('price'));
      const invalid = minimum < 0 || maximum < minimum || budget < 0 || !form.checkValidity();
      const visible = invalid ? [] : dishes.filter(dish =>
        !unavailable(state,dish.id) && normalize(dish.name).includes(query) &&
        (!data.get('category') || data.get('category') === dish.category) &&
        (!data.has('lactose') || !dish.lactose) &&
        dish.calories >= minimum && dish.calories <= maximum && dish.price <= budget);
      const sort = data.get('sort');
      if (sort) visible.sort((a,b) => a[sort] - b[sort]);
      result.textContent = invalid ? 'Проверьте диапазоны и цену.' :
        visible.length ? 'Найдено блюд: ' + visible.length : 'По запросу ничего не найдено. Измените фильтры.';
      grid.innerHTML = visible.map(dish => '<article class="dish-card"><div><h3>' + dish.name + '</h3><p class="description">' +
        dish.calories + ' ккал. ' + (dish.lactose ? 'Содержит лактозу.' : 'Без лактозы.') +
        '</p></div><p class="price">' + rub(dish.price) + '</p>' +
        '<button class="btn secondary" type="button" data-dish="' + dish.id + '">Состав и подробности</button>' +
        (role === 'admin' ? '' : '<button class="btn-add" type="button" data-add="' + dish.id + '">Добавить в корзину</button>') + '</article>').join('');
    }
    form.addEventListener('input', () => {feedback.textContent = ''; render()});
    form.addEventListener('submit', event => event.preventDefault());
    form.addEventListener('reset', () => queueMicrotask(() => {feedback.textContent = ''; render()}));
    addEventListener('storage', event => {if (event.key === key) render()});
    grid.addEventListener('click', event => {
      const trigger = event.target.closest('[data-dish]');
      if (!trigger) return;
      const dish = byId[trigger.dataset.dish];
      openedFrom = trigger;
      $('#dish-title').textContent = dish.name;
      $('#dish-content').textContent = 'Состав: ' + dish.description + '. ' + dish.calories + ' ккал. ' + (dish.lactose ? 'Содержит лактозу.' : 'Без лактозы.');
      $('#dish-price').textContent = rub(dish.price);
      $('#details-add').dataset.add = dish.id;
      $('#details-add').hidden = role === 'admin';
      details.showModal();
    });
    function add(event) {
      const id = event.target.closest('[data-add]')?.dataset.add;
      if (!id) return;
      const state = read();
      if (unavailable(state,id)) {render(); feedback.textContent = 'Блюдо больше недоступно.'; return}
      if ((state.cart[id] ?? 0) >= 99) {feedback.textContent = 'В корзине уже 99 порций этого блюда.'; return}
      state.cart[id] = (state.cart[id] ?? 0) + 1;
      save(state);
      navigation();
      feedback.textContent = byId[id].name + ' добавлено. Порций: ' + state.cart[id] + '.';
      if (details.open) details.close();
    }
    grid.addEventListener('click', add);
    $('#details-add').addEventListener('click', add);
    render();
  }

  function cart() {
    const listElement = $('#cart-lines');
    const form = $('#order-form');
    const feedback = $('#cart-feedback');
    const draft = JSON.parse(sessionStorage.getItem(key + ':repeat') ?? 'null');
    if (draft) {
      for (const name of ['customer','phone','address','slot','payment']) form.elements[name].value = draft[name];
      $('#repeat-details').hidden = false;
    }
    const notice = sessionStorage.getItem(key + ':notice');
    if (notice) {feedback.textContent = notice; sessionStorage.removeItem(key + ':notice')}
    function render() {
      const state = read();
      const items = lines(state.cart);
      const checkout = $('#checkout');
      checkout.hidden = !items.length;
      form.querySelector('[type=submit]').disabled = items.some(item => unavailable(state,item.id));
      listElement.innerHTML = items.length ? items.map(item => {
        const out = unavailable(state,item.id);
        return '<div class="row"><div><h3>' + item.name + '</h3><p>' + rub(item.price) +
          ' за порцию' + (out ? ' · Нет в наличии' : '') + '</p></div><label class="field">Количество<input class="quantity" type="number" min="1" max="99" value="' +
          item.count + '" data-quantity="' + item.id + '" aria-label="Количество: ' + item.name + '"' + (out ? ' disabled' : '') +
          '></label><strong>' + rub(item.count * item.price) + '</strong><button type="button" class="btn secondary" data-remove="' +
          item.id + '">Убрать</button></div>';
      }).join('') + '<p class="total">Итого ' + rub(sum(items)) + '</p>' +
        (form.querySelector('[type=submit]').disabled ? '<p class="feedback">Уберите недоступные блюда, чтобы оформить заказ.</p>' : '')
        : '<p>Корзина пуста. <a href="' + files.catalog + '">Перейти в каталог</a></p>';
      navigation();
    }
    listElement.addEventListener('change', event => {
      const input = event.target;
      const id = input.dataset.quantity;
      if (!id) return;
      const state = read();
      if (state.cart[id] && input.value && input.checkValidity()) {
        state.cart[id] = input.valueAsNumber;
        save(state);
      } else feedback.textContent = 'Количество должно быть от 1 до 99.';
      render();
      listElement.querySelector('[data-quantity="' + id + '"]')?.focus();
    });
    listElement.addEventListener('click', event => {
      const id = event.target.dataset.remove;
      if (!id) return;
      const state = read();
      delete state.cart[id];
      save(state);
      feedback.textContent = 'Блюдо удалено.';
      render();
    });
    function submit(event) {
      event.preventDefault();
      const state = read();
      const items = lines(state.cart);
      if (!items.length || items.some(item => unavailable(state,item.id))) {render(); return}
      const order = Object.fromEntries([...new FormData(form)].map(([name,value]) => [name,value.trim()]));
      if (!order.customer || !order.address || order.phone.replace(/\D/g,'').length < 7) {
        feedback.textContent = 'Проверьте имя, телефон и адрес доставки.';
        feedback.scrollIntoView({block:'nearest'});
        return;
      }
      Object.assign(order, {id:state.nextId++, items, status:statuses[0],
        paid: order.payment === 'Демонстрационная онлайн-оплата', createdAt:new Date().toISOString()});
      sessionStorage.removeItem(key + ':repeat');
      state.orders.unshift(order);
      state.cart = {};
      save(state);
      go('success','?id=' + order.id);
    }
    form.addEventListener('submit', submit);
    addEventListener('storage', event => {if (event.key === key) render()});
    render();
  }

  function profile() {
    let tab = params.get('tab') === 'active' ? 'active' : 'history';
    const container = $('#profile-orders');
    function render() {
      for (const button of document.querySelectorAll('[data-tab]')) {
        const active = button.dataset.tab === tab;
        button.setAttribute('aria-pressed',String(active));
        button.classList.toggle('secondary',!active);
      }
      $('#profile-title').textContent = tab === 'active' ? 'Текущие заказы' : 'История заказов';
      const orders = read().orders.filter(order => (order.status === 'Доставлен') === (tab === 'history'));
      container.innerHTML = orders.length ? orders.map(order => '<article class="' + (tab === 'history' ? 'order-card' : 'tracker-box') +
        '"><div><h3>Заказ № ' + order.id + (order.label ? ' — ' + escape(order.label) : '') + '</h3><p>' + list(order.items) + '</p><p>' +
        escape(order.address) + ' · ' + escape(order.slot) + ' · <strong>' + rub(sum(order.items)) + '</strong></p>' +
        (tab === 'history' ? '</div><button class="btn-repeat" data-repeat="' + order.id + '">Повторить заказ</button>'
          : '<p>Текущий статус <strong>' + escape(order.status) + '</strong></p><ol class="steps">' +
            statuses.map((status,i) => '<li' + (i === statuses.indexOf(order.status) ? ' class="done" aria-current="step"' : '') +
              '>' + status + '</li>').join('') + '</ol>' +
            (order.status === 'В пути' && order.eta ? '<p>Ожидаемое время прибытия: <strong>' + escape(order.eta) + '</strong> (демо)</p>' : '') + '</div>') + '</article>').join('') : '<p>Заказов пока нет.</p>';
    }
    $('.tabs').addEventListener('click', event => {
      if (event.target.dataset.tab) {tab = event.target.dataset.tab; render()}
    });
    container.addEventListener('click', event => {
      const state = read();
      const order = state.orders.find(item => item.id === Number(event.target.dataset.repeat));
      if (!order) return;
      const skipped = [];
      for (const item of order.items) {
        if (unavailable(state,item.id)) {skipped.push(item.name); continue}
        const count = (state.cart[item.id] ?? 0) + item.count;
        if (count > 99) skipped.push(item.name + ' — превышен лимит');
        state.cart[item.id] = Math.min(99,count);
      }
      if (skipped.length) sessionStorage.setItem(key + ':notice','Проверьте позиции: ' + skipped.join(', ') + '.');
      sessionStorage.setItem(key + ':repeat', JSON.stringify({customer:order.customer, phone:order.phone,
        address:order.address, slot:order.slot, payment:''}));
      save(state);
      go('cart');
    });
    addEventListener('storage', event => {if (event.key === key) render()});
    render();
  }

  function adminOrders() {
    const listElement = $('#orders');
    const statusSelect = $('#order-status');
    statusSelect.insertAdjacentHTML('beforeend',options(statuses));
    let expanded;
    function render() {
      const query = normalize($('#order-search').value);
      const filter = statusSelect.value;
      const selected = read().orders.filter(order => (!filter || order.status === filter) &&
        normalize([order.id,order.customer,order.address].join(' ')).includes(query)).sort((a,b) => b.id-a.id);
      listElement.innerHTML = selected.length ? selected.map(order => '<article class="row"><div><h3>Заказ № ' + order.id +
        '</h3><p>' + escape(order.address) + ' · ' + escape(order.slot) + '</p><p>' + list(order.items) + ' · ' +
        rub(sum(order.items)) + '</p></div><span class="badge">' + escape(order.status) + '</span><button type="button" class="btn secondary" data-open="' +
        order.id + '" aria-expanded="' + (expanded === order.id) + '">Подробнее</button></article>' +
        (expanded === order.id ? '<form class="tracker-box stack" data-order="' + order.id + '"><h3>Карточка заказа № ' + order.id +
          '</h3><p>' + escape(order.customer) + ' · ' + escape(order.phone) + '</p><p>Оплата: ' + escape(order.payment) + '</p>' +
          (order.status === 'Доставлен' ? '<p>Заказ завершён.</p>' : '<label class="field">Новый статус<select name="status">' +
           options(statuses.slice(statuses.indexOf(order.status))) + '</select></label><button class="btn btn-save">Сохранить статус</button>') +
          '</form>' : '')).join('') : '<p>Заказы не найдены.</p>';
    }
    $('#order-search').addEventListener('input',render);
    statusSelect.addEventListener('change',render);
    listElement.addEventListener('click',event => {
      const id = Number(event.target.dataset.open);
      if (id) {
        expanded = expanded === id ? undefined : id;
        render();
        listElement.querySelector('[data-open="' + id + '"]')?.focus();
      }
    });
    listElement.addEventListener('submit',event => {
      event.preventDefault();
      const state = read();
      const order = state.orders.find(item => item.id === Number(event.target.dataset.order));
      const next = new FormData(event.target).get('status');
      if (order && statuses.indexOf(next) > statuses.indexOf(order.status)) {
        order.status = next;
        save(state);
      }
      render();
    });
    addEventListener('storage', event => {if (event.key === key) render()});
    render();
  }

  function adminCatalog() {
    const form = $('#stock-form');
    const draft = new Map();
    function render() {
      const state = read();
      const query = normalize($('#stock-search').value);
      const matches = dishes.filter(dish => normalize(dish.name).includes(query));
      $('#stock-list').innerHTML = matches.length ? matches.map(dish => {
        const available = draft.get(dish.id) ?? !unavailable(state,dish.id);
        return '<div class="row"><div><h3>' + dish.name + '</h3><p>' + dish.calories + ' ккал · ' + rub(dish.price) +
          '</p></div><label class="check"><input type="checkbox" name="' + dish.id + '"' + (available ? ' checked' : '') +
          '><span>' + (available ? 'В наличии' : 'Нет в наличии') + '</span></label></div>';
      }).join('') : '<p>Блюда не найдены.</p>';
    }
    $('#stock-search').addEventListener('input',render);
    form.addEventListener('change',event => {
      const input = event.target;
      draft.set(input.name,input.checked);
      input.nextElementSibling.textContent = input.checked ? 'В наличии' : 'Нет в наличии';
      $('#stock-feedback').textContent = 'Есть несохранённые изменения.';
    });
    form.addEventListener('submit',event => {
      event.preventDefault();
      const state = read();
      for (const [id,available] of draft) state.stock[id] = available;
      save(state);
      draft.clear();
      render();
      $('#stock-feedback').textContent = 'Наличие сохранено.';
    });
    addEventListener('storage', event => {if (event.key === key) render()});
    render();
  }

  const init = {catalog,cart,profile,'admin-orders':adminOrders,'admin-catalog':adminCatalog,
    login() {
      for (const button of document.querySelectorAll('[data-role]')) button.addEventListener('click', () => {
        const selected = button.dataset.role;
        sessionStorage.setItem(key + ':role',selected);
        const next = params.get('next');
        go(required[next] === selected ? next : selected === 'admin' ? 'admin-orders' : 'catalog');
      });
    },
    success() {
      const order = read().orders.find(item => item.id === Number(params.get('id')));
      $('#confirmation').innerHTML = order ? '<h2>Спасибо за заказ!</h2><p class="total">Заказ № ' + order.id +
        '</p><p>Статус заказа: ' + escape(order.status) + ' · ' + rub(sum(order.items)) + '</p><p>' +
        (order.paid || order.payment === 'Демонстрационная онлайн-оплата' ? '<strong>Статус оплаты: Оплачен</strong><br>' : '') +
        (order.payment === 'При получении' ? 'Оплата при получении' : 'Демонстрационная оплата. Средства не списывались.') +
        '</p><a class="btn secondary" href="' + files.profile + '?tab=active">Перейти к заказам</a>'
        : '<h2>Заказ не найден</h2><a class="btn secondary" href="' + files.profile + '">Личный кабинет</a>';
    }};
  init[page]?.();
})();
