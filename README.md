# TTRSS Reader

给 `wangqiru/ttrss:latest` 做的微信读书式移动端前端。

- 内置开箱地址：`https://ttrss.huali.cafe`
- 技术栈：Nuxt 4.7 + UnoCSS 66 + VueUse 15 + Vue 3.5
- 服务端只做代理：前端调用 `/api/ttrss`，Nuxt 服务端转发到 `${NUXT_TTRSS_BASE_URL}/api/`
- 阅读器：书架 / 章节目录 / 沉浸阅读，支持字号、浅色 / 米色 / 夜间三主题

已对接的 TTRSS 开放协议（`POST /api/` + JSON）：

- `login` → `session_id`
- `getFeeds`（`cat_id=-4`，全部订阅）
- `getHeadlines`（`view_mode=all_articles`，目录列表）
- `getArticle`（正文 HTML）
- `updateArticle`（读完标已读、收藏切换）
- `catchupFeed`（预留的一键标已读）

## 本地开发

```bash
pnpm install
pnpm dev
```

打开 http://localhost:3000 即可用 TTRSS 账号登录。

换服务端地址：复制 `.env.example` 为 `.env`，修改 `NUXT_TTRSS_BASE_URL`。

## Docker 部署

服务端地址只通过环境变量注入，镜像本身不绑定任何实例。

```bash
# 推荐：compose 会读取同目录的 .env
NUXT_TTRSS_BASE_URL=https://ttrss.huali.cafe docker compose up -d --build

# 或直接跑镜像
docker build -t mandu .
docker run -d --name mandu -p 3000:3000 \
  -e NUXT_TTRSS_BASE_URL=https://ttrss.huali.cafe \
  mandu
```

- `NUXT_TTRSS_BASE_URL`：运行时读取，改完 `docker compose up -d` 生效，不用重新构建
- `PORT`：宿主机端口，默认 3000
- 健康检查：容器内 `GET /api/health`，compose 里同时配了 healthcheck
- 右侧栏显示的服务器地址来自 `/api/config`，也是运行期解析，不会固化成构建时的值

## 验证

```bash
pnpm test
pnpm build
```

## 设计

参考 [elk-zone/elk](https://github.com/elk-zone/elk) 的组织方式，不照搬皮肤：

- 语义色变量驱动主题：`app/assets/css/vars.css` 定义 `--c-bg-base` / `--c-text-secondary` / `--c-primary`，`.dark` 区块切换夜间
- UnoCSS 短别名消费主题：`bg-base`、`text-secondary`、`border-base`、`bg-active`、`btn-solid`、`input-base`
- 三栏布局：左侧窄导航（窄屏只留图标）、中间 600px 内容列、右侧阅读概览；手机切底部标签栏
- 列表密度克制，靠分隔线与 hover 反馈区分层级，不堆卡片阴影

## 目录说明

```text
app/assets/css/vars.css        主题变量（浅色 / 深色）
app/assets/css/main.css        基础样式、封面、正文排版、浮动栏、指针专属 hover
app/components/AppShell.vue    三栏 / 沉浸式框架，登录页切换
app/components/NavSide.vue     桌面侧边导航
app/components/TabBar.vue      移动端底部标签栏（可折叠胶囊）
app/components/ReaderPager.vue 阅读页上一篇 / 下一篇栏（首尾闭环）
app/components/ReaderSettings.vue 字号 / 行距 / 页宽 / 字体 / 底色面板
app/components/SignInScreen.vue 登录页（正常页面流，不用遮罩）
app/components/RightRail.vue   右侧阅读概览
app/components/BookItem.vue    书架上的单本书
app/components/ArticleItem.vue 目录里的单篇文章
app/composables/useFoldBar.ts  滚动折展状态机（8px 阈值 / 320ms 锁定）
app/pages/index.vue            书架
app/pages/feed/[id].vue        目录（含「全部已读」、分页）
app/pages/article/[id].vue     阅读器（沉浸、进度、排版、位置记忆、翻页栏）
app/utils/reader.ts            纯函数，单测覆盖
public/manifest.webmanifest    安装信息与快捷键
public/sw.js                   离线缓存（页面网络优先、资源缓存优先）
public/icons/                  192 / 512 / maskable / apple-touch 图标
server/api/ttrss.post.ts       代理到 TTRSS /api/
```
