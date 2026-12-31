import type { ReactNode } from "react";
import type { DuoCard } from "./duo-types";

const ink = "#873F36";
const gold = "#C39144";
const ivory = "#EAE5DA";
const blush = "#dfb6a7";
const rose = "#b77564";
const honey = "#dfbd81";

function Star({ x = 0, y = 0, r = 8 }: { x?: number; y?: number; r?: number }) {
  return <path transform={`translate(${x} ${y}) scale(${r / 10})`} fill={honey} stroke={gold}
    d="M0 -12 Q1 -2 8 0 Q1 2 0 12 Q-1 2 -8 0 Q-1 -2 0 -12Z"/>;
}

function Pair({ children }: { children: ReactNode }) {
  return <>{children}<g transform="scale(-1 1)">{children}</g></>;
}

function Crescent() {
  return <g>
    <path fill={honey} d="M8 -41 A42 42 0 1 0 42 15 A37 37 0 0 1 8 -41Z"/>
    <path stroke={gold} strokeWidth="1" d="M-8 -35 A37 37 0 0 0 29 28 M-18 -23 Q-31 0 -11 22"/>
    <path stroke={ivory} strokeWidth="2" d="M-30 -4 Q-29 10 -20 19"/>
    <Star x={19} y={-12} r={12}/><Star x={34} y={-29} r={5}/>
  </g>;
}

function Shell() {
  return <g>
    <path fill={blush} d="M0 28 C-12 24 -44 0 -37 -11 Q-36 -17 -30 -17 Q-31 -27 -20 -26 Q-15 -35 -6 -31 Q0 -39 6 -31 Q15 -35 20 -26 Q31 -27 30 -17 Q36 -17 37 -11 C44 0 12 24 0 28Z"/>
    <Pair>
      <path fill={ivory} d="M0 25 Q-22 -17 -6 -31 Q0 -39 6 -31 Q9 -7 0 25Z"/>
      <path strokeWidth="1.1" d="M-20 -26 Q-23 -8 0 25 M-30 -17 Q-29 0 0 25 M-34 -9 Q-29 5 -8 21"/>
    </Pair>
    <path fill={honey} d="M-10 30 Q0 14 10 30 Q0 34 -10 30Z"/>
  </g>;
}

function Feather() {
  return <g>
    <path fill={blush} d="M-31 27 Q-40 3 -19 -17 L-18 -8 L-12 -23 Q5 -38 39 -38 Q35 -18 19 -4 L8 -3 L14 0 Q-7 21 -31 27Z"/>
    <path fill={ivory} d="M-31 27 Q-2 -14 39 -38 Q35 -18 19 -4 L8 -3 L14 0 Q-7 21 -31 27Z"/>
    <path d="M-45 42 Q-9 -9 33 -34"/>
    <path strokeWidth="1" d="M-27 20 Q-14 17 1 7 M-18 8 Q-3 6 6 0 M-7 -4 L14 -8 M5 -14 L24 -20 M-25 17 L-26 -3 M-12 0 L-8 -18 M1 -12 L6 -26 M12 -20 L18 -30"/>
  </g>;
}

function Wing() {
  return <g>
    <path fill={ivory} d="M-3 30 Q-42 36 -42 17 Q-60 12 -56 -3 Q-70 -12 -65 -36 Q-51 -22 -24 -19 Q2 -15 -3 30Z"/>
    <path fill={blush} d="M-3 30 Q-19 8 -42 17 Q-26 14 -19 22 Q-38 11 -56 -3 Q-27 3 -14 16 Q-19 -1 -52 -21 Q-24 -11 -13 -6 Q-2 0 -3 30Z"/>
    <path strokeWidth="1" d="M-57 -23 Q-46 -14 -36 -12 M-39 22 Q-29 28 -21 27"/>
  </g>;
}

function Petal() {
  return <g>
    <path fill={blush} d="M0 25 Q-30 3 0 -36 Q30 3 0 25Z"/>
    <path fill={ivory} d="M0 25 Q-15 0 0 -24 Q15 0 0 25Z"/>
    <path d="M0 17V-10" strokeWidth="1"/>
  </g>;
}

function Leaf() {
  return <g>
    <path fill={blush} d="M0 0 Q-33 5 -42 -27 Q-6 -28 0 0Z"/>
    <path strokeWidth="1.1" d="M0 0 L-35 -23 M-12 -8 L-15 -20 M-21 -14 L-32 -13"/>
  </g>;
}

