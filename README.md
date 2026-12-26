# 班級網站（含 Google Drive 相簿與教師後台）

這是一個專為班級設計的純靜態網站，直接部署在 **GitHub Pages** 上，無須租用額外伺服器。
包含班級公告、每日聯絡簿、每週課表（自動標示今日）、行事曆、榮譽榜，並支援串接 **Google Drive 資料夾作為班級相簿** 與 **內建網頁後台管理**。

---

## 專案結構

- `index.html`：前台班級網站
- `admin.html`：教師後台管理頁面（透過 GitHub API 直接更新 `data/site-data.json`）
- `data/site-data.json`：網站所有內容與相簿設定
- `js/gdrive.js`：Google Drive 相簿讀取模組（支援 API Key 與 Apps Script）
- `docs/google-apps-script.gs`：免 API Key 的 Google Apps Script 範例程式碼
- `.github/workflows/deploy.yml`：GitHub Pages 自動部署設定

---

## 第一步：上架到 GitHub 並開啟 GitHub Pages

1. 登入 [GitHub](https://github.com/)，點擊右上角 **+** → **New repository**。
2. 輸入 Repository 名稱（例如 `class-website`），選擇 **Public**（免費帳號使用 GitHub Pages 需設為公開），點選 **Create repository**。
3. 在本機專案資料夾執行以下指令推送程式碼（請將網址換成您的 Repo 網址）：

```bash
git init -b main
git add .
git commit -m "feat: initial class website"
git remote add origin https://github.com/<你的帳號>/<你的Repo名稱>.git
git push -u origin main
```

4. 回到 GitHub Repo 頁面，進入 **Settings** → **Pages**：
   - **Build and deployment** → **Source** 選擇 **GitHub Actions**。
5. 等待約 1 分鐘部署完成後，即可透過 `https://<你的帳號>.github.io/<你的Repo名稱>/` 瀏覽網站！

---

## 第二步：設定 Google Drive 班級相簿

先在 Google Drive 建立活動相簿資料夾，將資料夾權限設為 **「知道連結的使用者 → 檢視者」**。接著選擇以下任一方式串接：

### 方法 A：使用 Google Apps Script（推薦，免申請 API Key）
1. 前往 [Google Apps Script](https://script.google.com/) 建立新專案。
2. 複製本專案 `docs/google-apps-script.gs` 的全部內容貼上並儲存。
3. 點擊右上角 **部署** → **新增部署作業** → 類型選擇 **網頁應用程式**：
   - **執行身分**：我（Me）
   - **誰可以存取**：所有人（Anyone）
4. 複製產生的網址（`https://script.google.com/macros/s/.../exec`）。
5. 打開網站的 `admin.html` → **Google Drive 相簿**，將模式選為 `Google Apps Script Web App` 並貼上網址。

### 方法 B：使用 Google Drive API Key
1. 前往 [Google Cloud Console](https://console.cloud.google.com/) 建立專案並啟用 **Google Drive API**。
2. 建立 **API 金鑰（API Key）**，建議在「網站限制」加入您的 `https://<你的帳號>.github.io/*`。
3. 於 `admin.html` → **Google Drive 相簿** 貼上 API Key。

---

## 第三步：使用教師後台直接更新網站

1. 前往 GitHub 右上角頭像 → **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**。
2. **Repository access** 選擇 **Only select repositories** → 選取您的班級網站 Repo。
3. **Permissions → Repository permissions** 將 **Contents** 設為 **Read and write**，產生並複製 Token。
4. 開啟您的網站後台 `https://<你的帳號>.github.io/<你的Repo名稱>/admin.html`：
   - 填入 **Owner**、**Repository**、**Branch (`main`)** 與 **Token**，點擊 **儲存連線設定**（Token 只會安全存在您自己的瀏覽器 `localStorage` 中）。
   - 編輯公告、聯絡簿、課表、相簿或榮譽榜後，點擊右上角 **☁️ 儲存並發佈到 GitHub**，約 1 分鐘後前台網站就會自動更新！
