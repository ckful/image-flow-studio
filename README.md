# Image Flow Studio

> ⚠️ **早期开发版本** — 项目尚未完成，大部分 AI 模型接口未经过实际测试，功能可能存在缺失或不稳定。仅供开发和预览用途。

私人工作流式 AI 图像/视频生成网站，基于 `计划书.docx` 的 MVP 原型。

## 当前进度

- Next.js + TypeScript + Tailwind 三栏工作台
- React Flow 节点画布、拖拽、缩放、连线、MiniMap
- 素材上传、Sharp 缩略图、启用/停用、拖入画布
- 提示词、参考图、参数、图像生成、视频生成、编辑、结果、筛选、对话、导出节点
- 顶部图片/视频模式切换；左侧节点库会按当前模式只显示对应生成链路可用节点
- 箭头语义：参考、继承、遮罩、提示、排除、风格、结果
- 随时打开的新手操作教程
- 图像/视频模板：内置模板 + 当前画布保存为自定义模板 + 一键套用
- API 设置：Base URL、模型、API Key、默认尺寸/质量/数量、视频参数、日配额；已知模型切换时会同步默认尺寸、质量和视频参数
- API 调用设置：provider preset、generation/edit/video 路径、响应格式、超时、参考图上限、无 Key mock
- 内置国内模型 ID：豆包视觉、即梦图像、可灵视频、火山 OCR/检测/分割，并支持手动输入自定义中转模型
- Prisma + PostgreSQL 数据模型：users、settings、projects、assets、nodes、edges、runs、templates
- 后端生成代理：前端只提交生成节点 ID，后端解析上游图谱后调用 provider
- 无 API Key 时可生成本地 mock 图片或视频任务占位，方便先验收工作流

## 待完成

- [ ] 接入真实 AI 模型进行端到端测试（豆包、即梦、可灵等国内模型尚未验证）
- [ ] 完善错误处理与 API 异常重试
- [ ] 用户登录与权限系统
- [ ] 数据库迁移到 PostgreSQL（当前仅本地开发环境）
- [ ] 移动端适配
- [ ] 单元测试与 E2E 测试

## 运行

```bash
npm install
npm run db:generate
npm run db:migrate
npm run dev -- --port 3000
```

打开 `http://localhost:3000`。

## 环境变量

```env
DATABASE_URL="postgresql://postgres:123456@localhost:5432/image_flow"
APP_SECRET="local-dev-change-me-before-public-deploy"
```

部署到公网前请更换 `APP_SECRET`，并补充登录保护、HTTPS、上传频率限制和访问白名单。

## API 调用设置

右侧“设置”面板中的“API 调用”会写入 `settings.defaultParams`：

- `generationPath`：默认 `/images/generations`
- `editPath`：默认 `/images/edits`
- `videoPath`：默认 `/videos/generations`
- `responseFormat`：`auto`、`b64_json` 或 `url`
- `timeoutSeconds`：请求超时秒数
- `maxReferences`：编辑/参考图调用最多携带的图片数
- `videoDuration`、`videoAspectRatio`、`videoResolution`：视频生成节点未单独填写时使用的默认视频参数
- `mockWithoutApiKey`：未填写 API Key 时是否使用本地 mock

已知模型规则会在后端校验：图片模型只能用于图片生成节点，视频模型只能用于视频生成节点。

## 验证

局部功能已验证（通过浏览器）：

```bash
npx prisma generate
npm run lint
npm run build
```

- ✅ 教程弹窗、模板面板、API 设置面板基本可用
- ⚠️ 真实 AI 模型调用（图像生成、视频生成等）尚未完整测试