function Pearl({ x = 0, y = 0, r = 10 }: {x?: number; y?: number; r?: number}) {
  return <g transform={`translate(${x} ${y}) scale(${r / 10})`}>
    <circle r="10" fill={ivory}/><path d="M-7 3 Q0 11 7 1" stroke={rose} strokeWidth="2.5"/>
    <circle cx="-3" cy="-4" r="2" fill={honey} stroke="none"/>
  </g>;
}

function Ripples() {
  return <g stroke={gold} strokeWidth="1.2">
    <ellipse cy="31" rx="49" ry="8"/><ellipse cy="30" rx="33" ry="5"/>
    <path d="M-65 28h10 M54 34h12 M-27 43h54"/>
  </g>;
}

function Blossom() {
  return <g>
    {[0,72,144,216,288].map(a => <path key={a} transform={`rotate(${a})`} fill={blush}
      d="M0 0 C-34 -19 -14 -44 0 -32 C14 -44 34 -19 0 0Z"/>)}
    {Array.from({length:10}, (_,i) => <path key={i} transform={`rotate(${i*36})`} strokeWidth="1" d="M0 0 L0 -20 M-1 -21h2"/>)}
    <Pearl r={7}/>
  </g>;
}

function Ribbon({ path, color }: {path: string; color: string}) {
  return <g>
    <path d={path} strokeWidth="12"/><path d={path} stroke={color} strokeWidth="9"/>
    <path d={path} stroke={ivory} strokeWidth="1" strokeDasharray="2 3"/>
  </g>;
}

