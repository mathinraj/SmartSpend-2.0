/**
 * Traky's owl, from `branding/traky/` (traky-h-owl.svg and traky-mono.svg). Edit the SVGs there and copy
 * them here; the tab bar uses `assets/images/traky-tab.png`, exported from the one-colour version.
 */

/** Full colour, on its purple circle: Traky's avatar in the chat. */
export const TRAKY_AVATAR_XML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <circle cx="64" cy="64" r="64" fill="#6C5CE7"/>
  <path d="M33 48l5-20 18 14z" fill="#FFFFFF"/>
  <path d="M95 48l-5-20-18 14z" fill="#FFFFFF"/>
  <rect x="30" y="34" width="68" height="68" rx="32" fill="#FFFFFF"/>
  <circle cx="50" cy="62" r="13" fill="#6C5CE7"/>
  <circle cx="78" cy="62" r="13" fill="#6C5CE7"/>
  <circle cx="52" cy="61" r="5" fill="#FFFFFF"/>
  <circle cx="80" cy="61" r="5" fill="#FFFFFF"/>
  <path d="M59 75h10l-5 8z" fill="#FDCB6E"/>
  <path d="M50 90l5 4 5-4M68 90l5 4 5-4" fill="none" stroke="#A29BFE" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

/** One colour (`currentColor`), eyes and beak cut out: an icon like the others. */
export const TRAKY_GLYPH_XML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="22 22 84 84">
  <defs>
    <mask id="cut">
      <rect x="0" y="0" width="128" height="128" fill="#FFFFFF"/>
      <circle cx="50" cy="62" r="13" fill="#000000"/>
      <circle cx="78" cy="62" r="13" fill="#000000"/>
      <path d="M59 75h10l-5 8z" fill="#000000"/>
    </mask>
  </defs>
  <g fill="currentColor" mask="url(#cut)">
    <path d="M33 48l5-20 18 14z"/>
    <path d="M95 48l-5-20-18 14z"/>
    <rect x="30" y="34" width="68" height="68" rx="32"/>
  </g>
  <circle cx="52" cy="61" r="5" fill="currentColor"/>
  <circle cx="80" cy="61" r="5" fill="currentColor"/>
</svg>`;
