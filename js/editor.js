// 寫新筆記後台邏輯：表單處理、GitHub API 一鍵雙檔案同步發布

const DEFAULT_OWNER = "CHTsai17";
const DEFAULT_REPO = "test1114drama";
const DEFAULT_BRANCH = "main";

let selectedTags = new Set(["青春", "愛情"]);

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
  const repo = localStorage.getItem("kdrama_gh_repo") || `${DEFAULT_OWNER}/${DEFAULT_REPO}`;
  
  const tokenInput = document.getElementById("setting-token");
  const repoInput = document.getElementById("setting-repo");
  
  if (tokenInput) tokenInput.value = token;
  if (repoInput) repoInput.value = repo;

  // 更新導航列狀態提示
  updateTokenStatusBadge(!!token);
}

function updateTokenStatusBadge(hasToken) {
  const badge = document.getElementById("token-status-indicator");
  if (!badge) return;
  if (hasToken) {
    badge.innerHTML = "🔑 鑰匙已綁定";
    badge.style.color = "#795290";
  } else {
    badge.innerHTML = "⚠️ 尚未設定鑰匙";
    badge.style.color = "#D9534F";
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

  // 自動依劇名與年份建議 ID / Slug
  const titleInput = document.getElementById("drama-title");
  const yearInput = document.getElementById("release-year");
  const slugInput = document.getElementById("drama-slug");

  function suggestSlug() {
    if (!slugInput.dataset.manual) {
      const year = yearInput.value.trim() || new Date().getFullYear();
      const rawTitle = titleInput.value.trim();
      if (rawTitle) {
        // 若使用者沒自訂 slug，預設帶入 YYYY-序號或英文拼音
        const safeSlug = `${year}-${Date.now().toString().slice(-4)}`;
        slugInput.placeholder = safeSlug;
      }
    }
  }

  if (titleInput) titleInput.addEventListener("input", suggestSlug);
  if (yearInput) yearInput.addEventListener("input", suggestSlug);
  if (slugInput) {
    slugInput.addEventListener("input", () => {
      slugInput.dataset.manual = "true";
    });
  }

  // 設定彈窗開關
  const settingsBtn = document.getElementById("btn-open-settings");
  const settingsModal = document.getElementById("settings-modal");
  const closeSettingsBtn = document.getElementById("btn-close-settings");
  const saveSettingsBtn = document.getElementById("btn-save-settings");

  if (settingsBtn) {
    settingsBtn.addEventListener("click", () => settingsModal.classList.add("active"));
  }
  if (closeSettingsBtn) {
    closeSettingsBtn.addEventListener("click", () => settingsModal.classList.remove("active"));
  }
  if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener("click", saveSettings);
  }

  // 表單送出
  const form = document.getElementById("drama-review-form");
  if (form) {
    form.addEventListener("submit", handleFormSubmit);
  }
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

  const val = parseFloat(ratingInput.value) || 5;
  const full = Math.floor(val);
  const half = (val % 1) >= 0.5;
  let str = "★".repeat(Math.min(5, full));
  if (half && full < 5) str += "☆";
  preview.textContent = str;
}

function saveSettings() {
  const token = document.getElementById("setting-token").value.trim();
  const repo = document.getElementById("setting-repo").value.trim() || `${DEFAULT_OWNER}/${DEFAULT_REPO}`;

  if (!token) {
    alert("請貼上您的 GitHub Token 才能享有免跳轉發布功能喔！");
    return;
  }

  localStorage.setItem("kdrama_gh_token", token);
  localStorage.setItem("kdrama_gh_repo", repo);

  updateTokenStatusBadge(true);
  document.getElementById("settings-modal").classList.remove("active");
  alert("✨ 鑰匙已成功儲存在此裝置！現在可以一鍵發布劇評了～");
}

