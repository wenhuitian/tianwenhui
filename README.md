# Personal Archive / 个人档案

一个包含项目展示、内容档案、私密笔记和单人管理后台的中英双语个人网站，使用 Next.js、TypeScript、MongoDB 和 Cloudinary 构建。

A bilingual personal site for projects, journal entries, private notes, and a single-owner editor. Built with Next.js, TypeScript, MongoDB, and Cloudinary.

## 快速启动 / Quick Start

需要 Node.js 22+ 和 npm。在项目根目录执行以下命令：

Requires Node.js 22+ and npm. Run these commands from the project root:

```bash
cd /Users/tianwenhui/Documents/ChatGPT/person-website
npm ci
cp .env.example .env.local
# 编辑 .env.local，填写数据库和管理员配置 / Edit .env.local with database and owner settings
npm run dev
```

打开 http://localhost:3000（默认跳转到 `/zh`）；英文版在 `/en`。按 `Ctrl+C` 停止服务。如果端口 3000 被占用，使用 `npm run dev -- --port 3001`。

Open http://localhost:3000 (redirects to `/zh`); the English site is at `/en`. Press `Ctrl+C` to stop the server. If port 3000 is occupied, run `npm run dev -- --port 3001`.

未配置 MongoDB 时公开页面仍显示空状态，但登录、后台和内容发布不可用。

Without MongoDB, public pages show empty states, but sign-in, editing, and publishing are unavailable.

## 环境变量 / Environment Variables

将 `.env.example` 复制为 `.env.local` 后填写下列值。不要将 `.env.local` 或密钥提交到 Git。

Copy `.env.example` to `.env.local` and fill in the values below. Never commit `.env.local` or secrets to Git.

| 变量 / Variable                                                        | 用途 / Purpose                                                                                     |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `MONGODB_URI`                                                          | MongoDB Atlas 或本地 MongoDB 连接地址 / Atlas or local MongoDB connection string                   |
| `MONGODB_DB`                                                           | 数据库名，默认 `personal_archive` / Database name; defaults to `personal_archive`                  |
| `ADMIN_EMAIL`                                                          | 唯一管理员的登录邮箱 / Single owner's sign-in email                                                |
| `ADMIN_PASSWORD_HASH`                                                  | `salt:hex` 格式的 scrypt 密码哈希 / Scrypt password hash in `salt:hex` format                      |
| `SESSION_SECRET`                                                       | 至少 32 个字符的会话签名密钥 / Session signing secret of at least 32 characters                    |
| `NEXT_PUBLIC_SITE_URL`                                                 | 站点完整地址，本地为 `http://localhost:3000` / Full site URL; locally `http://localhost:3000`      |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | 图片上传凭据，可在暂不上传图片时留空 / Image upload credentials; optional until uploads are needed |

用自己生成的随机 salt 和强密码替换示例值，然后将命令输出填入 `ADMIN_PASSWORD_HASH`：

Replace the example salt and password with your own random salt and strong password, then use the output as `ADMIN_PASSWORD_HASH`:

```bash
node -e "require('crypto').scrypt('your-password','your-random-salt',64,(e,k)=>console.log('your-random-salt:'+k.toString('hex')))"
openssl rand -hex 32
```

第二条命令的输出填入 `SESSION_SECRET`。修改会话密钥会使已有登录会话失效。

Use the second command's output for `SESSION_SECRET`. Rotating it invalidates existing sessions.

## 常用命令 / Commands

| 命令 / Command         | 说明 / Description                                                         |
| ---------------------- | -------------------------------------------------------------------------- |
| `npm run dev`          | 启动开发服务，默认端口 3000 / Start development server on port 3000        |
| `npm run build`        | 创建生产构建 / Create production build                                     |
| `npm run start`        | 在 `npm run build` 后启动生产服务 / Start production server after building |
| `npm run lint`         | 运行 ESLint / Run ESLint                                                   |
| `npm run typecheck`    | 检查 TypeScript 类型 / Check TypeScript types                              |
| `npm test`             | 运行单元测试 / Run unit tests                                              |
| `npm run format:check` | 检查 Prettier 格式 / Check Prettier formatting                             |
| `npm run format`       | 自动格式化文件 / Format files                                              |

本地验证生产版本 / Verify a production build locally:

```bash
npm run build
npm run start
```

开发与构建脚本使用 webpack，以避开部分受限环境中 Turbopack CSS worker 无法绑定内部端口的问题。

Development and build scripts use webpack because the Turbopack CSS worker cannot bind its internal port in some restricted environments.

## 内容管理 / Content Management

配置 MongoDB 和管理员凭据后，访问 `/zh/login` 或 `/en/login`。登录后在 `/zh/admin` 或 `/en/admin` 编辑个人资料、项目、内容和媒体；私密笔记在 `/zh/me` 或 `/en/me` 查看。

After configuring MongoDB and owner credentials, visit `/zh/login` or `/en/login`. Edit profile, projects, entries, and media at `/zh/admin` or `/en/admin`; view private notes at `/zh/me` or `/en/me`.

- `published`：公开内容；`draft`：仅后台可见；`private`：登录后可见的笔记。项目仅支持草稿和公开状态。 / `published` is public; `draft` is editor-only; `private` notes require sign-in. Projects support draft and published states only.
- 内容至少填写完整的中文或英文版本。另一语言缺失时会显示原文及提示。 / An entry needs at least one complete Chinese or English version. A missing translation falls back to the original with a notice.
- Markdown 禁用原始 HTML 并进行安全清理；发布前仍须核对图片和联系链接。 / Markdown disables raw HTML and is sanitized; review images and contact links before publishing.
- 图片上传支持 JPG、PNG、WebP、AVIF，单张最大 10 MB；需要 Cloudinary 凭据。 / Uploads support JPG, PNG, WebP, and AVIF up to 10 MB each and require Cloudinary credentials.
- 项目不包含虚构的个人资料、图片或经历；请在上线前补充并确认真实内容。 / No fabricated profile, photos, or experience are included; supply and verify real content before launch.

