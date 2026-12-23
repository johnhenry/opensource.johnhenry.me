// theme-toggle.js ships no types; only the Circuit Gallery imports it.
declare module '@erisera-code/circuit/theme-toggle.js' {
  export function initThemeToggle(opts?: {
    root?: HTMLElement;
    button?: HTMLElement;
    useDataAttribute?: boolean;
  }): { get(): string; set(mode: 'system' | 'dark' | 'light'): void };
}
