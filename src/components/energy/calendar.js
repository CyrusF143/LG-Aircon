// Shared classes for reka-ui calendars (DayField, DayRangeField).
export const cal = {
  header: 'mb-2 flex items-center justify-between gap-2',
  heading: 'text-sm font-semibold text-ink',
  nav: 'focus-ring inline-flex size-8 cursor-pointer items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-ink disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4',
  grid: 'w-full border-collapse select-none',
  headCell: 'pb-1 text-center text-[11px] font-medium uppercase text-slate-400',
  cell: 'p-0 text-center',
  // Day button: states come from reka's data attributes.
  day: [
    'focus-ring relative mx-auto flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm tabular-nums text-ink transition',
    'hover:bg-slate-100',
    'data-[today]:font-semibold data-[today]:text-blue-600',
    'data-[outside-view]:text-slate-300',
    'data-[disabled]:pointer-events-none data-[disabled]:text-slate-300 data-[unavailable]:pointer-events-none data-[unavailable]:text-slate-300 data-[unavailable]:line-through',
    'data-[selected]:bg-brand data-[selected]:text-brand-foreground data-[selected]:hover:bg-brand/90',
  ].join(' '),
  // Range extras: the days between ends get a soft fill.
  rangeDay: [
    'data-[highlighted]:bg-sky-100',
    'data-[selected]:not-data-[selection-start]:not-data-[selection-end]:bg-sky-100 data-[selected]:not-data-[selection-start]:not-data-[selection-end]:text-ink',
    'data-[selection-start]:bg-brand data-[selection-start]:text-brand-foreground data-[selection-end]:bg-brand data-[selection-end]:text-brand-foreground',
  ].join(' '),
  preset:
    'focus-ring cursor-pointer whitespace-nowrap rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-ink aria-pressed:bg-sky-50 aria-pressed:text-blue-700',
}
