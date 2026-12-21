// 寫新筆記後台邏輯：Gemini AI 自動查資料＋保留口吻潤飾排版＋預覽微調＋GitHub API 同步發布

const DEFAULT_OWNER = "CHTsai17";
const DEFAULT_REPO = "test1114drama";
const DEFAULT_BRANCH = "main";
const DEFAULT_COVER = "assets/covers/default.svg";
const GEMINI_MODELS = ["gemini-2.5-flash", "gemini-2.0-flash"];

let selectedTags = new Set(["愛情"]);
let lastDraftContext = null; // 暫存送出時的原始表單資料，方便預覽與發布

document.addEventListener("DOMContentLoaded", () => {
  initEditor();
});

function initEditor() {
  loadStoredSettings();
  setupEventListeners();
  updateStarPreview();
}

// 載入 localStorage 設定
function loadStoredSettings() {
  const token = localStorage.getItem("kdrama_gh_token") || "";
  const geminiKey = localStorage.getItem("kdrama_gemini_key") || "";
  const repo = localStorage.getItem("kdrama_gh_repo") || `${DEFAULT_OWNER}/${DEFAULT_REPO}`;

  const tokenInput = document.getElementById("setting-token");
  const geminiInput = document.getElementById("setting-gemini-key");
  const repoInput = document.getElementById("setting-repo");

  if (tokenInput) tokenInput.value = token;
  if (geminiInput) geminiInput.value = geminiKey;
  if (repoInput) repoInput.value = repo;

  updateTokenStatusBadge(!!token, !!geminiKey);
}

function updateTokenStatusBadge(hasGhToken, hasGeminiKey) {
  const badge = document.getElementById("token-status-indicator");
  if (!badge) return;
  if (hasGhToken && hasGeminiKey) {
    badge.innerHTML = "✨ 鑰匙已綁定";
    badge.style.color = "#795290";
  } else if (hasGhToken || hasGeminiKey) {
    const missing = !hasGeminiKey ? "未設 Gemini" : "未設 GitHub";
    badge.innerHTML = `⚠️ ${missing}`;
    badge.style.color = "#A06A50";
  } else {
    badge.innerHTML = "⚠️ 尚未設定鑰匙";
    badge.style.color = "#C45C5C";
  }
}

function setupEventListeners() {
  // 標籤點選
  document.querySelectorAll(".tag-pill-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      const tag = btn.dataset.tag;
      if (selectedTags.has(tag)) {
        selectedTags.delete(tag);
        btn.classList.remove("selected");
      } else {
        selectedTags.add(tag);
        btn.classList.add("selected");
      }
    });
  });

  // 自訂標籤新增 (按下 Enter)
  const customTagInput = document.getElementById("custom-tag-input");
  if (customTagInput) {
    customTagInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        const val = customTagInput.value.trim().replace(/^#/, "");
        if (val && !selectedTags.has(val)) {
          selectedTags.add(val);
          createTagPill(val, true);
          customTagInput.value = "";
        }
      }
    });
  }

  // 星星即時預覽
  const ratingInput = document.getElementById("rating-input");
  if (ratingInput) {
    ratingInput.addEventListener("input", updateStarPreview);
  }

  // 設定彈窗開關
  const settingsBtn = document.getElementById("btn-open-settings");
  const settingsModal = document.getElementById("settings-modal");
  const closeSettingsBtn = document.getElementById("btn-close-settings");
  const saveSettingsBtn = document.getElementById("btn-save-settings");

  if (settingsBtn) settingsBtn.addEventListener("click", () => settingsModal.classList.add("active"));
  if (closeSettingsBtn) closeSettingsBtn.addEventListener("click", () => settingsModal.classList.remove("active"));
  if (saveSettingsBtn) saveSettingsBtn.addEventListener("click", saveSettings);

  // 表單送出 -> 呼叫 Gemini 整理潤飾並顯示預覽
  const form = document.getElementById("drama-review-form");
  if (form) form.addEventListener("submit", handlePreparePreview);

  // 預覽視窗按鈕
  const previewModal = document.getElementById("preview-modal");
  document.getElementById("btn-back-edit")?.addEventListener("click", () => {
    previewModal.classList.remove("active");
  });
  document.getElementById("btn-regenerate")?.addEventListener("click", () => {
    if (lastDraftContext) {
      previewModal.classList.remove("active");
      runGeminiEnrichAndPreview(lastDraftContext);
    }
  });
  document.getElementById("btn-confirm-publish")?.addEventListener("click", handleConfirmPublish);

  // 預覽分頁切換（畫面預覽 / 微調文字）
  document.querySelectorAll(".preview-tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".preview-tab-btn").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.dataset.tab;
      const renderedBox = document.getElementById("preview-rendered-box");
      const rawTextarea = document.getElementById("pv-markdown");
      if (mode === "rendered") {
        renderMarkdownPreview(rawTextarea.value);
        renderedBox.style.display = "block";
        rawTextarea.style.display = "none";
      } else {
        renderedBox.style.display = "none";
        rawTextarea.style.display = "block";
      }
    });
  });

  // 即時編輯同步預覽
  document.getElementById("pv-markdown")?.addEventListener("input", (e) => {
    renderMarkdownPreview(e.target.value);
  });
}

