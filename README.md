# Dot 的小房间 · Dot Cozy Room

一间可以在浏览器里打转、拉窗帘、陪着 Dot 发呆的小屋。家具、布料和角色均由代码绘制，仓库里没有用于参照的实拍照片或视频。

A small interactive Three.js room with a procedural plush companion. The application and its renderer are hosted together: no build step, account, or external asset CDN is required.

**[打开在线房间](https://dot-cozy-room.vercel.app/)** · 此源码快照：v3（线上版本可能继续更新）

## 本地打开
需要 Python 3，以及支持 WebGL 2 的现代浏览器。解压下载的源码，进入含有 `index.html` 的目录，运行：

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Windows 安装了 Python Launcher 时也可以用 `py -m http.server 8000 --bind 127.0.0.1`。在浏览器打开 <http://127.0.0.1:8000/>。不要直接双击 HTML；浏览器通常不允许网页模块通过 `file://` 加载。按 Ctrl+C 停止服务器。

## 可以玩什么
- 用鼠标或触屏环绕观察、缩放；选取预设视角，或保存当前视角的截图。
- 拨动台灯和窗帘，体验工作、思考、等待、休息、睡觉和完成六种状态；可以开启自动模拟。
- 光照可跟随设备时间，画质可调。燕麦色短脚 Dot 是此版本的角色。
- 天气未连接，也没有接入真实任务服务。「工作」等状态只在房间里手动切换或模拟，并非读取你的真实活动。
- 房间状态、时长和近期事件保存在当前浏览器的 localStorage；仓库备份的是程序，不包含个人浏览器存档。

## 文件导览
| 文件 | 用途 |
| -- | -- |
| `index.html`, `style.css` | 页面结构、控制面板与移动端布局 |
| `room.js` | 场景、家具、角色、动画、交互与本地状态 |
| `visuals.js` | 程序化材质、光照环境、接触阴影 |
| `vendor/` | 随项目提供的 Three.js r180 与所用扩展及原始许可 |
| `SHA256SUMS` | 以上十个运行文件的完整性校验（含第三方许可） |

这是可以直接运行和修改的静态源码，无需 npm install。部署到静态托管时选择根目录，不需要构建命令。

## 修改与核对
调整后请至少测试桌面旋转、手机触控、六种角色状态和刷新后的本地设置；不要提交真实住址、生活照片、账号、密钥或个人存档。备份复原时可在源码根目录运行 `sha256sum -c SHA256SUMS` 核对运行文件。

## 许可
本项目原创代码使用 [MIT 许可](LICENSE)。`vendor/` 中的 Three.js 和扩展保留 [three.js authors 的原始 MIT 声明](vendor/LICENSE)。
