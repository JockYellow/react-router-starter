import { ChevronRight, Maximize2 } from "lucide-react";
import DuoPhotoArt from "./DuoPhotoArt";
import { DuoMoonArt } from "./DuoMoonArt";
import type { DuoCard } from "./duo-types";

const kindLabel = { photo: "照片", video: "影片", talk: "對話", disclosure: "心情分享", activity: "一起做", intimacy: "親密探索" };
const depths = ["初聞", "細品", "回甘"];
const roman = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX", "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII", "XXIX", "XXX"];

export function CardBack({ deck, kind }: { deck: DuoCard["deck"]; kind?: DuoCard["kind"] }) {
  return <div className={"duo-back duo-back-" + deck + (kind ? " duo-back-" + kind : "")} aria-hidden="true">
    <svg viewBox="0 0 100 100" width="74" height="74" fill="none" stroke="currentColor" strokeWidth="1.3">
      {deck === "photo" ? <>
        <path d="M19 81V38a31 31 0 0 1 62 0v43Z M19 53h62 M50 7v74 M19 68h62"/>
        <circle cx="50" cy="49" r="16"/><path d="m50 33 10 10 6 6-10 10-6 6-10-10-6-6 10-10Z"/>
      </> : deck === "talk" ? <>
        <rect x="17" y="25" width="66" height="49" rx="2"/><path d="m17 25 33 27 33-27 M17 74l23-23 M83 74 60 51"/>
        <circle cx="50" cy="52" r="7"/><path d="m46 52 3 3 5-6"/>
      </> : deck === "flirt" ? kind === "activity" ? <>
        <path d="M21 45Q50 32 79 45L72 69Q50 81 28 69Z M21 45Q50 58 79 45 M27 55Q50 66 73 55 M31 65Q50 74 69 65"/>
        <path d="M33 43Q25 29 37 20 M48 40Q40 25 52 17 M63 43Q55 29 67 22"/>
      </> : <>
        <path d="M22 77Q44 45 76 20Q83 53 59 67Q39 77 22 77Z M22 77Q38 42 20 27Q12 53 22 77Z"/>
        <path d="M24 76L70 28 M38 61l-2-15 M49 50l13 1 M58 39l-1-9 M22 69l-1-31"/>
      </> : <>
        <path d="M17 83V39a33 33 0 0 1 66 0v44Z M23 83V39a27 27 0 0 1 54 0v44 M23 74h54 M50 75v8"/>
        <path d="M52 23a24 24 0 1 0 18 37A22 22 0 0 1 52 23Z M66 27v13 M60 33h12"/>
      </>}
    </svg>
  </div>;
}

export default function DuoCardFace({ card, step, setStep, onZoom, stage = 1, progress, total }: {
  card: DuoCard; step: number; setStep: (n: number) => void; onZoom: () => void;
  stage?: number; progress?: number; total?: number;
}) {
  const level = Math.max(1, Math.min(3, Number(/^L([123])/.exec(card.subtitle ?? "")?.[1] ?? stage)));
  return <article className={"duo-card duo-card-" + card.deck + " duo-level-" + level + " duo-kind-" + card.kind}>
    <div className="duo-card-top"><span>{kindLabel[card.kind]}</span>{progress !== undefined && total !== undefined && <span>{progress} / {total}</span>}</div>
    {card.deck === "photo" && <button className="duo-polaroid" onClick={onZoom} aria-label="放大照片插圖">
      <DuoPhotoArt id={card.id} video={card.kind === "video"}/><span><Maximize2 size={16}/> 放大</span>
    </button>}
    {card.deck === "intimacy" && <div className="duo-moon-window">
      <span className="duo-moon-number">{roman[card.order - 1]}</span>
      <DuoMoonArt card={card}/>
      <span className="duo-moon-phase" aria-hidden="true">{["◐","◑","●","◔"][Math.max(0, card.order - 1) % 4]}</span>
    </div>}
    {card.deck === "flirt" && <div className="duo-flirt-art"><CardBack deck="flirt" kind={card.kind}/><span>{["初溫","升溫","深焙"][level-1]}</span></div>}
    <h3>{card.title}</h3>
    {card.deck === "intimacy" && card.quote && <blockquote>{card.quote}</blockquote>}
    {card.deck === "talk" && card.depths?.length ? <div className="duo-fold">
      <div className="duo-fold-labels">{card.depths.map((_, i) => <span className={i <= step ? "is-open" : ""} key={i}>{depths[i] ?? i+1}</span>)}</div>
      {card.depths.slice(0, step+1).map((q,i) => <p className="duo-fold-sheet" key={i}><small>{depths[i] ?? i+1}</small>{q}</p>)}
      {step < card.depths.length-1 && <button onClick={() => setStep(step+1)}>展開下一層 <ChevronRight size={16}/></button>}
      {step > 0 && <button onClick={() => setStep(step-1)}>收起一層</button>}
    </div> : <>
      {card.subtitle && card.deck !== "flirt" && <small>{card.subtitle}</small>}
      {card.text && <p>{card.text}</p>}
    </>}
  </article>;
}
