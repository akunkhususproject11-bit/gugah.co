/** Dekorasi visual sesuai referensi: gelombang hijau + siluet kota. */

export function WaveDivider() {
  return (
    <div className="wave-divider" aria-hidden="true">
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none">
        <path fill="#bfe5cc" fillOpacity=".85" d="M0 66C180 20 340 18 520 52s360 60 560 28 300-58 360-44V120H0Z" />
        <path fill="#6cc491" fillOpacity=".8" d="M0 90c240-44 420-20 660 8s420 12 780-44V120H0Z" />
        <path fill="#0f8a4a" d="M0 108c300-26 520-10 760 4s440 16 680-16V120H0Z" />
      </svg>
    </div>
  );
}

export function Skyline() {
  return (
    <svg className="skyline" viewBox="0 0 1440 150" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      {/* bukit */}
      <path fill="#cfe8d8" d="M0 150V118c90-26 180-30 280-12s200 18 320 0 220-34 350-14 260 26 490-8v66Z" />
      {/* gedung & menara */}
      <g fill="#b5dcc5">
        <rect x="392" y="86" width="42" height="48" rx="2" />
        <rect x="440" y="98" width="30" height="36" rx="2" />
        {/* kubah */}
        <path d="M486 120a26 26 0 0 1 52 0Z" />
        <rect x="508" y="86" width="4" height="16" />
        {/* menara jam */}
        <rect x="586" y="70" width="26" height="64" />
        <path d="M586 70l13-24 13 24Z" />
        <rect x="594" y="46" width="3" height="14" />
        <rect x="622" y="94" width="46" height="40" rx="2" />
        <rect x="676" y="104" width="24" height="30" rx="2" />
        <rect x="712" y="88" width="34" height="46" rx="2" />
        <path d="M742 104l20-26v56h-20Z" />
        <rect x="770" y="100" width="60" height="34" rx="2" />
      </g>
      {/* pohon */}
      <g fill="#a6d4ba">
        <circle cx="352" cy="116" r="16" />
        <circle cx="370" cy="122" r="12" />
        <circle cx="846" cy="118" r="15" />
        <circle cx="864" cy="124" r="11" />
        <circle cx="1052" cy="116" r="14" />
        <circle cx="360" cy="132" r="14" />
        <circle cx="850" cy="134" r="13" />
      </g>
      {/* jembatan */}
      <g fill="none" stroke="#9fceb4" strokeWidth="3">
        <path d="M1040 128V84M1230 128V84" />
        <path d="M1040 86c40 24 150 24 190 0M1040 86c20 30 60 40 95 42M1230 86c-20 30-60 40-95 42" />
        <path d="M980 128h330" strokeWidth="5" />
      </g>
      <rect x="0" y="132" width="1440" height="18" fill="#cfe8d8" />
    </svg>
  );
}
