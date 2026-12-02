# 素材與參考來源

- **Three.js 0.180.0**：three.js authors，MIT。來源：https://github.com/mrdoob/three.js/tree/r180 。授權全文保存在 `vendor/three/LICENSE`。
- **角色與 Idle / Walk / Run 動畫**：Three.js 官方範例的 `Soldier.glb`（Vanguard / Mixamo），原始模型下載自 https://github.com/mrdoob/three.js/blob/r180/examples/models/gltf/Soldier.glb 。原範例標示模型來自 Mixamo；不是 CC0 模型，也不把 Three.js MIT 授權當作角色本身的授權。Adobe 官方 FAQ 說明角色及動畫可納入遊戲使用：https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html 。本專案加入 olive 材質調整、沿用原骨架權重的外套表面、兜帽、長衣襬、皮革背包與睡袋；模型只作遊戲的一部分。
- **岩壁 PBR**：Poly Haven，Rock Wall 02，https://polyhaven.com/a/rock_wall_02 。使用 1K 顏色、OpenGL normal、roughness。
- **混凝土 PBR**：Poly Haven，Concrete Floor Worn 001，https://polyhaven.com/a/concrete_floor_worn_001 。使用 1K 顏色、OpenGL normal、roughness。
- **Poly Haven 素材授權**：CC0，https://polyhaven.com/license 。
- 建築、招牌、布料細紋、背包、兜帽、衣襬、窗戶紋理、灰塵、光束與音訊由本專案程式生成，未複製參考網站的程式或場景資產。
- 第二版依使用者新圖重新製作高密度連續衣料，沿用 Mixamo 骨架／動畫與來源模型手套、靴子，加入圍巾、鬆身袖褲、縫線、磨損帆布／皮革與三渲二 shader。新服裝並非第三方照片模型或由圖片自動掃描的資產。
- 風格參考：https://screen.toys/firewood/ 、https://summer-afternoon.vlucendo.com/ ，以及使用者提供的四張圖片。圖片僅作視覺方向研究，沒有當成遊戲背景或疊圖。
- 第一章NPC「沉鐘」：以相同Vanguard／Mixamo來源骨架建立獨立角色，程序製作封閉銅盔、深色舷窗、氧氣筒與軟管；參考使用者提供的老式潛水裝備圖，沒有匯入照片素材。
- 戰鬥VFX視覺參考：[Unreal VFX Portfolio06 Fighter — Jong Woo Jeong](https://www.youtube.com/watch?v=AoS3bivvFNQ)。僅觀察揮擊光帶、短促命中亮點及環狀擴散的視覺節奏；本專案以Three.js重新製作簡易效果，沒有下載或使用影片、貼圖、音訊或Unreal資產。

- 第二版黑羽鴉人：依使用者兩張鴉人／鳥面具參考，自製曲面模型、分層實例化羽披、關節動畫與材質。參考圖不嵌入遊戲或公開倉庫；沒有新增第三方角色資產。
- 第二版VFX技術參考：Three.js r180 [custom attributes points](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_custom_attributes_points.html)、[selective Unreal Bloom](https://github.com/mrdoob/three.js/blob/r180/examples/webgl_postprocessing_unreal_bloom_selective.html)與[InstancedMesh文件](https://threejs.org/docs/pages/InstancedMesh.html)。本專案重新編寫粒子／刀光／星芒／固定池，仍使用現有MIT授權Three.js；未加入商用VFX包或其他執行函式庫。

- 玩家戰鬥動作：在原Vanguard／Mixamo骨架上自製IK與髖／腰胸／手臂姿勢疊加，沿用原服裝蒙皮。燈刃、握柄、護手與掌心光由Three.js幾何／材質生成；未新增外部角色或動作捕捉資產。

- 原創配樂《岩層之下 / Beneath the Stone》（1.6.0）：本專案自製旋律、和聲、合成音色、節奏與循環混音，生成程式為scripts/render-score.mjs。未使用第三方歌曲、錄音採樣、soundfont、電影配樂或外部AI音樂服務；MP3由本機FFmpeg編碼。探索主題與黑羽節奏音軌各51.2秒，另有24秒預覽；聲音設計為合成室內樂／電影感懸疑方向，非管弦樂實錄。
