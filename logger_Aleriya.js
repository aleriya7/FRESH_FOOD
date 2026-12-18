// Журнал действий и таймер одной попытки. Данные хранятся во вкладке.
(() => {
  const key = 'fresh-food-lab8:run';
  const read = () => JSON.parse(sessionStorage.getItem(key) ?? 'null');
  function download() {
    const run = read();
    if (!run?.events?.length) return;
    const [scenario, attempt] = run.attempt?.split('-') ?? [];
    const label = scenario ? run.person : 'Без серии';
    const data = [['серия','сценарий','попытка','время_utc','секунды_от_начала','страница','действие','элемент','результат'],
      ...run.events.map(event => [label,scenario ? 'С' + scenario : '',attempt,...event])];
    // UTF-8 с BOM и разделитель «;» для открытия в русскоязычном Excel.
    const csv = '\uFEFF' + data.map(row => row.map(value => {
      const raw = String(value ?? '');
      const text = /^[=+@-]/.test(raw) ? "'" + raw : raw;
      return '"' + text.replaceAll('"','""') + '"';
    }).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const filenameLabel = label.replace(/[^\p{L}\d-]+/gu,'_');
    a.download = 'UX_' + filenameLabel + '_' + (scenario ? 'С' + scenario + '_' + attempt : 'свободный') + '_' +
      new Date(run.startedAt).toISOString().replace(/[:.]/g,'-') + '.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href),1000);
  }
  window.freshFoodLog = {download};

  if (!document.body.dataset.page) return;
  let run = read();
  if (!run) run = {person:'Без серии',clicks:0,events:[]};

  const save = () => sessionStorage.setItem(key,JSON.stringify(run));
  const page = document.body.dataset.page;
  const record = (action,target='',outcome='') => {
    const at = Date.now();
    run.events.push([new Date(at).toISOString(),((at-run.startedAt)/1000).toFixed(2).replace('.',','),page,action,target,outcome]);
    save();
  };
  if (run.startedAt == null) run.startedAt = Date.now();
  run.events ??= [];
  record('открытие страницы', document.title);
  const navigation = performance.getEntriesByType('navigation')[0];
  if (navigation?.type === 'back_forward') record('переход по истории');
  document.addEventListener('DOMContentLoaded',() => {
    const confirmation = document.querySelector('#confirmation')?.textContent ?? '';
    if (confirmation.includes('Спасибо за заказ')) {
      record('подтверждение заказа',confirmation.match(/Заказ №\s*\d+/)?.[0],
        confirmation.includes('Оплачен') ? 'Оплачен' : 'При получении');
    }
  });
  const panel = document.createElement('aside');
  panel.id = 'ux-log-panel';
  panel.setAttribute('aria-label','Журнал тестирования');
  panel.innerHTML = '<button type="button">Скачать лог (CSV)</button><button type="button">Сбросить лог</button>';
  const [saveButton,resetButton] = panel.querySelectorAll('button');
  saveButton.addEventListener('click',download);
  resetButton.addEventListener('click',() => {
    const {id,person,attempt} = read() ?? run;
    sessionStorage.setItem(key,JSON.stringify({id,person,attempt,clicks:0,events:[]}));
    location.reload();
  });
  document.body.append(panel);

  function describe(element) {
    const control = element.closest('button,a,input,select');
    if (!control) return element.tagName.toLowerCase();
    if (control.matches('input,select')) return control.name || control.id || control.tagName.toLowerCase();
    return control.getAttribute('aria-label') || control.textContent.trim().replace(/\s+/g,' ').slice(0,80);
  }

  document.addEventListener('click',event => {
    if (!event.isTrusted || event.detail === 0 || event.target.closest('#ux-log-panel')) return;
    const label = event.target.closest('label');
    // Нативное перенаправление клика с подписи на элемент может создать второе событие.
    if (label?.control && !label.control.contains(event.target)) return;
    const target = event.target;
    const action = target.closest('[data-dish]') ? 'открытие карточки' :
      target.closest('[data-add]') ? 'добавление в корзину' :
      target.closest('[data-repeat]') ? 'повтор заказа' :
      target.closest('[data-tab=active]') ? 'открытие текущих заказов' : 'клик';
    run.clicks++;
    record(action,describe(target));
  },true);

  document.addEventListener('change',event => {
    const input = event.target;
    if (input.form?.id === 'filters') {
      const safeValues = ['min','max','price','category','sort','lactose'];
      const value = input.type === 'checkbox' ? (input.checked ? 'да' : 'нет') : input.value;
      record('изменение фильтра',input.name,safeValues.includes(input.name) ? value : '');
    } else if (input.form?.id === 'order-form') {
      record('заполнение формы',input.name,['slot','payment'].includes(input.name) ? input.value : '');
    }
  });

  addEventListener('pageshow',event => {
    if (!event.persisted) return;
    const current = read();
    if (current?.startedAt !== run.startedAt || current.elapsed != null) {
      location.reload();
      return;
    }
    run = current;
    record('переход по истории',document.title);
  });
})();
