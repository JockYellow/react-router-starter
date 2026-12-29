import type { DuoCard } from "./duo-types";

const wine = "#713348";
const cream = "#fff9ec";
const gold = "#ac7539";

function Portrait({ x, y, long, angle = 0, left = false }: {
  x: number; y: number; long: boolean; angle?: number; left?: boolean;
}) {
  return <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${left ? -1 : 1} 1)`}>
    {long && <path fill={wine} d="M-9 -4 Q-14 1 -16 12 Q-18 14 -19 15 Q-12 20 -4 12 L0 1Z"/>}
    <path fill={cream} d="M-6 10 L-5 4 C-15 -10 6 -16 9 -5 L9 -2 L11 1 L9 2 Q9 10 3 8 L2 12"/>
    <path fill={wine} d={long
      ? "M9 -6 Q4 -3 -1 -1 Q-5 -3 -3 3 L-5 9 C-17 5 -15 -10 -5 -12 Q5 -15 9 -6Z"
      : "M-6 7 Q-15 1 -11 -8 L-13 -10 L-7 -10 Q-4 -15 3 -12 Q9 -10 11 -12 Q13 -5 6 -5 L0 -6 L-2 0 Q-6 -3 -4 3Z"}/>
    <path d="M4 0 q1.6 1.5 3 0 M6 5 l2 -.5" fill="none" strokeWidth="1"/>
    <path d="M-8 -6 Q-5 -10 1 -9" stroke="#db9c91" strokeWidth=".9" fill="none"/>
    {long && <circle cx="-3" cy="4" r="1.5" stroke="none" fill={gold}/>}
  </g>;
}

type Figure = {
  head: [number, number, number, boolean];
  suit: string;
  arm: string;
  long: boolean;
};
function Person({ head: [x,y,angle,left], suit, arm, long }: Figure) {
  const color = long ? "#edb1b0" : "#ab6474";
  const shoulder = arm.slice(1).split(" ", 2).join(" ");
  return <g>
    <path d={suit} fill={color}/>
    <path d={`M${x} ${y} L${shoulder}`} stroke={color} strokeWidth="8"/>
    <Portrait {...{x,y,angle,left,long}}/>
    <path d={arm} fill="none" strokeWidth="9"/>
    <path d={arm} fill="none" stroke={color} strokeWidth="6.4"/>
    <path d={arm} fill="none" stroke={cream} strokeWidth="5.6" pathLength="100" strokeDasharray="6 100" strokeDashoffset="-94"/>
  </g>;
}

const reclined: Figure = {
  long:true, head:[47,94,-60,false],
  suit:"M55 94 Q64 84 83 89 L121 90 L148 71 Q156 65 162 73 L189 106 Q192 112 184 112 L154 87 L131 111 H68 Q52 110 55 94Z",
  arm:"M68 99 Q86 106 109 99",
};
const above: Figure = {
  long:false, head:[78,53,30,false],
  suit:"M77 65 Q88 51 105 59 L146 79 Q157 84 171 97 L202 104 Q208 110 201 112 H167 L140 96 L92 80Z",
  arm:"M92 69 L80 89 L63 109",
};
const seated: Figure = {
  long:false, head:[91,39,0,false],
  suit:"M82 50 Q95 42 100 54 L109 89 L153 92 Q164 93 168 104 L171 112 H95 Q79 110 79 95Z",
  arm:"M92 59 Q100 86 136 79",
};
const lying: Figure = {
  long:false, head:[46,96,-65,false],
  suit:"M56 98 Q62 83 90 91 L139 93 L197 102 Q204 103 203 111 H65 Q55 110 56 98Z",
  arm:"M71 98 Q96 99 127 86",
};
const rider: Figure = {
  long:true, head:[125,37,-12,true],
  suit:"M116 48 Q126 43 135 51 L140 83 Q147 96 132 99 L106 97 L150 106 Q156 112 147 112 H100 Q82 109 92 95 L115 82Z",
  arm:"M125 57 L105 75 L77 87",
};
const side: Figure = {
  long:true, head:[126,61,12,false],
  suit:"M116 70 Q131 64 143 79 L155 91 L176 89 Q186 88 190 97 L198 111 H174 L169 103 Q146 119 128 105 L109 85Z",
  arm:"M130 79 Q147 95 165 95",
};
const behind: Figure = {
  long:false, head:[91,59,10,false],
  suit:"M80 69 Q97 62 108 77 L126 92 L157 101 L169 112 H99 Q76 109 72 94Z",
  arm:"M89 79 Q110 101 144 90",
};
const poses: [string, Figure, Figure][] = [
  ["面對面，一人平躺，一人在上方", reclined, above],
  ["仰躺，雙腿往上抬", above, {...reclined,
    suit:"M55 94 Q66 85 95 92 L125 90 L144 41 L133 22 Q130 15 139 17 L155 36 Q159 42 156 51 L141 100 Q138 112 125 112 H65 Q52 109 55 94Z"}],
  ["下方側身，上方向前俯身", above, {...side,head:[65,87,-10,false],
    suit:"M71 95 Q85 82 105 96 L135 94 L157 83 Q166 79 171 90 L182 111 H165 L159 99 L139 112 H75Z",arm:"M84 97 L99 107 L121 108"}],
  ["坐在上方，面向對方", lying, rider],
  ["坐在上方，背向對方", lying, {...rider,head:[129,37,9,false],arm:"M128 56 L149 76 L166 90",
    suit:"M118 49 Q128 43 138 51 L140 81 L166 94 Q177 108 158 112 H107 Q99 108 109 105 L151 98 L122 96 Q108 93 113 79Z"}],
  ["前方雙手雙膝支撐，後方跪坐", {...seated,head:[73,40,12,false],
    suit:"M64 51 Q81 44 86 58 L95 87 L99 104 L91 112 H44 Q39 106 51 103 L74 99 L62 77Z",arm:"M76 59 L95 77 L115 77"},
    {...side,head:[171,70,32,false],suit:"M164 79 Q150 72 116 67 Q98 62 97 78 L116 101 L89 106 Q83 112 92 112 H129 Q137 110 131 98 L125 87 L163 93Z",arm:"M158 84 L174 107 L185 109"}],
  ["前方俯臥，後方靠近", {...above,head:[112,54,10,false],arm:"M122 69 L132 89 L156 107",
    suit:"M114 65 Q123 55 138 65 L169 81 L201 105 Q207 112 198 112 H170 L145 94 L112 80Z"},
    {...reclined,head:[53,94,-42,true],suit:"M64 94 Q80 86 99 94 Q121 86 140 97 L182 106 L181 112 H64Z",arm:"M83 99 L62 109 L36 108"}],
  ["同向側躺，從背後環抱", behind, side],
  ["相向側躺", {...behind,head:[96,68,18,false],suit:"M85 76 Q103 76 99 93 L86 111 H34 Q30 104 42 101 L70 94Z",arm:"M87 89 L106 99 L121 94"},
    {...side,head:[130,68,-18,true],arm:"M134 86 L122 96 L108 98"}],
  ["兩人坐著面對面相擁", seated, {...rider,head:[120,39,-6,true],arm:"M125 57 Q108 66 89 56"}],
  ["兩人坐著朝同一方向", seated, {...side,head:[123,42,4,false],
    suit:"M113 52 Q130 46 135 58 L140 83 L170 89 Q179 90 180 100 L182 112 H171 L164 100 H118 Q105 99 110 78Z",arm:"M126 60 L144 85 L161 91"}],
  ["一人躺在床緣，另一人在床邊", {...reclined,suit:"M56 87 Q64 77 84 82 L126 83 L148 72 L173 98 L167 104 L144 87 L130 98 H57Z",head:[47,85,-68,false],arm:"M70 89 L104 90"},
    {...seated,head:[171,39,-9,true],suit:"M162 49 Q180 43 184 60 L182 112 H159 L158 84Z",arm:"M169 59 L154 77 L136 81"}],
];

function Exchange({ order }: { order: number }) {
  const both = order === 15 || order === 18;
  const reverse = [14,17,20].includes(order);
  const labels = ["手部愛撫", "手部愛撫", "相互愛撫", "唇部接觸", "舌部接觸", "雙向口愛", "舌部接觸", "口腔包覆"];
  return <>
    <path d="M21 96 Q23 70 51 70 Q77 70 81 96" fill="#ab6474"/>
    <Portrait x={52} y={56} long={false}/>
    <path d="M151 96 Q155 70 180 70 Q207 70 211 96" fill="#edb1b0"/>
    <Portrait x={180} y={56} long left/>
    <g transform="translate(116 34)" strokeWidth="1.4" fill="#f3c2bb">
      {order <= 15 ? <path d="M-6 10 L-12 0 Q-13 -5 -9 -3 L-6 0 V-9 Q-4 -13 -2 -9 V-3 V-12 Q0 -15 2 -12 V-3 V-10 Q4 -13 6 -10 V-2 V-7 Q10 -10 10 -6 L10 2 Q10 7 6 11Z"/> :
        <><path d="M-15 0 Q-5 -10 0 -5 Q5 -10 15 0 Q0 16 -15 0Z"/><path d="M-14 0 Q-5 -2 0 0 Q5 -2 14 0" fill="none"/></>}
    </g>
    <g transform={reverse ? "translate(232 0) scale(-1 1)" : undefined} fill="none">
      <path d="M82 60 Q116 43 150 60 L140 50 M150 60 L136 61"/>
      {both && <path d="M150 72 Q116 89 82 72 L92 82 M82 72 L96 71"/>}
    </g>
    <g textAnchor="middle" stroke="none" fill={wine} fontSize="12" fontWeight="600">
      <text x="51" y="115">男方</text><text x="181" y="115">女方</text>
      <text x="116" y="105">{labels[order-13]}</text>
    </g>
  </>;
}

export function DuoMoonArt({ card }: { card: DuoCard }) {
  const pose = poses[card.order - 1];
  return <svg className="duo-moon-art" viewBox="0 0 232 132" role="img"
    aria-label={card.title + "・" + (pose?.[0] ?? card.subtitle ?? "")}
    style={{ width: "100%", maxWidth: 320, height: "auto" }}>
    <g stroke={wine} strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" fill="none">
      <path d="M22 112 V91 A94 81 0 0 1 210 91 V112Z" fill={cream} stroke="none"/>
      <path d="M30 88 A86 72 0 0 1 202 88" stroke={gold} strokeWidth=".8" opacity=".65"/>
      <g stroke={gold} strokeWidth="1.1" transform="translate(-11 -6)">
        <path fill="#f4cf8f" d="M55 20 A12 12 0 1 0 70 35 Q53 37 55 20Z"/>
        <path d="M202 24 v10 M197 29 h10 M216 40 v6 M213 43 h6 M27 55 v6 M24 58 h6"/>
      </g>
      {pose ? <>
        <path d="M15 112 H217" stroke={gold} strokeWidth=".9"/>
        {card.order === 12 && <path d="M30 112 V98 H129 V112" fill="#f4cf8f"/>}
        <Person {...pose[1]}/><Person {...pose[2]}/>
        {card.order === 8 && <g fill="none">
          <path d="M89 79 Q110 102 143 88" strokeWidth="9"/>
          <path d="M89 79 Q110 102 143 88" stroke="#ab6474" strokeWidth="6"/>
          <path d="M139 90 L143 88" stroke={cream} strokeWidth="5"/>
        </g>}
      </> : <Exchange order={card.order}/>}
    </g>
  </svg>;
}
