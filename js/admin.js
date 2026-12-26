(function () {
  const { loadSiteData, extractDriveFolderId, escapeHtml } = window.ClassStore;
  const GH_CONFIG_KEY = "class_site_gh_config_v1";

  let siteData = null;
  let activeTab = "siteInfo";

  const $ = (id) => document.getElementById(id);

  function showToast(msg) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.remove("show"), 3200);
  }

  function detectGithubRepoFromUrl() {
    const host = location.hostname;
    const parts = location.pathname.split("/").filter(Boolean);
    if (host.endsWith(".github.io")) {
      const owner = host.replace(".github.io", "");
      const repo = parts[0] && !parts[0].includes(".") ? parts[0] : `${owner}.github.io`;
      return { owner, repo };
    }
    return { owner: "", repo: "" };
  }

  function loadGhConfig() {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(GH_CONFIG_KEY) || "{}");
    } catch {
      saved = {};
    }
    const detected = detectGithubRepoFromUrl();
    $("ghOwner").value = saved.owner || detected.owner || "";
    $("ghRepo").value = saved.repo || detected.repo || "";
    $("ghBranch").value = saved.branch || "main";
    $("ghToken").value = saved.token || "";
    updateGhBadge();
  }

  function getGhConfig() {
    return {
      owner: $("ghOwner").value.trim(),
      repo: $("ghRepo").value.trim(),
      branch: $("ghBranch").value.trim() || "main",
      token: $("ghToken").value.trim(),
    };
  }

  function saveGhConfig() {
    const cfg = getGhConfig();
    localStorage.setItem(GH_CONFIG_KEY, JSON.stringify(cfg));
    updateGhBadge();
    showToast("已儲存 GitHub 連線設定（僅存於本機瀏覽器）");
  }

  function updateGhBadge(text, ok) {
    const badge = $("ghStatusBadge");
    if (text) {
      badge.textContent = text;
      badge.className = `badge ${ok ? "badge-primary" : "badge-pinned"}`;
      return;
    }
    const cfg = getGhConfig();
    if (cfg.owner && cfg.repo && cfg.token) {
      badge.textContent = `已設定：${cfg.owner}/${cfg.repo}`;
      badge.className = "badge badge-primary";
    } else {
      badge.textContent = "尚未設定 Token（可使用匯出 JSON）";
      badge.className = "badge";
    }
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = "";
    bytes.forEach((b) => {
      binary += String.fromCharCode(b);
    });
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const binary = atob(b64.replace(/\n/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  async function githubRequest(url, options = {}) {
    const cfg = getGhConfig();
    if (!cfg.owner || !cfg.repo || !cfg.token) {
      throw new Error("請先填寫 GitHub Owner、Repository 與 Token");
    }
    const res = await fetch(url, {
      ...options,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${cfg.token}`,
        "X-GitHub-Api-Version": "2022-11-28",
        ...(options.headers || {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.message || `GitHub API 錯誤 (${res.status})`);
    }
    return data;
  }

  async function loadFromGithub() {
    const cfg = getGhConfig();
    const url = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/data/site-data.json?ref=${encodeURIComponent(cfg.branch)}`;
    const file = await githubRequest(url);
    siteData = JSON.parse(base64ToUtf8(file.content));
    updateGhBadge(`已連線：${cfg.owner}/${cfg.repo}`, true);
    renderPanel();
    showToast("已從 GitHub 載入最新資料！");
  }

  async function publishToGithub() {
    const cfg = getGhConfig();
    const btn = $("publishGithubBtn");
    btn.disabled = true;
    btn.textContent = "發佈中...";
    try {
      const apiBase = `https://api.github.com/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/data/site-data.json`;
      let sha = undefined;
      try {
        const current = await githubRequest(`${apiBase}?ref=${encodeURIComponent(cfg.branch)}`);
        sha = current.sha;
      } catch {
        // File might not exist yet
      }

      const content = utf8ToBase64(JSON.stringify(siteData, null, 2) + "\n");
      await githubRequest(apiBase, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: `chore: update class site data (${new Date().toISOString().slice(0, 16)})`,
          content,
          branch: cfg.branch,
          ...(sha ? { sha } : {}),
        }),
      });
      saveGhConfig();
      updateGhBadge(`發佈成功：${cfg.owner}/${cfg.repo}`, true);
      showToast("✅ 已成功儲存至 GitHub！GitHub Pages 約 1 分鐘內自動更新。");
    } catch (err) {
      updateGhBadge("發佈失敗", false);
      alert(`發佈到 GitHub 失敗：${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = "☁️ 儲存並發佈到 GitHub";
    }
  }

  function renderPanel() {
    const panel = $("adminPanel");
    if (!siteData) return;

    if (activeTab === "siteInfo") {
      const info = siteData.siteInfo || {};
      panel.innerHTML = `
        <h2 style="margin-top:0">🏫 班級基本資料</h2>
        <div class="form-grid">
          <div class="form-group"><label>班級名稱</label><input id="f_className" value="${escapeHtml(info.className)}" /></div>
          <div class="form-group"><label>學校名稱</label><input id="f_schoolName" value="${escapeHtml(info.schoolName)}" /></div>
          <div class="form-group"><label>導師姓名</label><input id="f_teacherName" value="${escapeHtml(info.teacherName)}" /></div>
          <div class="form-group"><label>學年度</label><input id="f_academicYear" value="${escapeHtml(info.academicYear)}" /></div>
          <div class="form-group full"><label>網站副標題</label><input id="f_subtitle" value="${escapeHtml(info.subtitle)}" /></div>
          <div class="form-group full"><label>班級座右銘 / 導師的話</label><textarea id="f_motto">${escapeHtml(info.motto)}</textarea></div>
          <div class="form-group"><label>聯絡信箱</label><input id="f_contactEmail" value="${escapeHtml(info.contactEmail)}" /></div>
          <div class="form-group"><label>頁尾備註</label><input id="f_footerNote" value="${escapeHtml(info.footerNote)}" /></div>
        </div>
        <div style="margin-top:1.1rem">
          <button class="btn btn-primary" id="saveSiteInfoBtn">套用基本資料變更</button>
        </div>`;

      $("saveSiteInfoBtn").addEventListener("click", () => {
        siteData.siteInfo = {
          className: $("f_className").value.trim(),
          schoolName: $("f_schoolName").value.trim(),
          teacherName: $("f_teacherName").value.trim(),
          academicYear: $("f_academicYear").value.trim(),
          subtitle: $("f_subtitle").value.trim(),
          motto: $("f_motto").value.trim(),
          contactEmail: $("f_contactEmail").value.trim(),
          footerNote: $("f_footerNote").value.trim(),
        };
        showToast("已暫存基本資料（記得點擊右上角發佈到 GitHub）");
      });
      return;
    }

    if (activeTab === "announcements") {
      const list = siteData.announcements || [];
      panel.innerHTML = `
        <h2 style="margin-top:0">📢 新增班級公告</h2>
        <div class="form-grid">
          <div class="form-group full"><label>公告標題</label><input id="ann_title" placeholder="例如：下週五校外教學行前通知" /></div>
          <div class="form-group"><label>日期</label><input id="ann_date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group"><label>分類</label>
            <select id="ann_cat">
              <option value="重要通知">重要通知</option>
              <option value="課業提醒">課業提醒</option>
              <option value="生活常規">生活常規</option>
              <option value="活動訊息">活動訊息</option>
            </select>
          </div>
          <div class="form-group full"><label>公告內容</label><textarea id="ann_content" placeholder="輸入詳細內容..."></textarea></div>
          <div class="form-group full"><label><input type="checkbox" id="ann_pinned" style="width:auto" /> 設為置頂公告</label></div>
        </div>
        <button class="btn btn-primary" id="addAnnBtn">＋ 新增公告</button>

        <div class="admin-list">
          ${list
            .map(
              (item, i) => `
            <div class="admin-row">
              <div>
                <strong>${item.pinned ? "📌 " : ""}${escapeHtml(item.title)}</strong>
                <div style="font-size:0.82rem;color:var(--ink-muted)">${escapeHtml(item.date)} · ${escapeHtml(item.category)}</div>
                <div style="font-size:0.88rem;margin-top:0.25rem">${escapeHtml(item.content)}</div>
              </div>
              <div style="display:flex;gap:0.4rem;flex-shrink:0">
                <button class="btn btn-outline btn-sm" data-pin="${i}">${item.pinned ? "取消置頂" : "置頂"}</button>
                <button class="btn btn-danger btn-sm" data-del-ann="${i}">刪除</button>
              </div>
            </div>`
            )
            .join("")}
        </div>`;

      $("addAnnBtn").addEventListener("click", () => {
        const title = $("ann_title").value.trim();
        if (!title) return alert("請輸入公告標題");
        siteData.announcements.unshift({
          id: `ann-${Date.now()}`,
          title,
          date: $("ann_date").value,
          category: $("ann_cat").value,
          pinned: $("ann_pinned").checked,
          content: $("ann_content").value.trim(),
        });
        renderPanel();
        showToast("已新增公告");
      });

      panel.querySelectorAll("[data-pin]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.pin);
          siteData.announcements[idx].pinned = !siteData.announcements[idx].pinned;
          renderPanel();
        });
      });

      panel.querySelectorAll("[data-del-ann]").forEach((btn) => {
        btn.addEventListener("click", () => {
          siteData.announcements.splice(Number(btn.dataset.delAnn), 1);
          renderPanel();
        });
      });
      return;
    }

    if (activeTab === "homework") {
      const list = siteData.homework || [];
      panel.innerHTML = `
        <h2 style="margin-top:0">📓 每日聯絡簿 / 作業管理</h2>
        <div class="form-grid">
          <div class="form-group"><label>科目</label><input id="hw_subject" placeholder="國語 / 數學 / 英語..." /></div>
          <div class="form-group"><label>指派日期</label><input id="hw_date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group"><label>作業內容</label><input id="hw_title" placeholder="例如：數學習作 P.74-76" /></div>
          <div class="form-group"><label>繳交期限</label><input id="hw_due" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group full"><label>備註</label><input id="hw_note" placeholder="提醒事項（選填）" /></div>
        </div>
        <button class="btn btn-primary" id="addHwBtn">＋ 新增作業</button>

        <div class="admin-list">
          ${list
            .map(
              (item, i) => `
            <div class="admin-row">
              <div>
                <span class="badge badge-primary">${escapeHtml(item.subject)}</span>
                <strong style="margin-left:0.4rem">${escapeHtml(item.title)}</strong>
                <div style="font-size:0.82rem;color:var(--ink-muted)">指派：${escapeHtml(item.date)} ｜ 繳交：${escapeHtml(item.dueDate)}</div>
                <div style="font-size:0.86rem">${escapeHtml(item.note)}</div>
              </div>
              <button class="btn btn-danger btn-sm" data-del-hw="${i}">刪除</button>
            </div>`
            )
            .join("")}
        </div>`;

      $("addHwBtn").addEventListener("click", () => {
        const title = $("hw_title").value.trim();
        if (!title) return alert("請輸入作業內容");
        siteData.homework.unshift({
          id: `hw-${Date.now()}`,
          subject: $("hw_subject").value.trim() || "綜合",
          date: $("hw_date").value,
          dueDate: $("hw_due").value,
          title,
          note: $("hw_note").value.trim(),
        });
        renderPanel();
        showToast("已新增聯絡簿項目");
      });

      panel.querySelectorAll("[data-del-hw]").forEach((btn) => {
        btn.addEventListener("click", () => {
          siteData.homework.splice(Number(btn.dataset.delHw), 1);
          renderPanel();
        });
      });
      return;
    }

    if (activeTab === "schedule") {
      const schedule = siteData.schedule || { periods: [], days: {} };
      const dayNames = Object.keys(schedule.days || {});
      const events = siteData.events || [];

      panel.innerHTML = `
        <h2 style="margin-top:0">🗓️ 課表與行事曆管理</h2>
        <h3>每週課表（以逗號分隔第 1~7 節科目）</h3>
        <div class="form-grid">
          ${dayNames
            .map(
              (d) => `
            <div class="form-group full">
              <label>${escapeHtml(d)}</label>
              <input data-day-input="${escapeHtml(d)}" value="${escapeHtml((schedule.days[d] || []).join(", "))}" />
            </div>`
            )
            .join("")}
        </div>
        <button class="btn btn-primary" id="saveScheduleBtn" style="margin-top:0.8rem">套用課表變更</button>

        <hr style="margin:1.8rem 0;border:none;border-top:1px solid var(--border)" />

        <h3>新增行事曆活動</h3>
        <div class="form-grid">
          <div class="form-group"><label>日期</label><input id="evt_date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group"><label>類型</label><input id="evt_type" value="班級活動" /></div>
          <div class="form-group"><label>活動名稱</label><input id="evt_title" placeholder="例如：期末定期評量" /></div>
          <div class="form-group"><label>地點</label><input id="evt_loc" placeholder="例如：五年信班教室" /></div>
        </div>
        <button class="btn btn-primary" id="addEvtBtn" style="margin-top:0.8rem">＋ 新增活動</button>

        <div class="admin-list">
          ${events
            .map(
              (e, i) => `
            <div class="admin-row">
              <div>
                <strong>${escapeHtml(e.date)} · ${escapeHtml(e.title)}</strong>
                <div style="font-size:0.82rem;color:var(--ink-muted)">${escapeHtml(e.type)} ｜ ${escapeHtml(e.location)}</div>
              </div>
              <button class="btn btn-danger btn-sm" data-del-evt="${i}">刪除</button>
            </div>`
            )
            .join("")}
        </div>`;

      $("saveScheduleBtn").addEventListener("click", () => {
        panel.querySelectorAll("[data-day-input]").forEach((inp) => {
          const day = inp.dataset.dayInput;
          siteData.schedule.days[day] = inp.value
            .split(/[,，]/)
            .map((s) => s.trim() || "—");
        });
        showToast("已暫存課表變更");
      });

      $("addEvtBtn").addEventListener("click", () => {
        const title = $("evt_title").value.trim();
        if (!title) return alert("請輸入活動名稱");
        siteData.events.push({
          id: `evt-${Date.now()}`,
          date: $("evt_date").value,
          type: $("evt_type").value.trim() || "活動",
          title,
          location: $("evt_loc").value.trim(),
        });
        renderPanel();
        showToast("已新增行事曆活動");
      });

      panel.querySelectorAll("[data-del-evt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          siteData.events.splice(Number(btn.dataset.delEvt), 1);
          renderPanel();
        });
      });
      return;
    }

    if (activeTab === "albums") {
      const cfg = siteData.driveConfig || {};
      const albums = siteData.albums || [];
      panel.innerHTML = `
        <h2 style="margin-top:0">📸 Google Drive 相簿連線設定</h2>
        <div class="notice-box">
          請先將 Google Drive 相簿資料夾共用權限設為「<strong>知道連結的使用者 → 檢視者</strong>」，再選擇以下任一種方式串接：<br />
          1. <strong>Google Drive API Key</strong>（於 Google Cloud Console 啟用 Drive API 並限制網域）<br />
          2. <strong>Google Apps Script 網址</strong>（免申請 API Key，專案內 <code>docs/google-apps-script.gs</code> 附完整程式碼）
        </div>

        <div class="form-grid">
          <div class="form-group">
            <label>串接模式</label>
            <select id="drv_mode">
              <option value="apiKey" ${cfg.mode !== "appsScript" ? "selected" : ""}>Google Drive API Key</option>
              <option value="appsScript" ${cfg.mode === "appsScript" ? "selected" : ""}>Google Apps Script Web App</option>
            </select>
          </div>
          <div class="form-group">
            <label>每本相簿最多顯示張數</label>
            <input id="drv_max" type="number" value="${Number(cfg.maxPhotosPerAlbum) || 40}" />
          </div>
          <div class="form-group full">
            <label>Google Drive API Key（模式為 API Key 時填寫）</label>
            <input id="drv_apiKey" value="${escapeHtml(cfg.apiKey || "")}" placeholder="AIzaSy..." />
          </div>
          <div class="form-group full">
            <label>Apps Script Web App 網址（模式為 Apps Script 時填寫）</label>
            <input id="drv_scriptUrl" value="${escapeHtml(cfg.appsScriptUrl || "")}" placeholder="https://script.google.com/macros/s/.../exec" />
          </div>
        </div>
        <button class="btn btn-primary" id="saveDriveCfgBtn" style="margin-top:0.8rem">套用 Google Drive 設定</button>

        <hr style="margin:1.8rem 0;border:none;border-top:1px solid var(--border)" />

        <h3>新增 Google Drive 相簿</h3>
        <div class="form-grid">
          <div class="form-group"><label>相簿名稱</label><input id="alb_title" placeholder="例如：畢業旅行精彩花絮" /></div>
          <div class="form-group"><label>活動日期</label><input id="alb_date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group"><label>分類</label><input id="alb_cat" value="校園活動" /></div>
          <div class="form-group"><label>Google Drive 資料夾網址或 ID</label><input id="alb_folder" placeholder="貼上 https://drive.google.com/drive/folders/... 即可" /></div>
          <div class="form-group full"><label>封面圖片網址（選填）</label><input id="alb_cover" placeholder="https://..." /></div>
          <div class="form-group full"><label>相簿簡介</label><input id="alb_desc" placeholder="簡短紀錄活動內容..." /></div>
        </div>
        <button class="btn btn-primary" id="addAlbBtn" style="margin-top:0.8rem">＋ 新增相簿</button>

        <div class="admin-list">
          ${albums
            .map(
              (a, i) => `
            <div class="admin-row">
              <div>
                <strong>${escapeHtml(a.title)}</strong>
                <div style="font-size:0.82rem;color:var(--ink-muted)">
                  ${escapeHtml(a.date)} · ${escapeHtml(a.category)} · Folder ID: <code>${escapeHtml(a.folderId || "未設定")}</code>
                </div>
                <div style="font-size:0.86rem">${escapeHtml(a.description)}</div>
              </div>
              <button class="btn btn-danger btn-sm" data-del-alb="${i}">刪除</button>
            </div>`
            )
            .join("")}
        </div>`;

      $("saveDriveCfgBtn").addEventListener("click", () => {
        siteData.driveConfig = {
          mode: $("drv_mode").value,
          maxPhotosPerAlbum: Number($("drv_max").value) || 40,
          apiKey: $("drv_apiKey").value.trim(),
          appsScriptUrl: $("drv_scriptUrl").value.trim(),
        };
        showToast("已暫存 Google Drive 連線設定");
      });

      $("addAlbBtn").addEventListener("click", () => {
        const title = $("alb_title").value.trim();
        if (!title) return alert("請輸入相簿名稱");
        const folderId = extractDriveFolderId($("alb_folder").value);
        siteData.albums.unshift({
          id: `album-${Date.now()}`,
          title,
          date: $("alb_date").value,
          category: $("alb_cat").value.trim() || "校園活動",
          folderId,
          coverUrl: $("alb_cover").value.trim(),
          description: $("alb_desc").value.trim(),
        });
        renderPanel();
        showToast("已新增相簿");
      });

      panel.querySelectorAll("[data-del-alb]").forEach((btn) => {
        btn.addEventListener("click", () => {
          siteData.albums.splice(Number(btn.dataset.delAlb), 1);
          renderPanel();
        });
      });
      return;
    }

    if (activeTab === "honors") {
      const honors = siteData.honors || [];
      panel.innerHTML = `
        <h2 style="margin-top:0">🏆 榮譽榜與作品管理</h2>
        <div class="form-grid">
          <div class="form-group"><label>獎項 / 標題</label><input id="hon_title" placeholder="例如：全市繪畫比賽特優" /></div>
          <div class="form-group"><label>獲獎同學</label><input id="hon_student" placeholder="例如：林小晴" /></div>
          <div class="form-group"><label>日期</label><input id="hon_date" type="date" value="${new Date().toISOString().slice(0, 10)}" /></div>
          <div class="form-group"><label>分類</label><input id="hon_cat" value="競賽佳績" /></div>
          <div class="form-group full"><label>說明</label><textarea id="hon_desc" placeholder="簡短祝賀或作品介紹..."></textarea></div>
        </div>
        <button class="btn btn-primary" id="addHonBtn">＋ 新增榮譽紀錄</button>

        <div class="admin-list">
          ${honors
            .map(
              (h, i) => `
            <div class="admin-row">
              <div>
                <strong>${escapeHtml(h.title)}</strong>（${escapeHtml(h.student)}）
                <div style="font-size:0.82rem;color:var(--ink-muted)">${escapeHtml(h.date)} · ${escapeHtml(h.category)}</div>
                <div style="font-size:0.86rem">${escapeHtml(h.description)}</div>
              </div>
              <button class="btn btn-danger btn-sm" data-del-hon="${i}">刪除</button>
            </div>`
            )
            .join("")}
        </div>`;

      $("addHonBtn").addEventListener("click", () => {
        const title = $("hon_title").value.trim();
        if (!title) return alert("請輸入獎項或標題");
        siteData.honors.unshift({
          id: `hon-${Date.now()}`,
          title,
          student: $("hon_student").value.trim(),
          date: $("hon_date").value,
          category: $("hon_cat").value.trim() || "競賽佳績",
          description: $("hon_desc").value.trim(),
          imageUrl: "",
        });
        renderPanel();
        showToast("已新增榮譽紀錄");
      });

      panel.querySelectorAll("[data-del-hon]").forEach((btn) => {
        btn.addEventListener("click", () => {
          siteData.honors.splice(Number(btn.dataset.delHon), 1);
          renderPanel();
        });
      });
    }
  }

  function bindEvents() {
    $("adminTabs").querySelectorAll(".admin-nav-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        $("adminTabs").querySelectorAll(".admin-nav-btn").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeTab = btn.dataset.tab;
        renderPanel();
      });
    });

    $("saveGhConfigBtn").addEventListener("click", saveGhConfig);
    $("clearGhTokenBtn").addEventListener("click", () => {
      $("ghToken").value = "";
      saveGhConfig();
      showToast("已清除瀏覽器中的 Token");
    });
    $("loadFromGhBtn").addEventListener("click", () => {
      loadFromGithub().catch((err) => alert(err.message));
    });
    $("publishGithubBtn").addEventListener("click", publishToGithub);

    $("exportJsonBtn").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(siteData, null, 2) + "\n"], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = "site-data.json";
      a.click();
      URL.revokeObjectURL(a.href);
    });

    $("importJsonInput").addEventListener("change", async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        siteData = JSON.parse(text);
        renderPanel();
        showToast("已匯入 JSON，請記得發佈到 GitHub！");
      } catch (err) {
        alert(`JSON 格式錯誤：${err.message}`);
      }
    });
  }

  async function bootstrap() {
    loadGhConfig();
    bindEvents();
    try {
      siteData = await loadSiteData();
      renderPanel();
    } catch (err) {
      $("adminPanel").innerHTML = `<div class="empty-state">無法載入 data/site-data.json：${escapeHtml(err.message)}</div>`;
    }
  }

  bootstrap();
})();
