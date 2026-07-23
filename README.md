# Hoodie Girl Ultimate

一个可移植、可开源的透明 Windows 动态桌面宠物。项目同时保留 Codex v2 宠物资源，并提供 Electron 桌面应用、随机生活动画、便携 EXE 和 GitHub Actions 自动构建。

![生活动作总览](qa/activity-contact-sheet.png)

## 功能

- 透明、无边框、始终置顶的桌面宠物窗口，使用 2 倍高清运行图集和轻量立体阴影。
- 单击挥手，双击跳跃，拖拽时根据方向播放左右奔跑。
- 10 秒没有鼠标操作后，随机播放小憩、打盹、看电视、吃大餐或做美甲。
- 右键菜单可立即选择状态、开关自动随机动作或退出。
- 系统托盘菜单支持隐藏、恢复和退出。
- 原始 Codex 9 种动画与 16 个观察方向保持可用。
- 支持 VS Code 源码运行、Windows 便携 EXE 和 GitHub Actions 构建。

## 环境

- Windows 10/11
- Node.js 20 或更高版本
- pnpm 11，推荐使用项目声明的 `pnpm@11.9.0`

## 在 VS Code 中运行

```powershell
pnpm install
pnpm start
```

开发模式会允许打开 Electron DevTools：

```powershell
pnpm dev
```

## 构建可迁移 EXE 目录

```powershell
pnpm build
```

完成后可执行文件和其运行库位于：

```text
release/win-unpacked/Hoodie Girl Ultimate.exe
```

复制整个 `win-unpacked` 文件夹到另一台 Windows 电脑即可运行，不需要安装。

如果网络可以访问 GitHub release 下载地址，可生成单文件便携 EXE：

```powershell
pnpm run build:portable
```

单文件输出为 `release/Hoodie Girl Ultimate-1.1.0-portable.exe`。未签名的开源 EXE 初次启动时可能触发 Windows SmartScreen 提示。

## 操作

| 操作 | 效果 |
| --- | --- |
| 单击宠物 | 挥手 |
| 双击宠物 | 跳跃 |
| 拖拽宠物 | 移动窗口并播放左右奔跑 |
| 右键宠物 | 打开状态菜单 |
| 10 秒不操作 | 随机生活动作 |
| 单击托盘图标 | 显示或隐藏宠物 |

## 测试

```powershell
pnpm test
pnpm verify
pnpm smoke
pnpm run smoke:auto
pnpm run smoke:drag
```

`smoke:auto` 会实际等待 10 秒，确认随机生活动作能够进入并渲染。`smoke:drag` 会在窗口连续移动期间逐帧检查右跑动画不为空。

## Codex 宠物资源

Codex v2 文件位于 `assets/pet/pet.json` 和 `assets/pet/spritesheet.webp`。复制到下面的目录即可作为 Codex 自定义宠物使用：

```text
%USERPROFILE%/.codex/pets/hoodie-girl-ultimate/
```

该目录与原有的 `%USERPROFILE%/.codex/pets/hoodie-girl/` 并行存在，不会覆盖或删除原宠物。

生活动作使用独立的 `assets/pet/activities.webp`，不会改变 Codex 的标准 8x11 图集协议。

## GitHub

完整发布步骤见 [GitHub 中文教程](docs/GITHUB_GUIDE_CN.md)。推送到 GitHub 后，工作流会在 Windows runner 上测试项目并生成便携 EXE 构建产物。

## 开源协议

代码和随仓库发布的项目素材采用 [MIT License](LICENSE)。提交代码前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。
