import { useEffect, useState } from "react";
import { useFetcher } from "react-router";
import "./ShareSettings.css";
type Settings = { chapter: "before" | "journey" | "full"; wishesVisible: boolean; preparationVisible: boolean; flirtVisible: boolean; intimacyVisible: boolean };
export default function ShareSettings({ settings }: { settings: Settings }) {
 const [chapter, setChapter] = useState(settings.chapter);
 const [wishes, setWishes] = useState(settings.wishesVisible);
 const [preparation, setPreparation] = useState(settings.preparationVisible);
 const [surprise, setSurprise] = useState(settings.intimacyVisible ? "4" : settings.flirtVisible ? "3" : "2");
 const writer = useFetcher<{ok?: boolean; error?: string}>();
 useEffect(() => { setChapter(settings.chapter); setWishes(settings.wishesVisible); setPreparation(settings.preparationVisible); setSurprise(settings.intimacyVisible ? "4" : settings.flirtVisible ? "3" : "2"); }, [settings.chapter, settings.wishesVisible, settings.preparationVisible, settings.flirtVisible, settings.intimacyVisible]);
 return <section className="share-settings">
  <h3>與同行旅人分享</h3><p>選擇現在想讓她看到的內容。更改後，同行旅人的畫面會跟著更新。</p>
  <fieldset><legend>開放章節</legend>
   {([["before", "行前篇", "邀請函、基本日程與必要交通"], ["journey", "旅途篇", "加上詳細行程、景點探索與品茗"], ["full", "完整篇", "加上悸動與月夜，仍由你決定何時開啟"]] as const).map(([value,title,description]) => <label className="share-option" key={value}><input type="radio" name="chapter" checked={chapter === value} onChange={() => setChapter(value)}/><span><strong>{title}</strong><small>{description}</small></span></label>)}
  </fieldset>
  <fieldset><legend>共同清單</legend><label className="share-check"><input type="checkbox" checked={wishes} onChange={e=>setWishes(e.target.checked)}/> 顯示旅行心願</label><label className="share-check"><input type="checkbox" checked={preparation} onChange={e=>setPreparation(e.target.checked)}/> 顯示行前準備</label></fieldset>
  {chapter === "full" && <fieldset><legend>驚喜卡牌開放程度</legend><p>只有選擇開放後，同行旅人才看得到對應牌組。</p><select aria-label="驚喜卡牌開放程度" value={surprise} onChange={e=>setSurprise(e.target.value)}><option value="2">先保留驚喜</option><option value="3">開放悸動</option><option value="4">開放悸動與月夜</option></select></fieldset>}
  <div className="share-actions"><button disabled={writer.state!=="idle"} onClick={()=>writer.submit({op:"saveGuestSettings",chapter,wishesVisible:wishes?"1":"0",preparationVisible:preparation?"1":"0",flirtVisible:surprise!=="2"?"1":"0",intimacyVisible:surprise==="4"?"1":"0"},{method:"post"})}>儲存分享設定</button><a href="/trip-guide?preview=guest">預覽她看到的畫面</a></div>
  <p role="status">{writer.data?.error || (writer.data?.ok ? "設定已儲存。" : "預覽會顯示已儲存的設定。")}</p>
 </section>;
}
