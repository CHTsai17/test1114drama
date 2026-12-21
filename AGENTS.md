# 韓劇劇評整理網站 (K-Drama Journal) - 專案規範與維護指南

本文件為此專案的最高指導原則。未來不論是開發功能、調整樣式，或是由 AI / 作者新增韓劇劇評時，皆須嚴格遵守本文件所定義的規範。

---

## 1. 專案目的 (Project Purpose)
- **核心宗旨**：「看完一部韓劇，加一篇劇評」。
- 記錄個人的追劇足跡與觀影感受，打造一個排版溫暖、具有個人手帳質感的韓劇評筆記站。
- 為想挑劇看的朋友提供真實、平實且具參考價值的評分、標籤與私心點評。

---

## 2. 技術架構與限制 (Technical Constraints)
- **託管平台**：GitHub Pages（純靜態網頁託管，無後端伺服器、無資料庫）。
  - 根目錄必須保留 `.nojekyll` 空檔案，避免 GitHub Pages 自動用 Jekyll 轉檔而吃掉 `.md` 原檔。
- **核心技術**：原生三件套（Vanilla HTML5 + CSS3 + 原生 JavaScript ES6+）。
- **外部依賴（透過 CDN 引入，免打包與構建）**：
  - `marked.js`：解析 Markdown 劇評正文並渲染為 HTML。
  - `js-yaml`：解析 Markdown 檔案頂部的 YAML Frontmatter 結構化資料。
- **AI 輔助與雲端發布**：
  - `editor.html` 串接 **Gemini API**（`gemini-2.5-flash` 為主、優先搭配 Google Search Grounding 查詢韓文劇名、年份、集數、平台與主演），並將使用者的自由心得保留原本自然口吻、潤飾順句、融入 CP 感與結局感受，分成 `##` 大標段落後先預覽確認。
  - 發布時透過 **GitHub REST API** 同時寫入 `content/reviews/{slug}.md` 與更新 `data/dramas.json`。
  - API Key 與 GitHub Token 僅儲存在使用者各自裝置的瀏覽器 `localStorage` 中，嚴禁寫死在程式碼或上傳至 GitHub。
- **維護與部署流程**：
  - 免安裝 Node.js、免 npm build。
  - 只要將新增的 Markdown 或圖片 `git push` 到 GitHub `main` 分支，GitHub Pages 即自動更新上線。

---

## 3. 網站運作方式 (How it Works)
1. **首頁手帳海報牆 (`index.html`)**：
   - 讀取 `data/dramas.json` 索引檔，以拍立得手帳卡片形式展示所有收錄的韓劇。
   - 提供前端即時篩選器（依播映年份、題材標籤、評分星等）以及關鍵字搜尋（劇名/主演）。
   - 點擊卡片跳轉至劇評內頁，透過 URL 參數傳遞劇目 ID（例如：`review.html?id=2024-queen-of-tears`）。
2. **劇評詳細內頁 (`review.html`)**：
   - 取得 URL 中的 `id` 參數，非同步 `fetch()` 讀取對應的 `content/reviews/{id}.md`。
   - 解析頂部 YAML Frontmatter：渲染拍立得劇照、劇名（中韓文）、基本播映資訊、評分星等、男女主角搭檔感與劇尾收官評語。
   - 解析下方 Markdown 內文：渲染個人心得、角色演員點評、台詞摘錄等長篇文章。

---

## 4. 檔案結構與命名規範 (File Structure & Naming)

### 目錄結構
```text
kdrama-journal/
├── index.html               # 首頁：拍立得海報牆、搜尋與標籤篩選
├── review.html              # 內頁：單部劇詳細心得展示
├── editor.html              # 寫新筆記後台：支援手機/電腦一鍵發布到 GitHub
├── css/
│   ├── style.css            # 全域基礎樣式、手帳色調與排版
│   ├── polaroid.css         # 拍立得卡片、相框、紙膠帶與裝飾效果
│   └── editor.css           # 寫新筆記後台專用表單樣式
├── js/
│   ├── app.js               # 首頁邏輯（讀取索引、卡片渲染、篩選搜尋）
│   ├── review.js            # 內頁邏輯（Markdown/YAML 解析、動態渲染）
│   └── editor.js            # 寫新筆記後台邏輯（表單與 GitHub API 同步）
├── data/
│   └── dramas.json          # 劇目總索引（供首頁卡片快速載入）
├── content/
│   └── reviews/             # 存放每部劇的 Markdown 筆記
│       ├── 2024-queen-of-tears.md
│       └── 2022-my-liberation-notes.md
├── assets/
│   ├── covers/              # 海報與劇照本機圖檔
│   └── decorations/         # 手帳裝飾素材（紙膠帶質感、圖標）
├── AGENTS.md                # 專案規範與維護說明（本檔案）
└── README.md                # 專案公開說明文件
```

