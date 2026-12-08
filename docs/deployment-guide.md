# 个人网站上线指南（国内优先 · 轻量方案）

> 更新日期：2026-12-07。已确定：访客主要在国内，第一版先保证国内访问；图片用 Cloudinary；云厂商用**阿里云**（服务器、域名、备案都在阿里云办）。
>
> 常用入口：域名查询与注册 https://wanwang.aliyun.com/domain/ · 轻量应用服务器 https://www.aliyun.com/product/swas · ICP 备案 https://beian.aliyun.com/ · 域名控制台（实名认证、DNS 解析） https://dc.console.aliyun.com/
> 价格、额度和备案规则会变动，下单和提交备案前请以云厂商页面为准。

## 0. 结论

访客主要在国内，网站就要放在中国内地的服务器上，并且必须办 ICP 备案。Vercel 方案不再作为第一版。

| 用途     | 第一版（国内）                                          | 说明                                                          |
| -------- | ------------------------------------------------------- | ------------------------------------------------------------- |
| 服务器   | 阿里云或腾讯云「轻量应用服务器」2 核 2 GB，中国内地地域 | 一台机器跑网站和数据库                                        |
| 运行网站 | Node.js 22 + PM2 + Nginx                                | Next.js 以 `standalone` 模式运行，Nginx 负责 HTTPS 和反向代理 |
| 数据库   | MongoDB 7（Docker，装在同一台服务器）                   | 只监听本机，不对外开放端口                                    |
| 图片     | Cloudinary Free                                         | 已确定；上线前需要实测国内速度，见第 5 节                     |
| 域名     | 和服务器同一家云厂商注册                                | 备案时域名持有人必须是你本人，并完成实名认证                  |
| 备案     | ICP 备案 + 公安联网备案                                 | 个人备案，免费                                                |

为什么不用 MongoDB Atlas：Atlas 没有中国内地的节点，内地服务器连境外数据库要走跨境线路，延迟高而且不稳定。个人站数据量很小，在同一台服务器上用 Docker 跑 MongoDB 最简单，延迟也最低。代价是要自己做备份（第 4 步已写进去）。

关于“全球可访问”：放在内地的网站，海外也能打开，只是速度慢一些。所以第二版要做的是“海外加速”，而不是“让海外能打开”。

## 1. 域名：vin.com 无法注册

我在 .com 注册局（Verisign）查过：`vin.com` 1997 年就已注册，现在在 GoDaddy，有效期到 2031 年，并且设置了禁止转移、禁止删除。它是一个在用的三字母域名，基本不可能买到；就算持有人愿意卖，这种域名的价格通常也在几十万美元以上。

我查到 2026-12-07 当天**还没被注册**的几个 .com（注册局返回“不存在”；如果注册商把它标成溢价域名，价格会更高，以下单页为准）：

- `vinsnotes.com`
- `vinsarchive.com`
- `vinsdesk.com`

以下这些都已经被注册：`vinnote.com`、`vinnotes.com`、`vinarchive.com`、`vinjournal.com`、`heyvin.com`、`itsvin.com`、`vinspace.com`、`vinlog.com`、`vinzone.com`、`vinwrites.com`、`vinpages.com`、`byvin.com`、`vin-notes.com`、`vinshelf.com`、`vinfolio.com`、`vinstudio.com`、`vinsworld.com`、`vinsite.com`。

也可以考虑其他后缀，例如 `vin.cn` 以外的 `.cn`、`.top`、`.site`，但要注意两点：

- 备案只接受工信部批准的后缀，`.com`、`.cn`、`.net`、`.top` 等常见后缀都可以，冷门后缀下单前先在云厂商的“备案域名后缀查询”里确认。
- 很多冷门后缀首年便宜、续费很贵，下单前看清续费价。

## 2. 整体时间线

备案是最耗时的一步，开发可以同时进行。

| 阶段 | 内容                                                           | 预计时间                              |
| ---- | -------------------------------------------------------------- | ------------------------------------- |
| A    | 买服务器、注册域名、域名实名认证                               | 1–3 天（实名认证审核约 1–3 个工作日） |
| B    | 提交 ICP 备案：云厂商初审 1–2 个工作日，管局审核 1–20 个工作日 | 约 1–4 周                             |
| C    | 同时进行：开发写作功能，在服务器上部署，用服务器 IP 测试       | 和 B 并行                             |
| D    | 备案通过 → 解析域名 → 配 HTTPS → 正式上线                      | 半天                                  |
| E    | 上线后 30 日内办公安联网备案                                   | 1–2 周                                |

## 3. 费用估算（每年）

