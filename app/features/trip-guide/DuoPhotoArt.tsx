type Point = [number, number];
type Figure = { head: Point; hip: Point; hands: [Point, Point]; feet: [Point, Point]; bends?: [Point, Point] };
type Pose = { people: Figure[]; crop?: string; detail?: "hands"; accent?: string };
const figure = (head: Point, hip: Point, hands: [Point, Point], feet: [Point, Point], bends?: [Point, Point]): Figure =>
  ({ head, hip, hands, feet, bends });
const f = figure;
// Coordinates describe the framing and the two participants' poses in a 120 × 100 frame.
const poses: Pose[] = [
  { people: [f([44,25],[44,57],[[30,39],[60,9]],[[36,88],[51,88]]), f([76,25],[76,57],[[60,9],[90,40]],[[69,88],[84,88]])] },
  { people: [f([40,25],[39,57],[[28,47],[61,42]],[[31,88],[47,88]]), f([83,28],[76,59],[[61,42],[90,50]],[[71,88],[84,88]])] },
  { crop:"knees", people:[f([43,22],[40,60],[[32,49],[66,24]],[[32,92],[49,92]]),f([72,30],[77,63],[[64,54],[87,52]],[[69,94],[86,94]])] },
  { crop:"waist", people:[f([40,26],[35,86],[[71,35],[73,43]],[[31,99],[40,99]],[[50,44],[54,50]]),f([77,25],[81,86],[[73,64],[92,62]],[[77,99],[87,99]])] },
  { crop:"close", people:[f([36,28],[29,91],[[70,28],[47,65]],[[23,99],[34,99]]),f([76,27],[83,91],[[70,67],[95,65]],[[77,99],[91,99]])] },
  { detail:"hands", people:[] },
  { people:[f([24,25],[25,58],[[17,49],[83,31]],[[17,88],[32,88]]),f([49,26],[50,59],[[40,49],[64,35]],[[43,88],[57,88]])] },
  { crop:"waist", people:[f([73,23],[78,87],[[57,51],[89,53]],[[74,99],[85,99]]),f([100,29],[104,88],[[57,51],[108,65]],[[98,99],[110,99]])] },
  { people:[f([45,29],[44,60],[[33,47],[60,8]],[[37,90],[51,90]]),f([75,29],[76,60],[[60,8],[87,47]],[[69,90],[83,90]])],accent:"heart" },
  { crop:"close", people:[f([16,32],[10,94],[[5,64],[27,66]],[[8,99],[18,99]]),f([35,25],[28,88],[[21,53],[43,54]],[[22,99],[35,99]])] },
  { people:[f([29,25],[34,58],[[17,45],[60,46]],[[22,88],[39,88]]),f([91,25],[86,58],[[60,46],[103,45]],[[81,88],[98,88]])] },
  { crop:"waist", people:[f([53,28],[54,87],[[43,60],[66,60]],[[48,99],[61,99]]),f([76,18],[79,79],[[47,41],[92,52]],[[72,98],[86,98]])] },
  { crop:"waist", people:[f([32,27],[30,86],[[71,25],[74,33]],[[24,99],[37,99]]),f([77,27],[83,86],[[72,63],[94,63]],[[77,99],[91,99]])] },
  { crop:"close", people:[f([61,28],[46,94],[[30,65],[52,66]],[[28,99],[40,99]]),f([74,27],[80,94],[[69,64],[95,64]],[[77,99],[90,99]])] },
  { crop:"waist", people:[f([60,25],[43,86],[[33,58],[57,54]],[[35,99],[47,99]]),f([74,26],[82,86],[[72,40],[94,57]],[[75,99],[88,99]])] },
  { crop:"waist", people:[f([35,25],[33,85],[[60,22],[60,71]],[[27,99],[40,99]]),f([85,25],[87,85],[[60,22],[60,71]],[[80,99],[94,99]])],accent:"spark" },
  { crop:"close", people:[f([33,29],[26,91],[[60,35],[38,68]],[[20,99],[33,99]]),f([87,29],[94,91],[[60,35],[82,68]],[[87,99],[100,99]])] },
  { crop:"waist", people:[f([37,26],[34,86],[[60,63],[28,57]],[[28,99],[41,99]]),f([81,26],[85,86],[[60,63],[62,58]],[[78,99],[92,99]])] },
  { crop:"close", people:[f([42,28],[34,91],[[22,62],[51,64]],[[27,99],[40,99]]),f([69,27],[76,91],[[45,20],[89,65]],[[70,99],[83,99]])] },
  { crop:"waist", people:[f([58,29],[58,86],[[58,63],[68,65]],[[51,99],[65,99]]),f([73,19],[73,77],[[56,64],[67,65]],[[66,98],[80,98]])] },
  { people:[f([48,25],[49,57],[[34,47],[60,62]],[[42,88],[54,88]]),f([72,25],[71,57],[[60,62],[86,47]],[[66,88],[79,88]])] },
  { crop:"close", people:[f([53.5,29],[34,92],[[50,75],[59,74]],[[26,99],[40,99]]),f([66.5,29],[85,92],[[59,74],[68,75]],[[78,99],[92,99]])] },
  { people:[f([44,25],[43,57],[[39,47],[63,39]],[[35,88],[50,88]]),f([77,25],[77,57],[[56,37],[88,48]],[[70,88],[85,88]])] },
  { people:[f([36,24],[38,55],[[28,42],[76,46]],[[29,88],[46,88]]),f([78,53],[83,70],[[64,49],[91,68]],[[68,87],[94,88]])] },
  { people:[f([42,20],[43,52],[[30,34],[60,61]],[[35,83],[50,83]]),f([76,20],[76,52],[[60,61],[91,34]],[[69,83],[84,83]])],accent:"low" },
];
function drawFigure(person: Figure, color: string, index: number) {
  const { head: [x,y], hip: [hx,hy], hands, feet, bends } = person;
  const shoulderY = y + 11;
  const shoulderX = x + (hx - x) * .23;
  const shoulders: [Point,Point] = [[shoulderX-6,shoulderY],[shoulderX+6,shoulderY]];
  const clothing = index ? "#ddc5b4" : "#d6c8b8";
  return <g stroke={color} strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
    {feet.map(([fx,fy], i) => {
      const kx = (hx+fx)/2, ky = (hy+fy)/2+1;
      return <g key={i}>
        <path d={`M${hx+(i?3:-3)} ${hy-1} L${kx} ${ky} L${fx} ${fy-2}`} strokeWidth="7" stroke="#EAE5DA" fill="none"/>
        <path d={`M${hx+(i?3:-3)} ${hy-1} L${kx} ${ky} L${fx} ${fy-2}`} strokeWidth="4.6" fill="none"/>
        <path d={`M${fx-3} ${fy} h7`} strokeWidth="2.8"/>
      </g>;
    })}
    <path d={`M${x-2.4} ${y+5} L${shoulderX-2} ${shoulderY+1} H${shoulderX+2} L${x+2.4} ${y+5}`} fill="#EAE5DA"/>
    <path d={`M${shoulderX-6} ${shoulderY} Q${shoulderX} ${shoulderY-3} ${shoulderX+6} ${shoulderY} L${hx+5.5} ${hy} Q${hx} ${hy+2} ${hx-5.5} ${hy}Z`} fill={clothing}/>
    <circle cx={x} cy={y} r="6.5" fill="#EAE5DA"/>
    <path d={index ? `M${x-6} ${y+1} Q${x-10} ${y-8} ${x} ${y-8} Q${x+9} ${y-8} ${x+7} ${y+4} M${x-6} ${y+1} l-1 6` : `M${x-6} ${y-1} Q${x-7} ${y-8} ${x} ${y-7} Q${x+6} ${y-8} ${x+6} ${y-1} M${x-5} ${y-2} Q${x-1} ${y-2} ${x+2} ${y-5}`} fill="none" strokeWidth="1.2"/>
    <path d={`M${x-2.3} ${y+.5} h.1 M${x+2.3} ${y+.5} h.1 M${x-1.5} ${y+3} q1.5 1.4 3 0`} strokeWidth="1.05" fill="none"/>
    {hands.map(([wx,wy], i) => {
      const [sx,sy] = shoulders[i], bend = bends?.[i] ?? [(sx+wx)/2 + (i ? 3 : -3),(sy+wy)/2 + 4];
      const arm = `M${sx} ${sy} L${bend[0]} ${bend[1]} L${wx} ${wy}`;
      return <g key={i}>
        <path d={arm} stroke="#EAE5DA" strokeWidth="5.5" fill="none"/>
        <path d={arm} strokeWidth="2.8" fill="none"/>
        <circle cx={wx} cy={wy} r="2" fill="#EAE5DA" strokeWidth="1.4"/>
      </g>;
    })}
  </g>;
}
function FramingGuides() {
  return <g stroke="#b6a489" strokeWidth=".6" fill="none" opacity=".65">
    <path d="M41 7 V93 M79 7 V93 M7 35 H113 M7 65 H113" strokeDasharray="1.5 2.5"/>
    <path d="M9 19V9H19 M101 9H111V19 M9 81V91H19 M101 91H111V81" strokeWidth="1.3"/>
  </g>;
}
function Frame({ index }: { index: number }) {
  const pose = poses[index];
  if (!pose) return null;
  const viewBox = index === 9 ? "0 10 104 78" : pose.crop === "close" ? "10 9 100 75" : pose.crop === "waist" ? "10 9 100 80" : pose.crop === "knees" ? "10 8 100 87" : "0 0 120 100";
  return <>
    <rect x="3" y="3" width="114" height="94" rx="7" fill="#EAE5DA" stroke="#b6a489" strokeWidth=".8"/><FramingGuides/>
    <svg x="5" y="5" width="110" height="90" viewBox={viewBox} overflow="hidden">
    {pose.detail === "hands" ? <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 87L33 54Q40 44 49 49L58 59Q61 65 66 62L70 56Q74 53 76 57Q79 61 71 70Q65 77 58 72L45 65L29 94Z" fill="#d6c8b8" stroke="#856047" strokeWidth="1.8"/>
      <path d="M108 87L87 54Q80 44 72 49L65 58Q62 63 57 60L53 56Q48 54 46 58Q44 62 51 69Q57 75 64 70L75 65L91 94Z" fill="#ddc5b4" stroke="#873F36" strokeWidth="1.8"/>
      <path d="M52 51Q54 45 60 45Q66 45 68 51" stroke="#C39144" fill="none" strokeDasharray="2 2"/>
    </g> : pose.people.map((p,i) => <g key={i}>{drawFigure(p, i ? "#873F36" : "#856047", i)}</g>)}
    {pose.accent === "heart" && <path d="M60 14 C46 6 55 3 60 8 C65 3 74 6 60 14Z" fill="#873F36"/>}
    {pose.accent === "spark" && <path d="M60 12 V19 M56 16 H64" stroke="#C39144" strokeWidth="1.6"/>}
    {pose.accent === "low" && <path d="M13 92 L23 83 M13 92 L14 86 M13 92 L19 91" fill="none" stroke="#C39144" strokeWidth="1.6"/>}
    </svg>
  </>;
}
const standing = (x: number, y: number, reach: Point): Figure =>
  f([x,y],[x,y+28],[[x-10,y+23],reach],[[x-7,y+55],[x+7,y+55]]);
