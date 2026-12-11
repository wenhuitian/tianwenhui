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

打开 `/zh/write`（或在「工作」「生活」「探索」页面点「写文档」），使用站主账号登录，即可编写、预览 Markdown 文档，选择发布到「工作」「生活」或「探索」板块，并插入图片。图片会在浏览器中缩小到长边 2560 px 并转为 WebP，再直接上传到 Cloudinary；也可以把图片粘贴或拖入正文。站主写作需要 MongoDB 用户具备对 `entries` 和 `login_attempts` 的写权限。

Open `/en/write` (or Write a document on the Work, Life or Explore pages) and sign in as the owner to write and preview Markdown, choose the Work, Life or Explore section, and insert images. Images are resized to 2560 px on the long edge, converted to WebP in the browser, and uploaded straight to Cloudinary; you can also paste or drop them into the body. Publishing requires a MongoDB user with write access to `entries` and `login_attempts`.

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

## 首屏背景 / Hero Backgrounds

首页支持从 MongoDB 读取首屏背景组。启用的图片会自动轮播，访客悬停页面或系统开启减少动态效果时会暂停。未配置背景时使用内置回退图。

The homepage reads a hero background set from MongoDB. Enabled images rotate automatically and pause on hover or when reduced motion is enabled. A built-in fallback image is used when no backgrounds are configured.

站主登录后打开 `/[locale]/write?view=hero`（或在写作页点“首页轮播图”标签），可以上传图片、调整顺序、焦点和遮罩、隐藏或删除，点“保存轮播图”后首页立即更新。图片上传到 Cloudinary 的 `personal-archive/hero` 目录，最多 12 张。

After signing in, open `/[locale]/write?view=hero` (or the “Homepage carousel” tab on the writer page) to upload, reorder, crop, hide or delete slides. Saving updates the homepage immediately. Images go to the Cloudinary folder `personal-archive/hero`; up to 12 slides.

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