function createTagPill(tagName, isSelected) {
  const container = document.getElementById("tag-pills-container");
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = `tag-pill-btn ${isSelected ? "selected" : ""}`;
  btn.dataset.tag = tagName;
  btn.textContent = `#${tagName}`;
  btn.addEventListener("click", () => {
    if (selectedTags.has(tagName)) {
      selectedTags.delete(tagName);
      btn.classList.remove("selected");
    } else {
      selectedTags.add(tagName);
      btn.classList.add("selected");
    }
  });
  container.appendChild(btn);
}

function updateStarPreview() {
  const ratingInput = document.getElementById("rating-input");
  const preview = document.getElementById("star-preview");
  if (!ratingInput || !preview) return;

  const val = parseFloat(ratingInput.value) || 4.5;
  const full = Math.floor(val);
  const half = (val % 1) >= 0.5;
  let str = "★".repeat(Math.min(5, full));
  if (half && full < 5) str += "☆";
  preview.textContent = str;
}

function saveSettings() {
  const token = document.getElementById("setting-token").value.trim();
  const geminiKey = document.getElementById("setting-gemini-key").value.trim();
  const repo = document.getElementById("setting-repo").value.trim() || `${DEFAULT_OWNER}/${DEFAULT_REPO}`;

  if (!token && !geminiKey) {
    alert("請至少填入一組鑰匙再儲存喔！");
    return;
  }

  localStorage.setItem("kdrama_gh_token", token);
  localStorage.setItem("kdrama_gemini_key", geminiKey);
  localStorage.setItem("kdrama_gh_repo", repo);

  updateTokenStatusBadge(!!token, !!geminiKey);
  document.getElementById("settings-modal").classList.remove("active");
  alert("✨ 設定已儲存在這台裝置！");
}

// 步驟一：收集使用者輸入並呼叫 Gemini 查詢與潤飾
async function handlePreparePreview(e) {
  e.preventDefault();

  const geminiKey = localStorage.getItem("kdrama_gemini_key");
  const ghToken = localStorage.getItem("kdrama_gh_token");

  if (!geminiKey || !ghToken) {
    document.getElementById("settings-modal").classList.add("active");
    const msg = !geminiKey && !ghToken
      ? "第一次使用請先綁定「Gemini API Key」和「GitHub Token」喔！"
      : (!geminiKey ? "請先填入「Gemini API Key」，才能自動查劇集資料與潤飾心得喔！" : "請先填入「GitHub Token」，才能一鍵發布到你的手帳喔！");
    alert(msg);
    return;
  }

  const title = document.getElementById("drama-title").value.trim();
  const coverImage = document.getElementById("cover-image").value.trim() || DEFAULT_COVER;
  const rating = parseFloat(document.getElementById("rating-input").value) || 4.5;
  const recommendLevel = document.getElementById("recommend-level").value;
  const cpChemistry = document.getElementById("cp-chemistry").value.trim();
  const endingSatisfaction = document.getElementById("ending-satisfaction").value.trim();
  const summaryQuote = document.getElementById("summary-quote").value.trim();
  const reviewBody = document.getElementById("review-body").value.trim();

  if (!title || !reviewBody) {
    alert("請至少填寫「中文劇名」與「自由心得」喔！");
    return;
  }

  lastDraftContext = {
    title,
    coverImage,
    rating,
    recommendLevel,
    genres: Array.from(selectedTags),
    cpChemistry,
    endingSatisfaction,
    summaryQuote,
    reviewBody
  };

  await runGeminiEnrichAndPreview(lastDraftContext);
}

