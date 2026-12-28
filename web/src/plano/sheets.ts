/** The drawing set. Each app is one sheet, and the title block of every app is filled in from here. */
export const SHEETS = {
  expenses: { code: 'TE-01', name: 'Travel expenses' },
  indicators: { code: 'KP-02', name: 'Indicators' },
  timesheets: { code: 'FT-03', name: 'Field timesheets' },
  assistant: { code: 'VA-04', name: 'Voice assistant' },
  portfolio: { code: 'PF-05', name: 'Portfolio' },
} as const;

export type Theme = keyof typeof SHEETS;
export const THEMES = Object.keys(SHEETS) as Theme[];

export const AUTHOR = { name: 'Juan David Urbina', url: 'https://github.com/JuanDavidUrbinaAlmeyda' };
