# DevilConnection 存档管理器（Web）

一个在本地浏览器中查看和编辑《恶魔连结》存档的工具。无需安装 Node.js 依赖或构建前端。

> 修改存档有风险。操作前请备份原始存档，并在确认导出的 ZIP 内容正确后再覆盖游戏存档。

## 使用

1. 在游戏的 `_storage` 目录中备份存档文件。
2. 将需要处理的 `.sav` 文件直接压缩到 ZIP 根目录，不要把整个文件夹作为 ZIP 的顶层目录，也不要在 ZIP 中放入文件夹。
3. 在网页的上传区域选择或拖入 ZIP。至少需要包含以下文件：
   - `DevilConnection_sf.sav`
   - `DevilConnection_tyrano_data.sav`
   - `DevilConnection_photo_ids.sav`
4. 在主页查看收藏进度与照片；通过顶部导航查看或编辑全局变量、浏览存档槽及查看文档。
5. 修改完成后选择“导出”，下载生成的 ZIP。确认内容无误后，再将其中的存档文件放回游戏的 `_storage` 目录。

更多备份、修改和写回说明见[使用指南](./documents/usage.md)。

## 功能

- 查看主页的收藏进度和照片。
- 查看、编辑全局系统变量。
- 浏览 Tyrano 存档槽，并编辑所选存档的变量。
- 查看变量说明、风险等级及项目内的使用文档。
- 将当前载入的存档重新打包为 ZIP 下载。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `index.html`、`main.js` | 页面模板及 Vue 应用逻辑 |
| `styles-*.css` | 页面、编辑器和动画样式 |
| `data/` | 变量元数据、收藏项目和文档索引 |
| `documents/` | 应用内展示的说明文档 |
| `vue-3.5.47.js`、`jszip-3.10.1.js`、`markdown-it-14.3.4.js`、`jquery-4.1.0.js` | 本地打包的前端依赖 |
| `mocksav/` | 示例存档数据 |
| `start.bat` | 在端口 5071 启动 Python 静态文件服务器 |

## 许可 
本项目代码基于 MIT，第三方依赖声明见 [NOTICE.md](./NOTICE.md)
