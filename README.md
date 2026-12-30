# Obsidian Google Drive Sync (`freya-gdrive-sync`)

一款**免费、开源、全平台通用（macOS / Windows / Linux / iPhone / Android）**的 Obsidian Google Drive 双向增量同步插件。

通过你自己的 Google Cloud OAuth 凭据**直连个人 Google Drive**，无需第三方中转服务器，也不需要订阅付费同步服务，即可在电脑和 iPhone / Android 手机之间保持笔记与附件实时一致。

---

## 核心特性

- **全平台兼容（含 iOS）**：纯前端 TypeScript 实现（`isDesktopOnly: false`），基于 Obsidian 原生 `requestUrl`，同一份插件可直接在桌面端与 iPhone / Android 运行。
- **三向增量同步 + MD5 校验**：本地纯 JS 计算 MD5 并与 Google Drive 云端 `md5Checksum`、上次同步快照做三向比对，准确处理**新增、修改、删除、重命名**。
- **大文件与弱网优化**：
  - 按文件体积从小到大排序，优先把所有 Markdown 笔记秒传完，再传大图片/PDF 附件；
  - 超过 4 MB 的附件自动采用 Google Drive Resumable 分片续传；
  - 内置请求超时自动重试、每 20 个文件自动保存断点，以及随时可点的「停止同步」按钮。
- **数据安全设计**：
  - 云端删除文件时**不会永久清除**，而是移入 Google Drive 回收站（可保留 30 天）；
  - 双端同时修改同一篇笔记时，自动保留 `.conflict-YYYYMMDD-HHmmss` 冲突副本，绝不静默覆盖；
  - 仅申请最小权限范围 `drive.file`，插件只能读写它自己创建的同步目录，无法触碰你云盘里的其他私人文件。
- **电脑 ⇄ 手机免折腾配置**：桌面端一键浏览器授权后，支持导出 `FREYA-GDRIVE-SYNC:...` 配置串，手机端点击**「从剪贴板导入」**即可免重复配置 OAuth。
- **灵活自动化与按设备排除**：支持启动自动同步、定时自动同步、状态栏实时进度、同步日志查看；手机端可单独排除大附件目录以节省手机空间。

---

## 安装方法

### 方式一：通过 BRAT 安装（推荐，桌面端与 iPhone / Android 通用）

1. 在 Obsidian 中打开 **设置 → 第三方插件**，退出受限模式。
2. 点击 **浏览**，搜索安装并启用官方社区插件 **`BRAT`**。
3. 打开 **BRAT** 设置 → 点击 **添加 Beta 插件（Add Beta plugin）**，粘贴本仓库地址：
   ```text
   https://github.com/freya3544728988-max/freya-gdrive-sync
   ```
4. 安装完成后，在第三方插件列表中启用 **`Google Drive Sync`**。开启 BRAT 的「启动时自动更新」后，后续新版本会自动推送。

### 方式二：手动安装（仅桌面端）

