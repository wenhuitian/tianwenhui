# 「写文档」功能扩展方案

> 目标：站主登录后，可以写 Markdown 文档、上传图片插入正文，并选择发布到「工作 / 生活 / 探索」任一板块。
>
> 基于 2026-12-07 的工作区代码（含未提交的改动）编写。

## 0. 现状与差距

| 能力               | 现状                                                                                                     | 差距                                     |
| ------------------ | -------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 站主登录           | 已有：`lib/work-writer-auth.ts`（scrypt + HMAC cookie，12h 会话，10 次/分钟限流）                        | 无需改动，直接复用                       |
| 写 Markdown + 预览 | 已有：`work/write/WorkWriter.tsx`                                                                        | 需加「板块」选择和「上传图片」按钮       |
| 发布               | 已有：`work/write/actions.ts` 的 `publish`，但 `kind` 写死为 `'work'`，slug 写死为 `work-<id>`           | 改为按所选板块写入                       |
| 板块数据模型       | `entrySchema.kind` 已支持 `work / life / exploration`（还有 skill / tool）                               | 不需要改数据库结构                       |
| 前台展示           | 「工作」读 `kind=work`，导航里的「生活」「探索」就是 `/journal?kind=life` 和 `/journal?kind=exploration` | 发布后自动出现在对应页面，不用改列表逻辑 |
| 图片上传           | 旧的 `/api/admin/upload`（Cloudinary）已删除；`cloudinary` 依赖还在；`.env.local` 的 `CLOUDINARY_*` 为空 | 需要新的上传通道                         |
| Markdown 显示图片  | `components/Markdown.tsx` 已支持 `![alt](https://...)`，经过 `rehype-sanitize` 清理                      | 无需改动                                 |

结论：数据模型和前台展示都已经就绪，主要工作是：①把发布动作从写死的「工作」改成按板块发布；②新增一个只允许站主使用的图片上传通道；③调整编辑器界面和入口。

## 1. 关键技术决策

### 1.1 板块与数据映射

| 界面上的板块 | `entries.kind` | 发布后出现在                         | slug 规则                |
| ------------ | -------------- | ------------------------------------ | ------------------------ |
| 工作         | `work`         | `/[locale]/work` 的「工作文档」区    | `work-<ObjectId>`        |
| 生活         | `life`         | `/[locale]/journal?kind=life`        | `life-<ObjectId>`        |
| 探索         | `exploration`  | `/[locale]/journal?kind=exploration` | `exploration-<ObjectId>` |

在 `lib/schema.ts` 中新增 `WRITABLE_KINDS = ['work', 'life', 'exploration'] as const`，前后端共用这个常量，服务端只接受白名单里的值。以后要开放「技能」「工具」，在这里加一项即可。

### 1.2 图片上传：Cloudinary 签名直传（推荐）

流程：

1. 浏览器选图后，先在本地校验类型（jpg / png / webp / avif / gif）和大小（≤ 10 MB）。
2. 调用 Server Action `createUploadSignature()`。服务端先检查 `isWorkWriter()`，未登录直接拒绝；已登录则用 `CLOUDINARY_API_SECRET` 签出 `{ cloudName, apiKey, timestamp, folder, signature }`。
3. 浏览器拿签名，直接 `POST https://api.cloudinary.com/v1_1/<cloud>/image/upload`，得到 `secure_url`。
4. 编辑器在光标处插入 `![图片描述](secure_url)`，预览立刻可见。

为什么不让文件经过我们自己的服务器：Next 16 的 Server Action 请求体默认上限是 1 MB（`serverActions.bodySizeLimit`），Vercel 函数请求体硬上限约 4.5 MB，手机照片很容易超过。签名直传绕开了这两个限制，密钥也不会进浏览器，签名只发给已登录的站主。

签名参数固定为 `folder=personal-archive/<kind>` 加 `timestamp`，签名有效期 1 小时（Cloudinary 规则），不能被拿去传到别的目录。

备选方案：不用 Cloudinary，改成 Route Handler 把图片存到 MongoDB GridFS。不需要第三方账号，但受 4.5 MB 限制、占数据库空间、没有 CDN 和自动压缩。除非你不想注册 Cloudinary，否则不建议。

### 1.3 路由（已确认：挪到通用的 `/write`）

写作页从 `/[locale]/work/write` 挪到通用的 `/[locale]/write?kind=work|life|exploration`：

