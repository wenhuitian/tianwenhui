# Personal Archive / 个人档案

一个中英双语的公开个人网站，用于展示项目、工作文档、内容档案、个人介绍和联系方式。项目使用 Next.js、TypeScript、MongoDB 和 Cloudinary 构建。

A bilingual public personal website for projects, work documents, journal entries, profile information, and contact links. Built with Next.js, TypeScript, MongoDB, and Cloudinary.

## 快速启动 / Quick Start

需要 Node.js 22+ 和 npm。在项目根目录执行：

Requires Node.js 22+ and npm. Run:

```bash
cd /Users/tianwenhui/Documents/ChatGPT/person-website
npm ci
cp .env.example .env.local
npm run dev
```

打开 http://localhost:3000，默认跳转到 `/zh`。英文版在 `/en`。端口被占用时可运行 `npm run dev -- --port 3001`。

Open http://localhost:3000. The default route redirects to `/zh`; the English site is available at `/en`. Use `npm run dev -- --port 3001` when port 3000 is occupied.

## 环境变量 / Environment Variables

`.env.example` 包含公开浏览与站主写作所需的配置。

`.env.example` includes public browsing and owner writing settings.

| 变量 / Variable                                                          | 用途 / Purpose                                                                                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| `MONGODB_URI`                                                            | MongoDB Atlas 或本地 MongoDB 连接地址 / MongoDB connection string                                            |
| `MONGODB_DB`                                                             | 数据库名，默认 `personal_archive` / Database name, default `personal_archive`                                |
| `NEXT_PUBLIC_SITE_URL`                                                   | 站点完整地址 / Full site URL                                                                                 |
| `ADMIN_EMAIL`                                                            | 站主邮箱 / Owner email                                                                                       |
| `ADMIN_PASSWORD_HASH`                                                    | `salt:hex` 格式的 scrypt 密码哈希 / Scrypt password hash in `salt:hex` format                                |
| `SESSION_SECRET`                                                         | 至少 32 个字符的会话签名密钥 / Session signing secret, at least 32 characters                                |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | 写文档时上传图片所需，缺省时只能发布文字 / Needed for image uploads; text-only publishing works without them |
| `NEXT_PUBLIC_ICP_NUMBER`                                                 | ICP 备案号，构建时写入页脚 / ICP filing number shown in the footer (read at build time)                      |
| `NEXT_PUBLIC_PSB_NUMBER`                                                 | 公安联网备案号，构建时写入页脚 / Public security filing number shown in the footer (read at build time)      |

没有配置 MongoDB 时，公开页面仍可打开，但项目、文档和个人资料会显示空状态。

Without MongoDB, public pages remain available and show empty states for projects, documents, and profile data.

## 内容范围 / Content Scope

站主工具只在 `/zh/write`（或 `/en/write`）中，公开页面没有入口，需要手动输入地址。用站主账号登录后有四个标签页：

- 「写文档」：选择发布到「工作」「生活」或「探索」，用中文和 English 两栏分别填写标题、摘要和 Markdown 正文（至少填一种语言），可选填文件夹和封面图，并插入图片。图片会在浏览器中缩小到长边 2560 px 并转为 WebP，再直接上传到 Cloudinary；也可以把图片粘贴或拖入正文。
- 「文档管理」（`?view=documents`）：按文件夹分组列出所有文档。可以编辑（`?view=documents&id=<文档 id>`，链接地址保持不变）、下线（转为草稿，公开页面不可见，可重新发布）或二次确认后彻底删除。文件夹只用于后台分组，公开页面不显示。
- 「照片墙」（`?view=wall`）：见下文。
- 「访客便签」（`?view=notes`）：审核访客在首页便签墙留下的便签，见下文。
- 「个人资料」（`?view=profile`）：编辑中英文的姓名、头衔、简介、经历、兴趣和最多 10 个联系方式，保存后首页、关于页和联系页立即更新。

站主写作需要 MongoDB 用户具备对 `entries`、`settings`、`login_attempts`、`guest_notes` 和 `note_attempts` 的写权限。

