// Original landscape and breakfast illustrations for the travel journal.
export function Landscape({ day }: { day: number }) {
  return (
    <svg
      className="tv2-land"
      aria-hidden="true"
      viewBox="0 0 240 130"
      fill="none"
    >
      <circle
        cx="171"
        cy="42"
        r="27"
        fill={day === 3 ? "#d87951" : "#efa159"}
      />
      <path
        d="M64 35h64m-37 5h50m54 14h45"
        stroke="#fff7dc"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M0 116Q44 92 83 69L95 70 124 51 168 81 213 48 245 66V137H0"
        fill="#acb8a1"
      />
      <path d="M0 130Q32 103 70 91T142 76Q195 89 240 65V132" fill="#668f7b" />
      <path d="M8 131L112 96 165 104 240 79V132" fill="#345f53" />
      {[55, 74, 86, 193, 214, 227].map((x, i) => (
        <path
          key={x}
          d="M0 0l-7 16h4l-7 13h8v8h4v-8h8L3 16h4Z"
          transform={`translate(${x} ${[82, 66, 76, 62, 51, 42][i]})`}
          fill="#244d42"
        />
      ))}
      <g transform="translate(60 85) rotate(4)">
        <rect y="22" width="190" height="5" fill="#263e36" />
        {[0, 64, 128].map((x) => (
          <g key={x} transform={`translate(${x})`}>
            <rect width="62" height="21" rx="5" fill="#fff4d8" />
            <path d="M0 16H62" stroke="#cd603d" strokeWidth="5" />
            {[5, 16, 27, 38, 49].map((v) => (
              <rect
                key={v}
                x={v}
                y="4"
                width="8"
                height="7"
                rx="1"
                fill="#284942"
              />
            ))}
          </g>
        ))}
      </g>
      <path d="M18 130Q95 103 153 121L240 105V130" fill="#203f37" />
      <path
        d="M110 28q6 -2 9 3q1 -5 7 -6m-28 -4q5 -1 7 3q1 -4 6 -5"
        stroke="#365346"
        strokeWidth="1.6"
      />
    </svg>
  );
}
export function BreakfastArt({ variant }: { variant: number }) {
  return (
    <svg
      className="tv2-plate"
      viewBox="0 0 340 120"
      aria-label="早餐示意插畫"
      role="img"
    >
      <rect
        width="340"
        height="120"
        fill={["#efd9b4", "#cedecd", "#e8c8b4"][variant % 3]}
      />
      <g transform="rotate(-12 150 60)">
        {Array.from({ length: 8 }, (_, i) => (
          <path
            key={i}
            d={`M${i * 12} -50v210`}
            stroke="#fff7e3"
            strokeWidth="5"
            opacity=".6"
          />
        ))}
        <circle cx="146" cy="65" r="62" fill="#ba8f6144" />
        <circle cx="144" cy="59" r="60" fill="#fff9ed" />
        <circle
          cx="144"
          cy="59"
          r="51"
          fill="none"
          stroke="#598674"
          strokeWidth="2"
        />
        <path d="M110 56q-11 -6 0 -23t32 -7l19 44 -35 17Z" fill="#b56032" />
        <path d="M113 51q-8 -8 1 -16t24 -5l17 37 -28 13Z" fill="#f4b966" />
        <path
          d="M142 42q10 -18 28 -7q21 11 9 24q-2 18 -18 19q-24 7 -25 -11q-13 -12 6 -25"
          fill="#fff"
          stroke="#e7d7bb"
        />
        <circle cx="157" cy="53" r="13" fill="#f4a12b" />
        <path
          d="M123 88q-24 -33 5 -13q8 -19 15 9q28 -9 13 8q-13 12 -33 -4"
          fill="#66925b"
        />
        <circle cx="169" cy="86" r="8" fill="#d66242" />
      </g>
      <circle cx="255" cy="62" r="36" fill="#b0907044" />
      <circle cx="253" cy="58" r="36" fill="#fff8e4" />
      <circle
        cx="279"
        cy="62"
        r="9"
        fill="none"
        stroke="#fff"
        strokeWidth="6"
      />
      <circle cx="253" cy="58" r="26" fill="#fff" />
      <circle cx="253" cy="58" r="22" fill="#83482d" />
      <path
        d="M237 57q8 -24 28 -11"
        fill="none"
        stroke="#d69e67"
        strokeWidth="3"
      />
      <path d="M251 66q-18 -18 2 -11q17 -6 -2 11" fill="#f8e3be" />
    </svg>
  );
}