async function runGeminiEnrichAndPreview(ctx) {
  const geminiKey = localStorage.getItem("kdrama_gemini_key");
  showProgressModal("✨ Gemini AI 正在查詢劇集資料與潤飾心得...", "會保留你原本的口吻，並自動幫你分成好看的大標段落");

  const prompt = `你是一個溫柔、懂韓劇的個人手帳編輯助手。請完成以下兩項任務，並嚴格只回傳一個合法的 JSON 物件（不要有多餘說明文字）：

【任務 1：查詢韓劇《${ctx.title}》的正確基本資訊】
請查證這部韓劇（若有同名劇集，請依據下方心得中的角色/劇情線索判斷是哪一部）：
- title_kr: 韓文原劇名（例如 "그 해 우리는"）
- release_year: 首播年份（數字，例如 2026）
- episodes: 總集數（數字，例如 10 或 16）
- platform: 台灣主要播放平台或韓國原播電視台（例如 "Netflix" 或 "tvN / Netflix"）
- cast: 主要演員陣容陣列（繁體中文譯名，最多 5 位，依重要程度排序）
- slug: 英文小寫網址 ID，格式為 "YYYY-english-short-slug"（例如 "2026-take-charge-of-my-heart"），只能包含小寫英文字母、數字與連字號
- summary_quote: ${ctx.summaryQuote ? `請直接使用使用者提供的短評（可微調標點）：「${ctx.summaryQuote}」` : `請從使用者的心得或台詞中摘錄或濃縮成一句自然溫暖、不誇飾的一句話短評（約 20~55 字），用來顯示在首頁卡片上`}

【任務 2：潤飾使用者的劇評全文（polished_markdown）】
請務必遵守以下寫作風格：
1. **完整保留使用者原本的口吻、情緒與真實感受**（親切、口語、自然，像在寫個人觀影手帳；**絕對不要**改成生硬的雜誌腔、文青腔，也**不要**加入浮誇言詞如「火花炸裂、神級封神、必看天花板」等）。
2. 只幫忙修正錯別字、標點符號與不太順的句子，並把原本碎碎念的自然內容，重新整理成 **3 到 4 個 \`##\` 大標段落**（風格參考：《那年，我們的夏天》的 \`## 觀後總結\`、\`## 角色與搭檔默契\`、\`## 印象深刻的橋段與台詞\`、\`## 結局感受與追劇隨筆\`，可依實際心得內容靈活命名小標）。
3. **自然融入**使用者另外填寫的「男女主角搭檔感」與「結局收官感受」（如果有填的話），不要生硬複製貼上，也不要漏掉。
4. 若內容中有特別提到的經典台詞或對話，請用 Markdown 引用格式 \`> 台詞內容\` 獨立呈現。
5. 請使用繁體中文（台灣用語），只使用 \`##\` 標題、段落與 \`>\` 引用，不要重複輸出 YAML Frontmatter 或劇名大標題 \`#\`。

【使用者填寫的資料】
- 劇名：${ctx.title}
- 評分：${ctx.rating} / 5.0（${ctx.recommendLevel}）
- 題材標籤：${ctx.genres.join("、") || "無"}
- 男女主角搭檔感：${ctx.cpChemistry || "（未填）"}
- 結局收官感受：${ctx.endingSatisfaction || "（未填）"}
- 一句話短評／喜歡台詞：${ctx.summaryQuote || "（未填）"}
- 原始自由心得：
"""
${ctx.reviewBody}
"""

請回傳以下 JSON 結構：
{
  "title_kr": "",
  "release_year": 2026,
  "episodes": 16,
  "platform": "",
  "cast": [],
  "slug": "",
  "summary_quote": "",
  "polished_markdown": ""
}`;

  try {
    const result = await callGeminiWithFallback(geminiKey, prompt);
    hideProgressModal();
    openPreviewModal(result.data, result.usedSearch);
  } catch (err) {
    console.error("Gemini 整理失敗:", err);
    hideProgressModal();
    alert(`⚠️ AI 整理失敗：${err.message}\n\n請確認「站長設定」中的 Gemini API Key 是否正確，或稍後再試一次。`);
  }
}

