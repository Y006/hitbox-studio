# Hitbox Studio

Hitbox Studio 是一个面向 Haute42 S16 布局的 Hitbox 图形配置工具，让你在浏览器中直观地调整按键映射。
它提供多平台手柄图对照、按键方案导入导出和常用设备设置，并通过本机服务读取、备份和写入设备配置。
在线演示地址：________（待补充，可体验改键和方案导入导出，设备读写需在本机运行）。

![演示截图](demo/演示截图.png)

## 运行方法

在项目根目录执行，按终端提示操作。

### Mac

```bash
# 启动
bash ./hitbox.sh

# 停止
bash ./hitbox.sh stop
```

### Windows

```powershell
# 启动
.\hitbox.ps1

# 停止
.\hitbox.ps1 stop
```

## 致谢

- [Haute42 官网](https://haute42.com/haute-pad-s-series/)：提供 S 系列设备介绍、布局与功能资料，是本项目硬件信息和外观参考的主要来源。
- [VISTA](https://vista-research.github.io/)：本项目前端样式的设计参考。
- [AL2009man / Gamepad-Asset-Pack](https://github.com/AL2009man/Gamepad-Asset-Pack) 与 [frolovlife / gamepadviewer-skins](https://github.com/frolovlife/gamepadviewer-skins)：提供手柄图素材，来源及许可见[素材说明](frontend/assets/controllers/SOURCES.txt)。
