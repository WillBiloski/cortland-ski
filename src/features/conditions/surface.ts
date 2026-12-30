/** The resort's surface codes, from the key on its conditions page. */
const CODES: Record<string, string> = {
  BS: 'bare spots', CL: 'closed', CO: 'corn', FG: 'frozen granular', HP: 'hard pack', IP: 'ice patches',
  IS: 'icy surface', LG: 'loose granular', O: 'open', P: 'powder', PP: 'packed powder', SC: 'spring conditions',
  SM: 'snowmaking', TC: 'thin cover', V: 'variable', WG: 'wet granular', WP: 'wet powder', MG: 'machine groomed',
};

/** "MG, PP" becomes "Machine groomed, packed powder". Unknown codes are left alone. */
export function surfaceWords(codes: string): string {
  if (codes === 'NA') return codes;
  const words = codes.split(/,\s*/).map(c => CODES[c.trim().toUpperCase()] ?? c.trim()).join(', ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}