Owner tools live only at `/en/write` (or `/zh/write`); public pages do not link to them. After signing in there are four tabs: Write a document (choose the section, fill in the Chinese and English title, summary and Markdown body, at least one language, plus an optional folder, cover and images), Documents (`?view=documents`: grouped by folder; edit, unpublish to draft and publish again, or delete permanently after a confirmation; folders are owner-only), Photo wall (`?view=wall`) and Profile (`?view=profile`: bilingual name, headline, biography, experience, interests and up to 10 contact links). Writing requires a MongoDB user with write access to `entries`, `settings`, `login_attempts`, `guest_notes` and `note_attempts`.

`ADMIN_PASSWORD_HASH` 由随机盐和 64 字节 scrypt 输出组成，格式为 `salt:hex`。可以用 `openssl rand -hex 32` 生成独立的 `SESSION_SECRET`。

`ADMIN_PASSWORD_HASH` combines a random salt with the 64-byte scrypt output in `salt:hex` format. Generate a separate `SESSION_SECRET` with `openssl rand -hex 32`.

在 zsh 中可运行以下命令生成密码哈希。输入不会回显，命令只输出供 `ADMIN_PASSWORD_HASH` 使用的值。

Run the following in zsh to generate the hash. The password is hidden as you type, and only the value for `ADMIN_PASSWORD_HASH` is printed.

```zsh
read -rs 'writer_password?Owner password: '
printf '%s' "$writer_password" | node -e 'const { randomBytes, scryptSync } = require("node:crypto"); const password = require("node:fs").readFileSync(0, "utf8"); const salt = randomBytes(16).toString("hex"); if (password) console.log(salt + ":" + scryptSync(password, salt, 64).toString("hex"))'
unset writer_password
```

- `published` 内容会出现在公开页面。
- `draft` 和 `private` 数据即使保留在数据库中，也不会被公开查询返回。
- 中英文内容缺失时，会回退到另一种语言并显示提示。
- Markdown 会禁用原始 HTML 并进行安全清理。
- 图片可以使用已有的公开 URL，例如 Cloudinary 上的图片。

- `published` entries appear on public pages.
- `draft` and `private` records remain excluded from public queries.
- Missing translations fall back to the available language with a notice.
- Markdown disables raw HTML and is sanitized.
- Images can use existing public URLs, including Cloudinary URLs.

## 照片墙开场 / Photo Wall Intro

每个浏览器标签页第一次打开首页时，会播放约 3 秒的 3D 照片墙：照片从远处飞入拼成错落的整屏照片墙，停留片刻后向四周散开，露出首页。右下角可以跳过（也可按 Esc），导航栏的照片墙按钮可以重播。系统开启「减少动态效果」时不播放。网站有深色（黑底）和浅色（白底）两种主题，默认深色，导航栏可以切换并记住选择。

站主登录后打开 `/[locale]/write?view=wall`（旧地址 `?view=hero` 会自动打开这里），可以添加最多 24 张照片，上传到 Cloudinary 的 `personal-archive/wall` 目录，调整顺序、焦点、图片说明，隐藏或删除。排在前面的照片放进大格子，第一张也会显示在首页右侧的卡片上。照片不够时用系统照片补齐，也可以关掉补齐，让自己的照片重复填满。以前保存的首页轮播图会自动出现在照片墙里，直到第一次保存照片墙。

系统照片是 22 张公有领域图片（CC0 照片和大都会艺术博物馆开放获取的名画），放在 `public/photo-wall/`，来源和许可写在 `src/lib/photo-wall-defaults.ts`。标题字体 Bodoni Moda 以 SIL OFL 1.1 许可随项目放在 `public/fonts/`，中文标题使用系统宋体。

The first visit to the homepage in each browser tab plays a 3-second 3D photo wall that assembles, holds and breaks apart to reveal the page. It can be skipped (button or Esc), replayed from the header, and is skipped when reduced motion is preferred. The site is dark by default; visitors can switch to the light theme, and the choice is remembered.

