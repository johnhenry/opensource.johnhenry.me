// Draws the concepts of /temporals/concepts/ as HTML text, at build time and in the browser alike. It places what model.mjs
// computed and decides nothing about dates itself. Every value goes through esc(), whatever it is.
import { compute, relationSettings } from './model.mjs';
import { FIELDS, format } from './params.mjs';

export const esc = (value) => String(value).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fmt = (d, options) => esc(d.toLocaleString('en-US', options));
const monthDay = (d) => fmt(d, { month: 'short', day: 'numeric' });
const fullDate = (d) => fmt(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
const hhmm = (t) => esc(t.toString().match(/(?:^|T)(\d\d:\d\d)/)[1]);
const seconds = (n) => Number(n.toFixed(2));
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const percent = (part, whole) => Number(((part / whole) * 100).toFixed(3));
const code = (text) => `<pre class="tc-code"><code>${esc(text)}</code></pre>`;
const chips = (items) => `<ul class="tc-chips">${items.map((i) => `<li>${i}</li>`).join('')}</ul>`;

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function rrule(p) {
  const { from, rule, allowedRule, picks, result, months, allowed } = compute.rrule(p);
  const has = (list, d) => list.some((x) => x.equals(d));
  const month = (first) => {
    const cells = Array.from({ length: first.daysInMonth }, (_, i) => first.with({ day: i + 1 })).map((d) => {
      const kind = has(result, d) ? 'tc-hit' : has(allowed, d) ? 'tc-maybe' : Temporal.PlainDate.compare(d, from) < 0 ? 'tc-past' : '';
      return `<span class="${kind}"${d.day === 1 ? ` style="grid-column:${d.dayOfWeek}"` : ''}>${d.day}</span>`;
    });
    return `<div class="tc-month"><b>${fmt(first, { month: 'long', year: 'numeric' })}</b><div class="tc-days">${DAY_LETTERS.map((l) => `<i>${l}</i>`).join('')}${cells.join('')}</div></div>`;
  };
  return {
    text: `${result.length} dates: ${result.map(fullDate).join('; ')}.`,
    figure: `<p class="tc-key"><span class="tc-hit">day</span> in the result${picks ? ` <span class="tc-maybe">day</span> also allowed by <code>${esc(allowedRule)}</code>, ${plural(allowed.length, 'day')} in all` : ''}. Months without a result are left out.</p>
      <div class="tc-months">${months.map(month).join('')}</div>`,
    code: `recurFromString(\n  "${rule}",\n  Temporal.PlainDate.from("${from}"),\n).toArray();`,
  };
}

/** Bars on a line. Every bar is [start, end] as a part of the whole, a class, and a title. */
const track = (bars) => `<div class="tc-track">${bars.map(([start, end, kind, title = '']) =>
  `<span class="tc-bar ${kind}" style="left:${percent(start, 1)}%;width:${percent(end - start, 1)}%"${title && ` title="${title}"`}></span>`).join('')}</div>`;
const ticks = (labels) => `<div class="tc-ticks" aria-hidden="true">${labels.map(([at, label]) => `<span style="left:${percent(at, 1)}%">${label}</span>`).join('')}</div>`;
const row = (name, html) => `<div class="tc-row"><span class="tc-name">${name}</span>${html}</div>`;

const spanText = (i) => `${monthDay(i.start)} to ${monthDay(i.end)}`;
const setText = (set) => set.intervals.length ? set.intervals.map(spanText).join(', ') : 'nothing';
function intervals(p) {
  const m = compute.intervals(p);
  const whole = m.axis[0].until(m.axis.at(-1)).days;
  const x = (d) => m.axis[0].until(d).days / whole;
  const bars = (list, kind) => track(list.map((i) => [x(i.start), x(i.end), kind, spanText(i)]));
  const relation = esc(m.relation), inverse = esc(m.inverse);
  return {
    text: `<code>a.relation(b)</code> is <strong>${relation}</strong>, <code>b.relation(a)</code> is <strong>${inverse}</strong>. a: ${spanText(m.a)}. b: ${spanText(m.b)}. In both: ${setText(m.intersection)}. Only in a: ${setText(m.aMinusB)}. Only in b: ${setText(m.bMinusA)}.`,
    figure: `${row('', ticks(m.axis.filter((_, i) => i % 4 === 0).map((d) => [x(d), monthDay(d)])))}
      ${row('a', bars([m.a], 'tc-a'))}${row('b', bars([m.b], 'tc-b'))}
      ${row('a or b', bars(m.union.intervals, 'tc-c'))}${row('a and b', bars(m.intersection.intervals, 'tc-c'))}
      ${row('a without b', bars(m.aMinusB.intervals, 'tc-c'))}${row('b without a', bars(m.bMinusA.intervals, 'tc-c'))}`,
    code: `const a = Interval.from("${m.a}");
const b = Interval.from("${m.b}");
a.relation(b); // "${m.relation}"
const [setA, setB] = [IntervalSet.from([a]), IntervalSet.from([b])];
setA.union(setB); setA.intersection(setB); setA.difference(setB);`,
    pressed: m.relation,
  };
}

const zoneName = (zone) => esc(zone.split('/').at(-1).replaceAll('_', ' '));
function meeting(p) {
  const { within, duration, ticks: marks, people, slots } = compute.meeting(p);
  const ms = (t) => t.epochMilliseconds;
  const x = (t) => (ms(t) - ms(within.start)) / (ms(within.end) - ms(within.start));
  const bars = (list, kind, zone, what) => list.map((i) => [i.start, i.end].map((t) => t.withTimeZone(zone))).map(([s, e]) =>
    [Math.max(0, x(s)), Math.min(1, x(e)), kind, `${what} ${hhmm(s)} to ${hhmm(e)}`]).filter(([s, e]) => e > s);
  const date = within.start.toPlainDate();
  // The other person's day can be the one before or after; say so.
  const local = (t, zone) => {
    const z = t.withTimeZone(zone), days = date.until(z.toPlainDate()).days;
    return `${hhmm(z)}${days ? ` (${monthDay(z)})` : ''}`;
  };
  const list = slots.map((s) => people.map((q) => `${zoneName(q.timeZone)} ${local(s.start, q.timeZone)} to ${local(s.end, q.timeZone)}`).join(', '));
  const off = people.filter((q) => !q.work.intervals.length).map((q) => zoneName(q.timeZone));
  const needs = duration.minutes < 60 ? plural(duration.minutes, 'minute') : plural(duration.minutes / 60, 'hour');
  return {
    text: `${fullDate(date)}, ${plural(slots.length, 'free window')} of at least ${needs}${slots.length ? '' : off.length ? `: ${[...new Set(off)].join(' and ')} not at work that day` : ''}.`,
    figure: `${people.map((q) => row(zoneName(q.timeZone), `<div class="tc-lane">${ticks(marks.slice(0, -1).map((t) => [x(t), hhmm(t.withTimeZone(q.timeZone))]))}${track([...bars(q.work.intervals, 'tc-work', q.timeZone, 'works'), ...bars(q.busy.intervals, 'tc-busy', q.timeZone, 'busy')])}</div>`)).join('')}
      ${row('Both free', track(bars(slots, 'tc-free', within.start.timeZoneId, 'free')))}
      <p class="tc-key"><span class="tc-work">work</span> <span class="tc-busy">busy</span> <span class="tc-free">meeting possible</span></p>${list.length ? chips(list) : ''}`,
    code: `const participants = [
${people.map((q) => `  {
    timeZone: "${q.timeZone}",
    hours: new WorkingHours({ windows: [["${q.window.join('", "')}"]] }),${q.busy.intervals.length ? `\n    busy: IntervalSet.from([Interval.from("${q.busy.intervals[0]}")]),` : ''}
  },`).join('\n')}
];
const within = Interval.from("${within}");
meetingSlots({ participants, within, duration: { minutes: ${duration.minutes} } });`,
  };
}

function anchor(p) {
  const { from, by, count, freq, ranged, chained, recurred } = compute.anchor(p);
  const end = [...ranged, ...chained].reduce((a, b) => (Temporal.PlainDate.compare(a, b) < 0 ? b : a));
  const whole = from.until(end).days;
  const x = (d) => from.until(d).days / whole;
  const inRange = (d) => ranged.some((r) => r.equals(d));
  const dots = (list) => `<div class="tc-track tc-dots">${list.map((d) => `<span class="tc-dot ${inRange(d) ? 'tc-a' : 'tc-off'}" style="left:${percent(x(d), 1)}%" title="${fullDate(d)}"></span>`).join('')}</div>`;
  const different = chained.filter((d, i) => !d.equals(ranged[i])).length;
  const [unit] = Object.keys(by);
  return {
    text: `Counting from the start and adding to the last result ${different ? `differ in ${different} of ${count} dates` : 'give the same dates here'}. <code>recur</code> ${recurred.length === count ? 'gives as many dates' : `gives ${recurred.length} of them, only where the day exists`}.`,
    figure: `${row('range', dots(ranged))}${row('last + step', dots(chained))}${row('recur', dots(recurred))}
      <div class="tc-scroll" tabindex="0" role="region" aria-label="The dates as a table"><table class="tc-table"><thead><tr><th scope="col">#</th><th scope="col">range, from the start</th><th scope="col">last result + step</th><th scope="col">recur</th></tr></thead><tbody>${ranged.map((d, i) =>
        `<tr><th scope="row">${i + 1}</th><td>${fullDate(d)}</td><td${chained[i].equals(d) ? '' : ' class="tc-differs"'}>${fullDate(chained[i])}${chained[i].equals(d) ? '' : ' (differs)'}</td><td>${recurred.some((r) => r.equals(d)) ? fullDate(d) : 'no date'}</td></tr>`).join('')}</tbody></table></div>`,
    code: `const start = Temporal.PlainDate.from("${from}");
range({ start, step: { ${unit}: ${by[unit]} }, count: ${count} }).toArray();
// adding to the last result instead
let d = start; // then, ${count - 1} times: d = d.add({ ${unit}: ${by[unit]} })
recur({ start, freq: "${freq}", interval: ${by[unit]}, until: Temporal.PlainDate.from("${ranged.at(-1)}") }).toArray();`,
  };
}

/** Round numbers up to at least `top`, at most six of them. */
function scale(top) {
  const power = 10 ** Math.floor(Math.log10(top));
  const step = [0.1, 0.2, 0.5, 1, 2].map((n) => n * power).find((s) => top / s <= 5);
  return Array.from({ length: Math.ceil(top / step - 1e-9) + 1 }, (_, i) => seconds(i * step));
}
function backoff(p) {
  const { options, jitter, plain, clients } = compute.backoff(p);
  const lines = scale(Math.max(...plain));
  const y = (s) => percent(s, lines.at(-1));
  const total = seconds(plain.reduce((a, b) => a + b, 0));
  const flat = clients.flat();
  return {
    text: `Without jitter the delays are ${plain.map(seconds).join(', ')} seconds, ${total} seconds in all.${flat.length ? ` With <code>${esc(jitter)}</code> jitter, ${plural(clients.length, 'client')} wait between ${seconds(Math.min(...flat))} and ${seconds(Math.max(...flat))} seconds before a new attempt.` : ''}`,
    figure: `<div class="tc-chart" aria-hidden="true"><span class="tc-unit">seconds</span>
      <div class="tc-plot">${lines.map((s) => `<span class="tc-line" style="bottom:${y(s)}%"><i>${s}</i></span>`).join('')}
      ${plain.map((s, i) => `<div class="tc-col" style="left:${percent(i, plain.length)}%;width:${percent(1, plain.length)}%"><span class="tc-stem" style="height:${y(s)}%" title="${seconds(s)} s"></span>${clients.map((c, n) =>
        `<span class="tc-dot tc-a" style="left:${percent(n + 1, clients.length + 1)}%;bottom:${y(c[i])}%" title="client ${n + 1}: ${seconds(c[i])} s"></span>`).join('')}<b>${i + 1}</b></div>`).join('')}</div>
      <span class="tc-below">attempt</span></div>
      <p class="tc-key"><span class="tc-stemkey">bar</span> delay without jitter${flat.length ? ` <span class="tc-dotkey tc-a"></span> one client` : ''}</p>`,
    code: `backoff({
  base: { seconds: ${options.base.seconds} }, factor: ${options.factor}, max: { seconds: ${options.max.seconds} },
  attempts: ${options.attempts}, jitter: "${jitter}",
}).toArray();`,
  };
}

const views = { rrule, intervals, meeting, anchor, backoff };
/** What a concept shows for `values`: `text`, a sentence with the result; `html`, the drawing and the code; and `pressed`, the relation button to mark. */
export function output(name, values) {
  try {
    const { text, figure, code: source, pressed } = views[name](values);
    return { text, html: `<div class="tc-figure">${figure}</div>${code(source)}`, pressed };
  } catch (error) {
    // A rule that no date fits.
    return { text: `<strong>No result.</strong> ${esc(error.message)}`, html: '' };
  }
}

/** The form fields of a concept. Their names are the parameters of the address. */
export function controls(name, values) {
  return Object.entries(FIELDS[name]).map(([key, field]) => {
    const id = `tc-${name}-${key}`, common = `id="${id}" name="${key}"`, value = values[key], label = esc(field.label);
    switch (field.type) {
      case 'int': return `<div class="tc-field"><label for="${id}">${label}</label><input type="range" ${common} min="${field.min}" max="${field.max}" value="${esc(value)}" aria-valuetext="${esc(field.text(value))}"><span class="tc-value" aria-hidden="true">${esc(field.text(value))}</span></div>`;
      case 'one': return `<div class="tc-field"><label for="${id}">${label}</label><select ${common}${field.needs && !values[field.needs].length ? ' disabled' : ''}>${field.options.map(([v, text]) => `<option value="${esc(v)}"${v === value ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></div>`;
      case 'date': return `<div class="tc-field"><label for="${id}">${label}</label><input type="date" ${common} min="${field.min}" max="${field.max}" value="${esc(value)}" required></div>`;
      case 'some': return `<fieldset class="tc-field"><legend>${label}</legend><div class="tc-checks">${field.options.map(([v, text]) => `<label><input type="checkbox" name="${key}" value="${esc(v)}"${value.includes(v) ? ' checked' : ''}>${esc(text)}</label>`).join('')}</div></fieldset>`;
    }
  }).join('') + (name === 'intervals' ? relationButtons() : '') + `<div class="tc-buttons">${name === 'backoff' ? '<button type="button" data-tc="next">Other random numbers</button>' : ''}<button type="button" data-tc="reset">Reset</button></div>`;
}
const relationButtons = () => `<div class="tc-buttons tc-relations" role="group" aria-label="Show a relation">${relationSettings().map(({ relation, set }) =>
  `<button type="button" aria-pressed="false" data-relation="${esc(relation)}" data-set="${esc(Object.entries(set).map(([k, v]) => `${k}=${format(v)}`).join('&'))}">${esc(relation)}</button>`).join('')}</div>`;
