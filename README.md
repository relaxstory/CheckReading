# 剧本杀阅读铃

玩家读完剧本按「我读完了」，主持人马上看到谁读完、谁还在读，并可以一键「新的一幕：重置状态」。

这个 repo 有三个版本：

| 版本 | 位置 | 适合 |
| --- | --- | --- |
| **网上版（推荐）** | `docs/` | 放在 GitHub Pages，玩家扫码就能用，不用登录，不用开电脑 |
| 局域网版 | `lan/` | 一台电脑当服务器，大家连同一个 Wi-Fi（见 `lan/README.md`） |
| claude.ai 版 | `index.html` | 玩家都有 claude.ai 账号时 |

---

## 网上版：第一次设置（约 10 分钟，只做一次）

### 1. 建立 Firebase 项目（免费）

1. 打开 <https://console.firebase.google.com>，用 Google 账号登录，按「创建项目」。名字随意，Google Analytics 可以关掉。
2. 左侧 **构建 → Authentication** → 开始使用 → 「登录方法」→ 选 **匿名** → 启用 → 保存。
3. 左侧 **构建 → Realtime Database** → 创建数据库：
   - 位置：玩家在亚洲就选 **新加坡**（asia-southeast1）。
   - 选「以锁定模式启动」。
4. 在 Realtime Database 的 **规则** 分页，把内容全部换成本 repo 的 `firebase/database.rules.json`，按 **发布**。
5. 左上角齿轮 → **项目设置** → 下方「你的应用」→ 按网页图标 `</>` → 取个名字注册（不用勾 Firebase Hosting）。
   页面会显示一段 `firebaseConfig = { apiKey: ..., databaseURL: ..., ... }`，复制下来。
   （要先完成第 3 步，这段设置里才会有 `databaseURL`。）

### 2. 把设置填进网站

编辑 `docs/firebase-config.js`，把上一步的 `apiKey`、`authDomain`、`databaseURL`、`projectId`、`appId` 填进去。
可以直接在 GitHub 网页上打开这个文件按铅笔图标编辑，或把设置贴给 Claude 帮你改。

这些值本来就会出现在网页里，不是密码；数据的保护靠第 1 步发布的安全规则。

### 3. 开启 GitHub Pages

1. GitHub 上打开这个 repo → **Settings → Pages**。
2. Source 选 **Deploy from a branch**，Branch 选放这些文件的分支，文件夹选 **/docs**，按 Save。
3. 等一两分钟，页面上方会显示网址，例如 `https://你的帐号.github.io/checkreading/`。

注意：免费的 GitHub 账号只有**公开 repo**能用 Pages。

---

## 网上版：每场怎么用

1. 主持人打开网址，按 **开新房间**，会进入主持台，拿到 5 位**房号**和**二维码**。
2. 玩家扫二维码（或打开网址输入房号），填角色名称，读完按「我读完了」。
3. 主持人看到「已读完 / 总人数」，有人读完会跳通知并响两声，全员读完会显示「全员到齐」。
4. 下一幕：填标题（选填）→「新的一幕：重置状态」。
5. 同一群人开新剧本：按「换新剧本」清空名单，房号不变；也可以直接开一个新房间。

**主持人换手机或电脑**：主持台下方「主持人链接」复制起来，在新设备打开就能继续当主持人。这条链接不要给玩家。

## 费用与限制

- Firebase 免费方案（Spark）：同时在线 100 个连接、1 GB 存储，剧本杀绰绰有余，不需要绑信用卡。
- 中国大陆通常连不上 Google/Firebase。

## 测试

`firebase/` 的安全规则已在 Firebase 本地模拟器上测过：玩家不能改幕数、不能改别人的状态、不能用错误的主持人链接当主持人。
如何重新打包网站用的 Firebase SDK 见 `tools/README.md`。
