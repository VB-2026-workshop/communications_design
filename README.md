# communications_design

霧底城 HOLLOW CITY：Three.js 三渲二地下城探索遊戲與開發設計紀錄。

- [遊戲 HTML 入口原始碼](web/index.html)
- [開發進度與設計紀錄](docs/DEVELOPMENT_PROGRESS.md)
- [素材與授權來源](web/CREDITS.md)

本儲存庫包含執行所需的模型、貼圖、程式與本機 Three.js。下載或 clone 後，在儲存庫根目錄執行 `node scripts/launch-preview.cjs`，再開啟 [http://127.0.0.1:4187/](http://127.0.0.1:4187/)。GitHub 的檔案瀏覽頁不會直接執行 WebGL；本次上傳沒有啟用 GitHub Pages。

本機參考截圖、預覽日誌、完整內部交接與舊版備份不包含在公開版本。

---

# 霧底城 HOLLOW CITY

可玩的 Three.js HTML 地下城探索原型，暫定名稱為霧底城。固定背後第三人稱，使用真正的 3D 建築、骨架動畫角色、碰撞與重力。

完整開發進度、風格化細節、模型／骨架與動作設計見 [開發進度與設計紀錄](docs/DEVELOPMENT_PROGRESS.md)。

## 開啟遊戲

在本專案目錄執行：

```powershell
node scripts/launch-preview.cjs
```

開啟 <http://127.0.0.1:4187/>，按「進入霧底城」。不能直接雙擊 HTML，因為 ES modules 與 GLB 載入需要 HTTP。

launcher 會檢查健康狀態及專案識別，重用正確服務；若埠被其他服務使用就報錯，不會停止其他程序。背景 Node 不繼承工具管線，採 detached、unref、windowsHide，stdout/stderr 在 `data/preview/`。服務只綁本機，不公開到區網。Windows 重啟後需再執行同一指令，沒有設定登入自動啟動。

## 操作

| 按鍵 | 功能 |
| --- | --- |
| W / S | 前進／倒退，身體不轉成正面 |
| A / D | 左右平移 |
| ← / → | 角色與背後攝影機一起轉向 |
| 按住滑鼠左鍵拖曳 | 左右轉向、上下調整俯仰，維持背後視角 |
| Space | 跳躍 |
| Shift | 快走 |
| E | 靠近後點亮訊號燈 |
| Esc | 暫停、音量與畫質設定 |
| R | 回到入口 |

街道沿北方延伸，右側坡道連到上層廊橋。探索目標為三座訊號燈；重新整理會重置本輪探索。聲音預設關閉，可從右上角開啟。

## 檔案與渲染

- `web/index.html`：入口與繁體中文 UI。
- `web/src/main.js`：輸入、第三人稱攝影機、遊戲狀態及渲染迴圈。
- `web/src/world.js`：地下城、岩壁、店面、平台、管線、招牌、訊號燈。
- `web/src/character.js`、`web/src/outfit.js`：來源角色骨架與手套／靴子、Idle／Walk／Run 動畫；新版 62,749 頂點的連續衣料與裝備，包含立體皺褶、寬袖、寬褲、開衩衣襬、兜帽、圍巾、縫線、磨損皮革背包、睡袋與腰掛物。衣物綁同一來源骨架，按材質合併。
- `web/src/illustration.js`：三渲二材質與深度墨線、明暗層次、筆觸、色彩和紙感顆粒。
- `web/src/mouse-look.js`：滑鼠拖曳；失焦／取消／暫停會解除拖曳，鏡頭不會繞到正面。使用標準 Pointer Capture 保持拖曳連續，不需要 Pointer Lock。
- `web/src/natural-arms.js`、`web/src/arm-proportions.js`：上／下臂各延長 14%，袖段以輔助骨連續變形，手掌維持原尺寸。站立雙手自然垂放，走路跟隨對側腳步前後擺臂、收小肘部外張；依衣身與腰掛物的局部範圍調整手部間距。手套保留來源完整掌指網格，掌心朝向大腿、手指微彎。
- `web/src/body-motion.js`：在現有骨架疊加程序跳躍姿勢。Space 先有 0.14 秒屈膝預備，再起跳收腿、手臂輕微平衡；靠近地面伸腿，落地以 0.24 秒屈膝緩衝混回原步態。腳部使用雙骨 IK，沒有改動物理跳躍高度。
- `web/src/physics.js`：圓角玩家碰撞、圓形塔樓、箱子、重力、坡道、平台及頭頂阻擋。
- `web/src/audio.js`：Web Audio 合成環境音與腳步。
- `web/assets/`、`web/vendor/`：本機模型、PBR 材質與固定版本 Three.js 0.180.0。
- `scripts/verify.mjs`：語法、可到達的 module 依賴與七項物理檢查；`npm run check` 可重跑。
- `node scripts/verify-arms.mjs`：使用實際 GLB 的骨架與 Idle／Walk／Run 動畫取樣，檢查手臂長度、下垂姿勢、衣身間距、肘部外張、袖口關節與轉向座標一致性，並以遊戲物理取樣完整起跳／空中／落地流程；最新結果存於 `data/arm-verification_20261201_relaxed.json`。

使用 PBR 顏色／normal／roughness 材質、環境反射光、方向光陰影、局部燈光、ACES tone mapping、Bloom、FXAA、距離霧與簡化光束。2026-12-01 第二版轉成細節式三渲二：保留布料／建築的連續曲面與 PBR 基礎，再疊合分層明暗、世界座標剝漆鏽痕、暗部排線及深度墨線。主渲染目標保留 depth texture；墨線先處理再接 Bloom 與色彩輸出，無須另畫整個法線場景。重複靜態建築及同骨架服裝按材質合併以減少 draw calls。光束是透明幾何近似散射；沒有光線追蹤、全域光照或精確螢幕空間反射。

這一版完成探索場景、三渲二服裝／材質和滑鼠操控。場景仍為程序建築，角色是按參考方向重製服裝的骨架遊戲模型，並非照片同款掃描。衣襬有簡化擺動；手臂做局部衣身／腰包避讓，尚無完整布料自碰撞。跳躍有重力、程序屈膝／收腿與落地緩衝，並非另行擷取的動作 clip。未使用其他專案尚未綁骨的 Blender 主檔。

素材來源見 `web/CREDITS.md`。沒有修改任何現有 Blender 場景或 `.blend`。
