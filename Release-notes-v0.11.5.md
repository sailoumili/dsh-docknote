[中文](#cn-v0.11.5) | [English](#en-v0.11.5)

<h3 id="cn-v0.11.5">中文</h3>

**🐛 修复**

- 修复在 DSH 0.4.0-alpha.1 下，桌面端已注册工作区的笔记目录被判为超出允许范围、导致笔记无法列出、读取和保存的问题。
- 同时兼容新旧两种工作区结构：旧版工作区自带的路径，以及新版工作区通过环境标识解析出的主目录。工作区登记信息中个别条目或字段异常时，仅跳过该项，不影响其他已注册的工作区。

**🔧 兼容性**

- 支持 DSH 0.3.0-rc.1 及以上版本，桌面端与网页端均可使用。
- 越界防护保持不变，笔记仍只能访问工作区或 DSH 配置目录之内的内容。

<h3 id="en-v0.11.5">English</h3>

**🐛 Fixes**

- Fixed an issue in DSH 0.4.0-alpha.1 where a registered workspace's notes folder on desktop was judged outside the allowed range, so notes could not be listed, read, or saved.
- Both workspace structures are now supported: the path stored by older workspaces and the main directory resolved from the environment id of newer workspaces. If an individual entry or field in the workspace registry is malformed, only that item is skipped and other registered workspaces are unaffected.

**🔧 Compatibility**

- Supports DSH 0.3.0-rc.1 and later on desktop and web.
- The boundary guard is unchanged: notes remain restricted to the workspace or the DSH configuration directory.
