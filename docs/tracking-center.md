# 定期追蹤中心

- 公開入口 /tracking；分類 /tracking/:category。共用分類清單、資料快照、更新時間與來源；分類自己的欄位與卡片由 tracking.ts 和 tracking.tsx 註冊。目前只有 running。
- tracking-data 分支的 tracking-data/<category>.json 是待發布的公開快照，不是個人設定或通知歷史；網站讀的是 D1 的 public_tracking_snapshots，一個分類一筆。資料修改不需要重新部署。舊時間或同時間不同資料不會蓋掉新版本；相同快照可安全重送。
- 快照 schemaVersion=1、category、updatedAt（UTC 秒精度）、items（1–70 筆、有唯一且跨更新不變的 id）。逐筆只放公開欄位 id/title/eventDate/location/summary/sourceUrl/fields；總檔案最多 65,536 bytes。只有日期就不要自行補上截止時間。有限名額請註明為名額，不是實到人數。
- tracking-publish workflow 只在 tracking-data 分支的快照路徑發生推送時執行。OIDC 綁定 repo ID、分支、workflow 與 push 事件。發布後驗證未授權請求、重送和正式頁面讀回。此端點不能寫其他表。
- 個人收藏、密切追蹤和通知紀錄不要放在公開分支。未來新增時應各自以登入身分隔離，不列入公開快照。
- 首次切換前先驗證正式頁面的實際賽事；現有通知排程獨立，不能把匯入當作切換成功。

- 路跑組別使用 `groups: [{ distanceKm, feeTwd?, startTime? }]`，起跑採台北時間 HH:mm，費用為新台幣整數。未知值省略；篩選時不把不同組別的金額與起跑時間拼湊，缺值排序一律放最後。尚無主辦簡章可用 `sourceKind: "listing"` 並加查核說明。