### 命名規範
1. **劇評檔案 (`content/reviews/`)**：
   - 命名格式：`YYYY-英文短劇名.md`（一律小寫，單字以連字號 `-` 分隔）。
   - 範例：`2024-queen-of-tears.md`、`2023-moving.md`、`2022-my-liberation-notes.md`。
2. **海報圖檔 (`assets/covers/`)**：
   - 命名格式：`英文短劇名.jpg` 或 `.png`（亦支援在 Markdown 填入外部高解析海報 URL）。
3. **ID 唯一值**：
   - 與 Markdown 檔名（不含副檔名）完全一致，作為跳轉與索引識別依據。

---

## 5. 新增韓劇的固定格式與流程 (Standard Process)

每看完一部韓劇，只需完成以下兩步驟：

### 步驟一：在 `content/reviews/` 新增 Markdown 檔案
格式規範：頂部 YAML Frontmatter 記錄基本資訊與客觀/主觀點評，下方 Markdown 為自由心得。

```markdown
---
id: "2024-queen-of-tears"
title: "淚之女王"
title_kr: "눈물의 여왕"
release_year: 2024
episodes: 16
platform: "Netflix / tvN"
cast: ["金秀賢", "金智媛", "朴成焄", "郭東延"]
cover_image: "assets/covers/queen-of-tears.jpg"
genres: ["愛情", "財閥", "家庭", "喜劇"]

# 評分系統 (1.0 ~ 5.0，可給半星)
rating: 4.5
recommend_level: "推薦觀看"

# 私心點評（語氣平實自然，不誇飾）
personal_notes:
  cp_chemistry: "兩人同框氛圍很自然耐看，氣質蠻搭的，對手戲看得順眼舒服"
  ending_satisfaction: "收尾完整，情節交代得蠻清楚，沒有爛尾"

# 首頁卡片呈現的一句話短評 / 印象最深的一句話
summary_quote: "「雖然婚姻是愛情的墳墓，但有時墳墓裡也會開出花來。」"
---

## 觀後總結
（記錄對這部劇的總體印象、節奏快慢、推薦給什麼樣心情或偏好的觀眾...）

## 角色與搭檔默契
（聊聊男女主角的表現、角色設定是否討喜、互動火候...）

## 印象深刻的橋段或台詞
> 摘錄劇中打動你的台詞或難忘的情節片段...

## 追劇隨筆雜記
（記錄追劇當下的個人心情、共鳴點或想聊的小細節...）
```

### 步驟二：更新 `data/dramas.json` 索引檔
在 `data/dramas.json` 陣列頂端加入新劇的摘要資料，供首頁直接讀取：
```json
{
  "id": "2024-queen-of-tears",
  "title": "淚之女王",
  "title_kr": "눈물의 여왕",
  "release_year": 2024,
  "rating": 4.5,
  "genres": ["愛情", "財閥"],
  "cover_image": "assets/covers/queen-of-tears.jpg",
  "summary_quote": "雖然婚姻是愛情的墳墓，但有時墳墓裡也會開出花來。"
}
```

---

## 6. 視覺風格指南 (Visual Style Guide)

- **核心風格**：**韓系香芋可可手帳風 (Taro Milk & Cocoa Polaroid Style)**。
- **整體色調**：
  - 背景底色：純淨燕麥白底色（`#FAF9F8`），剔除雜亂偏黃或偏橘的沉重感。
  - 主文字與按鈕：沉穩深焙可可咖（`#3E322A`、`#4E3629`），取代生硬死黑。
  - 紫色靈魂點綴：延續「我的追劇小本本」徽章配色，使用溫柔香芋紫（`#795290`）與淡紫藤虛線（`#A888B5`）。
  - 紙膠帶裝飾：半透明透光的霧面芋泥描圖紙膠帶質感（`rgba(168, 136, 181, 0.38)`），輕盈若隱若現，不喧賓奪主。
  - 徹底剔除干擾色：全面移除高飽和橘色與鮮黃色，維持畫面純淨舒適。
- **介面細節與動態**：
  - **精緻拍立得卡片**：海報採用 3:4 優雅比例，卡片微角度隨機擺放，hover 平滑升起回正。
  - **手帳感裝飾**：半透明紫膠帶、手寫字體與自訂私心便條紙。