| 项目                           | 费用                                                     |
| ------------------------------ | -------------------------------------------------------- |
| `.com` 域名                    | 国内注册商约 70–90 元 / 年（首年常有优惠，续费价单独看） |
| 轻量应用服务器 2 核 2 GB       | 新用户活动价常见一两百元 / 年，原价更高，以下单页为准    |
| ICP 备案、公安备案、HTTPS 证书 | 0                                                        |
| Cloudinary                     | 0（免费额度内）                                          |

## 4. 上线步骤

### 第 1 步：买服务器（阿里云或腾讯云二选一）

1. 选「轻量应用服务器」，地域选离你和主要访客近的内地城市（例如上海、广州、北京），系统选 Ubuntu 22.04 或 24.04。
2. 配置 2 核 2 GB 足够。1 GB 内存同时跑 Next.js 和 MongoDB 会比较吃紧，不建议。
3. 购买时长：备案要求服务器在有效期内，且多数云厂商要求剩余时长不少于 3 个月才能提交备案。直接买一年最省事，具体以该厂商备案页面的说明为准。
4. 备案要在**卖给你服务器的这家云厂商**办，所以域名、服务器、备案最好都在同一家。

### 第 2 步：注册域名并实名认证

1. 在同一家云厂商注册域名，持有人填你本人。
2. 提交身份证完成域名实名认证，等审核通过。
3. 个人备案要求域名持有人和备案人是同一个人，域名离到期至少 45 天（新注册的域名没问题）。

### 第 3 步：提交 ICP 备案

1. 在云厂商的备案系统里新增备案，主体类型选「个人」。
2. 准备材料：身份证原件、手持证件照（按系统要求现场拍摄）、手机号。个别省份还要域名证书。
3. 网站名称：个人网站不能用带企业、商业、行业色彩的名称，建议用类似「某某的个人档案」这种格式。网站内容选“个人博客 / 个人空间”一类。
4. 审核期间不要让域名指向一个可以访问的网站，否则可能被驳回。开发和测试先用服务器 IP。
5. 通过后会拿到备案号，例如「沪ICP备20260000号-1」。

### 第 4 步：在服务器上部署（可以和第 3 步同时做）

1. **基础环境**：安装 Node.js 22、PM2、Nginx、Docker。在云厂商控制台的防火墙里只开放 22（SSH）、80、443 端口，**不要开放 27017**。
2. **MongoDB**：复制 `deploy/mongo.env.example` 为 `deploy/mongo.env` 并填入长随机密码，然后运行 `docker compose -f deploy/docker-compose.mongo.yml --env-file deploy/mongo.env up -d`。配置里已经用 Docker 运行 `mongo:7`，端口只绑定 `127.0.0.1:27017`，开启账号认证，建一个只能访问 `personal_archive` 库的用户。2 GB 内存的机器建议把 WiredTiger 缓存限制在 0.25–0.5 GB。
3. **网站**：`next.config.ts` 已开启 `output: 'standalone'`。在服务器上 `git clone` 项目后运行 `./deploy/deploy.sh`，它会构建、复制静态资源，并用 `deploy/ecosystem.config.cjs` 通过 PM2 启动，只监听 `127.0.0.1:3000`。Nginx 配置参考 `deploy/nginx.conf.example`。
4. **环境变量**：在服务器的项目目录里建 `.env.production.local`（`chmod 600`，已被 git 忽略），`next build` 和 PM2 都会读取它：

| 变量                                                                     | 值                                                       |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| `MONGODB_URI`                                                            | `mongodb://用户名:密码@127.0.0.1:27017/personal_archive` |
| `MONGODB_DB`                                                             | `personal_archive`                                       |
| `NEXT_PUBLIC_SITE_URL`                                                   | `https://你的域名`                                       |
| `ADMIN_EMAIL`                                                            | 站主邮箱                                                 |
| `ADMIN_PASSWORD_HASH`                                                    | 按 README 命令生成，格式 `salt:128位十六进制`            |
| `SESSION_SECRET`                                                         | `openssl rand -hex 32` 生成                              |
| `CLOUDINARY_CLOUD_NAME` / `CLOUDINARY_API_KEY` / `CLOUDINARY_API_SECRET` | Cloudinary 后台复制                                      |
| `NEXT_PUBLIC_ICP_NUMBER`                                                 | 备案号，通过后再填                                       |
| `NEXT_PUBLIC_PSB_NUMBER`                                                 | 公安备案号，通过后再填                                   |

5. **备份**：`deploy/backup.sh` 已写好，用 cron 每天运行一次（脚本开头有示例），它会执行 `mongodump`，保留最近 14 天，并且每周把备份下载到自己电脑，或者上传到云厂商的对象存储。只放在同一台服务器上不算备份。
6. **更新流程**：本地改代码 → `git push` → 服务器上运行 `./deploy/deploy.sh`。备案号写在 `NEXT_PUBLIC_*` 变量里，是构建时写入的，改了之后要重新运行一次这个脚本。熟悉之后可以用 GitHub Actions 自动化，第一版手动就行。