- 「工作」页的「写文档」按钮跳 `/write?kind=work`
- 「生活」「探索」页顶部加同样的按钮，分别带 `kind=life` / `kind=exploration`，进入后板块已预选
- 旧地址 `/work/write` 保留为一个 `redirect('/[locale]/write?kind=work')`，避免旧链接失效

### 1.4 上传前在浏览器里压缩图片

Cloudinary 免费版单张图片上限 10 MB、2500 万像素（25 MP）。现在不少安卓手机拍的是 5000 万或 1 亿像素的照片，超过 25 MP 会直接被拒。所以在上传前先在浏览器里用 canvas 把图片缩到长边不超过 2560 px，再转成 WebP 或 JPEG（质量约 0.85）。这样像素和大小都不会超限，单张通常只有几百 KB，也更省免费额度。GIF 不压缩，原样上传，否则动图会变成静态图。

## 2. 实施步骤

开始前建议先把当前 34 个未提交的改动提交一次（例如 `refactor: replace admin dashboard with owner writer`），再新开分支 `feat/write-sections`，方便回滚。

### 阶段 1：发布支持多板块（约 0.5 天）

| 文件                                                                   | 改动                                                                                                                                                                              |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/schema.ts`                                                    | 新增并导出 `WRITABLE_KINDS` 和 `WritableKind` 类型                                                                                                                                |
| `src/app/[locale]/write/actions.ts`（由 `work/write/actions.ts` 移来） | `publish` 从 `formData.get('kind')` 读取板块，不在白名单内则返回 `documentInvalid`；slug 改为 `${kind}-${documentId}`；重复提交（11000）时的幂等比对增加 `existing.kind === kind` |
| `src/app/[locale]/journal/[slug]/page.tsx`                             | 「返回」链接按 kind 跳转：work → `/work#work-documents`，life → `/journal?kind=life`，exploration → `/journal?kind=exploration`                                                   |
| `src/lib/i18n.ts`                                                      | 新增：`documentSection`（发布到 / Publish to）、`documentSectionHint` 等文案，中英各一份                                                                                          |

验收：用 vitest 为 `publish` 补 3 条用例：选 life 时写入 `kind: 'life'` 且 slug 以 `life-` 开头；kind 为 `skill` 或空值时被拒绝；未登录时返回 `writerSessionExpired`。

### 阶段 2：编辑器界面（约 0.5 天）

| 文件                                                                    | 改动                                                                                                                                                   |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `src/app/[locale]/write/DocumentWriter.tsx`（由 `WorkWriter.tsx` 改名） | 标题上方加板块单选组（三个分段按钮：工作 / 生活 / 探索，用 `<fieldset>` + `<input type="radio" name="kind">`，键盘可操作），默认值来自 URL 的 `?kind=` |
| `src/app/[locale]/write/page.tsx`                                       | 读取 `searchParams.kind`，非白名单值回退为 `work`；把 `initialKind` 传给编辑器；保留 `robots: noindex`                                                 |
| `src/app/[locale]/work/write/page.tsx`                                  | 改为只做 `redirect` 到新地址                                                                                                                           |
| `src/app/[locale]/work/page.tsx`                                        | 按钮链接改为 `/${locale}/write?kind=work`                                                                                                              |
| `src/app/[locale]/journal/page.tsx`                                     | 当 `kind` 为 life 或 exploration 时，在标题区显示「写文档」按钮，链接带对应 kind                                                                       |
| `src/app/visual-refresh.css`                                            | 板块分段按钮样式，复用 `.markdown-editor-modes` 的视觉语言                                                                                             |

验收：从三个入口进入，板块都被正确预选；切换板块后发布，文章出现在对应页面。

### 阶段 3：图片上传（约 1 天）