### 首屏背景轮播 / Hero Background Carousel

登录后台后打开“首屏背景 / Hero backgrounds”标签，即可维护首页照片组。你可以上传桌面图与可选的手机图、调整画面焦点和遮罩强度、填写中英文照片说明、排序、停用或删除照片，最后点击保存。已启用的照片会按后台顺序每 7.5 秒轮播；访客悬停页面或系统开启“减少动态效果”时会暂停自动播放。

After signing in, open the **Hero backgrounds** tab in the editor. Upload a desktop image and an optional mobile crop, adjust the focal point and overlay, add bilingual captions, reorder, disable, or remove images, then save. Enabled images rotate every 7.5 seconds in editor order. Rotation pauses while the visitor hovers over the hero or has reduced motion enabled.

- 桌面图片建议使用横向 `2400 × 1350`（16:9），手机图片建议使用纵向 `1080 × 1440`（3:4）。优先上传 WebP 或 AVIF，并将单张控制在 2 MB 左右，以改善首屏加载速度。 / Use landscape `2400 × 1350` (16:9) images for desktop and optional portrait `1080 × 1440` (3:4) crops for mobile. Prefer WebP or AVIF and keep each image near 2 MB for faster loading.
- 未上传手机图时会自动使用桌面图。焦点滑块决定照片在不同屏幕比例下的裁切中心；遮罩越强，前景文字越清晰。 / When no mobile image is supplied, the desktop image is reused. Focus controls set the crop center across aspect ratios; a stronger overlay improves text contrast.
- MongoDB 只保存轮播配置和 Cloudinary 图片地址，实际图片文件保存在 Cloudinary。上线前应删除临时回退图并上传你确认可公开的真实照片。 / MongoDB stores carousel settings and Cloudinary URLs only; Cloudinary stores the actual files. Before launch, replace the temporary fallback with personal photos you have approved for publication.

## 测试 / Testing

运行与 CI 相同的检查 / Run the same checks as CI:

```bash
npm run format:check
npm run lint
npm run typecheck
npm test
npm run build
```

可选 MongoDB 集成测试需要先启动**隔离的本地实例**，再执行：

Optional MongoDB integration tests require an **isolated local instance** first:

```bash
TEST_MONGODB_URI=mongodb://127.0.0.1:27018 npm test
```

测试会写入该实例中的 `personal_archive_integration` 数据库。不要把测试地址指向生产环境。

Tests write to the `personal_archive_integration` database in that instance. Never point the test URI at production.

## 部署 / Deployment

1. 将 Git 仓库推送到 GitHub，保护 `main` 分支，通过功能分支和 Pull Request 验收改动。 / Push the repository to GitHub, protect `main`, and review changes through feature branches and pull requests.
2. 为预览和生产环境分别配置 MongoDB Atlas 数据库与用户，使用最小权限，并验证生产备份能恢复到另一数据库。 / Configure separate Atlas databases and users for preview and production, use least privilege, and verify backup restoration into a separate database.
3. 配置 Cloudinary 图片服务。 / Configure Cloudinary for media uploads.
4. 在 Vercel 导入 GitHub 仓库，为 Preview 和 Production 分别设置 `.env.example` 中的环境变量；将 `NEXT_PUBLIC_SITE_URL` 设为各环境的准确地址。 / Import the GitHub repository into Vercel and set environment variables separately for Preview and Production; set `NEXT_PUBLIC_SITE_URL` to each environment's exact URL.
5. 绑定域名并按 Vercel 提示配置 DNS。确认 HTTPS、公开页面、登录、后台、私密页面和发布流程可用，再正式公开网站。 / Connect the domain and DNS, then verify HTTPS, public pages, sign-in, editor, private pages, and publishing before announcing the site.
6. 启用 Vercel 错误/部署通知与 Atlas 备份提醒。使用 Vercel 部署历史回滚代码；恢复数据前先在隔离数据库验证快照。 / Enable Vercel deployment/error notifications and Atlas backup alerts. Roll back code using deployment history; verify a data snapshot separately before restoring production.

上线需要站点所有者提供 GitHub、Vercel、Atlas、Cloudinary、域名权限和经确认的个人资料；这些账号与内容目前不在仓库中。

Launch requires the owner's GitHub, Vercel, Atlas, Cloudinary, domain access, and verified personal content; these are not included in the repository.

## 运维提醒 / Operational Notes

- `sitemap.xml` 只列出公开内容；草稿、私密、登录和后台页面不会被索引。 / `sitemap.xml` includes only public content; draft, private, login, and admin pages are excluded from indexing.
- 登录失败计数保存在 MongoDB 中，有 15 分钟窗口；公开上线时建议为 `/api/auth` 配置 Vercel WAF 或额外限流。 / Failed sign-in attempts are tracked in MongoDB for 15 minutes; consider Vercel WAF or extra rate limiting for `/api/auth` at launch.
- 当前没有自动内容版本历史。批量修改前备份 MongoDB；后台删除不可撤销，媒体删除尚未开放。 / There is no automatic content version history. Back up MongoDB before bulk edits; editor deletion is permanent, and media deletion is not exposed.
