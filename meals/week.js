// Store local calendar days, not timestamps. Noon keeps day steps away from DST.
const dayKey = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()]
  .map(part => String(part).padStart(2,'0')).join('-');
function plus(date, offset) {
  return new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset,12);
}
const monday = () => {
  const now = new Date();
  return plus(now, -((now.getDay() + 6) % 7));
};
const format = options => new Intl.DateTimeFormat('en-US',options);
const shortDay = format({weekday:'short'});
const shortDate = format({month:'short',day:'numeric'});
const longDate = format({weekday:'long',month:'short',day:'numeric'});
const slotNames = {lunch:'Lunch',dinner:'Dinner'};
function range(start) {
  const end = plus(start,6);
  if (start.getFullYear() !== end.getFullYear()) return shortDate.format(start)+' – '+shortDate.format(end);
  const first = shortDate.format(start);
  const last = start.getMonth() === end.getMonth() ? end.getDate() : shortDate.format(end);
  return first + ' – ' + last + ', ' + end.getFullYear();
}

export function createPlanner({getData, getIdeas, el, button, commitChange, openModal, closeModal,
  wireDialogBehavior, addGroceries, normalizeNameKey, showAlert, navigate, matchesQuery}) {
  let start = monday();
  let inspectedWeek = dayKey(start);
  let today = dayKey(new Date());
  const page = document.getElementById('week');
  const dialog = document.getElementById('plan-dialog');
  const body = dialog.querySelector('.dialog-body');
  const heading = dialog.querySelector('h2');
  wireDialogBehavior(dialog, () => body.replaceChildren());

  function display(title, ...contents) {
    heading.textContent = title;
    body.replaceChildren(...contents);
    if (!dialog.open) openModal(dialog);
    else {
      body.scrollTop = 0;
      heading.focus({preventScroll:true});
    }
  }
  function entries(first) {
    return getData().plan.filter(p => p.date >= dayKey(first) && p.date <= dayKey(plus(first,6)));
  }
  function save(day, slot, meal) {
    const data = getData(), date = dayKey(day);
    const plan = data.plan.filter(p => p.date !== date || p.slot !== slot);
    if (meal) plan.push({date,slot,recipeId:(meal.id || '').slice(0,120),title:meal.title,
      shopping:[...meal.shopping],method:meal.method});
    closeModal(dialog);
    if (plan.length > 1000) {
      showAlert({type:'error',message:'Your calendar is full. Export a backup and remove older meals to make room.'});
      return;
    }
    const message = shortDay.format(day) + ' ' + slot + (meal ? ' · ' + meal.title : ' cleared');
    commitChange({...data,plan},{successStatus:meal ? 'Planned' : 'Removed',onUndoInfo:{previousData:data,message}});
  }

  // The same grid works in either direction. Start with a day or a recipe.
  function grid(first, changeWeek, pick) {
    const root = el('div','calendar');
    const bar = el('div','week-bar');
    const arrow = step => {
      const btn = button(step < 0 ? '‹' : '›','week-arrow',() => changeWeek(plus(first,step*7)));
      btn.setAttribute('aria-label',step < 0 ? 'Previous week' : 'Next week');
      return btn;
    };
    const caption = el('strong','',range(first));
    caption.setAttribute('aria-live','polite');
    bar.append(arrow(-1),caption,arrow(1));
    const headers = el('div','week-line week-columns');
    const reset = button('Today','btn-link',() => changeWeek(monday()));
    const current = dayKey(first) === dayKey(monday());
    headers.append(current ? el('span','','') : reset,el('span','','Lunch'),el('span','','Dinner'));
    root.append(bar,headers);
    const planned = entries(first);
    for (let i=0; i<7; i++) {
      const day = plus(first,i), date = dayKey(day);
      const row = el('div','week-line week-day');
      const label = el('time');
      label.dateTime = date;
      label.append(el('span','',shortDay.format(day)),el('strong','',day.getDate()));
      if (date === dayKey(new Date())) label.setAttribute('aria-current','date');
      row.append(label);
      for (const slot of Object.keys(slotNames)) {
        const meal = planned.find(p => p.date === date && p.slot === slot);
        const cell = button(meal?.title || '+', 'week-slot' + (meal ? ' filled' : ''), () => pick(day,slot,meal));
        cell.dataset.date = date;
        cell.dataset.slot = slot;
        cell.setAttribute('aria-label',longDate.format(day)+' '+slot+' · '+(meal?.title || 'Add meal'));
        row.append(cell);
      }
      root.append(row);
    }
    return root;
  }
  function schedule(idea, first = start) {
    function choose(day,slot,previous) {
      start = first;
      const write = () => save(day,slot,idea);
      if (!previous) return write();
      display(longDate.format(day)+' · '+slotNames[slot],
        el('p','dialog-copy','Replace '+previous.title+' with '+idea.title+'?'),
        button('Replace meal','btn btn-primary',write),
        button('Pick another spot','btn btn-secondary',() => schedule(idea,first)));
    }
    display(idea.title,el('p','dialog-copy','Pick a lunch or dinner for this meal.'),
      grid(first,next => schedule(idea,next),choose));
  }
  function pickMeal(day,slot,previous) {
    const title = longDate.format(day)+' · '+slotNames[slot];
    const form = el('form','custom-meal');
    const input = el('input','text-input');
    input.type = 'search';
    input.maxLength = 120;
    input.placeholder = 'Search or write a meal';
    input.setAttribute('aria-label',input.placeholder);
    const submit = el('button','btn btn-secondary',previous ? 'Replace' : 'Add');
    submit.type = 'submit';
    submit.disabled = true;
    form.append(input,submit);
    const meals = getIdeas().filter(idea => idea.category === 'main');
    const results = el('div','plan-results');
    const status = el('p','dialog-copy');
    form.addEventListener('submit',event => {
      event.preventDefault();
      const name = input.value.trim().replace(/\s+/g,' ');
      if (!name) return;
      const existing = meals.find(m => normalizeNameKey(name) === normalizeNameKey(m.title));
      save(day,slot,existing || {title:name,shopping:[],method:''});
    });
    function search() {
      const query = input.value.trim();
      submit.disabled = !query;
      const list = meals.filter(meal => matchesQuery(meal,query));
      status.textContent = list.length ? (previous ? 'Choose a replacement' : 'Lunch & Dinner ideas') :
        'Use the name above to plan your own meal.';
      results.replaceChildren(...list.map(meal => {
        const option = button('','plan-option',() => save(day,slot,meal));
        const name = el('span','',meal.title);
        const details = [meal.minutes && meal.minutes+' min', meal.matches === 4 ? 'All four' :
          meal.latin ? 'Latin · Try it' : 'Try it'].filter(Boolean);
        name.append(el('small','',details.join(' · ')));
        option.append(name,el('span','','+'));
        return option;
      }));
    }
    input.addEventListener('input',search);
    search();
    const content = [form,status,results];
    if (previous) content.unshift(el('p','dialog-copy','Replacing '+previous.title));
    display(title,...content);
  }
  function viewMeal(day,slot,meal) {
    if (!meal) return pickMeal(day,slot);
    const content = [el('h3','plan-title',meal.title)];
    if (meal.shopping.length) content.push(el('p','plan-items',meal.shopping.join(' · ')));
    if (meal.method) content.push(el('p','dialog-copy',meal.method));
    const idea = meal.recipeId && getIdeas().find(m => m.id === meal.recipeId);
    if (meal.recipeId && !idea) content.push(el('p','recipe-checks','Check current food preferences before making this meal.'));
    if (idea?.serving) content.push(el('p','plan-items',idea.serving.join(' · ')));
    if (idea?.missing?.length) content.push(el('p','plan-items','Not rated yet · '+idea.missing.join(', ')));
    if (idea) for (const note of idea.notes) content.push(el('p','plan-items',note));
    if (meal.shopping.length) content.push(button('Choose groceries','btn btn-primary',() => pickGroceries([meal])));
    const actions = el('div','plan-edit');
    actions.append(button('Change meal','btn btn-secondary',() => pickMeal(day,slot,meal)),
      button('Remove','btn btn-danger-outline',() => save(day,slot,null)));
    content.push(actions);
    display(longDate.format(day)+' · '+slotNames[slot],...content);
  }
  function pickGroceries(meals) {
    const existing = new Map(getData().groceries.map(g => [normalizeNameKey(g.name),g]));
    const names = new Map(meals.flatMap(m => m.shopping).map(name => [normalizeNameKey(name),name]));
    const choices = el('div','shopping-choices');
    const add = button('','btn btn-primary',() => {
      const items = Array.from(choices.querySelectorAll('input:checked'),i => i.value);
      closeModal(dialog);
      if (items.length && !addGroceries(items)) return;
      navigate('groceries');
    });
    function update() {
      const count = choices.querySelectorAll('input:checked').length;
      add.textContent = count ? 'Add '+count+' to groceries' : 'View groceries';
    }
    for (const [key,name] of names) {
      const item = existing.get(key);
      const row = el('label','grocery-item');
      const box = el('input');
      box.type = 'checkbox';
      box.value = name;
      box.checked = !item;
      box.disabled = Boolean(item && !item.done);
      row.append(box,el('span','',name));
      if (item) row.append(el('small','',item.done ? 'Picked up' : 'On list'));
      choices.append(row);
    }
    choices.addEventListener('change',update);
    update();
    display('Choose groceries',el('p','dialog-copy','Uncheck what you have at home.'),choices,add);
  }
  function render() {
    const planned = entries(start);
    const lead = el('div','page-lead');
    const title = el('h2','',dayKey(start) === dayKey(monday()) ? 'This week' : 'Meal plan');
    const count = planned.length;
    const status = count ? count + ' of 14 meals planned' : 'Tap + to pick an idea or write your own meal.';
    lead.append(title,el('p','',status));
    if (planned.some(entry => entry.shopping.length)) {
      lead.append(button('Shop this week','btn btn-primary',() => pickGroceries(planned)));
    }
    page.replaceChildren(lead,grid(start,next => { start=next; render(); },viewMeal));
    const ideas = el('a','week-ideas','Browse meal ideas →');
    ideas.href = '#ideas';
    page.append(ideas);
  }
  document.addEventListener('visibilitychange',() => {
    if (document.hidden || !getData() || today === dayKey(new Date())) return;
    today = dayKey(new Date());
    if (dayKey(start) === inspectedWeek) start = monday();
    inspectedWeek = dayKey(monday());
    if (!page.hidden) render();
  });
  function plannedFor(idea) {
    return entries(start).filter(p => p.recipeId === idea.id).sort((a,b) => a.date.localeCompare(b.date))
      .map(p => shortDate.format(new Date(p.date+'T12:00:00'))+' '+p.slot).join(' · ');
  }
  return {render,schedule,plannedFor};
}