| 文件                                                               | 改动                                                                                                                                                                                   |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/media.ts`（新建，`import 'server-only'`）                 | `cloudinaryConfig()` 读取三个环境变量，任一缺失返回 `null`；`signUpload(kind)` 调用 `cloudinary.utils.api_sign_request`                                                                |
| `src/app/[locale]/write/actions.ts`                                | 新增 `createUploadSignature(kind)`：先 `isWorkWriter()`，再检查 kind 白名单和 Cloudinary 配置；返回签名或 `{ error }`                                                                  |
| `src/app/[locale]/write/ImageUploadButton.tsx`（新建，客户端组件） | 工具栏上的「插入图片」按钮 + 隐藏的 `<input type="file" accept="image/*">`；本地校验 → 取签名 → `fetch` 直传 → 回调 `onUploaded(url, fileName)`；上传中显示进度/禁用，失败显示错误文案 |
| `DocumentWriter.tsx`                                               | 给正文 `textarea` 加 `ref`，`onUploaded` 时在光标位置插入 `\n![文件名](url)\n` 并更新 state；支持一次选多张；可选：支持把图片直接粘贴或拖入正文区                                      |
| `src/lib/i18n.ts`                                                  | `imageInsert`、`imageUploading`、`imageTooLarge`、`imageTypeError`、`imageUploadError`、`imageUploadUnavailable`                                                                       |
| `.env.example`、`README.md`                                        | 补上 `CLOUDINARY_CLOUD_NAME`、`CLOUDINARY_API_KEY`、`CLOUDINARY_API_SECRET` 的说明                                                                                                     |

验收：

- 未登录时直接调用 `createUploadSignature` 返回错误（vitest 覆盖）
- 未配置 Cloudinary 时按钮显示「图片服务未配置」，不影响纯文字发布
- 上传 1 张 jpg 和 1 张 png，预览中可见，发布后详情页可见
- 选择 15 MB 图片或 pdf，前端直接提示，不发请求

### 阶段 4（可选增强，按需挑选）

- 封面图：`entrySchema` 已有 `cover` 字段，可在编辑器加「设为封面」，并让 `EntryCard` 显示封面。服务端校验封面 URL 必须以 `https://res.cloudinary.com/<你的 cloud>/` 开头。
- 标签：`tags` 字段和 journal 的标签筛选都已存在，编辑器可加一个逗号分隔的标签输入（最多 12 个，每个 ≤ 40 字）。
- 草稿：增加「存为草稿」按钮写入 `status: 'draft'`，草稿不会被公开查询返回。
- 编辑 / 删除已发布文章：`saveEntry`、`deleteRecord` 已在 `lib/db.ts` 中，只缺界面和对应的 Server Action。这一项工作量最大，建议单独排期。

## 3. 上线前的环境准备

1. MongoDB：把 `.env.local` 里的示例地址换成真实 Atlas 地址，数据库用户需要 `entries`、`login_attempts` 的写权限。
2. 站主密码：按 README 中的 zsh 命令重新生成 `ADMIN_PASSWORD_HASH`，必须是 `salt:128位hex` 格式（当前值只有 28 个字符，登录不可用）。
3. Cloudinary：注册免费账号，在 Dashboard 复制 Cloud name / API Key / API Secret 填入 `.env.local` 和 Vercel 环境变量。
4. 完整检查：`npm run format:check && npm run lint && npm run typecheck && npm test && npm run build`。

## 4. 安全要点

- 所有写操作（发布、取签名）都在服务端先校验 `isWorkWriter()`，不信任前端传来的任何状态。
- `kind` 只接受白名单，slug 由服务端生成，用户不能指定。
- `CLOUDINARY_API_SECRET` 只在 `server-only` 模块中使用，不加 `NEXT_PUBLIC_` 前缀。
- Markdown 仍禁用原始 HTML 并经过 `rehype-sanitize`，插入的图片只是普通 Markdown 图片语法。
- Server Action 自带 Origin 同源校验（CSRF 防护），无需额外处理。

## 5. 工作量与顺序

| 阶段 | 内容                                                                                                                | 预计   |
| ---- | ------------------------------------------------------------------------------------------------------------------- | ------ |
| 1    | 发布支持多板块 + 测试                                                                                               | 0.5 天 |
| 2    | 板块选择界面 + 路由与入口                                                                                           | 0.5 天 |
| 3    | Cloudinary 图片上传 + 测试（上传逻辑封装为独立模块，便于以后换 COS / OSS）                                          | 1 天   |
| 3.5  | 国内部署适配：`output: 'standalone'`、底部 ICP / 公安备案号、`deploy/` 配置示例（见 `deployment-guide.md` 第 6 节） | 0.5 天 |
| 4    | 可选增强                                                                                                            | 按需   |

> 2026-12-07 已确认：图片用 Cloudinary；访客以国内为主，第一版部署到内地服务器并办 ICP 备案。

阶段 1、2 完成后即可在三个板块发布纯文字文档；阶段 3 依赖 Cloudinary 账号，可以并行准备。