// 處理送出
async function handleFormSubmit(e) {
  e.preventDefault();

  const token = localStorage.getItem("kdrama_gh_token");
  if (!token) {
    // 提醒使用者設定 Token
    document.getElementById("settings-modal").classList.add("active");
    alert("第一次發布前，請先在此視窗貼上您的 GitHub Token（鑰匙）喔！");
    return;
  }

  const repoFull = localStorage.getItem("kdrama_gh_repo") || `${DEFAULT_OWNER}/${DEFAULT_REPO}`;
  const [owner, repo] = repoFull.split("/");

  // 取得表單內容
  const title = document.getElementById("drama-title").value.trim();
  const titleKr = document.getElementById("drama-title-kr").value.trim();
  const year = parseInt(document.getElementById("release-year").value.trim(), 10) || new Date().getFullYear();
  const episodes = parseInt(document.getElementById("episodes").value.trim(), 10) || 16;
  const platform = document.getElementById("platform").value.trim();
  const castStr = document.getElementById("cast-list").value.trim();
  const cast = castStr ? castStr.split(/[,，、\s]+/).filter(Boolean) : [];
  const coverImage = document.getElementById("cover-image").value.trim() || "assets/covers/default.jpg";
  const rating = parseFloat(document.getElementById("rating-input").value) || 5.0;
  const recommendLevel = document.getElementById("recommend-level").value;
  const cpChemistry = document.getElementById("cp-chemistry").value.trim();
  const endingSatisfaction = document.getElementById("ending-satisfaction").value.trim();
  const summaryQuote = document.getElementById("summary-quote").value.trim();
  const reviewBody = document.getElementById("review-body").value.trim();

  // 決定檔案 Slug
  let slug = document.getElementById("drama-slug").value.trim();
  if (!slug) {
    // 若無輸入，使用自動建議
    slug = document.getElementById("drama-slug").placeholder || `${year}-${Date.now().toString().slice(-4)}`;
  }

  const dramaId = slug;
  const genresArray = Array.from(selectedTags);

  // 組裝 Markdown 內容（符合 AGENTS.md 格式）
  const markdownText = `---
id: "${dramaId}"
title: "${title}"
title_kr: "${titleKr}"
release_year: ${year}
episodes: ${episodes}
platform: "${platform}"
cast: ${JSON.stringify(cast)}
cover_image: "${coverImage}"
genres: ${JSON.stringify(genresArray)}

# 評分系統 (1.0 ~ 5.0)
rating: ${rating}
recommend_level: "${recommendLevel}"

# 私心點評
personal_notes:
  cp_chemistry: "${cpChemistry}"
  ending_satisfaction: "${endingSatisfaction}"

# 首頁卡片呈現的一句話短評
summary_quote: "${summaryQuote}"
---

${reviewBody}
`;

  // 顯示進度彈窗
  showProgressModal("1/2 正在發布劇評文章到 GitHub...");

  try {
    // 步驟 1：建立或更新 content/reviews/{slug}.md
    const mdPath = `content/reviews/${dramaId}.md`;
    await putGitHubFile(owner, repo, mdPath, markdownText, `feat: add review for ${title}`, token);

    // 步驟 2：讀取並更新 data/dramas.json
    showProgressModal("2/2 正在更新首頁卡片清單...");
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

    // 移除同 ID 的舊資料，並把新資料插入最前面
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

    // 完成
    showSuccessModal(dramaId, title);
  } catch (err) {
    console.error("發布失敗:", err);
    alert(`⚠️ 發布失敗：${err.message}\n請檢查 Token 權限是否包含 repo 存取，或網路連線是否正常。`);
    hideProgressModal();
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
  // 如果沒有傳入 sha，先嘗試查一次是否存在，以防被 409 衝突
  if (!sha) {
    const existing = await getGitHubFile(owner, repo, path, token);
    if (existing) {
      sha = existing.sha;
    }
  }

  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;
  const bodyData = {
    message: message,
    content: encodeBase64Utf8(contentText),
    branch: DEFAULT_BRANCH
  };
  if (sha) {
    bodyData.sha = sha;
  }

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
function showProgressModal(msg) {
  const modal = document.getElementById("status-modal");
  const text = document.getElementById("status-message");
  if (modal && text) {
    text.textContent = msg;
    modal.classList.add("active");
  }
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
    <div style="display: flex; gap: 12px; justify-content: center;">
      <a href="index.html" class="btn-primary" style="text-decoration: none; padding: 10px 24px;">回首頁看手帳</a>
      <button onclick="location.reload()" class="btn-secondary" style="padding: 10px 20px;">再寫一篇</button>
    </div>
  `;
}
