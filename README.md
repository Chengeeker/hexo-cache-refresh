# Hexo Cache Refresh

[![Hexo 验证](https://github.com/Chengeeker/hexo-cache-refresh/actions/workflows/verify.yml/badge.svg?branch=main)](https://github.com/Chengeeker/hexo-cache-refresh/actions/workflows/verify.yml)

**发了新文章，电脑上却还要按 Ctrl + F5 才能看见？** 如果你的 Hexo 站点使用 `hexo-offline`，可以用这三个文件改变浏览器读取缓存的方式。

开启后，浏览器打开页面时会优先向服务器核对版本。网络请求失败时，可以回退到最近访问过的内容。检测到兼容的旧缓存时，浏览器会尝试自动刷新一个页面，帮助老访客切换到新规则。

[第一次安装](#第一次安装) · [确认生效](#确认生效) · [日常更新和关闭](#日常更新和关闭) · [遇到问题](#遇到问题) · [English](#english-quick-start)

## 第一次安装

已经有 `hexo-offline` 4 或更高版本、且没有自定义缓存规则？可以直接从[复制三个文件](#3-复制三个文件)开始。使用默认设置时，不用改主题或 `_config.yml`，也不用自己写代码。

### 1. 找到站点根目录

打开你平时写博客的项目，找到同时放着 `_config.yml` 和 `package.json` 的文件夹。下文的命令都在这一层运行。Windows 用户可以在这个文件夹的空白处右键，选择“在终端中打开”。

- 已有 Hexo 静态站点，正式网址使用 **HTTPS**。本机测试可以用 `localhost`。
- 你需要能修改 Hexo 源文件并重新发布。只有线上生成好的 HTML 时，应先找到源项目。
- 如果站点已经有自定义的 `hexo-offline.config.cjs`、其他 PWA 插件或自己编写的 Service Worker，先备份并核对规则。直接覆盖可能让原有的离线设置失效。

### 2. 检查站点是否装了 hexo-offline

```bash
npm ls hexo-offline --depth=0
```

已经有 **4 或更高版本**就直接去下一步。没有安装、或者还是 `3.x` 时，在站点根目录运行：

```bash
npm install --save hexo-offline@5
```

Workbox 会随 [hexo-offline](https://github.com/JLHwung/hexo-offline) 安装。本仓库提供它读取的配置和脚本，无需再安装名为 `hexo-cache-refresh` 的 npm 包。

> **为什么不再推荐 3.x**　`hexo-offline@3.0.0` 的 `peerDependencies` 只写到 `hexo ^5 || ^6 || ^7`，
> 在 Hexo 8 站点里安装会报 `ERESOLVE`，只能靠 `--legacy-peer-deps` 绕过。
> `4.0.0` 起上游已把 `^8.0.0` 加进声明，直接装就没有冲突，所以本仓库要求
> **hexo-offline >= 4**，不再需要任何版本豁免。
>
> 另外 `5.0.0` 起 Service Worker 改由 Hexo 的路由生成，不再依赖 `public/` 目录已经落盘，
> 在 `hexo generate` 的时序和 Windows 文件占用上都更稳。**建议直接用 5**。
> 5 要求 Node `^20.17.0 || >=22.5.0`（Hexo 8 本身要求 `>=20.19.0`，不冲突）。

> **还在用 3.x 的老站**　不用急着升级，现有配置和脚本对 3.x 依然完全兼容，
> 联调过的行为不会变。只是新装站点请直接上 4 或 5。

### 3. 复制三个文件

点击本页上方的 **Code → Download ZIP**，解压后打开 `hexo-cache-refresh-main`。也可以点击表格中的文件名，在打开的页面选择 **Download raw file** 逐个保存。

| 从本仓库复制 | 放到你的站点 | 做什么 |
| --- | --- | --- |
| [cache-refresh.txt](cache-refresh.txt) | 与 `_config.yml` 同一层 | 控制开关，日常只需改这一项 |
| [hexo-offline.config.cjs](hexo-offline.config.cjs) | 与 `_config.yml` 同一层 | 生成缓存规则 |
| [source/workbox-refresh-once.js](source/workbox-refresh-once.js) | 放进站点已有的 `source` 文件夹 | 老访客切换规则时尝试刷新一次 |

复制后，检查项目中的文件位置是否与下图一致。

```text
my-blog/
├── _config.yml
├── package.json
├── cache-refresh.txt             ← 新增
├── hexo-offline.config.cjs       ← 新增
└── source/
    ├── _posts/                   ← 原有文章保留
    └── workbox-refresh-once.js   ← 新增
```

**只复制这三个文件。** 保留原来的文章和主题。不要把整个仓库拖进 `source`，也不要放进 `public`。如果修改过 Hexo 的 `source_dir`，请把脚本放到实际的源文件目录里。

### 4. 打开开关并发布

用记事本打开 `cache-refresh.txt`，只看第一行。默认已经填好 `1`，后面以 `#` 开头的说明可以保留。

| 第一行 | 发布后的行为 |
| --- | --- |
| `1` | 开启。联网优先检查新版，网络请求失败时尝试读取已有缓存 |
| `0` | 关闭这套规则，恢复 `hexo-offline` 自带的缓存策略 |

用半角数字，第一行不要加说明。文件缺失、第一行留空或填成其他内容时按 `0` 处理。

**保存后必须重新生成并发布网站。** 根据平时的发布方式选择一行操作。

| 平时怎么发布 | 现在怎么做 |
| --- | --- |
| 用管理工具或 `npm run deploy`，流程已包含清理、生成和发布 | 照常点“部署站点”或运行原命令 |
| 推送源代码，由 GitHub Actions 或托管平台生成网站 | 将三个文件和有变更的依赖清单、锁文件一起提交到站点源码仓库，等生成和部署都成功 |
| 手工上传静态文件 | 在站点根目录依次执行下方两条命令，再把新生成的 `public` 目录里的全部内容上传到原站点 |

```bash
npx hexo clean
npx hexo generate
```

如果自己编写发布脚本，先等 `hexo generate` 这个进程完全结束，再上传。插件在退出前写入缓存脚本。只上传文章 HTML 可能漏掉脚本及其依赖。

## 确认生效

**先确认服务器收到新版。** 假设网站是 `https://example.com/`，请把示例域名换成自己的域名。部署在子目录时，保留子目录，例如 `https://example.com/blog/service-worker.js`。

1. 打开 `https://example.com/service-worker.js`，用 Ctrl + F 搜索 `workbox-refresh-once.js` 和 `hexo-site-content-v1`。开启时应当都能找到。
2. 打开 `https://example.com/workbox-refresh-once.js`，应当看到 JavaScript 代码。如果显示首页或 404，请检查文件位置和上传范围。
3. 用常用浏览器正常打开网站首页一次，让浏览器注册或更新规则。第一次访问直接打开文章页时，可能尚未完成注册。

**再用一条实际改动验证。** 在同一个浏览器里先读一篇已发布的文章，再把这篇文章正文中的一句话改掉，保留原网址，照常发布。等部署完成后，关闭页面，再从原网址正常打开。不要用 Ctrl + F5，也不要先清缓存。能看到新句子，就验证了这次普通回访。

### 为什么我没有看到自动刷新？

| 访问情况 | 预期行为 |
| --- | --- |
| 新访客或没有旧版离线缓存 | 正常打开，不额外刷新 |
| 已被旧版 `hexo-offline` 接管，且能识别旧的首页缓存 | 可能先看到旧页面，等新规则生效后尝试自动刷新一次，保留网址参数和锚点 |
| 同一个站点开了多个标签页 | 最多选择一个页面，优先选当前正在看的标签页 |
| 以后更新文章、样式或脚本 | 在下一次正常访问时检查新版，不会每次发布都把正在阅读的页面刷新 |

“一次”按当前浏览器保存的站点记录计算。不同设备、浏览器和域名分别生效。断网、浏览器限制缓存或没有可刷新的页面时，会跳过这次自动刷新。**判断是否成功，以普通回访能否看到新版为准。**

## 日常更新和关闭

开关只管它所在的站点。维护多个站点时，每个站点各放一份，修改下载目录里的文件不会改变已发布的网站。

- **以后发文章**　保持第一行是 `1`，按原流程发布。Hexo 会重建 `public`，并从站点根目录和 `source` 再次读取这三个文件。无需每次复制或切换开关。
- **暂时关闭**　把第一行改成 `0`，保存并重新生成、部署。若仍看到旧行为，关闭该站的所有标签页再打开。重新打开线上 `service-worker.js`，搜不到 `hexo-site-content-v1` 表示已恢复默认策略。这个操作保留原插件，也不会主动清空浏览器里的所有缓存。
- **重新开启**　改回 `1` 后再次发布。只要上次的迁移记录仍在，切换开关不会反复触发自动刷新。
- **原来有自定义配置**　如需恢复原有的自定义规则，请还原自己的配置备份后重新发布。`0` 只能恢复插件默认值。

## 遇到问题

| 现象 | 优先检查 |
| --- | --- |
| 找不到 `service-worker.js` | 确认安装了依赖，生成目录里有 `index.html`，并且生成命令已正常结束 |
| 脚本里搜不到新版标记 | 检查开关第一行，确认文件没有被保存成 `.txt.txt` 或 `.cjs.txt`，再检查构建机器上是否也有这三个文件 |
| 脚本存在，浏览器没有接管 | 检查 HTTPS、首页是否有 `navigator.serviceWorker.register`、脚本是否返回正确的 JavaScript 内容，以及有没有其他插件注册同一作用范围 |
| 本地内容已经变了，线上还显示旧版 | 检查发布目标、访问域名和 CDN 缓存。如果服务器还在返回旧文件，浏览器也拿不到新版 |
| 换了图片或第三方脚本却没变 | 图片、字体保留预缓存。其他域名提供的资源由对应服务管理，必要时更新资源版本或 URL |

### 版本要求与旧版说明

先运行 `npm ls hexo hexo-offline --depth=0` 核对版本。

| hexo-offline | 状态 |
| --- | --- |
| `>= 4.0.0` | **推荐**。上游已声明支持 `hexo ^8.0.0`，安装无冲突 |
| `5.0.0` | **最推荐**。Service Worker 由 Hexo 路由生成，不依赖 `public/` 落盘时序 |
| `3.0.0` | 仍兼容本仓库配置，但 `peerDependencies` 只写到 Hexo 7 |

如果你的站点固定在 `3.0.0` 且暂时不想升级，在 Hexo 8 下安装需要跳过同伴依赖检查：

```bash
npm install --save hexo-offline@3.0.0 --legacy-peer-deps
```

这个参数会跳过 npm 的同伴依赖检查，可能掩盖其他版本冲突。请先备份依赖清单和锁文件，确认副本可以生成和发布，再决定是否采用。参阅 [npm 的参数说明](https://docs.npmjs.com/cli/v11/using-npm/config/#legacy-peer-deps)。

> 更省事的做法：在站点根目录放一个 `.npmrc`，写入 `legacy-peer-deps=true`，
> 这样后续每次 `npm install` 都不用再带参数。升级到 4 或 5 之后记得把它删掉。

## 缓存范围

适用于公开的 Hexo 静态页面。这套规则不会主动清除服务器或 CDN 上的缓存，也不会在后台轮询更新。对同源的页面导航、PJAX 请求、CSS、JS 和 XML 使用联网优先策略，运行时缓存最多保留 200 条。首次就离线打开一篇从未访问过的文章，可能无法读取。含登录态或个性化内容的网站应先审查缓存范围。

[上游插件](https://github.com/JLHwung/hexo-offline) · [Hexo 命令说明](https://hexo.io/docs/commands.html) · [Service Worker 工作方式](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers) · [项目验证记录](https://github.com/Chengeeker/hexo-cache-refresh/actions/workflows/verify.yml)

## English quick start

Use this configuration with a public HTTPS site built by Hexo and `hexo-offline` 4 or newer. Back up any existing custom service worker configuration before changing it.

1. In the folder containing `_config.yml` and `package.json`, run `npm ls hexo-offline --depth=0`. If missing, or still on `3.x`, install `npm install --save hexo-offline@5`. Version 4.0.0 added `hexo ^8.0.0` to its peer range, so Hexo 8 sites install without `--legacy-peer-deps`. Version 5.0.0 builds the worker from Hexo routes.
2. Copy `cache-refresh.txt` and `hexo-offline.config.cjs` beside `_config.yml`. Copy `source/workbox-refresh-once.js` into the site's existing `source/` folder.
3. Leave the first line of `cache-refresh.txt` at `1`. Run `npx hexo clean`, then `npx hexo generate`. Deploy the complete generated site through your usual workflow.
4. Check that the deployed `service-worker.js` contains `workbox-refresh-once.js` and `hexo-site-content-v1`. Visit the homepage, publish a small edit and reopen the same URL normally in the same browser.

Visitors with a recognized legacy precache may see one automatic reload during migration. Normal updates use network-first requests with an offline fallback. To restore the default `hexo-offline` policy, set the first line to `0`, rebuild and deploy.

## License

[MITNC-1.0 (LicenseRef-MITNC-1.0)](LICENSE) — Source-available (MIT + NO CLAUDE).
