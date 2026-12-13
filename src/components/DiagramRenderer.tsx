import React, { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface DiagramRendererProps {
  image: string | null;
  diagramKey?: string;
  alt: string;
}

/**
 * Renders either a local compressed question image asset (with graceful fallback)
 * or a crisp high-contrast inline scientific SVG diagram for sample diagram questions.
 */
export const DiagramRenderer: React.FC<DiagramRendererProps> = ({
  image,
  diagramKey,
  alt,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [image]);

  const resolvedSrc = image
    ? image.startsWith('http') || image.startsWith('/') || image.startsWith('data:')
      ? image
      : `/${image}`
    : null;

  if (resolvedSrc && !imgError) {
    return (
      <figure className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-3 flex flex-col items-center">
        <img
          src={resolvedSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="max-h-64 w-auto object-contain rounded-lg"
        />
      </figure>
    );
  }

  if (image && imgError) {
    return (
      <div className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 p-3.5 flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400">
        <ImageOff className="w-4 h-4 shrink-0 text-[#7C5CFF]" />
        <span>
          Source book figure pending upload (<code className="font-mono">{image}</code>) — place your <code className="font-mono">images/</code> folder in <code className="font-mono">public/images/</code> to display it offline.
        </span>
      </div>
    );
  }

  if (!diagramKey) return null;

  return (
    <figure className="my-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0D1424] p-3 overflow-x-auto">
      {diagramKey === 'pv_isothermal' && (
        <svg viewBox="0 0 340 190" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="P-V diagram showing isothermal and adiabatic curves">
          <line x1="44" y1="20" x2="44" y2="160" stroke="currentColor" strokeWidth="2" className="text-slate-500" />
          <line x1="44" y1="160" x2="315" y2="160" stroke="currentColor" strokeWidth="2" className="text-slate-500" />
          <text x="20" y="30" fontSize="13" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">P</text>
          <text x="304" y="178" fontSize="13" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">V</text>
          {/* Curve 1 (Isothermal, shallower) */}
          <path d="M 85 40 Q 170 76 285 96" fill="none" stroke="#7C5CFF" strokeWidth="2.8" />
          {/* Curve 2 (Adiabatic, steeper) */}
          <path d="M 85 40 Q 150 105 285 138" fill="none" stroke="#10B981" strokeWidth="2.8" />
          <circle cx="85" cy="40" r="4.5" fill="#F43F5E" />
          <text x="72" y="30" fontSize="12" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">A</text>
          <text x="215" y="78" fontSize="12" fill="#7C5CFF" fontWeight="700">Curve 1</text>
          <text x="215" y="128" fontSize="12" fill="#10B981" fontWeight="700">Curve 2</text>
          <line x1="85" y1="40" x2="85" y2="160" stroke="currentColor" strokeDasharray="4 4" strokeWidth="1.2" className="text-slate-400" />
          <line x1="285" y1="96" x2="285" y2="160" stroke="currentColor" strokeDasharray="4 4" strokeWidth="1.2" className="text-slate-400" />
          <text x="78" y="176" fontSize="11" fill="currentColor" className="text-slate-500">V₁</text>
          <text x="278" y="176" fontSize="11" fill="currentColor" className="text-slate-500">V₂</text>
        </svg>
      )}

      {diagramKey === 'circuit_wheatstone' && (
        <svg viewBox="0 0 360 190" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Balanced Wheatstone bridge circuit">
          <line x1="28" y1="95" x2="80" y2="95" stroke="currentColor" strokeWidth="2" className="text-slate-500" />
          <line x1="280" y1="95" x2="332" y2="95" stroke="currentColor" strokeWidth="2" className="text-slate-500" />
          {/* Diamond */}
          <polygon points="80,95 180,30 280,95 180,160" fill="none" stroke="#7C5CFF" strokeWidth="2.5" />
          {/* Middle bridge */}
          <line x1="180" y1="30" x2="180" y2="160" stroke="#94A3B8" strokeWidth="2" strokeDasharray="5 3" />
          <rect x="160" y="80" width="40" height="30" rx="4" className="fill-slate-100 dark:fill-slate-800 stroke-slate-400" strokeWidth="1.5" />
          <text x="166" y="100" fontSize="11" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">10 Ω</text>
          {/* Nodes */}
          <circle cx="80" cy="95" r="4" fill="#10B981" />
          <circle cx="280" cy="95" r="4" fill="#10B981" />
          <text x="14" y="99" fontSize="13" fill="#10B981" fontWeight="700">A</text>
          <text x="338" y="99" fontSize="13" fill="#10B981" fontWeight="700">B</text>
          <text x="96" y="52" fontSize="12" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">R₁ = 4 Ω</text>
          <text x="218" y="52" fontSize="12" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">R₂ = 6 Ω</text>
          <text x="96" y="150" fontSize="12" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">R₃ = 8 Ω</text>
          <text x="216" y="150" fontSize="12" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">R₄ = 12 Ω</text>
        </svg>
      )}

      {diagramKey === 'lens_convex' && (
        <svg viewBox="0 0 360 175" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Convex lens ray diagram with object at 2F">
          {/* Principal axis */}
          <line x1="20" y1="95" x2="340" y2="95" stroke="currentColor" strokeWidth="1.5" className="text-slate-400" />
          {/* Convex lens */}
          <ellipse cx="180" cy="95" rx="9" ry="62" fill="#7C5CFF" fillOpacity="0.18" stroke="#7C5CFF" strokeWidth="2" />
          {/* F and 2F markers */}
          {[
            { x: 60, lbl: '2F₁' },
            { x: 120, lbl: 'F₁' },
            { x: 240, lbl: 'F₂' },
            { x: 300, lbl: '2F₂' },
          ].map((m) => (
            <g key={m.lbl}>
              <circle cx={m.x} cy="95" r="3" fill="currentColor" className="text-slate-500" />
              <text x={m.x - 10} y="113" fontSize="11" fill="currentColor" className="text-slate-500">{m.lbl}</text>
            </g>
          ))}
          {/* Object arrow at 2F1 */}
          <line x1="60" y1="95" x2="60" y2="50" stroke="#10B981" strokeWidth="3" />
          <polygon points="60,44 55,54 65,54" fill="#10B981" />
          <text x="34" y="46" fontSize="11" fill="#10B981" fontWeight="700">Obj (-30cm)</text>
          {/* Rays */}
          <polyline points="60,50 180,50 300,140" fill="none" stroke="#38BDF8" strokeWidth="1.8" />
          <line x1="60" y1="50" x2="300" y2="140" stroke="#38BDF8" strokeWidth="1.8" strokeDasharray="4 3" />
          {/* Image arrow at 2F2 */}
          <line x1="300" y1="95" x2="300" y2="138" stroke="#F43F5E" strokeWidth="3" />
          <polygon points="300,144 295,134 305,134" fill="#F43F5E" />
          <text x="275" y="160" fontSize="11" fill="#F43F5E" fontWeight="700">Image (?)</text>
        </svg>
      )}

      {diagramKey === 'bohr_spectrum' && (
        <svg viewBox="0 0 340 190" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Hydrogen Bohr energy levels">
          {[
            { y: 24, n: 'n = ∞', e: '0.00 eV' },
            { y: 54, n: 'n = 4', e: '-0.85 eV' },
            { y: 84, n: 'n = 3', e: '-1.51 eV' },
            { y: 122, n: 'n = 2', e: '-3.40 eV' },
            { y: 168, n: 'n = 1', e: '-13.6 eV' },
          ].map((lvl) => (
            <g key={lvl.n}>
              <line x1="68" y1={lvl.y} x2="265" y2={lvl.y} stroke="currentColor" strokeWidth="1.6" className="text-slate-400" />
              <text x="16" y={lvl.y + 4} fontSize="11" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-semibold">{lvl.n}</text>
              <text x="272" y={lvl.y + 4} fontSize="11" fill="currentColor" className="text-slate-500">{lvl.e}</text>
            </g>
          ))}
          {/* Transitions ending at n=2 */}
          <line x1="120" y1="84" x2="120" y2="117" stroke="#F43F5E" strokeWidth="2.5" />
          <polygon points="120,122 116,114 124,114" fill="#F43F5E" />
          <line x1="168" y1="54" x2="168" y2="117" stroke="#38BDF8" strokeWidth="2.5" />
          <polygon points="168,122 164,114 172,114" fill="#38BDF8" />
          <line x1="216" y1="24" x2="216" y2="117" stroke="#7C5CFF" strokeWidth="2.5" />
          <polygon points="216,122 212,114 220,114" fill="#7C5CFF" />
          <text x="135" y="144" fontSize="11" fill="#7C5CFF" fontWeight="700">Balmer Series (n_f = 2)</text>
        </svg>
      )}

      {diagramKey === 'vsepr_sf4' && (
        <svg viewBox="0 0 320 185" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="SF4 see-saw VSEPR geometry">
          {/* Central S */}
          <circle cx="160" cy="95" r="20" fill="#7C5CFF" fillOpacity="0.22" stroke="#7C5CFF" strokeWidth="2.5" />
          <text x="154" y="101" fontSize="16" fill="currentColor" className="text-slate-900 dark:text-white font-bold">S</text>
          {/* Axial F atoms */}
          <line x1="160" y1="75" x2="160" y2="28" stroke="currentColor" strokeWidth="2.5" className="text-slate-400" />
          <line x1="160" y1="115" x2="160" y2="162" stroke="currentColor" strokeWidth="2.5" className="text-slate-400" />
          <circle cx="160" cy="24" r="12" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="2" />
          <text x="155" y="29" fontSize="12" fill="#10B981" fontWeight="700">F</text>
          <circle cx="160" cy="166" r="12" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="2" />
          <text x="155" y="171" fontSize="12" fill="#10B981" fontWeight="700">F</text>
          {/* Equatorial F atoms */}
          <line x1="178" y1="88" x2="232" y2="62" stroke="currentColor" strokeWidth="2.5" className="text-slate-400" />
          <line x1="178" y1="102" x2="232" y2="128" stroke="currentColor" strokeWidth="2.5" className="text-slate-400" />
          <circle cx="242" cy="58" r="12" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="2" />
          <text x="237" y="63" fontSize="12" fill="#10B981" fontWeight="700">F</text>
          <circle cx="242" cy="132" r="12" fill="#10B981" fillOpacity="0.25" stroke="#10B981" strokeWidth="2" />
          <text x="237" y="137" fontSize="12" fill="#10B981" fontWeight="700">F</text>
          {/* Equatorial lone pair lobe */}
          <ellipse cx="104" cy="95" rx="34" ry="16" fill="#38BDF8" fillOpacity="0.18" stroke="#38BDF8" strokeDasharray="4 3" strokeWidth="1.8" />
          <circle cx="92" cy="95" r="3" fill="#38BDF8" />
          <circle cx="106" cy="95" r="3" fill="#38BDF8" />
          <text x="64" y="128" fontSize="11" fill="#38BDF8" fontWeight="600">Lone pair (eq.)</text>
        </svg>
      )}

      {diagramKey === 'ecg_pqrst' && (
        <svg viewBox="0 0 360 155" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Standard human ECG waveform P-QRS-T">
          <line x1="16" y1="100" x2="344" y2="100" stroke="currentColor" strokeWidth="1" strokeDasharray="3 4" className="text-slate-300 dark:text-slate-700" />
          <path
            d="M 20 100 L 72 100 Q 86 78 100 100 L 136 100 L 146 116 L 160 28 L 174 126 L 184 100 L 228 100 Q 252 62 276 100 L 340 100"
            fill="none"
            stroke="#10B981"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <text x="82" y="76" fontSize="13" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-bold">P</text>
          <text x="136" y="136" fontSize="12" fill="#7C5CFF" fontWeight="700">Q</text>
          <text x="155" y="22" fontSize="13" fill="#7C5CFF" fontWeight="700">R</text>
          <text x="172" y="144" fontSize="12" fill="#7C5CFF" fontWeight="700">S</text>
          <text x="247" y="64" fontSize="13" fill="currentColor" className="text-slate-700 dark:text-slate-200 font-bold">T</text>
        </svg>
      )}

      {diagramKey === 'chloroplast_zscheme' && (
        <svg viewBox="0 0 360 175" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Photosystem II and I Z-scheme diagram">
          <rect x="28" y="102" width="66" height="44" rx="8" fill="#10B981" fillOpacity="0.2" stroke="#10B981" strokeWidth="2" />
          <text x="45" y="129" fontSize="13" fill="#10B981" fontWeight="700">PS II</text>
          <rect x="234" y="88" width="66" height="44" rx="8" fill="#7C5CFF" fillOpacity="0.2" stroke="#7C5CFF" strokeWidth="2" />
          <text x="254" y="115" fontSize="13" fill="#7C5CFF" fontWeight="700">PS I</text>
          {/* Electron path */}
          <polyline points="61,102 61,34 162,72 234,108" fill="none" stroke="#38BDF8" strokeWidth="2.4" />
          <polyline points="267,88 267,28 332,52" fill="none" stroke="#38BDF8" strokeWidth="2.4" />
          <text x="115" y="54" fontSize="11" fill="currentColor" className="text-slate-600 dark:text-slate-300">ETS (ATP)</text>
          <text x="282" y="26" fontSize="11" fill="currentColor" className="text-slate-600 dark:text-slate-300">NADPH</text>
          <text x="22" y="164" fontSize="11" fill="#F43F5E" fontWeight="700">2H₂O → 4H⁺ + O₂ + 4e⁻ (Lumen)</text>
        </svg>
      )}

      {diagramKey === 'nephron_countercurrent' && (
        <svg viewBox="0 0 340 180" className="w-full max-w-sm mx-auto h-auto" role="img" aria-label="Loop of Henle counter-current schematic">
          <line x1="16" y1="54" x2="324" y2="54" stroke="currentColor" strokeDasharray="4 4" strokeWidth="1.2" className="text-slate-400" />
          <text x="20" y="42" fontSize="11" fill="currentColor" className="text-slate-500">Cortex (300 mOsmol/L)</text>
          <text x="20" y="166" fontSize="11" fill="currentColor" className="text-slate-500">Inner Medulla (1200 mOsmol/L)</text>
          {/* U-shaped Loop of Henle */}
          <path d="M 125 32 L 125 138 Q 125 156 155 156 L 175 156 Q 205 156 205 138 L 205 32" fill="none" stroke="#7C5CFF" strokeWidth="5" strokeLinecap="round" />
          {/* Water out from descending limb */}
          <line x1="120" y1="90" x2="82" y2="90" stroke="#38BDF8" strokeWidth="2.2" />
          <text x="40" y="94" fontSize="11" fill="#38BDF8" fontWeight="700">H₂O</text>
          {/* NaCl out from ascending limb */}
          <line x1="210" y1="90" x2="252" y2="90" stroke="#10B981" strokeWidth="2.2" />
          <text x="258" y="94" fontSize="11" fill="#10B981" fontWeight="700">NaCl</text>
          <text x="86" y="132" fontSize="10" fill="currentColor" className="text-slate-500">Desc. Limb</text>
          <text x="216" y="132" fontSize="10" fill="currentColor" className="text-slate-500">Asc. Limb</text>
        </svg>
      )}
    </figure>
  );
};
