import React from "react";

// A fixed seed keeps the silhouette stationary when live counters refresh.
export const Ridge = React.memo(function Ridge() {
  let seed = 51;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function ridge(
    y: number,
    amp: number,
    shade: string,
    trees: number,
    phase: number,
  ) {
    const points = Array.from({ length: 301 }, (_, i) => {
      const x = i * 4;
      const h =
        y +
        amp *
          (Math.sin(x / 105 + phase) * 0.55 +
            Math.sin(x / 37 + phase) * 0.14 +
            Math.sin(x / 15 + phase) * 0.06 +
            random() * 0.06) -
        Math.max(0, x - 1000) * 0.26;
      return [x, h];
    });
    return (
      <g fill={shade}>
        <path d={"M0 310 L" + points.join(" L") + " V310 Z"} />
        {trees > 0 &&
          points.map(([x, h], i) => (
            <use
              key={i}
              href="#fir"
              transform={`translate(${x} ${h + 4}) scale(${(random() * 0.9 + 0.24) * trees})`}
            />
          ))}
      </g>
    );
  }
  return (
    <svg
      aria-hidden="true"
      className="ridge"
      viewBox="0 0 1200 300"
      preserveAspectRatio="xMaxYMid slice"
    >
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#403968" />
          <stop offset=".31" stopColor="#ce7682" />
          <stop offset=".6" stopColor="#ffba7d" />
          <stop offset="1" stopColor="#fc776d" />
        </linearGradient>
        <radialGradient id="haze">
          <stop stopColor="#ffdf91" />
          <stop offset="1" stopColor="#fa8256" stopOpacity="0" />
        </radialGradient>
        <path
          id="fir"
          d="M0 -76L-5 -54L-2 -56L-8 -43L-4 -45L-11 -30L-6 -33L-14 -17L-8 -20L-17 -5L-2 -8L-2 2H2V-8L15 -4L8 -19L14 -16L5 -34L11 -31L4 -48L8 -45L2 -58L5 -55Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0H1200V300H0Z" />
      <circle cx="843" cy="145" r="235" fill="url(#haze)" />
      {Array.from({ length: 55 }, (_, i) => (
        <circle
          key={i}
          cx={random() * 1200}
          cy={random() * 82}
          r={random() * 1.1}
          fill="#ffefdb"
          opacity={random()}
        />
      ))}
      <circle cx="843" cy="132" r="60" fill="#fff3bf" />
      <g fill="#ffe5b1" opacity=".48" className="mist">
        <path d="M580 95l67 -4 19 -7 33 4 25 6 85 1 -33 3H603ZM840 114l102 -5 16 -9 63 8 56 7Z M485 57l96 -4 10 -5 31 8 44 2Z" />
      </g>
      <path
        fill="#c57272"
        d="M420 190L600 102l62 39 27 -12 32 19 24 -4 62 32 72 -32 23 3 82 -54 27 17 20 -4 102 63V300H420Z"
      />
      <path
        fill="#995a70"
        d="M450 127l140 35 40 -10 89 43 90 -14 73 4 116 -62 20 1 77 -51 105 53V300H450Z"
      />
      {ridge(189, 38, "#714865", 0, 1.3)}
      {ridge(214, 49, "#48395a", 0.13, 0)}
      {ridge(255, 60, "#272b48", 0.32, 5)}
      <g fill="#161c33" stroke="#161c33" strokeWidth="4">
        <path
          d="M976 245l14 -114h32l14 114M982 203l46 -42m-43 -1 46 46m-52 29 49 -34m-46 0 49 34"
          fill="none"
        />
        <path d="M974 132h64v5h-64zM982 130v-23h47v23zM974 108l32 -13 31 13Z" />
        <path d="M1018 100V66m-28 37V86" strokeWidth="2" />
        <path
          stroke="#ffb571"
          strokeWidth="10"
          strokeDasharray="9 3"
          d="M985 117h40"
        />
        <circle cx="1018" cy="66" r="2.4" fill="#ffac94" stroke="none" />
      </g>
      <g fill="none" stroke="#51324a" strokeWidth="2.3" strokeLinecap="round">
        <path d="M707 82q9 0 12 6 3 -8 12 -9M742 68q6 0 8 4 2 -5 9 -6M754 91q6 0 8 4 2 -5 9 -6" />
      </g>
      {ridge(282, 48, "#141c30", 0.47, 1.1)}
      <g fill="#0c1424">
        {[460, 505, 546, 578, 1112, 1150, 1186, 1203].map((x, i) => (
          <use
            key={x}
            href="#fir"
            transform={`translate(${x} 310) scale(${[3, 2.4, 1.3, 1, 1.85, 2.6, 3.8, 2.4][i]})`}
          />
        ))}
      </g>
    </svg>
  );
});