// Each drawing is centred on the same 232 × 132 card, in the deck's authored order.
const emblems: [string, ReactNode][] = [
  ["相扣的兩枚戒指", <>
    <circle cx="-19" cy="4" r="29" strokeWidth="9"/><circle cx="-19" cy="4" r="29" stroke={honey} strokeWidth="6"/>
    <circle cx="19" cy="4" r="29" strokeWidth="9"/><circle cx="19" cy="4" r="29" stroke={blush} strokeWidth="6"/>
    <path d="M-10 -24 Q1 -21 7 -9" strokeWidth="9"/><path d="M-11 -24 Q1 -21 7 -9" stroke={honey} strokeWidth="6"/>
    <path fill={ivory} d="M-33 -36 L-26 -43 H-14 L-7 -36 L-20 -24Z M-33 -36 H-7 M-26 -36 L-20 -24 L-14 -36 L-20 -43Z"/>
    <Star x={47} y={-24}/>
  </>],
  ["緞帶托起弦月", <>
    <g transform="translate(0 -8) scale(.84)"><Crescent/></g>
    <Ribbon path="M-58 31 Q-33 5 2 25 T58 13" color={blush}/>
    <Ribbon path="M-48 15 Q-18 42 8 28 T55 33" color={honey}/>
  </>],
  ["斜倚的雙貝", <>
    <g transform="translate(-21 -5) rotate(-37) scale(1.03)"><Shell/></g>
    <g transform="translate(23 11) rotate(26) scale(.85)"><Shell/></g><Pearl x={-4} y={31} r={8}/>
  </>],
  ["向上舒展的羽翼", <><Pair><Wing/></Pair><Star y={-22} r={14}/><Pearl y={23} r={8}/></>],
  ["背向展開的蝶翼", <>
    <Pair>
      <path fill={blush} d="M0 4 C-21 -44 -69 -53 -53 -11 Q-50 3 -32 6 C-61 24 -29 55 -9 27Z"/>
      <path fill={ivory} d="M-6 0 Q-55 -6 -46 -29 Q-24 -26 -6 0Z M-8 9 Q-35 6 -33 26 Q-18 31 -8 9Z"/>
      <path d="M-8 -2 L-38 -20 M-9 10 L-25 21 M0 -7 Q-4 -27 -14 -29"/>
      <circle cx="-14" cy="-29" r="2" fill={honey}/>
    </Pair>
    <ellipse rx="4" ry="20" fill={honey}/>
  </>],
  ["前後相疊的山峰", <>
    <circle cx="27" cy="-20" r="16" fill={honey} stroke={gold}/>
    <path fill={blush} d="M-65 29 L-18 -37 L31 29Z"/>
    <path fill={ivory} d="M-39 -8 L-18 -37 L5 -6 L-12 -14 L-19 -6 L-25 -16Z"/>
    <path fill={rose} d="M-17 29 L22 -15 L65 29Z"/>
    <path fill={ivory} d="M5 4 L22 -15 L39 3 L23 -2 L18 5 L14 0Z"/>
    <path strokeWidth="1" d="M-50 24 L-31 0 M-40 24 L-27 8 M-30 24 L-25 16 M-39 35H41 M-19 41H21"/>
  </>],
  ["平浮在水面的羽毛", <><Ripples/><g transform="translate(1 -3) rotate(32) scale(1.15)"><Feather/></g></>],
  ["弦月環抱珍珠", <><Crescent/><Pearl x={13} y={6} r={13}/></>],
  ["相向的兩朵花苞", <>
    <Pair>
      <path d="M-52 36 Q-18 31 -24 -9"/>
      <g transform="translate(-29 23) rotate(15) scale(.75)"><Leaf/></g>
      <g transform="translate(-25 -9) rotate(32) scale(.73)"><Petal/></g>
    </Pair><Star y={-9} r={7}/>
  </>],
  ["水面盛開的蓮花", <>
    <Ripples/><Pair>
      <g transform="translate(-22 13) rotate(-64)"><Petal/></g>
      <g transform="translate(-14 2) rotate(-33)"><Petal/></g>
    </Pair><Petal/><Pearl y={19} r={6}/>
  </>],
  ["同向依靠的雙羽", <>
    <g transform="translate(-16 -6) rotate(-13) scale(.86)"><Feather/></g>
    <g transform="translate(19 5) rotate(-13) scale(.77)"><Feather/></g>
    <Ribbon path="M-40 23 Q-20 39 1 29" color={honey}/>
  </>],
  ["窗台邊的月光", <>
    <path fill={blush} d="M-44 30 V-2 A44 44 0 0 1 44 -2 V30Z"/>
    <path fill={ivory} d="M-38 28 V-2 A38 38 0 0 1 38 -2 V28Z"/>
    <g transform="translate(16 -12) scale(.4)"><Crescent/></g>
    <path d="M0 -40V29 M-38 8H38 M-33 2 Q-22 -4 -8 2"/>
    <path fill={honey} d="M-55 29 H55 V36 H-55Z M-46 36 H46 V41 H-46Z"/>
    <path fill={rose} d="M-41 -16 Q-16 21 -43 27 L-43 29 H-22 Q-22 16 -32 10 Q-12 6 -11 -38 Q-32 -33 -41 -16Z"/>
    <path d="M-22 -26 Q-23 -2 -33 7 M-40 9 L-29 11" stroke={ivory}/>
  </>],
  ["羽尖輕觸珍珠", <><g transform="translate(9 -5)"><Feather/></g><Pearl x={-44} y={30} r={10}/><Star x={-41} y={-16}/></>],
  ["葉尖托住晨露", <>
    <g transform="translate(42 30) scale(1.9 1.45)"><Leaf/></g>
    <path fill={honey} d="M-3 -42 C-8 -23 -29 -11 -14 2 Q-2 12 8 1 C20 -12 1 -23 -3 -42Z"/>
    <path d="M-11 -13 Q-16 -4 -7 0" stroke={ivory} strokeWidth="3"/><Star x={24} y={-17}/>
  </>],
  ["交織的雙色緞帶", <>
    <Ribbon path="M-57 26 C-33 -4 -41 -40 -13 -30 S12 41 54 14" color={honey}/>
    <Ribbon path="M57 27 C31 -5 44 -38 15 -30 S-15 40 -54 14" color={blush}/>
    <Pearl y={-11} r={7}/><Star y={-39} r={6}/>
  </>],
  ["貼近花蕊的露珠", <><g transform="translate(-10 1) rotate(-16) scale(1.12)"><Blossom/></g><Pearl x={29} y={-9} r={12}/><Star x={44} y={-28}/></>],
  ["微風吹拂花瓣", <>
    <path d="M-64 -10 H-13 C13 -10 2 -39 -12 -27 Q-16 -23 -11 -20 M-55 0 H23 C46 0 42 25 26 19 Q19 16 25 10 M-40 10 H0 Q13 11 9 22" strokeWidth="2.2"/>
    <g transform="translate(35 -20) rotate(53) scale(.6)"><Petal/></g>
    <g transform="translate(-23 29) rotate(-65) scale(.45)"><Petal/></g>
  </>],
  ["雙星交會的軌道", <>
    <Pair><ellipse rx="61" ry="22" transform="rotate(29)" stroke={gold}/></Pair>
    <g transform="translate(-28 -14)"><Star r={19}/></g>
    <g transform="translate(28 14)"><Star r={19}/></g>
    <Pearl x={-43} y={27} r={5}/><Pearl x={43} y={-27} r={5}/>
  </>],
  ["點落水面的星光", <>
    <Ripples/><Star y={-5} r={21}/><Star x={30} y={-30} r={7}/>
    <path d="M-27 -39 L-18 -23 M-39 -31 L-27 -14 M-50 -20 L-33 -5" stroke={gold}/>
    <path fill={blush} d="M0 31 Q-16 12 -30 13 Q-16 24 0 31 Q14 9 30 11 Q20 25 0 31Z"/>
  </>],
  ["花環圍繞滿月", <>
    <circle r="29" cy="-7" fill={honey}/><circle r="24" cy="-7" stroke={ivory} strokeDasharray="1 3"/>
    <Pair>
      <path d="M0 40 Q-65 25 -37 -31"/>
      {[0,1,2,3].map(i => <g key={i} transform={`rotate(${i*23} 0 -3) translate(-13 35) rotate(-5) scale(.46)`}><Leaf/></g>)}
      <g transform="translate(-18 33) scale(.32)"><Blossom/></g>
    </Pair><Star y={-7} r={11}/><Pearl y={38} r={6}/>
  </>],
  ["並肩的雙月", <>
    <g transform="translate(-23 0) scale(.72)"><Crescent/></g>
    <g transform="translate(25 0) scale(-.72 .72)"><Crescent/></g>
    <Star y={-29} r={7}/><path d="M-23 34 Q0 43 23 34" stroke={gold}/>
  </>],
  ["星軌相映", <>
    <path d="M-61 24 C-36 -34 16 -40 58 -18 M-57 33 C-28 -18 13 -30 61 -10 M-45 37 Q-4 -15 50 -5" stroke={gold}/>
    <path d="M-63 12 Q-39 -29 -2 -38 M7 37 Q36 14 63 17" strokeDasharray="2 4"/>
    <Star x={-19} y={-13} r={15}/><Star x={32} y={-18} r={12}/><Star x={46} y={20} r={6}/>
  </>],
  ["並飛的雙燕", <>
    <Pair>
      <g transform="translate(-28 -4) rotate(-9)">
        <path fill={blush} d="M-29 24 L-15 5 Q-24 -5 -33 -29 Q-12 -17 -5 -7 Q2 -19 14 -15 Q23 -13 24 -6 L33 -2 L22 1 Q14 13 2 13 L-8 15 L-26 33 L-20 17Z"/>
        <path fill={ivory} d="M-5 2 Q-17 -10 -33 -29 Q-15 -22 -5 -7 Q-1 -20 4 -29 Q10 -9 -5 2Z"/>
        <path d="M-25 -21 L-8 -4 M-21 -15 L-9 -3 M-15 5 L-21 16"/>
        <circle cx="16" cy="-8" r="2" fill={ink}/>
      </g>
    </Pair>
    <Star y={-32} r={7}/>
  </>],
  ["潮汐相迎", <>
    <path fill={blush} d="M-64 12 Q-45 -16 -23 -4 Q-8 3 0 12 Q13 -13 33 -12 Q51 -11 64 9 L64 29 Q30 18 0 29 Q-34 37 -64 23Z"/>
    <path fill={ivory} d="M-64 12 Q-45 -16 -23 -4 Q-14 0 -8 7 Q-27 -2 -40 9 Q-51 19 -64 18Z M0 12 Q13 -13 33 -12 Q47 -12 56 0 Q35 -6 24 6 Q12 17 0 18Z"/>
    <path d="M-58 24 Q-35 15 -18 22 T17 22 T57 19 M-45 34 Q-19 29 1 36 T43 33" stroke={gold}/>
    <Star x={-29} y={-28} r={8}/>
  </>],
  ["飄落的花瓣", <>
    <g transform="translate(-27 -6) rotate(-26) scale(.82)"><Petal/></g>
    <g transform="translate(15 -15) rotate(42) scale(.7)"><Petal/></g>
    <g transform="translate(29 19) rotate(112) scale(.8)"><Petal/></g>
    <g transform="translate(-12 27) rotate(-82) scale(.5)"><Petal/></g>
    <path d="M-53 20 Q-39 32 -26 28 M12 28 Q3 39 -12 39" stroke={gold} strokeDasharray="2 4"/>
  </>],
  ["窗外細雨", <>
    <path fill={blush} d="M-43 29 V-5 A43 43 0 0 1 43 -5 V29Z"/>
    <path fill={ivory} d="M-36 25 V-5 A36 36 0 0 1 36 -5 V25Z"/>
    {[-26,-13,0,13,26].map((x,i)=><path key={x} d={`M${x+4} ${-14+(i%2)*7} l-5 11 M${x+3} 7 l-5 11`} stroke={gold} strokeWidth="1.5"/>)}
    <path d="M0 -40 V25 M-36 2 H36"/>
    <path fill={honey} d="M-52 26 H52 V33 H-52Z M-43 33 H43 V38 H-43Z"/>
  </>],
  ["相伴的雙燭", <>
    <Pair>
      <g transform="translate(-25 0)">
        <path fill={blush} d="M-10 -7 Q0 -12 10 -7 V26 Q0 31 -10 26Z"/>
        <ellipse cy="-7" rx="10" ry="3" fill={ivory}/>
        <path d="M0 -8 V-16 M-5 -1 V16" />
        <path fill={honey} d="M0 -40 C-3 -31 -14 -22 -5 -17 Q0 -13 5 -18 C12 -26 2 -30 0 -40Z"/>
        <path fill={ivory} d="M0 -28 Q-7 -20 0 -17 Q6 -21 0 -28Z"/>
        <path fill={honey} d="M-17 26 Q0 35 17 26 L14 33 Q0 38 -14 33Z"/>
      </g>
    </Pair>
    <Star y={-26} r={6}/>
  </>],
  ["輕碰的酒杯", <>
    <Pair>
      <g transform="translate(-23 -3) rotate(19)">
        <path fill={ivory} d="M-15 -34 H15 L12 -10 Q10 1 0 5 Q-10 1 -12 -10Z"/>
        <path fill={blush} d="M-13 -19 Q0 -15 13 -19 L11 -9 Q8 0 0 3 Q-8 0 -11 -9Z"/>
        <path d="M0 5 V32 M-11 34 Q0 30 11 34 Q0 38 -11 34Z M-9 -29 L-8 -23"/>
      </g>
    </Pair><Star y={-35} r={7}/><Star x={8} y={-23} r={4}/>
  </>],
  ["星與月", <>
    <g transform="translate(-10 2) scale(.94)"><Crescent/></g>
    <Star x={32} y={-18} r={16}/><Star x={48} y={10} r={7}/>
    <path d="M14 31 Q32 37 47 27" stroke={gold} strokeDasharray="2 4"/>
  </>],
  ["無限交織", <>
    <Ribbon path="M0 0 C-22 -35 -58 -34 -58 0 S-22 35 0 0 S58 -35 58 0 S22 35 0 0Z" color={blush}/>
    <path d="M-9 11 Q-4 5 0 0 Q5 -8 10 -13" strokeWidth="12"/>
    <path d="M-9 11 Q-4 5 0 0 Q5 -8 10 -13" stroke={honey} strokeWidth="9"/>
    <path d="M-9 11 Q-4 5 0 0 Q5 -8 10 -13" stroke={ivory} strokeDasharray="2 3" strokeWidth="1"/>
    <Star y={-30} r={7}/><Star y={32} r={5}/>
  </>],
];

export function DuoMoonArt({ card }: { card: DuoCard }) {
  const [description, drawing] = emblems[card.order - 1] ?? ["弦月", <Crescent/>];
  return <svg className="duo-moon-art" viewBox="0 0 232 132" role="img"
    aria-label={card.title + "・" + description} style={{width:"100%", maxWidth:320, height:"auto"}}>
    <g transform="translate(116 66)" fill="none" strokeLinecap="round" strokeLinejoin="round">
      <ellipse rx="94" ry="58" fill={ivory} stroke="#d1b18d" strokeWidth=".8"/>
      <ellipse rx="89" ry="54" stroke={gold} strokeWidth=".9" strokeDasharray=".5 4"/>
      <Pair>
        <Star x={-94} r={9}/><Star x={-71} y={-22} r={4}/>
        <path d="M-104 0h-6 M-87 0h9" stroke={gold}/>
        <circle cx="-71" cy="22" r="1.6" fill={gold}/>
      </Pair>
      <g stroke={ink} strokeWidth="1.65">{drawing}</g>
    </g>
  </svg>;
}
