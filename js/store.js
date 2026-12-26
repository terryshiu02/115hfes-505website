(function (global) {
  const DATA_URL = "data/site-data.json";
  const LOCAL_DRAFT_KEY = "class_site_draft_v1";

  async function loadSiteData(options = {}) {
    const { preferDraft = false } = options;

    if (preferDraft) {
      const draft = getLocalDraft();
      if (draft) return draft;
    }

    const res = await fetch(`${DATA_URL}?t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) {
      throw new Error(`無法載入網站資料 (${res.status})`);
    }
    return await res.json();
  }

  function getLocalDraft() {
    try {
      const raw = localStorage.getItem(LOCAL_DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveLocalDraft(data) {
    localStorage.setItem(LOCAL_DRAFT_KEY, JSON.stringify(data));
  }

  function clearLocalDraft() {
    localStorage.removeItem(LOCAL_DRAFT_KEY);
  }

  function extractDriveFolderId(input) {
    if (!input) return "";
    const trimmed = input.trim();
    const match = trimmed.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (match) return match[1];
    const idParam = trimmed.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idParam) return idParam[1];
    return trimmed;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  global.ClassStore = {
    DATA_URL,
    loadSiteData,
    getLocalDraft,
    saveLocalDraft,
    clearLocalDraft,
    extractDriveFolderId,
    escapeHtml,
  };
})(window);
