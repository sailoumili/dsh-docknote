[中文](#cn-v0.11.2) | [English](#en-v0.11.2)

<h3 id="cn-v0.11.2">中文</h3>

**📝 这是什么**

随手记（DockNote）0.11.2：DSH 的随手记插件。可记录文字、待办与图片，停靠在侧栏或作为浮动小窗使用，笔记保存为工作区内的普通 Markdown 文件。本版包名为 `dsh-docknote`，与旧本地版 `dsh-quicknote` 不得同时启用。

**🧩 能做什么**

- **文字与待办混排**：同一篇笔记可包含普通文字行与带复选框的待办行，点击复选框即可勾选或取消。
- **每日一篇或跟随会话**：每日随手记以日期命名，可用箭头或日历选择日期；会话随手记跟随当前对话，一篇对一篇。
- **段落手柄**：段落左侧提供六点手柄，单击可在文字与待办之间切换，拖动可调整段落顺序，图片随段落移动。
- **查找与筛选**：在当前笔记内按字面查找，也可切换为只读并隐藏已完成待办，保存时仍保留全文。
- **图片**：在正文粘贴图片即保存为本地文件，四角可拖动调整显示大小，单击可预览并缩放。
- **自动保存与恢复**：自动保存，支持撤销、重做与中文输入法；当前笔记被其他编辑器修改时，可选择重新载入、覆盖或另存为新文件。
- **四个位置**：左下、右下、右栏整栏与小窗之间可拖动切换，也可通过菜单选择；右下档可拖动分隔线调整高度。

**🗂 数据与安装**

- 每日小记默认位于 `<工作区>/notes/`，无法识别工作区时回退到 `~/.dsh/quicknote/`；会话小记位于其下的 `sessions/`，回收站位于 `.trash/`，图片位于各自目录的 `images/` 子目录。与旧本地版路径一致，升级不迁移、不改写既有笔记。
- 设置保存在 `~/.dsh/quicknote.json`，仅含配置，不含笔记正文。
- 当前版本尚未发布到 npm，也尚无公开仓库；npm 上现有的 `dsh-quicknote` 包是其他项目。安装与更新命令仅在发布后可用。不得与旧本地版同时启用。

**🔒 目标范围与限制**

- 目标版本：DSH 0.3.0-rc.2（网页版、桌面版）。尚未在两端实装验证。
- 右下档是贴合官方右栏的浮层，官方界面改版后定位可能需要调整。
- 浮动小窗的位置在变为浮动时确定，之后调整窗口大小不会自动移动小窗；窗口很窄时小窗可用宽度会缩小。

<h3 id="en-v0.11.2">English</h3>

**📝 What this is**

DockNote 0.11.2: a quick-note plugin for DSH for writing text, to-dos and images, docked in the sidebars or used as a floating window, with notes stored as plain Markdown files in the workspace. This release uses the package name `dsh-docknote` and must not be enabled together with the old local version `dsh-quicknote`.

**🧩 What it does**

- **Text and to-dos in one note**: a note can hold plain text lines and to-do lines with checkboxes; clicking a checkbox checks or unchecks it.
- **One note per day, or per session**: daily notes are named by date and the date is chosen with arrows or the calendar; session notes follow the current conversation, one per conversation.
- **Paragraph handle**: a six-dot handle to the left of a paragraph toggles it as a to-do on click and reorders paragraphs by drag, with images moving along.
- **Find and filter**: search the current note literally, or switch it to read-only with completed to-dos hidden while saving keeps the full text.
- **Images**: paste an image into the body to save it as a local file, drag any corner to resize it, and click to preview and zoom.
- **Autosave and recovery**: autosave, undo, redo and Chinese input method support; if another editor changes the current note, choose to reload it, overwrite it, or save as a new file.
- **Four positions**: drag between the lower left, lower right, full right sidebar and floating window, or choose a position from the menu; in the lower-right position, drag the divider to adjust height.

**🗂 Data and installation**

- Daily notes default to `<workspace>/notes/`, falling back to `~/.dsh/quicknote/` when no workspace is recognised; session notes live under `sessions/` within that directory, trash under `.trash/`, and images in the `images/` subdirectory of each directory. These are the same paths as the old local version; upgrading does not migrate or rewrite existing notes.
- Settings live in `~/.dsh/quicknote.json` and contain configuration only, never note content.
- This version is not yet published to npm and has no public repository; the existing `dsh-quicknote` package on npm is a different project. Install and update commands work only after a release. Do not enable it together with the old local version.

**🔒 Target scope and limitations**

- Target version: DSH 0.3.0-rc.2 (web and desktop). Not yet installed and verified on either edition.
- The lower-right position is an overlay attached to the official right sidebar, so positioning may need adjustment after an official redesign.
- The floating window's position is fixed when it becomes floating, and later window resizes do not move it automatically; at very narrow window widths its available width shrinks.
