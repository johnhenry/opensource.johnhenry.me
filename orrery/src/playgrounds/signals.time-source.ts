import type { Source } from '@johnhenry/css-signals';

export const time = (): Source => ({
  name: 'time',
  properties: { 'time-second': { syntax: '<number>', initialValue: 0 } },
  start({ set, signal, window }) {
    const tick = () => set('time-second', new Date().getSeconds());
    const id = window.setInterval(tick, 1000);
    signal.addEventListener('abort', () => clearInterval(id), { once: true });
    tick();
  },
});
