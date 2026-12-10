// Colour tones shared by StatTile, icon tiles and chart legends.
// Series tones map to the --series-* tokens in src/css/app.css.
export const TONES = {
  energy: { text: 'text-energy', tile: 'bg-energy/12 text-energy', bar: 'bg-energy' },
  cost: { text: 'text-cost', tile: 'bg-cost/12 text-cost', bar: 'bg-cost' },
  temp: { text: 'text-temp', tile: 'bg-temp/12 text-temp', bar: 'bg-temp' },
  estimate: { text: 'text-estimate', tile: 'bg-estimate/12 text-estimate', bar: 'bg-estimate' },
  neutral: { text: 'text-slate-600', tile: 'bg-slate-100 text-slate-500', bar: 'bg-slate-400' },
  brand: { text: 'text-blue-600', tile: 'bg-blue-50 text-blue-600', bar: 'bg-blue-600' },
}

export const tone = (name) => TONES[name] || TONES.neutral
