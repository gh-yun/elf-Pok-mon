溪桥镇网页版与 Windows 版

发布试玩版
双击根目录的「一键打包.cmd」。优先发送「发行」中的单文件 HTML，Windows ZIP 是备用版本。可以用 PowerShell 运行 .\source\package.ps1 -WebOnly，只生成网页文件，不需要编译桌面程序。
静态站点入口为 game/index.html。game 目录本身可在子路径独立运行，所有引用均为相对路径。不要发布整个开发目录。单文件 HTML 已嵌入所有美术和代码，可以离线打开，浏览器安装功能仅适用于 HTTPS 或 localhost 上的站点。
发行版本读取「开始前读我.txt」第二行。脚本和样式按 index.html 收集，新增地图和图集请在 game/sw.js 的 art 数组登记。发布静态资源更新时修改 sw.js 的 revision 并更新 index.html 相关文件的版本参数。新缓存就绪后，关闭旧的游戏页面再打开即可切换。
网页存档沿用浏览器中的 creek-trial，并保留 creek-trial-backup。不要把存档写入游戏资源。浏览器导入、导出与 Windows 版共用 JSON 格式，浏览器不会访问本机存档目录。
Windows 发行启动器内置资源校验。更新时请完整重新打包。打包过程不改动开发目录的启动器、进度和缓存。

适用于 64 位 Windows 10/11，使用本机 .NET Framework 4.7.2 及以上版本和 Microsoft Edge WebView2 运行时。程序不启动本地服务器，游戏页面及全部资源均从 game 目录读取。F11 切换全屏。

游戏进度在 saves 文件夹。save.json 是当前进度，backup.json 是上次有效进度。关闭游戏后可复制整个 saves 文件夹备份。主存档损坏时，程序会尝试读取备份。两份均无效时停止写入，保留原文件。
local 只保存 WebView2 本机运行数据。移动游戏或备份文件之前请关闭游戏。

启动器源码在 source 下。runtime 中是 Microsoft.Web.WebView2 1.0.2903.40 NuGet 包的 net462 库、Windows x64 加载器和原始许可证，构建无需联网。游戏脚本和美术都在 game 下。game.ico 取自本项目初始草系幼宠的图集帧。

若需重新构建启动器，在应用程序根目录打开 Powershell，执行
  .\source\build.ps1
会替换现有的溪桥镇.exe，请先退出游戏。

