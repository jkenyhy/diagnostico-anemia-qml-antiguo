// Íconos SVG de trazo (estilo Lucide, licencia ISC). Decorativos: aria-hidden.
import type { ReactNode } from 'react';

function Svg({ size = 20, children }: { size?: number; children: ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

export const IcAlerta = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></Svg>
);
export const IcCheck = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></Svg>
);
export const IcNeutro = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx="12" cy="12" r="10" /><path d="M8 12h8" /></Svg>
);
export const IcInfo = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></Svg>
);
export const IcGota = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" /></Svg>
);
export const IcMontana = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="m8 3 4 8 5-5 5 15H2L8 3z" /></Svg>
);
export const IcAtomo = ({ size }: { size?: number }) => (
  <Svg size={size}><circle cx="12" cy="12" r="1" /><path d="M20.2 20.2c2.04-2.03.02-7.36-4.5-11.9-4.54-4.52-9.87-6.54-11.9-4.5-2.04 2.03-.02 7.36 4.5 11.9 4.54 4.52 9.87 6.54 11.9 4.5Z" /><path d="M15.7 15.7c4.52-4.54 6.54-9.87 4.5-11.9-2.03-2.04-7.36-.02-11.9 4.5-4.52 4.54-6.54 9.87-4.5 11.9 2.03 2.04 7.36.02 11.9-4.5Z" /></Svg>
);
export const IcFlecha = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M5 12h14" /><path d="m12 5 7 7-7 7" /></Svg>
);
export const IcTabla = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M12 3v18" /><rect width="18" height="18" x="3" y="3" rx="2" /><path d="M3 9h18" /><path d="M3 15h18" /></Svg>
);
export const IcGrafico = ({ size }: { size?: number }) => (
  <Svg size={size}><path d="M3 3v16a2 2 0 0 0 2 2h16" /><circle cx="9" cy="14" r="1.5" /><circle cx="13" cy="9" r="1.5" /><circle cx="18" cy="12" r="1.5" /></Svg>
);
