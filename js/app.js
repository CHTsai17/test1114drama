// 首頁邏輯：劇目清單渲染、即時搜尋與標籤篩選

let allDramas = [];
let currentFilter = "all";
let currentSearch = "";

document.addEventListener("DOMContentLoaded", () => {
  initApp();
});

async function initApp() {
  await loadDramaData();
  setupFilterButtons();
  setupSearchInput();
  renderGrid();
}

// 讀取劇目索引（優先 fetch JSON，若遇本機 file:// CORS 限制則使用 window.DRAMAS_DATA 備援）
async function loadDramaData() {
  try {
    const res = await fetch("data/dramas.json");
    if (res.ok) {
      allDramas = await res.json();
      return;
    }
  } catch (err) {
    console.warn("Fetch data/dramas.json failed (likely local file:// CORS), falling back to window.DRAMAS_DATA.", err);
  }

  if (window.DRAMAS_DATA && Array.isArray(window.DRAMAS_DATA)) {
    allDramas = window.DRAMAS_DATA;
  } else {
    allDramas = [];
  }
}

// 設置篩選按鈕事件
function setupFilterButtons() {
  const filterBtns = document.querySelectorAll(".filter-btn");
  filterBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      filterBtns.forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      currentFilter = btn.dataset.filter || "all";
      renderGrid();
    });
  });
}

// 設置搜尋欄事件
function setupSearchInput() {
  const searchInput = document.getElementById("search-input");
  if (!searchInput) return;

  searchInput.addEventListener("input", (e) => {
    currentSearch = e.target.value.trim().toLowerCase();
    renderGrid();
  });
}

// 渲染拍立得卡片網格
function renderGrid() {
  const grid = document.getElementById("drama-grid");
  if (!grid) return;

  const filtered = allDramas.filter(item => {
    // 標籤篩選
    const matchFilter = (currentFilter === "all") || (item.genres && item.genres.includes(currentFilter));
    
    // 搜尋比對
    const searchTarget = `${item.title} ${item.title_kr || ""} ${item.summary_quote || ""} ${(item.genres || []).join(" ")}`.toLowerCase();
    const matchSearch = !currentSearch || searchTarget.includes(currentSearch);

    return matchFilter && matchSearch;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>📷 目前沒有找到符合「${currentSearch || currentFilter}」的韓劇劇評呢！</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map(item => createPolaroidCardHTML(item)).join("");
}

// 建立單張拍立得卡片 HTML
function createPolaroidCardHTML(drama) {
  const stars = renderStarString(drama.rating || 5);
  const tagsHtml = (drama.genres || []).map(g => `<span class="tag-badge">#${g}</span>`).join("");
  const quoteHtml = drama.summary_quote ? `<div class="card-quote">${drama.summary_quote}</div>` : "";
  const titleKr = drama.title_kr ? `<div class="card-title-kr">${drama.title_kr}</div>` : "";

  return `
    <a href="review.html?id=${encodeURIComponent(drama.id)}" class="polaroid-card">
      <div class="washi-tape"></div>
      <div class="polaroid-photo-wrapper">
        <img src="${drama.cover_image || 'assets/covers/default.svg'}" alt="${drama.title}" class="polaroid-img" onerror="this.src='assets/covers/default.svg'">
        <div class="rating-pill">
          <span class="star-icon">★</span>
          <span>${drama.rating || "5.0"}</span>
        </div>
      </div>
      <div class="polaroid-content">
        <div class="card-title-row">
          <h3 class="card-title">${drama.title}</h3>
          <span class="card-year">${drama.release_year || ""}</span>
        </div>
        ${titleKr}
        ${quoteHtml}
        <div class="card-tags">
          ${tagsHtml}
        </div>
      </div>
    </a>
  `;
}

// 評分星星字串產生
function renderStarString(rating) {
  const fullStars = Math.floor(rating);
  const hasHalf = rating % 1 >= 0.5;
  let str = "★".repeat(fullStars);
  if (hasHalf) str += "☆";
  return str;
}