// 呼叫 Gemini REST API：優先啟用 Google Search Grounding 查證正確資訊，失敗則自動退回純 JSON 模式
async function callGeminiWithFallback(apiKey, prompt) {
  let lastError = null;

  for (const model of GEMINI_MODELS) {
    // 1. 優先嘗試 Google Search Grounding（查年份/集數/主演最準）
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          tools: [{ google_search: {} }],
          generationConfig: { temperature: 0.4 }
        })
      });

      if (res.ok) {
        const json = await res.json();
        const text = extractGeminiText(json);
        const parsed = parseJsonFromText(text);
        return { data: parsed, usedSearch: true };
      } else {
        const errBody = await res.json().catch(() => ({}));
        lastError = new Error(errBody.error?.message || `HTTP ${res.status}`);
        console.warn(`${model} (with search) failed:`, lastError.message);
      }
    } catch (err) {
      lastError = err;
      console.warn(`${model} (with search) error:`, err.message);
    }

    // 2. Fallback：不啟用 google_search 工具，直接強制 JSON 輸出
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: "application/json"
          }
        })
      });

      if (res.ok) {
        const json = await res.json();
        const text = extractGeminiText(json);
        const parsed = parseJsonFromText(text);
        return { data: parsed, usedSearch: false };
      } else {
        const errBody = await res.json().catch(() => ({}));
        lastError = new Error(errBody.error?.message || `HTTP ${res.status}`);
        console.warn(`${model} (plain JSON) failed:`, lastError.message);
      }
    } catch (err) {
      lastError = err;
      console.warn(`${model} (plain JSON) error:`, err.message);
    }
  }

  throw lastError || new Error("無法連線至 Gemini API");
}

function extractGeminiText(responseJson) {
  const parts = responseJson?.candidates?.[0]?.content?.parts || [];
  const text = parts.map(p => p.text || "").join("\n").trim();
  if (!text) {
    throw new Error("Gemini 沒有回傳內容，請再試一次。");
  }
  return text;
}

function parseJsonFromText(text) {
  let cleaned = text.trim();
  // 去掉 ```json ... ``` 外框
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  try {
    return JSON.parse(cleaned);
  } catch (e) {
    // 嘗試抓取第一個 { 到最後一個 }
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI 回傳格式解析失敗，請再按一次試試看。");
  }
}

// 打開預覽視窗並填入 AI 整理的資料
function openPreviewModal(aiData, usedSearch) {
  const yearFallback = new Date().getFullYear();
  const safeYear = parseInt(aiData.release_year, 10) || yearFallback;
  const safeSlug = sanitizeSlug(aiData.slug, safeYear);
  const castArr = Array.isArray(aiData.cast) ? aiData.cast : [];

  document.getElementById("pv-title-kr").value = aiData.title_kr || "";
  document.getElementById("pv-year").value = safeYear;
  document.getElementById("pv-episodes").value = parseInt(aiData.episodes, 10) || 16;
  document.getElementById("pv-platform").value = aiData.platform || "";
  document.getElementById("pv-slug").value = safeSlug;
  document.getElementById("pv-cast").value = castArr.join("、");
  document.getElementById("pv-summary-quote").value = aiData.summary_quote || lastDraftContext.summaryQuote || "";
  document.getElementById("pv-markdown").value = aiData.polished_markdown || lastDraftContext.reviewBody;

  const note = document.getElementById("preview-grounding-note");
  if (note) {
    note.textContent = usedSearch
      ? "✓ 已透過 Google 搜尋核對，發布前仍可微調"
      : "已由 AI 推估填寫，建議發布前快速確認一次";
  }

  // 預設顯示渲染後畫面預覽
  document.querySelectorAll(".preview-tab-btn").forEach(b => {
    b.classList.toggle("active", b.dataset.tab === "rendered");
  });
  const renderedBox = document.getElementById("preview-rendered-box");
  const rawTextarea = document.getElementById("pv-markdown");
  renderMarkdownPreview(rawTextarea.value);
  renderedBox.style.display = "block";
  rawTextarea.style.display = "none";

  document.getElementById("preview-modal").classList.add("active");
}

