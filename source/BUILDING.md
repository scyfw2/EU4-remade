# 从源码构建 Windows 版

引擎以 [EW4 Rewrite 的 af8107b 版本](https://github.com/aztksilence111/ew4-rewrite/tree/af8107befda94b78aa7c3270391a86a762d2af78) 为基础。`rewrite/` 包含本分支的战斗、补给、存档、AI、编辑器和浏览器界面。`../game/data/` 提供当前可玩版使用的资源和规则数据。请下载或克隆完整仓库后构建。

## 编译与运行

在 Windows x64 安装 .NET 10 SDK 和带 npm 的 Node.js 24，然后在仓库根目录打开 PowerShell。

```powershell
npm.cmd --prefix source/tools/frontend ci --no-audit --no-fund
dotnet publish source/rewrite/Ew4.Web/Ew4.Web.csproj -c Release -r win-x64 --self-contained true -o source/build/windows
& .\source\build\windows\Start-Web.cmd
```

第一条命令按锁文件安装前端工具。发布时会编译 C# 项目、从浏览器源文件生成兼容版本，并把资源和启动器复制到 `source/build/windows/`。可把这个目录整体复制到另一台 Windows x64 电脑运行。

## 修改 3D 画面

可直接编辑 `rewrite/Ew4.Web/wwwroot/` 下的前端源文件。`glory.js` 控制视角和绘制，`terrain.js` 组织地形和部队，`infantry.js` 和 `skirmish.js` 控制步兵动作。兼容脚本由发布命令重新生成。启动后可以打开 `/cities.html`、`/infantry.html`、`/garrison.html` 和 `/flags.html` 查看效果。

## 验证

在仓库根目录运行补给、生产和回合结算的回归检查。

```powershell
dotnet run --project source/rewrite/Ew4.Verify/Ew4.Verify.csproj -c Release -- source --food-supply-only
```

安装 Python 3 后，还可对刚发布的游戏运行征服编辑器检查。脚本在临时目录中建立测试存档。

```powershell
python source/tools/verify_conquest_editor.py source/build/windows
```

## 资源与依赖

区域征服地图的选国页和封面制作工具位于 `tools/`。脚本的 `--help` 列出各自所需的原画、地图图层或字体。新增将领的原画和游戏尺寸头像位于 [artwork](../artwork)。

Lua 解释器使用上游随附的 MoonSharp 程序集。1805 战区使用 `game/ew4_theater.dll`、`game/libc++.dll` 和 `game/libunwind.dll`。构建会复制这些 Windows 原生组件，本仓库提供的是已编译的战区库。第三方署名和许可见 [THIRD_PARTY_NOTICES.md](../game/THIRD_PARTY_NOTICES.md)、[licenses](../game/licenses) 和[区域征服封面来源](rewrite/licenses/regional-conquest-covers.md)。