Owners manage the wall at `/[locale]/write?view=wall` (`?view=hero` redirects there): up to 24 photos uploaded to the Cloudinary folder `personal-archive/wall`, ordered, captioned and focused. Built-in public-domain photos in `public/photo-wall/` fill the remaining places unless that option is turned off. Photos saved by the old homepage carousel appear on the wall until it is first saved.

## 首页的小玩法 / Homepage Extras

开场照片墙不显示文字。首屏里移动鼠标会从照片墙里翻出照片，跟着鼠标出现再淡出；手机上点一下会冒出几张。

按 P 键（或点页脚的「召唤像素小人」）会出现一个像素小人：它在卡片顶边和屏幕底边走来走去，走到边上会掉下去，可以拖起来扔，页面滚动时会跟着脚下的卡片。再按 P 收起。系统开启「减少动态效果」时，照片拖尾关闭，小人只站着不走。

首页「便签墙」允许访客留言（最多 140 字，署名必填，可选四种颜色）。便签先进入待审核，站主在 `/[locale]/write?view=notes` 点「通过」后才公开显示，也可以撤下或删除。防滥用措施：隐藏的防机器人字段、同一访客 10 分钟内最多 3 张（按 nginx 传来的 `X-Real-IP` 计算，只保存加盐哈希，不保存 IP）、待审核超过 200 张时暂停接收。

Moving the pointer over the hero leaves a trail of photo-wall photos; on phones a tap drops a few. Press P (or use the footer button) for a pixel buddy that walks along card edges, falls off them, can be thrown, and rides along when the page scrolls. The note wall lets visitors leave short notes that appear only after the owner approves them at `/[locale]/write?view=notes`; submissions are rate-limited per visitor (salted hash of `X-Real-IP`, three per ten minutes) and paused when 200 notes are waiting.

## 时光转盘 / Month Dial

首页「生活胶片」是一个 12 个月的转盘，显示最近 12 个月（按北京时间），每月一张照片。每个月使用当月创建、带封面或正文图片的生活文档（没有时用其他板块带图片的文档，同一月有多篇时取最新的一篇）；没有带图文档的月份用系统照片占位，并以灰色显示。转盘可以用鼠标或手指拖动（松手后有惯性并吸附到月份）、点击月份照片、点左右按钮、用方向键或触控板左右滑动来转动。第一次滚动到转盘时它会转一圈再停到本月。系统开启「减少动态效果」时没有转入和惯性动画。

The homepage month dial shows the last 12 months (Beijing time), one photo each: the newest life entry created that month with a cover or body image, then any other entry with an image, otherwise a grey built-in photo. Turn it by dragging (with inertia and snapping), clicking a month, the arrow buttons or keys, or a sideways trackpad swipe.

## 常用命令 / Commands

| 命令 / Command         | 说明 / Description                            |
| ---------------------- | --------------------------------------------- |
| `npm run dev`          | 启动开发服务 / Start the development server   |
| `npm run build`        | 创建生产构建 / Create a production build      |
| `npm run start`        | 启动生产服务 / Start the production server    |
| `npm run lint`         | 运行 ESLint / Run ESLint                      |
| `npm run typecheck`    | 检查 TypeScript 类型 / Check TypeScript types |
| `npm test`             | 运行测试 / Run tests                          |
| `npm run format:check` | 检查 Prettier 格式 / Check formatting         |

完整检查：

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

## 部署 / Deployment

第一版部署在阿里云内地轻量应用服务器上（需要 ICP 备案），完整步骤见 `docs/deployment-guide.md`。`deploy/` 目录提供了 PM2、Nginx、MongoDB（Docker）、每日备份和一键更新脚本。服务器上的环境变量放在 `.env.production.local`，`next build` 和 PM2 都会读取它。

```bash
npm run build                 # 生成 .next/standalone/server.js
./deploy/deploy.sh            # 在服务器上：拉取代码、构建、复制静态资源、重载 PM2
```

The first release runs on an Aliyun mainland server (ICP filing required); see `docs/deployment-guide.md`. `deploy/` contains PM2, Nginx, MongoDB (Docker), daily backup and update scripts. Server secrets live in `.env.production.local`, which both `next build` and PM2 read.
