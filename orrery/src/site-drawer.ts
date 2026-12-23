/**
 * The site drawer: one header-toggleable, slide-in-from-the-right overlay
 * with a tab strip, "Planets" | "Settings":
 *  - Planets is the "All planets" grid of room cards (markup and behaviour
 *    from src/home.ts);
 *  - Settings is renderSettings() from src/settings.ts, mounted into this
 *    drawer's own pane. `#/settings` opens the drawer on this tab.
 *
 * The drawer is created on open and destroyed on close. The Settings tab's
 * renderSettings() call and its cleanup both happen inside open()/close(), so
 * the theme-change subscription only runs while the drawer is open.
 *
 * It is a modal dialog: opening moves focus into it, Tab stays inside it,
 * and closing returns focus to whatever had it before.
 */
import { playgrounds, playgroundsAlphabetical } from './registry';
import { getRoomTests } from './bus';
import { roomCardHtml, wireRoomCardInteractions, applyBuildTimeFallback } from './home';
import { renderSettings } from './settings';
import './site-drawer.css';

export type SiteDrawerTab = 'planets' | 'settings';

let root: HTMLElement | null = null;
let ac: AbortController | null = null;
let settingsCleanup: (() => void) | null = null;
let activeTab: SiteDrawerTab = 'planets';
/** What had focus when the drawer opened; it gets focus back on close. */
let opener: HTMLElement | null = null;

function close(): void {
  ac?.abort();
  ac = null;
  if (settingsCleanup) { try { settingsCleanup(); } catch {} settingsCleanup = null; }
  const hadFocus = !!root?.contains(document.activeElement);
  root?.remove();
  root = null;
  document.removeEventListener('keydown', onKeydown);
  if (hadFocus && opener?.isConnected) opener.focus();
  opener = null;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function onKeydown(ev: KeyboardEvent): void {
  if (ev.key === 'Escape') { close(); return; }
  if (ev.key !== 'Tab' || !root) return;
  // Keep Tab inside the drawer while it is open.
  const stops = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
  if (!stops.length) return;
  const first = stops[0], last = stops[stops.length - 1];
  const at = document.activeElement as HTMLElement | null;
  if (!at || !root.contains(at)) { ev.preventDefault(); first.focus(); }
  else if (ev.shiftKey && at === first) { ev.preventDefault(); last.focus(); }
  else if (!ev.shiftKey && at === last) { ev.preventDefault(); first.focus(); }
}

function setActiveTab(tab: SiteDrawerTab): void {
  if (!root) return;
  activeTab = tab;
  const tabs = root.querySelectorAll<HTMLButtonElement>('.sdw-tab');
  tabs.forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
    btn.tabIndex = active ? 0 : -1;
  });
  const panes = root.querySelectorAll<HTMLElement>('.sdw-pane');
  panes.forEach((pane) => { pane.hidden = pane.dataset.tab !== tab; });
}

/** Open the drawer to a given tab (defaults to whichever tab was last active, 'planets' on first open). */
export function openSiteDrawer(tab?: SiteDrawerTab): void {
  if (tab) activeTab = tab;

  if (root) { setActiveTab(activeTab); return; }

  opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  ac = new AbortController();
  const signal = ac.signal;
  const roomTests = getRoomTests();

  root = document.createElement('div');
  root.className = 'site-drawer-overlay';
  // Start the drawer (backdrop + panel) right below the real, currently-rendered
  // topbar height -- not overlapping it -- so the topbar's own drawer-toggle
  // button stays clickable (re-toggle) at the same time as this drawer's own
  // .sdw-close button, which lives in the same top-right corner. Measured live
  // (not a fixed px) since the topbar can wrap to two lines on narrow viewports
  // (base.css's `.topbar { flex-wrap: wrap; }`). See site-drawer.css's comment.
  const topbarH = document.querySelector('orrery-topbar .topbar')?.getBoundingClientRect().height;
  if (topbarH) root.style.top = `${topbarH}px`;
  root.innerHTML = `
    <aside class="site-drawer" role="dialog" aria-modal="true" aria-label="Planets and settings">
      <div class="sdw-head">
        <b>ORRERY</b>
        <span class="spacer"></span>
        <button class="tb-btn sdw-close" type="button" aria-label="Close">&#10005;</button>
      </div>
      <div class="sdw-tabs" role="tablist">
        <button class="sdw-tab" type="button" role="tab" id="sdw-tab-planets" aria-controls="sdw-pane-planets" data-tab="planets">Planets</button>
        <button class="sdw-tab" type="button" role="tab" id="sdw-tab-settings" aria-controls="sdw-pane-settings" data-tab="settings">Settings</button>
      </div>
      <div class="sdw-body">
        <div class="sdw-pane" role="tabpanel" id="sdw-pane-planets" aria-labelledby="sdw-tab-planets" data-tab="planets">
          <div class="rooms">
            ${playgroundsAlphabetical.map(e => roomCardHtml(e, roomTests)).join('')}
          </div>
        </div>
        <div class="sdw-pane settings-pane" role="tabpanel" id="sdw-pane-settings" aria-labelledby="sdw-tab-settings" data-tab="settings"></div>
      </div>
    </aside>`;
  document.body.appendChild(root);

  const aside = root.querySelector('.site-drawer') as HTMLElement;
  root.addEventListener('click', ev => { if (ev.target === root) close(); }, { signal });
  root.querySelector('.sdw-close')!.addEventListener('click', close, { signal });
  root.querySelectorAll<HTMLButtonElement>('.sdw-tab').forEach((btn) => {
    btn.addEventListener('click', () => setActiveTab(btn.dataset.tab as SiteDrawerTab), { signal });
    // Arrow keys move between the two tabs, as in any tab list.
    btn.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
      const next: SiteDrawerTab = activeTab === 'planets' ? 'settings' : 'planets';
      setActiveTab(next);
      root?.querySelector<HTMLButtonElement>(`.sdw-tab[data-tab="${next}"]`)?.focus();
    }, { signal });
  });
  document.addEventListener('keydown', onKeydown);

  const planetsPane = aside.querySelector('.sdw-pane[data-tab="planets"]') as HTMLElement;
  wireRoomCardInteractions(planetsPane, signal);
  void applyBuildTimeFallback(planetsPane, playgrounds, roomTests, signal);

  // Picking a planet (or its test badge / companion plug, both of which
  // also navigate elsewhere) should dismiss the drawer, not leave it
  // sitting open over the room you just chose.
  planetsPane.addEventListener('click', ev => {
    if ((ev.target as Element | null)?.closest('.room-card')) close();
  }, { signal });

  const settingsPane = aside.querySelector('.sdw-pane[data-tab="settings"]') as HTMLElement;
  settingsCleanup = renderSettings(settingsPane);

  setActiveTab(activeTab);
  root.querySelector<HTMLButtonElement>('.sdw-tab.active')?.focus();
}

/** Open the drawer, or close it if it's already open (a toggle) -- opens to whichever tab was last active. */
export function toggleSiteDrawer(): void {
  if (root) { close(); return; }
  openSiteDrawer();
}
