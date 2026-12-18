export const VCOL: Record<string, string> = {
  'Connectadot Learning': '#00A3E0', 'Artico The School': '#8E4FB8', 'Clef Music Learning': '#E5A23A', 'Pitone': '#E05AA0', 'Chapterone Academy': '#13296F',
};
/** Full account names used in tables and pop-ups. The two entities are told apart by their short name. */
export const acctName = (e: { short_name: string; name: string }) => (/^llp$/i.test(e.short_name) || /llp/i.test(e.name) ? 'Chapterone LLP account' : 'Sole proprietary account');