### 第 5 步：备案通过后正式上线

1. 在域名 DNS 里添加 A 记录：`@` 和 `www` 都指向服务器公网 IP。
2. 配 HTTPS：用云厂商提供的免费 SSL 证书，或在服务器上用 certbot 申请 Let's Encrypt 证书（可自动续期）。Nginx 把 80 端口跳转到 443，并把 `www` 跳转到根域名。
3. 填好 `NEXT_PUBLIC_ICP_NUMBER`，重新构建，确认网站底部显示备案号，并且链接到 `https://beian.miit.gov.cn/`。

### 第 6 步：30 日内办公安联网备案

1. 在「全国互联网安全管理服务平台」（beian.mps.gov.cn）注册并提交，网站类型选个人、非交互式（你的网站访客不能发言或评论，只有站主能写）。
2. 通过后填 `NEXT_PUBLIC_PSB_NUMBER`，网站底部显示公安备案号和图标，链接到平台的查询页。

### 第 7 步：上线检查

- [ ] `https://你的域名` 能跳转到 `/zh`，`/en` 正常，`http` 自动跳 `https`
- [ ] 底部显示 ICP 备案号（之后加公安备案号），链接正确
- [ ] 在 `/zh/write` 登录，分别在工作、生活、探索三个板块各发一篇带图片的测试文章
- [ ] 用手机 4G/5G（不连 Wi-Fi）打开带图片的文章，看图片加载速度
- [ ] 在服务器上执行一次 `mongodump` 并试着恢复到一个临时库，确认备份可用
- [ ] 从外网扫描确认 27017 端口不可访问
- [ ] 把 `https://你的域名/sitemap.xml` 提交到百度搜索资源平台

## 5. Cloudinary 在国内的注意事项

图片已确定用 Cloudinary。它没有中国内地节点，图片从境外 CDN 加载，国内通常能打开，但速度不稳定；上传时浏览器要直连 `api.cloudinary.com`，也可能偏慢。

- 开发阶段一完成图片上传，就先用国内手机网络实测上传和浏览速度，不要等到上线后才发现问题。
- 写代码时会把“取上传签名 + 上传”封装在一个独立模块里。如果实测太慢，以后换成腾讯云 COS 或阿里云 OSS（都有内地 CDN），只需替换这个模块和图片域名，已发表的文章不受影响（旧图片地址仍然有效）。
- 浏览器端先压缩再上传（长边 2560 px、WebP），既避开 25 MP 限制，也能明显减少国内加载时间。

## 6. 为国内部署需要增加的代码改动

这些会加进写作功能的开发里，工作量约半天：

| 文件                            | 改动                                                                                                                           |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| `next.config.ts`                | 增加 `output: 'standalone'`，生成可以直接用 `node` 启动的服务器包                                                              |
| `src/components/SiteFooter.tsx` | 读取 `NEXT_PUBLIC_ICP_NUMBER`、`NEXT_PUBLIC_PSB_NUMBER`，有值时在底部显示并加正确链接，没值时不显示                            |
| `.env.example`、`README.md`     | 补充上面两个变量和 Cloudinary 变量的说明                                                                                       |
| `deploy/`（新建）               | `ecosystem.config.cjs`（PM2）、`nginx.conf.example`、`docker-compose.mongo.yml`、`mongo.env.example`、`backup.sh`、`deploy.sh` |

## 7. 第二版：海外加速（以后再做）

内地服务器海外也能访问，只是慢。第二版可以选其中一种：

- 给网站加一个同时有内地和海外节点的 CDN（阿里云 / 腾讯云 CDN 的“全球加速”），按流量计费，个人站每月通常只有几块钱。
- 或者海外访客走 Vercel 等海外部署，按访客所在地分线路解析。这种方案要两套部署共用一个数据库，复杂度高很多，访问量真起来了再考虑。

## 参考

- 阿里云：个人网站备案快速入门 https://help.aliyun.com/zh/dws/user-guide/domain-name-processing-after-registration
- 阿里云：ICP 备案前准备 https://help.aliyun.com/document_detail/36890.html
- 阿里云：公安联网备案信息填写指南 https://help.aliyun.com/document_detail/36981.html
- 华为云：公安联网备案（30 日内提交） https://support.huaweicloud.com/tg-icp/icp_03_0018.html
- 华为云：快速完成 ICP 备案 https://support.huaweicloud.com/qs-icp/icp_07_0002.html
- Cloudinary 套餐对比（文件大小限制） https://cloudinary.com/pricing/compare-plans
- vin.com 注册信息（Verisign RDAP） https://rdap.verisign.com/com/v1/domain/vin.com
