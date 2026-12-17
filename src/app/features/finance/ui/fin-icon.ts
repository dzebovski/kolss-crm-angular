import { Component, computed, input } from '@angular/core';

// Stroke icons of the KOLSS Finance canvas (paths copied from the boards). Colour from the
// host's `color`; size from the `size` input (px).
const PATHS = {
  bank: ['M3 21h18', 'M5 21V10', 'M19 21V10', 'M9 21V10', 'M15 21V10', 'M12 3l9 5H3z'],
  cash: [
    'M2 8a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z',
    'M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    'M6 12h.01',
    'M18 12h.01',
  ],
  credit: ['M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M2 10h20'],
  owner: ['M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0z', 'M4 21a8 8 0 0 1 16 0'],
  owners: [
    'M12.5 8a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
    'M3 20a6 6 0 0 1 12 0',
    'M16 4.5a3.5 3.5 0 0 1 0 7',
    'M21 20a6 6 0 0 0-4-5.6',
  ],
  client: ['M3 11l9-8 9 8', 'M5 10v11h14V10'],
  legacy: ['M4 4h16v16H4z', 'M9 9h6v6H9z'],
  fuel: [
    'M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16',
    'M3 21h12',
    'M4 10h10',
    'M14 8h3l3 3v7a1.5 1.5 0 0 1-3 0v-3h-3',
  ],
  salary: [
    'M5 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z',
    'M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2',
  ],
  transport: [
    'M3 6h11v10H3z',
    'M14 10h4l3 3v3h-7',
    'M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
    'M19 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0z',
  ],
  production: ['M3 21V10l6 4V10l6 4V6h6v15z'],
  exhibition: ['M3 11v3l12 5V6z', 'M15 9h3a3 3 0 0 1 0 6h-3'],
  purchase: [
    'M10.5 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
    'M19.5 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z',
    'M2 3h3l3 12h11l2-8H6.5',
  ],
  office: ['M6 3h8l4 4v14H6z', 'M9 12h6', 'M9 16h6'],
  rent: [
    'M5 3h14a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z',
    'M9 7h.01',
    'M15 7h.01',
    'M9 11h.01',
    'M15 11h.01',
    'M10 21v-4h4v4',
  ],
  vat: [
    'M19 5L5 19',
    'M9.5 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
    'M19.5 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  ],
  accounting: [
    'M7 2h10a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2z',
    'M8 6h8',
    'M8 11h.01',
    'M12 11h.01',
    'M16 11h.01',
    'M8 15h.01',
    'M12 15h.01',
    'M16 15h.01',
    'M8 19h8',
  ],
  tag: ['M3 12V4h8l10 10-8 8z', 'M9 8.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0z'],
  alert: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', 'M12 7.5v5.5', 'M12 16.5h.01'],
  plus: ['M12 5v14', 'M5 12h14'],
  search: ['M18 11a7 7 0 1 1-14 0 7 7 0 0 1 14 0z', 'M20 20l-3.5-3.5'],
  lock: [
    'M6 11h12a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6a2 2 0 0 1 2-2z',
    'M8 11V7a4 4 0 0 1 8 0v4',
  ],
  camera: [
    'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z',
    'M15.5 13.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z',
  ],
  wallet: ['M3 7a2 2 0 0 1 2-2h13v4', 'M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z', 'M16 14h.01'],
  trash: ['M4 7h16', 'M10 11v6', 'M14 11v6', 'M6 7l1 13h10l1-13', 'M9 7V4h6v3'],
  repeat: [
    'M17 2l4 4-4 4',
    'M3 11V9a3 3 0 0 1 3-3h15',
    'M7 22l-4-4 4-4',
    'M21 13v2a3 3 0 0 1-3 3H3',
  ],
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  back: ['M15 6l-6 6 6 6'],
  arrow: ['M5 12h14', 'M13 6l6 6-6 6'],
  check: ['M5 12l5 5 9-10'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  chevron: ['M6 9l6 6 6-6'],
  upload: ['M12 15V3', 'M7 8l5-5 5 5', 'M5 21h14'],
  download: ['M12 3v12', 'M7 10l5 5 5-5', 'M5 21h14'],
  filter: ['M3 5h18l-7 8v6l-4 2v-8z'],
  receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2z', 'M9 8h6', 'M9 12h6'],
  doc: ['M6 3h8l4 4v14H6z', 'M14 3v4h4'],
  pencil: ['M4 20h4L19 9l-4-4L4 16z'],
  undo: ['M9 14L4 9l5-5', 'M4 9h11a5 5 0 0 1 0 10h-3'],
  calendar: [
    'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z',
    'M3 10h18',
    'M8 3v4',
    'M16 3v4',
  ],
  folder: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M22 20H2'],
  dashboard: ['M3 3h7v9H3z', 'M14 3h7v5h-7z', 'M14 12h7v9h-7z', 'M3 16h7v5H3z'],
} as const satisfies Record<string, readonly string[]>;

export type FinIconName = keyof typeof PATHS;

/** Icon of a category by its code (seed codes, brief §3); unknown codes get the tag. */
const CATEGORY_ICONS: Readonly<Record<string, FinIconName>> = {
  salary: 'salary',
  contractor: 'salary',
  fuel: 'fuel',
  transport: 'transport',
  car: 'transport',
  business_trips: 'transport',
  rent: 'rent',
  office: 'office',
  utilities: 'office',
  phones: 'office',
  software: 'office',
  advertising: 'exhibition',
  exhibition: 'exhibition',
  recruitment: 'exhibition',
  production: 'production',
  purchase: 'purchase',
  materials: 'purchase',
  equipment: 'purchase',
  customs: 'vat',
  vat_taxes: 'vat',
  accounting: 'accounting',
  legal: 'accounting',
  bank_fees: 'bank',
  client_payment: 'client',
  other_income: 'wallet',
};

export function finCategoryIcon(
  code: string | null | undefined,
  icon?: string | null,
): FinIconName {
  if (icon && icon in PATHS) return icon as FinIconName;
  return (code && CATEGORY_ICONS[code]) || 'tag';
}

@Component({
  selector: 'app-fin-icon',
  host: { 'aria-hidden': 'true' },
  template: `
    <svg [attr.width]="size()" [attr.height]="size()" viewBox="0 0 24 24">
      @for (d of paths(); track $index) {
        <path [attr.d]="d" />
      }
    </svg>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
    }

    svg {
      fill: none;
      stroke: currentColor;
      stroke-width: 1.75;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class FinIcon {
  readonly name = input.required<FinIconName>();
  readonly size = input(18);

  protected readonly paths = computed(() => PATHS[this.name()]);
}
