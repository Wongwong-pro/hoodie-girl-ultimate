# GitHub 开源发布教程

## 1. 创建 GitHub 仓库

登录 GitHub，点击 `New repository`，仓库名建议使用 `hoodie-girl-ultimate`，可见性选择 `Public`。不要勾选自动创建 README，因为本地项目已经包含完整文件。

## 2. 使用 VS Code 发布

1. 在 VS Code 打开项目目录。
2. 打开左侧“源代码管理”。
3. 登录 GitHub 账号。
4. 点击 `Publish Branch` 或“发布到 GitHub”。
5. 选择刚创建的公开仓库。
6. 确认分支为 `main` 并推送。

## 3. 使用命令行发布

将 `<username>` 替换为你的 GitHub 用户名：

```powershell
git remote add origin https://github.com/<username>/hoodie-girl-ultimate.git
git push -u origin main
```

## 4. 下载自动构建的 EXE

推送后打开 GitHub 仓库的 `Actions` 页面，选择 `Build Windows Portable EXE`。构建完成后，在页面底部下载 `hoodie-girl-ultimate-windows-portable`。

## 5. 发布 Release

1. 在仓库右侧点击 `Releases`。
2. 选择 `Draft a new release`。
3. Tag 填写 `v1.0.0`。
4. 上传本地 `release` 目录中的便携 EXE。
5. 填写更新说明并发布。

## 常用 Git 命令

```powershell
git status
git add .
git commit -m "Describe the change"
git push
git pull --rebase
```

建议每次提交只完成一个清晰目标，提交前运行 `pnpm test` 和 `pnpm verify`。