function renderMarkdownPreview(mdText) {
  const box = document.getElementById("preview-rendered-box");
  if (!box) return;
  if (window.marked) {
    box.innerHTML = window.marked.parse(mdText || "");
  } else {
    box.innerHTML = `<pre style="white-space: pre-wrap;">${mdText || ""}</pre>`;
  }
}

function sanitizeSlug(raw, year) {
  const cleaned = String(raw || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || `${year}-${Date.now().toString().slice(-4)}`;
}

// 安全的 YAML 單行字串編碼（避免雙引號或換行弄壞 Frontmatter）
function yamlQuote(val) {
  return JSON.stringify(String(val ?? "").replace(/\r?\n/g, " ").trim());
}

// 步驟二：確認發布至 GitHub
async function handleConfirmPublish() {
  if (!lastDraftContext) return;

  const token = localStorage.getItem("kdrama_gh_token");
  if (!token) {
    alert("請先在「站長設定」填入 GitHub Token 喔！");
    return;
  }

  const repoFull = localStorage.getItem("kdrama_gh_repo") || `${DEFAULT_OWNER}/${DEFAULT_REPO}`;
  const [owner, repo] = repoFull.split("/");

  const title = lastDraftContext.title;
  const titleKr = document.getElementById("pv-title-kr").value.trim();
  const year = parseInt(document.getElementById("pv-year").value.trim(), 10) || new Date().getFullYear();
  const episodes = parseInt(document.getElementById("pv-episodes").value.trim(), 10) || 16;
  const platform = document.getElementById("pv-platform").value.trim();
  const castStr = document.getElementById("pv-cast").value.trim();
  const cast = castStr ? castStr.split(/[,，、]+/).map(s => s.trim()).filter(Boolean) : [];
  const dramaId = sanitizeSlug(document.getElementById("pv-slug").value.trim(), year);
  const summaryQuote = document.getElementById("pv-summary-quote").value.trim();
  const polishedBody = document.getElementById("pv-markdown").value.trim();

  const coverImage = lastDraftContext.coverImage || DEFAULT_COVER;
  const rating = lastDraftContext.rating;
  const recommendLevel = lastDraftContext.recommendLevel;
  const genresArray = lastDraftContext.genres;
  const cpChemistry = lastDraftContext.cpChemistry;
  const endingSatisfaction = lastDraftContext.endingSatisfaction;

  // 組裝 Markdown 內容（符合 AGENTS.md 規範）
  const markdownText = `---
id: ${yamlQuote(dramaId)}
title: ${yamlQuote(title)}
title_kr: ${yamlQuote(titleKr)}
release_year: ${year}
episodes: ${episodes}
platform: ${yamlQuote(platform)}
cast: ${JSON.stringify(cast)}
cover_image: ${yamlQuote(coverImage)}
genres: ${JSON.stringify(genresArray)}

# 評分系統 (1.0 ~ 5.0)
rating: ${rating}
recommend_level: ${yamlQuote(recommendLevel)}

# 私心點評
personal_notes:
  cp_chemistry: ${yamlQuote(cpChemistry)}
  ending_satisfaction: ${yamlQuote(endingSatisfaction)}

# 首頁卡片呈現的一句話短評
summary_quote: ${yamlQuote(summaryQuote)}
---

${polishedBody}
`;

  document.getElementById("preview-modal").classList.remove("active");
  showProgressModal("1/2 正在發布劇評文章到 GitHub...", "正在建立你的手帳內頁檔案");

  try {
    // 步驟 1：建立或更新 content/reviews/{dramaId}.md
    const mdPath = `content/reviews/${dramaId}.md`;
    await putGitHubFile(owner, repo, mdPath, markdownText, `feat: add review for ${title}`, token);

    // 步驟 2：讀取並更新 data/dramas.json
    showProgressModal("2/2 正在更新首頁卡片清單...", "馬上就好囉～");
    const jsonPath = "data/dramas.json";
    const existingJsonData = await getGitHubFile(owner, repo, jsonPath, token);

    let dramasList = [];
    let jsonSha = null;

    if (existingJsonData) {
      jsonSha = existingJsonData.sha;
      try {
        dramasList = JSON.parse(decodeBase64Utf8(existingJsonData.content));
      } catch (err) {
        dramasList = [];
      }
    }

    dramasList = dramasList.filter(item => item.id !== dramaId);
    dramasList.unshift({
      id: dramaId,
      title: title,
      title_kr: titleKr,
      release_year: year,
      rating: rating,
      genres: genresArray,
      cover_image: coverImage,
      summary_quote: summaryQuote.replace(/^「|」$/g, "")
    });

    const updatedJsonText = JSON.stringify(dramasList, null, 2);
    await putGitHubFile(owner, repo, jsonPath, updatedJsonText, `chore: update dramas index for ${title}`, token, jsonSha);

    showSuccessModal(dramaId, title);
  } catch (err) {
    console.error("發布失敗:", err);
    hideProgressModal();
    document.getElementById("preview-modal").classList.add("active");
    alert(`⚠️ 發布失敗：${err.message}\n請檢查 GitHub Token 權限是否包含 repo 存取，或網路連線是否正常。`);
  }
}

// GitHub API: 取得單一檔案
async function getGitHubFile(owner, repo, path, token) {
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${DEFAULT_BRANCH}&t=${Date.now()}`;
  const res = await fetch(url, {
    headers: {
      "Authorization": `token ${token}`,
      "Accept": "application/vnd.github.v3+json"
    }
  });

  if (res.status === 404) return null;
  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `HTTP ${res.status}`);
  }
  return await res.json();
}

// GitHub API: 建立或更新檔案 (PUT)
async function putGitHubFile(owner, repo, path, contentText, message, token, sha = null) {
  if (!sha) {
    const existing = await getGitHubFile(owner, repo, path, token);
    if (existing) sha = existing.sha;
  }

  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const bodyData = {
    message: message,
    content: encodeBase64Utf8(contentText),
    branch: DEFAULT_BRANCH
  };
  if (sha) bodyData.sha = sha;

  const res = await fetch(url, {
    method: "PUT",
    headers: {
      "Authorization": `token ${token}`,
      "Accept": "application/vnd.github.v3+json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify(bodyData)
  });

  if (!res.ok) {
    const errData = await res.json().catch(() => ({}));
    throw new Error(errData.message || `PUT ${path} 失敗 (${res.status})`);
  }
  return await res.json();
}

// 支援中韓文 UTF-8 的 Base64 編解碼
function encodeBase64Utf8(str) {
  return btoa(unescape(encodeURIComponent(str)));
}

function decodeBase64Utf8(b64) {
  return decodeURIComponent(escape(atob(b64.replace(/\s/g, ""))));
}

// 彈出狀態視窗
function showProgressModal(msg, submsg = "請稍候幾秒鐘，不要關閉視窗喔～") {
  const modal = document.getElementById("status-modal");
  const content = document.getElementById("status-modal-content");
  if (!modal || !content) return;
  content.innerHTML = `
    <h3 class="modal-title" style="justify-content: center; color: var(--accent-purple);">☕ 處理中</h3>
    <div style="margin: 24px 0;">
      <p style="font-size: 1rem; color: var(--text-main); font-weight: 600;">${msg}</p>
      <p style="font-size: 0.84rem; color: var(--text-light); margin-top: 6px;">${submsg}</p>
    </div>
  `;
  modal.classList.add("active");
}

function hideProgressModal() {
  const modal = document.getElementById("status-modal");
  if (modal) modal.classList.remove("active");
}

function showSuccessModal(dramaId, title) {
  const modal = document.getElementById("status-modal");
  const content = document.getElementById("status-modal-content");
  if (!modal || !content) return;

  content.innerHTML = `
    <h3 class="modal-title" style="color: #795290; justify-content: center;">🎉 發布成功！</h3>
    <p style="text-align: center; color: var(--text-main); margin: 14px 0 8px;">
      《${title}》的劇評已成功寫入 GitHub！
    </p>
    <p style="text-align: center; font-size: 0.86rem; color: var(--text-muted); line-height: 1.6; margin-bottom: 24px;">
      GitHub Pages 大約需要 <strong>30 ~ 60 秒</strong> 重新載入，<br>
      稍等一下重新整理首頁，就能看見全新的拍立得卡片囉！☕
    </p>
    <div style="display: flex; gap: 12px; justify-content: center; flex-wrap: wrap;">
      <a href="index.html" class="btn-primary" style="text-decoration: none; padding: 10px 24px;">回首頁看手帳</a>
      <button onclick="location.reload()" class="btn-secondary" style="padding: 10px 20px;">再寫一篇</button>
    </div>
  `;
}
