// Monochrome paths stay sharp on thermal printers without an emoji font.
export const emblem = `<svg role="img" aria-label="Radha Krishna · lotus, peacock feather and flute" viewBox="0 0 150 88" width="100" height="59" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
<path d="M46 55A34 34 0 1 1 109 43" stroke-width="1.3"/>
<path d="M74 61Q95 42 99 5C69 12 60 27 74 44Q96 43 99 5M72 48Q52 37 68 17M81 47Q103 40 104 20"/>
<path d="M78 38C65 25 83 17 92 15Q93 35 78 38Z"/>
<path fill="currentColor" d="M79 33Q73 28 86 22Q87 32 79 33Z"/>
<path d="M52 62Q39 53 50 32Q67 42 58 60M54 62Q29 63 24 42Q39 43 45 52M58 60Q58 44 71 41Q71 55 58 60M45 60L30 56"/>
<g transform="rotate(-12 75 60)"><rect x="12" y="56" width="126" height="9" rx="3" fill="white"/>
<path d="M18 56V65M23 56V65M125 56V65M130 56V65M119 65Q123 77 115 81M119 65Q130 69 128 78"/>
<path stroke-width="4" stroke-dasharray=".1 10" d="M47 60.5H104"/>
<circle cx="114" cy="82" r="2"/><circle cx="128" cy="80" r="2"/></g>
<path d="M48 76Q76 91 105 68M60 75Q75 80 90 72"/></svg>`;
export const prayers = `<svg viewBox="0 0 48 44" width="21" height="20" role="img" aria-label="Folded hands" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">
${["", "translate(48 0) scale(-1 1)"].map((t) => `<g transform="${t}"><path d="M24 25V5Q22 1 20 6L13 23L7 28L15 36Q24 32 24 25ZM18 26L21 17"/><path fill="currentColor" d="M2 31L6 27L17 38L13 42Z"/></g>`).join("")}</svg>`;
