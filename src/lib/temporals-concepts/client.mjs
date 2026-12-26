// Makes the concepts on /temporals/concepts/ react. Loaded after Temporal is there (see TemporalsConcept.astro).
import { FIELDS, defaults, format, parse, read, write } from './params.mjs';
import { controls, output } from './view.mjs';

let timer;
const pending = new Map();
/** Keep the settings in the address, so that it can be shared. Not on every step of a slider: Safari allows 100 per 30 s. */
function remember(name, values) {
  pending.set(name, values);
  clearTimeout(timer);
  timer = setTimeout(() => {
    const url = new URL(location.href);
    for (const [concept, settings] of pending) write(url.searchParams, concept, settings);
    pending.clear();
    try { history.replaceState(history.state, '', url); } catch { /* the page works without it */ }
  }, 250);
}

export function mount(box) {
  const { concept: name } = box.dataset;
  const form = box.querySelector('form'), say = box.querySelector('.tc-say'), out = box.querySelector('.tc-out');
  const query = new URLSearchParams(location.search);
  let values = read(name, (key) => query.get(`${name}.${key}`));

  const draw = () => {
    const { text, html, pressed } = output(name, values);
    say.innerHTML = text; // the element stays, so that a screen reader hears the change
    out.innerHTML = html;
    for (const b of form.querySelectorAll('[data-relation]')) b.setAttribute('aria-pressed', String(b.dataset.relation === pressed));
    for (const [key, field] of Object.entries(FIELDS[name])) {
      if (field.needs) form.elements[key].disabled = !values[field.needs].length;
      if (field.type !== 'int') continue;
      const shown = field.text(values[key]);
      form.elements[key].setAttribute('aria-valuetext', shown);
      form.elements[key].nextElementSibling.textContent = shown;
    }
  };
  const fill = () => {
    for (const [key, field] of Object.entries(FIELDS[name])) {
      if (field.type === 'some') for (const c of form.querySelectorAll(`[name="${key}"]`)) c.checked = values[key].includes(c.value);
      else form.elements[key].value = format(values[key]);
    }
  };
  const set = (next) => { values = next; fill(); draw(); remember(name, values); };

  form.innerHTML = controls(name, values);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', () => {
    const data = new FormData(form);
    // A date that is being typed is empty or impossible for a while: keep what was there.
    values = read(name, (key) => (FIELDS[name][key].type === 'some' ? data.getAll(key).join(',') : data.get(key)), values);
    draw();
    remember(name, values);
  });
  form.addEventListener('click', (e) => {
    const button = e.target.closest('button');
    if (!button) return;
    if (button.dataset.set) {
      const wanted = new URLSearchParams(button.dataset.set);
      set(read(name, (key) => wanted.get(key), values));
    } else if (button.dataset.tc === 'next') {
      set({ ...values, seed: parse(FIELDS[name].seed, format(values.seed + 1)) ?? FIELDS[name].seed.min });
    } else set(defaults(name));
  });
  draw();
  box.dataset.ready = '';
}
