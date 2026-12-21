// 劇評詳細頁邏輯：讀取 Markdown 與 YAML，動態渲染排版

document.addEventListener("DOMContentLoaded", () => {
  initReviewPage();
});

async function initReviewPage() {
  const params = new URLSearchParams(window.location.search);
  const dramaId = params.get("id");

  if (!dramaId) {
    showError("未指定劇評 ID，請從首頁選擇欲觀看的劇目。");
    return;
  }

  try {
    const mdPath = `content/reviews/${dramaId}.md`;
    const res = await fetch(mdPath);
    if (!res.ok) {
      throw new Error(`無法載入劇評檔案 (${res.status})`);
    }
    const rawText = await res.text();
    renderReview(rawText);
  } catch (err) {
    console.warn("Fetch 載入劇評失敗，嘗試使用快取:", err);
    if (window.REVIEWS_CACHE && window.REVIEWS_CACHE[dramaId]) {
      renderReview(window.REVIEWS_CACHE[dramaId]);
      return;
    }
    const isFileProtocol = window.location.protocol === "file:";
    if (isFileProtocol) {
      showError(`
        載入劇評檔案失敗。<br>
        <small style="color: #888;">
          提示：若直接在電腦瀏覽器雙擊開啟（<code>file://</code> 協定），瀏覽器安全機制會阻擋讀取本機 Markdown 檔案。<br>
          請使用 <code>啟動手帳網站.bat</code> 或推送到 GitHub Pages 瀏覽。
        </small>
      `);
    } else {
      showError(`
        載入劇評檔案失敗（${err.message}）。<br>
        <small style="color: #888;">
          找不到檔案 <code>content/reviews/${dramaId}.md</code>，若剛發布請稍候 1 分鐘再重新整理頁面。
        </small>
      `);
    }
  }
}

// 解析 YAML Frontmatter 與 Markdown 正文
function parseMarkdownWithFrontmatter(rawText) {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/;
  const match = rawText.match(frontmatterRegex);

  if (!match) {
    return {
      meta: {},
      content: rawText
    };
  }

  const yamlStr = match[1];
  const markdownContent = match[2];

  let meta = {};
  try {
    if (window.jsyaml) {
      meta = window.jsyaml.load(yamlStr);
    }
  } catch (e) {
    console.error("YAML 解析錯誤:", e);
  }

  return { meta, content: markdownContent };
}

// 渲染劇評畫面
function renderReview(rawText) {
  const { meta, content } = parseMarkdownWithFrontmatter(rawText);
  const container = document.getElementById("review-container");
  if (!container) return;

  // 動態更新頁面 Title
  document.title = `${meta.title || "劇評"} - 韓劇觀影手帳`;

  // 整理基本欄位
  const castList = Array.isArray(meta.cast) ? meta.cast.join("、") : (meta.cast || "—");
  const genresList = Array.isArray(meta.genres) ? meta.genres.map(g => `<span class="meta-chip">#${g}</span>`).join("") : "";
  const ratingStars = meta.rating ? `★ ${meta.rating} / 5.0` : "";

  // 私心點評區塊
  let personalNotesHtml = "";
  if (meta.personal_notes) {
    const pn = meta.personal_notes;
    personalNotesHtml = `
      <div class="personal-notes-box">
        <h4>📝 觀影手帳・私心點評</h4>
        ${pn.cp_chemistry ? `<div class="personal-note-item"><strong>男女主角搭檔感：</strong>${pn.cp_chemistry}</div>` : ""}
        ${pn.ending_satisfaction ? `<div class="personal-note-item"><strong>結局收官感受：</strong>${pn.ending_satisfaction}</div>` : ""}
      </div>
    `;
  }

  // 轉換 Markdown 內文為 HTML
  let parsedHtml = "";
  if (window.marked) {
    parsedHtml = window.marked.parse(content);
  } else {
    parsedHtml = `<pre>${content}</pre>`;
  }

  container.innerHTML = `
    <a href="index.html" class="nav-back-link">← 返回手帳海報牆</a>

    <div class="review-header-section">
      <div class="review-polaroid-frame">
        <img src="${meta.cover_image || 'assets/covers/default.jpg'}" alt="${meta.title}" onerror="this.src='assets/covers/default.jpg'">
      </div>

      <div class="review-info-meta">
        <h1 class="review-title-main">${meta.title || ""}</h1>
        ${meta.title_kr ? `<div class="review-title-kr">${meta.title_kr}</div>` : ""}

        <div class="meta-badges-row">
          ${meta.rating ? `<span class="meta-chip" style="background: var(--accent-cocoa); color: #FFF; font-weight: 600;">${ratingStars}</span>` : ""}
          ${meta.recommend_level ? `<span class="meta-chip" style="background: var(--accent-purple); color: #FFF; font-weight: 600;">${meta.recommend_level}</span>` : ""}
          ${genresList}
        </div>

        <table class="meta-info-table">
          <tr><td class="label">播映年份</td><td>${meta.release_year || "—"} 年</td></tr>
          <tr><td class="label">總集數</td><td>${meta.episodes ? meta.episodes + " 集" : "—"}</td></tr>
          <tr><td class="label">播放平台</td><td>${meta.platform || "—"}</td></tr>
          <tr><td class="label">主演陣容</td><td>${castList}</td></tr>
        </table>

        ${personalNotesHtml}
      </div>
    </div>

    <div class="review-article-body">
      ${parsedHtml}
    </div>
  `;
}

function showError(msg) {
  const container = document.getElementById("review-container");
  if (!container) return;
  container.innerHTML = `
    <a href="index.html" class="nav-back-link">← 返回手帳海報牆</a>
    <div style="padding: 40px; text-align: center; color: var(--accent-purple);">
      <p style="font-size: 1.15rem; margin-bottom: 12px;">⚠️ ${msg}</p>
    </div>
  `;
}
