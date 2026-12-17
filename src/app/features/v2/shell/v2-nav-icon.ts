import { Component, input } from '@angular/core';

import type { V2NavIcon as V2NavIconName } from './v2-nav.config';

// 18px stroke icons of the side menu, paths copied from the "KOLSS CRM v2" canvas
// (Main.dc.html, SIDE MENU). Colour comes from the host's `color`.
@Component({
  selector: 'app-v2-nav-icon',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg width="18" height="18" viewBox="0 0 24 24">
      @switch (name()) {
        @case ('leads') {
          <path d="M4 13l2.5-8h11L20 13" />
          <path d="M4 13v6h16v-6h-5l-1 2h-4l-1-2z" />
        }
        @case ('projects') {
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        }
        @case ('clients') {
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 6.5 0 0 1 13 0" />
          <path d="M16 4.5a3.5 3.5 0 0 1 0 7" />
          <path d="M18 14a6.5 6.5 0 0 1 3.5 6" />
        }
        @case ('meetings-calendar') {
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M3 10h18" />
          <path d="M8 3v4" />
          <path d="M16 3v4" />
        }
        @case ('tasks') {
          <circle cx="12" cy="12" r="9" />
          <path d="M8 12l3 3 5-6" />
        }
        @case ('lead-reports') {
          <path d="M4 20V10" />
          <path d="M10 20V4" />
          <path d="M16 20v-7" />
          <path d="M21 20H3" />
        }
        @case ('funnel-reports') {
          <path d="M3 4h18l-7 8.5V19l-4 2v-8.5z" />
        }
        @case ('accounts') {
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21a8 8 0 0 1 16 0" />
        }
        @case ('platform-settings') {
          <path d="M4 6h10" />
          <path d="M18 6h2" />
          <circle cx="16" cy="6" r="2" />
          <path d="M4 12h4" />
          <path d="M12 12h8" />
          <circle cx="10" cy="12" r="2" />
          <path d="M4 18h10" />
          <path d="M18 18h2" />
          <circle cx="16" cy="18" r="2" />
        }
        @case ('language') {
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18" />
          <path d="M12 3a14 14 0 0 1 0 18a14 14 0 0 1 0-18z" />
        }
        @case ('impersonate') {
          <circle cx="9" cy="8" r="3.5" />
          <path d="M2.5 20a6.5 6.5 0 0 1 11-4.7" />
          <path d="M16 14h6" />
          <path d="M19 11l3 3-3 3" />
        }
        @case ('design-system') {
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <circle cx="17.5" cy="17.5" r="3.5" />
        }
        @case ('hr-calendar') {
          <path
            d="M8 2v4M16 2v4M5 4h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM3 10h18"
          />
        }
        @case ('hr-me') {
          <path d="M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM12 7v5l3 2" />
        }
        @case ('hr-team') {
          <path
            d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 3a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"
          />
        }
        @case ('hr-reports') {
          <path d="M3 3v18h18M8 17v-5M13 17V8M18 17v-9" />
        }
        @case ('hr-settings') {
          <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
        }
        @case ('fin-overview') {
          <rect x="3" y="3" width="7" height="9" rx="1" />
          <rect x="14" y="3" width="7" height="5" rx="1" />
          <rect x="14" y="12" width="7" height="9" rx="1" />
          <rect x="3" y="16" width="7" height="5" rx="1" />
        }
        @case ('fin-entries') {
          <path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />
        }
        @case ('fin-projects') {
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        }
        @case ('fin-owners') {
          <circle cx="9" cy="8" r="3.5" />
          <path d="M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 7M21 20a6 6 0 0 0-4-5.6" />
        }
        @case ('fin-spending') {
          <path d="M21 12a9 9 0 1 1-9-9v9z" />
          <path d="M15 3.5A9 9 0 0 1 20.5 9H15z" />
        }
        @case ('fin-salaries') {
          <path d="M3 7a2 2 0 0 1 2-2h13v4" />
          <path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2zM16 14h.01" />
        }
        @case ('fin-projects-pl') {
          <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
        }
        @case ('fin-import') {
          <path d="M12 15V3M7 8l5-5 5 5M5 21h14" />
        }
        @case ('fin-catalog') {
          <path d="M3 12V4h8l10 10-8 8z" />
          <circle cx="7.5" cy="8.5" r="1.5" />
        }
        @case ('fin-month-close') {
          <rect x="4" y="11" width="16" height="10" rx="2" />
          <path d="M8 11V7a4 4 0 0 1 8 0v4" />
        }
        @case ('logout') {
          <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
          <path d="M10 16l-4-4 4-4" />
          <path d="M6 12h10" />
        }
      }
    </svg>
  `,
  styles: `
    :host {
      display: flex;
      flex-shrink: 0;
    }

    svg {
      display: block;
      fill: none;
      stroke: currentColor;
      stroke-width: 1.75;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class V2NavIcon {
  readonly name = input.required<V2NavIconName>();
}