const boards: Pose[][] = [
  [
    {people:[standing(50,27,[60,47]),standing(70,27,[60,47])]},
    {people:[standing(44,23,[60,45]),standing(76,23,[60,45])],accent:"low"},
    poses[18],
  ],
  [
    poses[20],
    {people:[f([42,25],[43,57],[[31,46],[60,46]],[[35,88],[50,88]]),f([79,25],[77,57],[[60,46],[89,48]],[[70,88],[85,88]])],accent:"spark"},
    poses[11],
  ],
  [
    poses[10],
    {people:[f([44,25],[45,57],[[31,44],[62,30]],[[37,88],[52,88]]),f([76,25],[75,57],[[62,30],[87,44]],[[68,88],[82,88]])],accent:"heart"},
    poses[19],
  ],
  [
    {people:[standing(15,25,[25,45]),standing(105,25,[95,45])]},
    {people:[standing(35,25,[51,46]),standing(85,25,[69,46])]},
    poses[20],
  ],
  [
    {people:[standing(44,25,[60,46]),standing(76,25,[60,46])]},
    {people:[f([44,15],[44,47],[[32,32],[60,36]],[[33,72],[54,72]]),f([76,15],[76,47],[[60,36],[88,32]],[[66,72],[87,72]])],accent:"low"},
    poses[20],
  ],
];
function BoardFrame({ pose, index, board }: { pose: Pose; index: number; board: number }) {
  return <>
    <rect x="3" y="3" width="114" height="94" rx="7" fill="#EAE5DA" stroke="#b6a489" strokeWidth=".8"/><FramingGuides/>
    {pose.people.map((p,i) => <g key={i}>{drawFigure(p, i ? "#873F36" : "#856047", i)}</g>)}
    {index === 1 && <g fill="none" stroke="#C39144" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {board === 0 && <path d="M18 82 L28 69 M22 70 L28 69 L27 75"/>}
      {board === 1 && <path d="M27 19 Q37 9 47 18 M41 17 L47 18 L46 12"/>}
      {board === 2 && <path d="M39 14 Q60 2 80 14 M74 14 L80 14 L77 8"/>}
      {board === 3 && <path d="M6 64 H21 M16 60 L21 64 L16 68 M114 64 H99 M104 60 L99 64 L104 68"/>}
      {board === 4 && <path d="M22 62 V47 M18 52 L22 47 L26 52 M98 62 V47 M94 52 L98 47 L102 52"/>}
    </g>}
  </>;
}
export default function DuoPhotoArt({ id, video }: { id: string; video: boolean }) {
  const n = Number(id.split("-").pop()) - 1;
  if (video && boards[n]) return <svg className="duo-pose-art" viewBox="0 0 366 112" role="img" aria-label="三格動作分鏡">
    {boards[n].map((p,i) => <g key={i} transform={`translate(${i*122} 0)`}>
      <BoardFrame pose={p} index={i} board={n}/><text x="60" y="109" textAnchor="middle" fill="currentColor" fontSize="10">{["起","動","定格"][i]}</text>
    </g>)}
  </svg>;
  if (!video && n >= 0 && n < poses.length) return <svg className="duo-pose-art" viewBox="0 0 120 100" role="img" aria-label="雙人姿勢示意圖"><Frame index={n}/></svg>;
  return null;
}
