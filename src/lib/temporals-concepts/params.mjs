// What each concept on /temporals/concepts/ can be set to, and how a value gets in from the outside.
// The form and the address (`?rrule.count=4`) use the same text for a value. parse() takes only what fits the field; anything
// else in a link leaves the default. No text from a link is kept as it came.

const ZONES = [
  'America/Los_Angeles', 'America/New_York', 'America/Sao_Paulo', 'UTC', 'Europe/London', 'Europe/Berlin',
  'Asia/Kolkata', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland',
];
export const WEEKDAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

/** `text` is what the page shows for a value: the value with a unit, or what a function gives. */
const int = (label, min, max, value, unit = '') => ({ type: 'int', label, min, max, value, text: typeof unit === 'function' ? unit : (v) => `${v}${unit}` });
/** `needs` names the field without which this one has no effect. */
const one = (label, options, value, needs) => ({ type: 'one', label, options: options.map((o) => (Array.isArray(o) ? o : [o, o])), value, needs });
const some = (label, options, value) => ({ type: 'some', label, options: options.map((o) => [o, o]), value });
const date = (label, value) => ({ type: 'date', label, min: '1970-01-01', max: '2099-12-31', value });
const person = (n, zone, busyAt) => ({
  [`zone${n}`]: one(`Person ${n}: time zone`, ZONES, zone),
  [`from${n}`]: int(`Person ${n}: works from`, 0, 23, 9, ':00'),
  [`to${n}`]: int(`Person ${n}: works until`, 0, 23, 17, ':00'),
  [`busyAt${n}`]: int(`Person ${n}: busy from`, 0, 23, busyAt, ':00'),
  [`busy${n}`]: one(`Person ${n}: busy for`, [['0', 'not busy'], ['30', '30 minutes'], ['60', '1 hour'], ['120', '2 hours'], ['240', '4 hours']], '30'),
});

/** The first day of the axis for two intervals. Their sliders count the days from it. */
export const FIRST = '2026-01-01';
const january = (v) => `Jan ${v + 1}`;

export const FIELDS = {
  rrule: {
    start: date('Start', '2026-01-01'),
    freq: one('Repeats', [['WEEKLY', 'weekly'], ['MONTHLY', 'monthly']], 'MONTHLY'),
    interval: int('Every … weeks or months', 1, 6, 1),
    days: some('On', WEEKDAYS, ['TU']),
    pick: one('Of those, keep', [['', 'all'], ['1', 'the 1st'], ['2', 'the 2nd'], ['3', 'the 3rd'], ['4', 'the 4th'], ['5', 'the 5th'], ['-1', 'the last']], '2', 'days'),
    count: int('Count', 1, 6, 3),
  },
  intervals: {
    aFrom: int('a: first day', 0, 12, 3, january),
    aDays: int('a: days', 1, 8, 4),
    bFrom: int('b: first day', 0, 12, 5, january),
    bDays: int('b: days', 1, 8, 4),
  },
  meeting: {
    date: date('Day', '2026-03-09'),
    minutes: one('Meeting', [['15', '15 minutes'], ['30', '30 minutes'], ['60', '1 hour'], ['120', '2 hours']], '30'),
    ...person(1, 'America/New_York', 10),
    ...person(2, 'Europe/London', 15),
  },
  anchor: {
    start: date('Start', '2026-01-31'),
    unit: one('Step', [['days', 'days'], ['weeks', 'weeks'], ['months', 'months'], ['years', 'years']], 'months'),
    step: int('Step size', 1, 12, 1),
    count: int('Count', 2, 10, 5),
  },
  backoff: {
    base: int('Base', 1, 10, 1, ' s'),
    factor: one('Factor', ['1', '1.5', '2', '3'], '2'),
    max: int('Max', 1, 120, 30, ' s'),
    attempts: int('Attempts', 1, 10, 7),
    jitter: one('Jitter', ['none', 'equal', 'full'], 'full'),
    seed: int('Random numbers, set', 1, 99, 1),
  },
};

/** The value that `text` stands for in `field`, or undefined if it does not fit. */
export function parse(field, text) {
  if (typeof text !== 'string') return undefined;
  const known = (v) => field.options.some(([value]) => value === v);
  switch (field.type) {
    case 'int': return /^\d{1,3}$/.test(text) && +text >= field.min && +text <= field.max ? +text : undefined;
    case 'one': return known(text) ? text : undefined;
    case 'some': {
      const parts = text === '' ? [] : text.split(',');
      return parts.every(known) ? field.options.map(([v]) => v).filter((v) => parts.includes(v)) : undefined;
    }
    case 'date':
      if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || text < field.min || text > field.max) return undefined;
      try { return Temporal.PlainDate.from(text, { overflow: 'reject' }).toString(); } catch { return undefined; }
  }
}
/** A value as the text that parse() reads. */
export const format = (value) => String(value);

/** Fill in a concept from `get(key)`, which gives a text or nothing. `fallback` is used where the text does not fit. */
export const read = (name, get, fallback = defaults(name)) =>
  Object.fromEntries(Object.entries(FIELDS[name]).map(([key, field]) => [key, parse(field, get(key)) ?? fallback[key]]));
export const defaults = (name) => Object.fromEntries(Object.entries(FIELDS[name]).map(([key, field]) => [key, field.value]));

/**
 * Write the values that differ from the defaults into `query`, and remove the others. The settings of all concepts end up in
 * the order of FIELDS, whatever was changed first, so the same settings give the same link. Other parameters stay.
 */
export function write(query, name, values) {
  for (const [concept, fields] of Object.entries(FIELDS)) {
    for (const [key, field] of Object.entries(fields)) {
      const param = `${concept}.${key}`;
      const text = concept !== name ? query.get(param) : format(values[key]) === format(field.value) ? null : format(values[key]);
      query.delete(param);
      if (text !== null) query.append(param, text);
    }
  }
}