1. 前往本仓库右侧的 **[Releases](https://github.com/freya3544728988-max/freya-gdrive-sync/releases)** 页面，下载最新版本中的 3 个文件：`main.js`、`manifest.json`、`styles.css`。
2. 在你的 Obsidian 仓库目录下新建文件夹：`<你的仓库>/.obsidian/plugins/freya-gdrive-sync/`，将这 3 个文件放入其中。
3. 重启 Obsidian，在 **设置 → 第三方插件** 中启用 **`Google Drive Sync`**。

---

## 详细配置指南（仅需一次，约 5 分钟）

> **重要提醒**：使用本插件同步的仓库，请放在**纯本地文件夹**中（iPhone 建库时不要选 iCloud，电脑也不要同时放进 iCloud / OneDrive / Google Drive 桌面同步目录），避免多个同步工具互相冲突。

### 第一步：在 Google Cloud 免费创建个人 OAuth 凭据

1. 登录 [Google Cloud Console](https://console.cloud.google.com/)（**无需点击“免费试用”或绑定信用卡**，Google Drive API 对个人完全免费）。
2. 点击左上角 **「选择项目」→「新建项目」**，名称填 `ObsidianSync` 并创建，然后切换到该项目。
3. 在顶部搜索框搜索 **`Google Drive API`**，点进去点击 **「启用」**。
4. 在左侧菜单点击 **「OAuth 权限请求页面」**（新版界面为 **Google Auth Platform**），点击 **「开始使用」**：
   - **应用名称**：`ObsidianSync`
   - **用户支持电子邮件**：选择你的 Gmail
   - **受众**：选择 **「外部（External）」**
   - **联系信息**：填写你的 Gmail，同意条款并创建。
5. **切换为「正式版」以获得长期有效的登录态**（否则测试模式每 7 天会要求重新授权）：
   - 点左侧 **「品牌塑造」**，补全：
     - **应用首页**：`https://obsidian.md`（或你自己的任意合法网址）
     - **隐私权政策链接**：`https://obsidian.md/privacy`
     - **授权网域**：点击 `+ 添加网域` 填入 `obsidian.md`
     - 点击底部 **「保存」**。
   - 点左侧 **「目标对象」** → 点击 **「发布应用」** 并确认（无需去「验证中心」提交公开审核，个人自用直接生效）。
6. 点左侧 **「客户端」→「创建客户端」**：
   - **应用类型**：选择 **「桌面应用（Desktop app）」**
   - 名称随便填（如 `Obsidian`），点击 **「创建」**。
   - 复制生成的 **客户端 ID（Client ID）** 和 **客户端密钥（Client Secret）**。

### 第二步：桌面端一键授权并首次同步

1. 打开电脑版 Obsidian → **设置 → Google Drive Sync**。
2. 填入刚才复制的 **Client ID** 和 **Client Secret**。
3. 点击 **「一键登录 Google 授权」**，浏览器会自动打开 Google 登录页：
   - 登录你的 Google 账号；
   - 若提示「Google 尚未验证此应用」，点击左下角 **「高级」→「前往 ObsidianSync（不安全）」→「继续」**（这是你自己创建的私人应用，完全安全）。
4. 浏览器提示「Google Drive 授权成功」后回到 Obsidian，点击 **「立即同步」**。
5. 首次全量同步完成后，可在右下角状态栏和设置页底部日志中查看结果。

### 第三步：iPhone / Android 手机端快速接入

1. 在手机版 Obsidian 中**新建本地仓库**（建议与电脑同名，iOS 请选「仅储存在此设备」，不要勾选 iCloud）。
2. 按上文方式一，通过 **BRAT** 安装并启用 **`Google Drive Sync`**。
3. 在**电脑端**插件设置中点击 **「复制配置串」**，将生成的 `FREYA-GDRIVE-SYNC:...` 字符串通过安全私密渠道发给手机（切勿公开分享，其中包含你的个人授权令牌）。
4. 在手机上复制整段配置串，打开手机 Obsidian → **设置 → Google Drive Sync** → 点击 **「从剪贴板导入」**（若系统弹窗询问粘贴权限，点「允许粘贴」）。
5. 提示连接成功后，点击 **「立即同步」**，即可将全部笔记与附件拉取到手机。

---

## 常见问题（FAQ）

**1. 增删改文件都会自动同步吗？**
会的。默认开启「启动 Obsidian 5 秒后自动同步」与「每 5 分钟定时同步」，你也可以随时点击左侧边栏的同步图标立即触发增量同步（通常仅需几秒）。

**2. 手机空间紧张，不想同步大体积 PDF 或视频怎么办？**
在**手机端**插件设置的 **「排除文件/目录」** 中按行添加需要跳过的目录（以 `/` 结尾，例如 `大附件/`），手机端就会只同步轻量笔记，而电脑和 Google Drive 云端不受影响。

**3. 为什么默认不同步 `.obsidian` 目录？**
电脑端通常安装了较多桌面插件，直接同步到手机容易导致卡顿或排版错乱。如果你确实需要同步配置，可在设置中手动开启「同步 `.obsidian` 配置目录」（插件会自动排除 `workspace.json` 和本插件自身的 `data.json` 避免冲突）。

**4. 提示授权过期或刷新令牌失败怎么办？**
请检查 Google Cloud Console → `Google Auth Platform` → `目标对象` 是否已点击 **「发布应用」** 切换为「正式版」。重新在电脑端点击「重新授权」，再导出配置串导入手机即可恢复。

---

## 安全与隐私声明

- 本插件不连接除 Google 官方 OAuth / Drive API 之外的任何第三方服务器。
- 所有凭据与令牌仅保存在你设备本地的 `.obsidian/plugins/freya-gdrive-sync/data.json` 中，且已被永久排除在同步列表之外，绝不会上传到云端。
