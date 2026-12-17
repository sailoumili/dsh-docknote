'use strict';
/**
 * dsh-docknote —— 页面侧业务件（热加载：改完存盘、刷新页面即生效）。
 *
 * 本文件由 lib/client.js 用 new Function("ENV", ...) 求值。
 * 末尾必须 return { version, Body, css, teardown }。
 *
 * 一篇小记 = 一个 Markdown 文件，一个块 = 一行：
 *   普通文字   ->  原样一行（行内可以夹图片）
 *   待办       ->  - [ ] 内容 / - [x] 内容
 *   图片       ->  <img src="images/xxx.png" width="320">
 *
 * 图片在编辑区里是行内的原子对象：光标能停在它前面或后面，退格一次就整块删掉。
 */
const VERSION = '0.11.4';

/* ------------------------------------------------------------------ */
/* 国际化                                                              */
/* 界面语言：优先取 <html lang>，其次 navigator.language，默认中文。    */
/* 只认 en / en-* 为英文；其余（含未识别的语言）一律回落到中文。        */
/* ------------------------------------------------------------------ */
const I18N = {
  zh: {
    "week.0": "周日",
    "week.1": "周一",
    "week.2": "周二",
    "week.3": "周三",
    "week.4": "周四",
    "week.5": "周五",
    "week.6": "周六",
    "pos.left": "左下",
    "pos.right-bottom": "右下",
    "pos.right-full": "右栏整栏",
    "pos.float": "小窗",
    "react.unavailable": "ENV.react 不可用",
    "react.failed": "无法取得 React（{tried}）",
    "react.listSep": "；",
    "box.title": "单击勾选或取消，拖动排序",
    "confirm.title": "确认",
    "confirm.cancel": "取消",
    "confirm.ok": "确定",
    "diag.squeeze-reserve": "右栏外框预留底部空间",
    "diag.right.noSr": "无法取得 sidebarRight 服务",
    "diag.right.noIsExpanded": "sidebarRight 上没有 isExpanded",
    "diag.right.isExpandedThrew": "isExpanded 抛出异常：{detail}",
    "diag.right.noToggle": "sidebarRight 上没有 toggleExpanded",
    "diag.right.toggleThrew": "toggleExpanded 抛出异常：{detail}",
    "diag.right.wasCollapsed": "原为收起状态，已调用展开",
    "diag.right.outerThrew": "外层抛出异常：{detail}",
    "diag.tabReg.noTabs": "无法取得 sidebarRightTabs 服务",
    "diag.tabReg.noSlots": "无法取得 slots 服务",
    "diag.tabReg.ok": "注册成功",
    "diag.tabReg.failed": "注册失败：{detail}",
    "diag.close.save": "官方卡片即将关闭，先保存内容",
    "diag.close.noHandler": "sidebarRight 上没有 registerCloseHandler",
    "diag.close.regFailed": "注册关闭回调失败：{detail}",
    "diag.tabOpen.noApi": "无法取得 sidebarRight.openTab",
    "diag.tabOpen.ok": "已打开",
    "diag.tabOpen.failed": "打开失败：{detail}",
    "diag.tabClose.ok": "已关闭 {id}",
    "diag.tabClose.failed": "关闭失败：{detail}",
    "diag.float.noApi": "无法取得 sidebarRight.float",
    "diag.float.noCard": "官方卡片尚未打开",
    "diag.float.floated": "已提起 {x},{y} {w}x{h}",
    "diag.float.failed": "提起小窗失败：{detail}",
    "diag.dock.noPane": "找不到浮动面板的 paneId",
    "diag.dock.docked": "已停靠 {id}",
    "diag.dock.failed": "停靠失败：{detail}",
    "diag.reconcile": "pos={pos} 官方卡片={tab}",
    "diag.reconcile.noTab": "未打开",
    "diag.tabOpen.gaveUp": "尝试 {count} 次仍未打开，先回落显示（设置不变）",
    "diag.float.gaveUp": "尝试 {count} 次仍未提起小窗，先回落显示（设置不变）",
    "diag.pos.official": "官方显示",
    "diag.narrow.noApi": "无法取得 ctx.layout.toggleSidebar，本次仅提示、不执行动作",
    "diag.narrow.threw": "toggleSidebar 抛出异常：{detail}",
    "diag.drag.staleForced": "上一次拖动未正常结束，已强制清理",
    "diag.drag.drop": "落点={zone} 鼠标={x},{y}",
    "diag.drag.blur": "窗口失去焦点，拖动状态已清理",
    "diag.drag.staleNewDown": "新的按下：上一次拖动未正常结束，已清理",
    "diag.saveSkip.noRows": "编辑宿主尚未就位（没有行），本次不保存",
    "diag.saveSkip.seqMismatch": "DOM 与当前文档不一致（渲染序号 {rendered} ≠ 载入序号 {loaded}），本次不保存",
    "tab.title": "随手记",
    "cal.pendingSuffix": "，有未完成待办",
    "cal.markedSuffix": "，有笔记",
    "cal.prevYear": "上一年",
    "cal.prevMonth": "上一月",
    "cal.nextMonth": "下一月",
    "cal.nextYear": "下一年",
    "cal.monthTitle": "{year} 年 {month} 月",
    "cal.weekdays": "日,一,二,三,四,五,六",
    "cal.legendTitle": "只标注本次已读取且未发生外部修改的待办",
    "cal.legend": "• 有笔记　━ 未完成",
    "cal.today": "回到今天",
    "yesterday.title": "查看 {date} 的笔记",
    "yesterday.label": "昨天有未完成待办，查看 ›",
    "viewer.manual": "请右键复制图片",
    "viewer.copying": "复制中…",
    "viewer.copied": "已复制图片",
    "viewer.dialogAria": "随手记图片预览",
    "viewer.alt": "随手记图片",
    "viewer.zoomOut": "缩小",
    "viewer.fit": "适应窗口",
    "viewer.zoomIn": "放大",
    "viewer.copy": "复制图片",
    "viewer.copyFull": "复制原尺寸图片",
    "viewer.close": "关闭",
    "viewer.closeTitle": "关闭预览 (Esc)",
    "settings.title": "设置",
    "settings.fontSize": "字号",
    "settings.delete": "删除",
    "settings.trash": "回收站",
    "settings.purge": "直接删除",
    "settings.shortcut": "快捷键",
    "settings.shortcutTip": "点击此处后按下组合键。光标位于某一行时按下该快捷键，可在待办与普通文字之间切换。",
    "settings.shortcutPlaceholder": "点击此处后按组合键",
    "settings.resetShortcut": "恢复默认快捷键",
    "settings.dayRoot": "每日小记目录",
    "settings.sessionRoot": "会话小记目录",
    "settings.trashRoot": "回收站目录",
    "settings.saving": "保存中",
    "settings.save": "保存",
    "settings.close": "关闭",
    "settings.openFolder": "打开文件夹",
    "settings.openFolderTitle": "打开文件夹（{label}）",
    "settings.openFailedNet": "打开失败：无法连接宿主",
    "settings.notCreatedTitle": "文件夹尚未创建",
    "settings.notCreatedMsg": "{label}尚未创建。现在创建并打开吗？",
    "settings.thisFolder": "该目录",
    "settings.createOpen": "创建并打开",
    "settings.cancelCreate": "暂不创建",
    "settings.mkdirNet": "创建目录失败：无法连接宿主",
    "settings.mkdirFailed": "创建目录失败：{error}",
    "settings.openFailed": "打开失败：{error}",
    "settings.saveFailed": "保存失败：{error}",
    "find.placeholderFiltered": "查找可见行",
    "find.placeholder": "查找本篇",
    "find.label": "查找本篇",
    "find.notFound": "未找到",
    "find.prev": "上一个 (Shift+Enter)",
    "find.next": "下一个 (Enter)",
    "find.close": "关闭查找 (Esc)",
    "menu.showAll": "显示全部并编辑",
    "menu.hideDone": "隐藏已完成（只读）",
    "menu.pos.left": "放到左下",
    "menu.pos.right-bottom": "放到右下",
    "menu.pos.right-full": "放到右栏整栏",
    "menu.pos.float": "放到小窗",
    "menu.settings": "设置",
    "menu.delete": "删除本篇…",
    "errorBoundary": "随手记出错：{detail}",
    "row.uncheck": "取消勾选",
    "row.check": "勾选",
    "status.unsavedStaySession": "内容尚未保存，暂不切换会话",
    "status.loadFailed": "无法读取本篇：{error}",
    "status.noHost": "无法连接宿主",
    "status.conflictPaused": "本篇已在别处被修改：请先选择处理方式（自动保存已暂停）",
    "status.saveFailed": "无法保存：{error}",
    "status.saveFailedNet": "无法保存：无法连接宿主",
    "status.undo": "已撤销",
    "status.redo": "已重做",
    "status.readOnly": "当前没有会话，请先切换到「每日随手记」",
    "status.todoRangeOff": "已将 {count} 行取消待办",
    "status.todoRangeOn": "已将 {count} 行转为待办",
    "status.toggleDoneRange": "已切换所选 {count} 行中的待办勾选状态",
    "status.noTodoInRange": "所选的 {count} 行中没有待办",
    "status.deletedSel": "已删除所选内容（跨 {count} 行）",
    "status.deletedSelSimple": "已删除所选内容",
    "status.copiedSel": "已复制选区 Markdown",
    "status.copiedSelWithRows": "已复制选区 Markdown（{count} 行）",
    "status.copyFailed": "复制失败：请用鼠标选中后复制",
    "status.deletedLines": "已删除 {count} 行",
    "status.selectedAll": "已全选整篇（{count} 行）；再按一次 Ctrl+A 可复制整篇 Markdown",
    "status.copiedAll": "已复制整篇 Markdown",
    "status.deselected": "已取消选择",
    "status.selected": "已选 {rows} 行中的 {chars} 个字符",
    "status.imageTooLarge": "有图片过大，未能粘贴",
    "status.imageSaveFailed": "图片无法保存：{error}",
    "status.externalImage": "外链图片未保存",
    "status.pasteTooLarge": "粘贴的内容过大（超过 200 行或 16 MB），本次未粘贴",
    "status.pasteImageWithSel": "请在没有选中内容的位置粘贴图片",
    "status.unsavedStay": "内容尚未保存，暂不切换。请重试一次，或检查宿主是否正常。",
    "status.unsavedStayPos": "内容尚未保存，暂不切换位置",
    "status.reloaded": "已重新载入磁盘上的本篇",
    "status.overwritten": "已以当前版本覆盖",
    "status.overwriteFailed": "覆盖失败，请重试",
    "status.savedAs": "已另存为 {name}",
    "status.saveAsFailed": "另存失败，请重试",
    "status.saveAsExists": "另存失败：目标文件已存在",
    "status.saveAsError": "另存失败：{error}",
    "status.saveAsNet": "另存失败：无法连接宿主",
    "status.selectedRow": "已选中整行",
    "status.deletedPurge": "已永久删除，无法恢复",
    "status.deletedTrash": "已移入回收站，可在回收站目录中手动取回",
    "status.deleteFailed": "无法删除：{error}",
    "status.deleteFailedNet": "无法删除：无法连接宿主",
    "status.deleteSwitched": "文档已切换，本次删除未影响当前笔记",
    "status.copiedLines": "已复制 {count} 行 Markdown",
    "delete.title": "删除本篇",
    "delete.msgPurge": "将直接删除本篇，不保留任何副本，也无法从回收站恢复。此操作无法撤销。",
    "delete.msgTrash": "本篇将移入回收站目录，之后可在该目录中手动取回。",
    "delete.confirmPurge": "直接删除",
    "delete.confirmTrash": "移入回收站",
    "save.copySuffix": "副本",
    "session.current": "当前会话",
    "session.none": "未选择会话",
    "bar.settingsAndPos": "设置与位置",
    "bar.toSession": "切换到会话随手记",
    "bar.toDay": "切换到每日随手记",
    "bar.todoTip": "将光标所在行设为待办，再点一次取消（快捷键 {shortcut}）",
    "bar.shortcutUnset": "未设置",
    "bar.findTitle": "查找本篇 (Ctrl+F)",
    "bar.findAria": "查找本篇",
    "bar.prevDay": "前一天",
    "bar.nextDay": "后一天",
    "bar.pickDate": "选日期",
    "bar.dayTitle": "{day} · 点击回到今天",
    "bar.dragTip": "拖动顶栏：左下、右栏整栏、右下；拖到中间变为小窗",
    "doc.placeholder": "记录内容…",
    "doc.reload": "重新读取本篇",
    "doc.loading": "读取中",
    "doc.readOnlyBanner": "当前没有会话。请先切换到「每日随手记」再编辑；此处目前只读，无法输入。",
    "doc.selBar": "已选 {rows} 行中的 {chars} 个字符：Delete 删除 · {shortcut} 转为待办 · 点击勾选框一起勾选 · Ctrl+C 复制 · Esc 取消",
    "conflict.title": "本篇已在别处被修改",
    "conflict.message": "磁盘上的版本为 {disk}，当前要写入的版本为 {mine}。自动保存已暂停，请选择处理方式：",
    "conflict.unknownSize": "未知大小",
    "conflict.bytes": "{count} 字节",
    "conflict.newName": "新文件名",
    "conflict.reload": "重新载入",
    "conflict.saveAs": "另存为新文件",
    "conflict.keep": "保留当前版本并覆盖",
    "conflict.targetExistsTitle": "另存为：目标文件已存在",
    "conflict.targetExists": "目标文件 {name} 已存在。请更换名称，或确认覆盖该文件。",
    "conflict.overwriteTarget": "确认覆盖该文件",
    "conflict.blankNameHint": "名称留空时使用默认副本名：{name}",
    "conflict.back": "返回",
    "grip.title": "向上拖动可增加高度，向下拖动可减小高度",
    "grip.divider": "拖动调整高度",
    "filter.hidden": "已隐藏完成项 · 显示全部并编辑",
    "strip.title": "拖动切换停靠位置",
    "hint.openingRight": "正在打开官方右栏…",
    "hint.rightCollapsed": "官方右栏已收起，随手记随之收起（位置设置未变）",
    "hint.tabClosed": "官方标签页已关闭，随手记随之收起（位置设置未变）",
    "hint.openingFloat": "正在打开官方小窗…",
    "hint.floatClosed": "官方小窗已关闭，已回到左下并保存该位置",
    "narrow.title": "随手记（左栏过窄，点击可展开左栏）",
    "narrow.find": "找回随手记到左下角",
    "err.unknown": "未知错误",
    "err.unknownWithCode": "未知错误（{code}）",
    "err.fieldError": "{field}：{error}",
    "err.field.dayRoot": "每日小记目录",
    "err.field.sessionRoot": "会话小记目录",
    "err.field.trashRoot": "回收站目录",
    "err.reason.note-only": "只能对笔记目录顶层的 Markdown 文件执行此操作。",
    "err.reason.trash-note": "回收站中的笔记不能通过此接口操作。",
    "err.bad-which": "目录标识无效。",
    "err.out-of-scope": "该目录不在允许的范围内（仅限工作区或 .dsh 目录之下）。",
    "err.not-a-dir": "该路径已存在，但不是文件夹。",
    "err.mkdir-failed": "无法创建文件夹，可能没有写入权限。",
    "err.unsupported-platform": "当前系统不支持打开文件夹（仅支持 Windows）。",
    "err.no-child-process": "当前环境无法启动资源管理器。",
    "err.open-failed": "无法打开资源管理器。",
    "err.encode-failed": "无法编码要打开的路径。",
    "err.root-out-of-scope": "该目录不在允许的范围内（仅限工作区或 .dsh 目录之下）。",
    "err.bad-delete-mode": "删除方式设置无效。",
    "err.font-size-out-of-range": "字号必须在 10 到 32 之间。",
    "err.bad-shortcut": "快捷键设置无效。",
    "err.config-write-failed": "无法写入配置文件。",
    "err.empty-path": "路径不能为空。",
    "err.bad-path": "路径无效。",
    "err.not-absolute": "必须填写绝对路径。",
    "err.bad-rel": "文件路径无效。",
    "err.out-of-root": "路径超出了笔记目录范围。",
    "err.not-a-file": "目标不是文件。",
    "err.not-found": "文件不存在。",
    "err.stat-failed": "无法读取文件信息。",
    "err.too-large": "内容过大，已超出上限。",
    "err.read-failed": "无法读取文件。",
    "err.text-must-be-string": "正文必须是文本。",
    "err.write-failed": "无法写入文件。",
    "err.changed": "文件已在别处被修改。",
    "err.list-failed": "无法列出目录内容。",
    "err.bad-data-url": "图片数据格式无效。",
    "err.unsupported-image-type": "不支持这种图片格式。",
    "err.bad-base64": "图片数据无法解码。",
    "err.empty-image": "图片内容为空。",
    "err.image-too-large": "图片过大，已超出上限。",
    "err.not-a-note": "只能操作笔记目录顶层的 Markdown 文件。",
    "err.trash-unwritable": "回收站目录不可写，无法删除。",
    "err.purge-failed": "无法永久删除该文件。",
    "err.trash-failed": "无法将文件移入回收站。",
    "err.forbidden": "请求来源不被允许。",
    "err.bad-url": "请求地址无效。",
    "err.client-code-missing": "找不到客户端代码。",
    "err.host-business-not-loaded": "宿主业务尚未加载。",
    "err.unknown-endpoint": "未知的接口。",
    "err.json-body-required": "请求体必须是 JSON。",
    "err.body-too-large-or-bad-json": "请求体过大或不是有效的 JSON。",
    "err.internal-error": "宿主内部出错。",
    "err.detail.write-failed": "无法写入文件（{detail}）。",
    "err.detail.purge-failed": "无法永久删除该文件（{detail}）。",
    "err.detail.trash-failed": "无法将文件移入回收站（{detail}）。",
  },
  en: {
    "week.0": "Sun",
    "week.1": "Mon",
    "week.2": "Tue",
    "week.3": "Wed",
    "week.4": "Thu",
    "week.5": "Fri",
    "week.6": "Sat",
    "pos.left": "Bottom left",
    "pos.right-bottom": "Bottom right",
    "pos.right-full": "Full right sidebar",
    "pos.float": "Floating window",
    "react.unavailable": "ENV.react is not usable",
    "react.failed": "Unable to obtain React ({tried})",
    "react.listSep": "; ",
    "box.title": "Click to check or uncheck; drag to reorder",
    "confirm.title": "Confirm",
    "confirm.cancel": "Cancel",
    "confirm.ok": "OK",
    "diag.squeeze-reserve": "Reserving bottom space in the right pane frame",
    "diag.right.noSr": "sidebarRight service unavailable",
    "diag.right.noIsExpanded": "sidebarRight has no isExpanded",
    "diag.right.isExpandedThrew": "isExpanded threw: {detail}",
    "diag.right.noToggle": "sidebarRight has no toggleExpanded",
    "diag.right.toggleThrew": "toggleExpanded threw: {detail}",
    "diag.right.wasCollapsed": "Was collapsed; expand requested",
    "diag.right.outerThrew": "Outer call threw: {detail}",
    "diag.tabReg.noTabs": "sidebarRightTabs service unavailable",
    "diag.tabReg.noSlots": "slots service unavailable",
    "diag.tabReg.ok": "Registered",
    "diag.tabReg.failed": "Registration failed: {detail}",
    "diag.close.save": "Official card is closing; saving first",
    "diag.close.noHandler": "sidebarRight has no registerCloseHandler",
    "diag.close.regFailed": "Registering close handler failed: {detail}",
    "diag.tabOpen.noApi": "sidebarRight.openTab unavailable",
    "diag.tabOpen.ok": "Opened",
    "diag.tabOpen.failed": "Open failed: {detail}",
    "diag.tabClose.ok": "Closed {id}",
    "diag.tabClose.failed": "Close failed: {detail}",
    "diag.float.noApi": "sidebarRight.float unavailable",
    "diag.float.noCard": "Official card is not open yet",
    "diag.float.floated": "Floated at {x},{y} {w}x{h}",
    "diag.float.failed": "Floating failed: {detail}",
    "diag.dock.noPane": "Cannot find the floating paneId",
    "diag.dock.docked": "Docked {id}",
    "diag.dock.failed": "Dock failed: {detail}",
    "diag.reconcile": "pos={pos} official tab={tab}",
    "diag.reconcile.noTab": "not open",
    "diag.tabOpen.gaveUp": "Still not open after {count} attempts; falling back (setting unchanged)",
    "diag.float.gaveUp": "Could not float after {count} attempts; falling back (setting unchanged)",
    "diag.pos.official": "official display",
    "diag.narrow.noApi": "ctx.layout.toggleSidebar unavailable; no action taken",
    "diag.narrow.threw": "toggleSidebar threw: {detail}",
    "diag.drag.staleForced": "Previous drag did not finish; cleared forcibly",
    "diag.drag.drop": "zone={zone} pointer={x},{y}",
    "diag.drag.blur": "Window lost focus; drag state cleared",
    "diag.drag.staleNewDown": "New press: previous drag did not finish and was cleared",
    "diag.saveSkip.noRows": "Editor host not ready (no lines); not saving this time",
    "diag.saveSkip.seqMismatch": "DOM does not match the current document (render seq {rendered} ≠ load seq {loaded}); not saving this time",
    "tab.title": "DockNote",
    "cal.pendingSuffix": ", has unfinished to-dos",
    "cal.markedSuffix": ", has a note",
    "cal.prevYear": "Previous year",
    "cal.prevMonth": "Previous month",
    "cal.nextMonth": "Next month",
    "cal.nextYear": "Next year",
    "cal.monthTitle": "{year}-{month}",
    "cal.weekdays": "S,M,T,W,T,F,S",
    "cal.legendTitle": "Only marks to-dos read in this session and not modified externally",
    "cal.legend": "• Has notes　━ Unfinished",
    "cal.today": "Back to today",
    "yesterday.title": "View the note for {date}",
    "yesterday.label": "Unfinished to-dos from yesterday, view ›",
    "viewer.manual": "Right-click the image to copy",
    "viewer.copying": "Copying…",
    "viewer.copied": "Image copied",
    "viewer.dialogAria": "DockNote image preview",
    "viewer.alt": "DockNote image",
    "viewer.zoomOut": "Zoom out",
    "viewer.fit": "Fit to window",
    "viewer.zoomIn": "Zoom in",
    "viewer.copy": "Copy image",
    "viewer.copyFull": "Copy image at original size",
    "viewer.close": "Close",
    "viewer.closeTitle": "Close preview (Esc)",
    "settings.title": "Settings",
    "settings.fontSize": "Font size",
    "settings.delete": "Deletion",
    "settings.trash": "Move to trash",
    "settings.purge": "Delete permanently",
    "settings.shortcut": "Shortcut",
    "settings.shortcutTip": "Click here and press a key combination. With the caret on a line, it switches between a to-do and plain text.",
    "settings.shortcutPlaceholder": "Click here, then press a shortcut",
    "settings.resetShortcut": "Restore default shortcut",
    "settings.dayRoot": "Daily notes folder",
    "settings.sessionRoot": "Session notes folder",
    "settings.trashRoot": "Trash folder",
    "settings.saving": "Saving",
    "settings.save": "Save",
    "settings.close": "Close",
    "settings.openFolder": "Open folder",
    "settings.openFolderTitle": "Open folder ({label})",
    "settings.openFailedNet": "Open failed: cannot reach the host",
    "settings.notCreatedTitle": "Folder not created yet",
    "settings.notCreatedMsg": "{label} does not exist yet. Create it and open it now?",
    "settings.thisFolder": "This folder",
    "settings.createOpen": "Create and open",
    "settings.cancelCreate": "Not now",
    "settings.mkdirNet": "Could not create the folder: cannot reach the host",
    "settings.mkdirFailed": "Could not create the folder: {error}",
    "settings.openFailed": "Could not open the folder: {error}",
    "settings.saveFailed": "Save failed: {error}",
    "find.placeholderFiltered": "Find in visible lines",
    "find.placeholder": "Find in this note",
    "find.label": "Find in this note",
    "find.notFound": "No matches",
    "find.prev": "Previous (Shift+Enter)",
    "find.next": "Next (Enter)",
    "find.close": "Close find (Esc)",
    "menu.showAll": "Show all and edit",
    "menu.hideDone": "Hide completed (read-only)",
    "menu.pos.left": "Move to bottom left",
    "menu.pos.right-bottom": "Move to bottom right",
    "menu.pos.right-full": "Fill right sidebar",
    "menu.pos.float": "Open as floating window",
    "menu.settings": "Settings",
    "menu.delete": "Delete this note…",
    "errorBoundary": "DockNote error: {detail}",
    "row.uncheck": "Uncheck",
    "row.check": "Check",
    "status.unsavedStaySession": "Content is not saved yet; staying in this session",
    "status.loadFailed": "Could not read this note: {error}",
    "status.noHost": "Cannot reach the host",
    "status.conflictPaused": "This note was changed elsewhere: choose how to proceed (autosave paused)",
    "status.saveFailed": "Could not save: {error}",
    "status.saveFailedNet": "Could not save: cannot reach the host",
    "status.undo": "Undone",
    "status.redo": "Redone",
    "status.readOnly": "No active session; switch to “Daily notes” first",
    "status.todoRangeOff": "Cleared to-do status on {count} lines",
    "status.todoRangeOn": "Converted {count} lines to to-dos",
    "status.toggleDoneRange": "Toggled to-do checkboxes in the {count} selected lines",
    "status.noTodoInRange": "No to-dos in the {count} selected lines",
    "status.deletedSel": "Deleted the selection (across {count} lines)",
    "status.deletedSelSimple": "Deleted the selection",
    "status.copiedSel": "Copied the selection as Markdown",
    "status.copiedSelWithRows": "Copied the selection as Markdown ({count} lines)",
    "status.copyFailed": "Copy failed: select the content manually and try again",
    "status.deletedLines": "Deleted {count} lines",
    "status.selectedAll": "Selected the whole note ({count} lines); press Ctrl+A again to copy it as Markdown",
    "status.copiedAll": "Copied the whole note as Markdown",
    "status.deselected": "Selection cleared",
    "status.selected": "Selected {chars} characters across {rows} lines",
    "status.imageTooLarge": "An image was too large and was not pasted",
    "status.imageSaveFailed": "Could not save the image: {error}",
    "status.externalImage": "Linked images were not saved",
    "status.pasteTooLarge": "Pasted content is too large (over 200 lines or 16 MB) and was not pasted",
    "status.pasteImageWithSel": "Paste images where no content is selected",
    "status.unsavedStay": "Content is not saved yet; staying here. Try again, or check whether the host is running normally.",
    "status.unsavedStayPos": "Content is not saved yet; position unchanged",
    "status.reloaded": "Reloaded this note from disk",
    "status.overwritten": "Overwrote with the current version",
    "status.overwriteFailed": "Overwrite failed; please try again",
    "status.savedAs": "Saved as {name}",
    "status.saveAsFailed": "Save As failed; please try again",
    "status.saveAsExists": "Save As failed: the target file already exists",
    "status.saveAsError": "Save As failed: {error}",
    "status.saveAsNet": "Save As failed: cannot reach the host",
    "status.selectedRow": "Selected the whole line",
    "status.deletedPurge": "Permanently deleted; this cannot be undone",
    "status.deletedTrash": "Moved to trash; retrieve it manually from the trash folder",
    "status.deleteFailed": "Could not delete: {error}",
    "status.deleteFailedNet": "Could not delete: cannot reach the host",
    "status.deleteSwitched": "The note changed, so this delete did not touch the current note",
    "status.copiedLines": "Copied {count} lines as Markdown",
    "delete.title": "Delete this note",
    "delete.msgPurge": "This note will be permanently deleted with no copy kept and cannot be restored from the trash. This action cannot be undone.",
    "delete.msgTrash": "This note will be moved to the trash folder; you can retrieve it manually from there later.",
    "delete.confirmPurge": "Delete permanently",
    "delete.confirmTrash": "Move to trash",
    "save.copySuffix": "copy",
    "session.current": "Current session",
    "session.none": "No session selected",
    "bar.settingsAndPos": "Settings and position",
    "bar.toSession": "Switch to session notes",
    "bar.toDay": "Switch to daily notes",
    "bar.todoTip": "Turn the line at the caret into a to-do; click again to undo (shortcut: {shortcut})",
    "bar.shortcutUnset": "not set",
    "bar.findTitle": "Find in this note (Ctrl+F)",
    "bar.findAria": "Find in this note",
    "bar.prevDay": "Previous day",
    "bar.nextDay": "Next day",
    "bar.pickDate": "Pick a date",
    "bar.dayTitle": "{day} · Click to return to today",
    "bar.dragTip": "Drag the top bar: bottom left, full right sidebar, bottom right; drag to the middle for a floating window",
    "doc.placeholder": "Write something…",
    "doc.reload": "Reload this note",
    "doc.loading": "Loading",
    "doc.readOnlyBanner": "No active session. Switch to “Daily notes” to edit; this view is currently read-only.",
    "doc.selBar": "Selected {chars} characters across {rows} lines: Delete to remove · {shortcut} to toggle to-do · click a checkbox to check all · Ctrl+C to copy · Esc to clear",
    "conflict.title": "This note was changed elsewhere",
    "conflict.message": "The version on disk is {disk}; the version to be written is {mine}. Autosave is paused; choose how to proceed:",
    "conflict.unknownSize": "unknown size",
    "conflict.bytes": "{count} bytes",
    "conflict.newName": "New file name",
    "conflict.reload": "Reload",
    "conflict.saveAs": "Save as new file",
    "conflict.keep": "Keep current version and overwrite",
    "conflict.targetExistsTitle": "Save As: target file already exists",
    "conflict.targetExists": "The target file {name} already exists. Choose another name, or confirm overwriting that file.",
    "conflict.overwriteTarget": "Overwrite that file",
    "conflict.blankNameHint": "Leave the name blank to use the default copy name: {name}",
    "conflict.back": "Back",
    "grip.title": "Drag up to make taller, drag down to make shorter",
    "grip.divider": "Drag to resize",
    "filter.hidden": "Completed items hidden · Show all and edit",
    "strip.title": "Drag to change docking position",
    "hint.openingRight": "Opening the official right sidebar…",
    "hint.rightCollapsed": "The official right sidebar is collapsed; DockNote hides with it (position setting unchanged)",
    "hint.tabClosed": "The official tab is closed; DockNote hides with it (position setting unchanged)",
    "hint.openingFloat": "Opening the official floating window…",
    "hint.floatClosed": "The official floating window is closed; moved back to the bottom left and saved that position",
    "narrow.title": "DockNote (left sidebar too narrow; click to expand it)",
    "narrow.find": "Bring DockNote back to bottom left",
    "err.unknown": "Unknown error",
    "err.unknownWithCode": "Unknown error ({code})",
    "err.fieldError": "{field}: {error}",
    "err.field.dayRoot": "Daily notes folder",
    "err.field.sessionRoot": "Session notes folder",
    "err.field.trashRoot": "Trash folder",
    "err.reason.note-only": "This action only works on top-level Markdown note files.",
    "err.reason.trash-note": "Notes in the trash cannot be changed through this endpoint.",
    "err.bad-which": "The folder identifier is not valid.",
    "err.out-of-scope": "That folder is outside the allowed scope (only folders under the workspace or .dsh are allowed).",
    "err.not-a-dir": "That path exists but is not a folder.",
    "err.mkdir-failed": "Could not create the folder (write permission may be missing).",
    "err.unsupported-platform": "Opening folders is not supported on this system (Windows only).",
    "err.no-child-process": "This environment cannot start File Explorer.",
    "err.open-failed": "Could not open File Explorer.",
    "err.encode-failed": "Could not encode the path to open.",
    "err.root-out-of-scope": "That folder is outside the allowed scope (only folders under the workspace or .dsh are allowed).",
    "err.bad-delete-mode": "The deletion mode setting is not valid.",
    "err.font-size-out-of-range": "Font size must be between 10 and 32.",
    "err.bad-shortcut": "The shortcut setting is not valid.",
    "err.config-write-failed": "Could not write the configuration file.",
    "err.empty-path": "The path cannot be empty.",
    "err.bad-path": "The path is not valid.",
    "err.not-absolute": "The path must be absolute.",
    "err.bad-rel": "The file path is not valid.",
    "err.out-of-root": "The path is outside the notes folder.",
    "err.not-a-file": "The target is not a file.",
    "err.not-found": "The file does not exist.",
    "err.stat-failed": "Could not read the file information.",
    "err.too-large": "The content exceeds the size limit.",
    "err.read-failed": "Could not read the file.",
    "err.text-must-be-string": "The note text must be a string.",
    "err.write-failed": "Could not write the file.",
    "err.changed": "The file was modified elsewhere.",
    "err.list-failed": "Could not list the folder.",
    "err.bad-data-url": "The image data is not valid.",
    "err.unsupported-image-type": "This image format is not supported.",
    "err.bad-base64": "The image data could not be decoded.",
    "err.empty-image": "The image is empty.",
    "err.image-too-large": "The image exceeds the size limit.",
    "err.not-a-note": "Only top-level Markdown note files can be used here.",
    "err.trash-unwritable": "The trash folder is not writable; the note could not be deleted.",
    "err.purge-failed": "Could not permanently delete the file.",
    "err.trash-failed": "Could not move the file to the trash.",
    "err.forbidden": "The request origin is not allowed.",
    "err.bad-url": "The request URL is not valid.",
    "err.client-code-missing": "The client code is missing.",
    "err.host-business-not-loaded": "The host business module is not loaded yet.",
    "err.unknown-endpoint": "Unknown endpoint.",
    "err.json-body-required": "The request body must be JSON.",
    "err.body-too-large-or-bad-json": "The request body is too large or is not valid JSON.",
    "err.internal-error": "The host encountered an internal error.",
    "err.detail.write-failed": "Could not write the file ({detail}).",
    "err.detail.purge-failed": "Could not permanently delete the file ({detail}).",
    "err.detail.trash-failed": "Could not move the file to the trash ({detail}).",
  }
};

function detectLang() {
  let raw = '';
  try {
    if (typeof document !== 'undefined' && document.documentElement && document.documentElement.lang) raw = String(document.documentElement.lang);
    if (!raw && typeof navigator !== 'undefined' && navigator && navigator.language) raw = String(navigator.language);
  } catch (e) { raw = ''; }
  return /^en(?:[-_]|$)/i.test(raw.trim()) ? 'en' : 'zh';
}

/** tr(key, vars)：按当前界面语言取词；{name} 用 vars 里的同名字段替换。 */
function tr(key, vars) {
  const lang = detectLang();
  const table = I18N[lang] || I18N.zh;
  let s = Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined;
  if (s === undefined) s = Object.prototype.hasOwnProperty.call(I18N.zh, key) ? I18N.zh[key] : key;
  if (vars && typeof vars === 'object') {
    s = String(s).replace(/\{(\w+)\}/g, function (m, name) {
      return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : m;
    });
  }
  return String(s);
}

/**
 * errText(code, info)：把宿主 / 加载器返回的稳定错误码转成当前语言的一句话。
 *   - info 可以是整个响应对象（读 reason / field），也可以直接是 reason 字符串；
 *   - `write-failed:EACCES` 这类带细节的码走 err.detail.* 模板；
 *   - `dayRoot-empty-path` 这类配置字段错误走 err.fieldError 模板；
 *   - 未知码不把原始码单独丢给用户。
 */
function errText(code, info) {
  const raw = String(code == null ? '' : code).trim();
  if (!raw) return tr('err.unknown');
  const reason = typeof info === 'string' ? info : (info && typeof info === 'object' && info.reason != null ? String(info.reason) : '');
  const field = info && typeof info === 'object' && info.field ? String(info.field) : '';
  if (raw === 'not-a-note') {
    if (reason === 'trash-note') return tr('err.reason.trash-note');
    if (reason === 'note-only') return tr('err.reason.note-only');
  }
  const colon = raw.indexOf(':');
  if (colon > 0) {
    const base = raw.slice(0, colon);
    const detail = raw.slice(colon + 1);
    if (detail && Object.prototype.hasOwnProperty.call(I18N.zh, 'err.detail.' + base)) return tr('err.detail.' + base, { detail: detail });
    if (!detail && Object.prototype.hasOwnProperty.call(I18N.zh, 'err.' + base)) return tr('err.' + base);
  }
  const fm = /^(dayRoot|sessionRoot|trashRoot)-(.+)$/.exec(raw);
  if (fm) return tr('err.fieldError', { field: tr('err.field.' + fm[1]), error: errText(fm[2]) });
  if (raw === 'root-out-of-scope' && field) return tr('err.fieldError', { field: tr('err.field.' + field), error: tr('err.root-out-of-scope') });
  if (Object.prototype.hasOwnProperty.call(I18N.zh, 'err.' + raw)) return tr('err.' + raw);
  return tr('err.unknownWithCode', { code: raw });
}


/**
 * 取 React：只认装载器显式交进来的 ENV.react。
 * 拿不到或不可用就明确报错，不留一个「加载中」让人猜。
 */
function resolveReact() {
  if (ENV && ENV.react && typeof ENV.react.createElement === 'function') return ENV.react;
  const tried = [tr('react.unavailable')];
  throw new Error(tr('react.failed', { tried: tried.join(tr('react.listSep')) }));
}

const react = resolveReact();
const h = react.createElement;
const { useState, useEffect, useRef, useCallback, useMemo, Fragment } = react;
/* 真实浏览器用 useLayoutEffect：在绘制前收敛；没有它时退回 useEffect。 */
const useLayoutEffect = (typeof react.useLayoutEffect === 'function') ? react.useLayoutEffect : useEffect;

/** createPortal 让插件能直接嵌进官方右栏的 DOM 树里。 */
let createPortal = null;
try {
  const req = ENV && typeof ENV.require === 'function' ? ENV.require : null;
  if (req) {
    let rd = null;
    try { rd = req('react-dom') } catch (e1) { try { rd = req('react-dom/client') } catch (e2) { rd = null } }
    if (rd && typeof rd.createPortal === 'function') createPortal = rd.createPortal;
    else if (rd && rd.default && typeof rd.default.createPortal === 'function') createPortal = rd.default.createPortal;
  }
} catch (e) { }

/* ------------------------------------------------------------------ */
/* 小工具                                                              */
/* ------------------------------------------------------------------ */

const pad2 = (n) => String(n).padStart(2, '0');
const dayKey = (d) => d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
const todayKey = () => dayKey(new Date());

function parseKey(k) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(k || ''));
  if (!m) return new Date();
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
}
function shiftKey(k, delta) {
  const d = parseKey(k);
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}
const weekOf = (k) => tr('week.' + parseKey(k).getDay());

let uidSeq = 0;
function nextId() {
  uidSeq++;
  return 'b' + uidSeq + '-' + Math.random().toString(36).slice(2, 7);
}

/*
 * 光标位置一律用「DOM 节点 + 节点内偏移」来判，不折算成字符数。
 * 为什么：行内图片不贡献字符，折算成字符数时「紧贴图片之后」也会算出 0，
 * 于是待办行里图片后面按退格会被误判成「在行首」，行为完全反了。
 */

/** 是不是本插件插的行内图片对象。 */
function isImgNode(n) {
  return !!(n && n.nodeType === 1 && n.getAttribute && n.getAttribute('data-qn-img') === '1');
}

/** 把一段 DOM 摊平成单位表：文字节点 / 图片对象，顺序就是文档顺序。 */
function flatUnits(root) {
  const units = [];
  const walk = (n) => {
    const kids = n && n.childNodes;
    if (!kids) return;
    for (let i = 0; i < kids.length; i++) {
      const k = kids[i];
      if (k.nodeType === 3) {
        if (k.nodeValue) units.push({ type: 't', node: k, len: k.nodeValue.length });
      } else if (k.nodeType === 1) {
        if (isImgNode(k)) units.push({ type: 'i', node: k });
        else walk(k);
      }
    }
  };
  walk(root);
  return units;
}

function unitsText(units) {
  let n = 0;
  for (let i = 0; i < units.length; i++) if (units[i].type === 't') n += units[i].len;
  return n;
}

/**
 * 读光标：{ textOff, imgBefore, beforeImg, atStart, atEnd, collapsed }。
 *   textOff   光标前有几个文字字符（图片不算列）
 *   imgBefore 光标前有几张图片
 *   beforeImg 光标紧贴的**前一个**东西是不是图片（退格要先删图就靠它）
 *   atStart / atEnd 光标是不是在本行最前 / 最后
 *   collapsed 选区是不是「只有一个插入点」（没有选中任何内容）
 */
function caretInfo(el) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    if (!el.contains(r.startContainer)) return null;
    const pre = document.createRange();
    pre.selectNodeContents(el);
    try { pre.setEnd(r.startContainer, r.startOffset) } catch (e) { return null }
    const before = flatUnits(pre.cloneContents());
    const post = document.createRange();
    post.selectNodeContents(el);
    try { post.setStart(r.startContainer, r.startOffset) } catch (e) { return null }
    const after = flatUnits(post.cloneContents());
    let imgBefore = 0;
    for (let i = 0; i < before.length; i++) if (before[i].type === 'i') imgBefore++;
    return {
      textOff: unitsText(before),
      imgBefore: imgBefore,
      beforeImg: !!(before.length && before[before.length - 1].type === 'i'),
      atStart: before.length === 0,
      atEnd: after.length === 0,
      collapsed: rangeIsCollapsed(sel, r),
    };
  } catch (e) {
    return null;
  }
}

/** 这个 Range / 选区是不是「折叠」的（没有选中任何内容）。 */
function rangeIsCollapsed(sel, r) {
  try {
    if (sel && typeof sel.isCollapsed === 'boolean') return sel.isCollapsed;
    if (r && typeof r.collapsed === 'boolean') return r.collapsed;
    return r.startContainer === r.endContainer && r.startOffset === r.endOffset;
  } catch (e) {
    return true;
  }
}

/**
 * 这一行里是不是选中了一段内容（非折叠选区，两端都落在本行内）。
 *
 * 有的话，退格 / Delete 交还给浏览器：它只删掉选中的内容，留下一行空的。
 * 跨行的选区这里故意不管（两端不在同一行 → 返回 false）：交给浏览器直接删会和 React 的状态脱节。
 */
function hasSelIn(el) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    const r = sel.getRangeAt(0);
    if (rangeIsCollapsed(sel, r)) return false;
    return el.contains(r.startContainer) && el.contains(r.endContainer);
  } catch (e) {
    return false;
  }
}

/**
 * 现在是不是有一段**跨行**的原生选区（两端不在同一个编辑框里）。
 *
 * 为什么要单独认它：浏览器自己拖出来的跨行选区，插件看不见（`hasSelIn` 只认同一行内），
 * 于是按 Delete 会走到「交还浏览器」那条路 —— 浏览器直接把自己那几行 DOM 删掉，
 * 和 React 的 blocks 状态脱节，轻则内容错乱、重则下一次 setBlocks 把删掉的内容「复活」。
 * 认出来之后由插件按「行区间」统一处理。
 */
function rowElOfNode(node) {
  try {
    let n = node;
    while (n && n.nodeType === 3) n = n.parentNode;
    while (n && n.nodeType === 1) {
      if (n.classList && n.classList.contains('qn-row')) return n;
      n = n.parentNode;
    }
  } catch (e) { }
  return null;
}

/** 某一行 DOM 对应的块 id（编辑框上带着 data-qn-block）。 */
function blockIdOfRowEl(rowEl) {
  try {
    const ed = rowEl.querySelector('[data-qn-block]');
    return ed ? ed.getAttribute('data-qn-block') : null;
  } catch (e) { return null }
}

function hasCrossRowSel() {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return false;
    const r = sel.getRangeAt(0);
    if (rangeIsCollapsed(sel, r)) return false;
    const a = rowElOfNode(r.startContainer);
    const b = rowElOfNode(r.endContainer);
    return !!(a && b && a !== b);
  } catch (e) {
    return false;
  }
}

/** 把跨行的原生选区映射成「从哪一行到哪一行」的块 id，拿不到就回 null。 */
function nativeSelRowIds() {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    const a = rowElOfNode(r.startContainer);
    const b = rowElOfNode(r.endContainer);
    if (!a || !b) return null;
    const ia = blockIdOfRowEl(a), ib = blockIdOfRowEl(b);
    if (!ia || !ib) return null;
    return [ia, ib];
  } catch (e) {
    return null;
  }
}

/** 把浏览器自己那段选区收掉（开始整行框选时用，免得原生选区跟整行底色打架）。 */
function clearNativeSel() {
  try {
    const sel = window.getSelection();
    if (sel && typeof sel.removeAllRanges === 'function') sel.removeAllRanges();
  } catch (e) { }
}

/* ---- 字符级选择用到的 DOM 换算（都只读 DOM，不碰状态） ---- */

/** 某一行 DOM 里的编辑框（带 data-qn-block 的那个）。 */
function editElOfRowEl(rowEl) {
  try { return rowEl ? rowEl.querySelector('[data-qn-block]') : null } catch (e) { return null }
}

/**
 * DOM 位置 `(node, nodeOff)` → 这个编辑框里的**单位偏移**（文字按字符、图片算 1）。
 * 做法跟 `caretInfo` 同一套：取「从头到这个位置」的内容克隆出来摊平再数。
 * 拿不到（节点不在这一行里）回 null。
 */
function flatOffsetOfDom(root, node, nodeOff) {
  try {
    const pre = document.createRange();
    pre.selectNodeContents(root);
    pre.setEnd(node, nodeOff);
    const units = flatUnits(pre.cloneContents());
    let chars = 0;
    let imgs = 0;
    for (let i = 0; i < units.length; i++) {
      if (units[i].type === 't') chars += units[i].len;
      else imgs += 1;
    }
    return chars + imgs;
  } catch (e) {
    return null;
  }
}

/** 屏幕某一点 → `{ rowId, off }`（这一行的第几个单位）。认不出来回 null。 */
function offsetAtPoint(x, y) {
  let node = null;
  let nodeOff = 0;
  try {
    if (typeof document.caretRangeFromPoint === 'function') {
      const r = document.caretRangeFromPoint(x, y);
      if (r) { node = r.startContainer; nodeOff = r.startOffset }
    } else if (typeof document.caretPositionFromPoint === 'function') {
      const p = document.caretPositionFromPoint(x, y);
      if (p) { node = p.offsetNode; nodeOff = p.offset }
    }
  } catch (e) { }
  if (!node) return null;
  const rowEl = rowElOfNode(node);
  if (!rowEl) return null;
  const rowId = blockIdOfRowEl(rowEl);
  if (!rowId) return null;
  const edit = editElOfRowEl(rowEl);
  if (!edit) return null;
  const off = flatOffsetOfDom(edit, node, nodeOff);
  if (off === null) return null;
  return { rowId: rowId, off: off };
}

/**
 * 单位偏移 → Range 的边界 `[node, off]`。
 * 落在文字中间就是那个文字节点 + 节点内偏移；落在图片上就是「图片前面那个位置」。
 */
function boundaryAtOffset(root, off) {
  let want = Math.max(0, Math.round(Number(off) || 0));
  const units = flatUnits(root);
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.type === 't') {
      if (want <= u.len) return [u.node, want];
      want -= u.len;
      continue;
    }
    /* 图片：一个单位。want 归零说明边界正好在这张图前面 */
    if (want <= 0) {
      const p = u.node.parentNode;
      if (!p) continue;
      return [p, Array.prototype.indexOf.call(p.childNodes, u.node)];
    }
    want -= 1;
  }
  return [root, root.childNodes.length];
}

/** 把某一行的 `[from, to)` 单位区间变成 DOM Range；拿不到回 null。 */
function rowRangeOf(root, from, to) {
  try {
    const a = boundaryAtOffset(root, from);
    const b = boundaryAtOffset(root, to);
    if (!a || !b) return null;
    const r = document.createRange();
    r.setStart(a[0], a[1]);
    r.setEnd(b[0], b[1]);
    return r;
  } catch (e) {
    return null;
  }
}

/**
 * 把某一行的 `[from, to)` 单位区间切成若干条「纯文字」Range（图片一律不进 Range）。
 *
 * 图片是行内原子对象：选中它可以，但绝不能给它上色 —— Range 包进图片，::highlight() 会把整张图涂成选中底色。
 * 所以按图片把区间断开，只给文字节点建 Range。浮层兜底那条路同理：不切的话 getClientRects() 会拿到图片的大矩形。
 *
 * 返回的数组里只有非空 Range。
 */
function rowTextRangesOf(root, from, to) {
  const out = [];
  try {
    const units = flatUnits(root);
    if (!units.length) return out;
    const lo = Math.max(0, Math.round(Number(from) || 0));
    const hi = Math.max(lo, Math.round(Number(to) || 0));
    /* 把单位表摊成「文字段」：每段记下它在单位坐标里的起止 */
    let cursor = 0;               /* 当前单位下标 */
    let runStart = -1;            /* 正在累积的文字段起点（单位坐标） */
    const flush = (endOff) => {
      if (runStart < 0) return;
      if (endOff > runStart) {
        const r = rowRangeOf(root, runStart, endOff);
        if (r && !r.collapsed) out.push(r);
      }
      runStart = -1;
    };
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      const len = (u.type === 't') ? u.len : 1;
      const s = cursor;
      const e = cursor + len;
      cursor = e;
      /* 与请求区间没有交集就跳过（图片同样走这条，永远不会进 run） */
      if (e <= lo || s >= hi) { flush(Math.min(s, hi)); continue }
      if (u.type === 'i') { flush(s); continue }          /* 图片：断开 */
      if (runStart < 0) runStart = s;
      if (e >= hi) { flush(hi); return out }
    }
    flush(Math.min(cursor, hi));
  } catch (e) { }
  return out;
}

/**
 * 把光标放到某一行的**单位偏移**处（图片也算 1 格，所以不能直接用 `placeCaret`：
 * 那个只认「第几个文字字符」，行里有图片时会落错）。
 */
function placeCaretAtOffset(root, off) {
  try {
    const b = boundaryAtOffset(root, off);
    if (!b) return;
    const r = document.createRange();
    r.setStart(b[0], b[1]);
    r.collapse(true);
    const s = window.getSelection();
    if (s) { s.removeAllRanges(); s.addRange(r) }
  } catch (e) { }
}

/** 这个浏览器有没有 CSS Custom Highlight API（跨编辑框画高亮最合适，且不改 DOM）。 */
function highlightApiOk() {
  try {
    return typeof Highlight === 'function'
      && typeof CSS !== 'undefined' && !!CSS.highlights
      && typeof CSS.highlights.set === 'function';
  } catch (e) {
    return false;
  }
}

/** 按块 id 找编辑框。 */
function editElOfBlock(root, id) {
  try {
    return (root || document).querySelector('[data-qn-block="' + String(id).replace(/"/g, '') + '"]');
  } catch (e) {
    return null;
  }
}

/**
 * 当前选区落在哪几行上、每行是哪几段 —— 渲染高亮和画浮层矩形都用它。
 *
 * 每一行给的是**若干条纯文字 Range**（见 `rowTextRangesOf`）：行里夹着图片时，
 * 图片不参与高亮，只把文字那几段单独拿出来上色 —— 否则 `::highlight()` 会把整张图涂蓝。
 */
function selSegmentsOf(blocks, sel, root) {
  const list = blocks || [];
  const n = normSel(list, sel);
  const out = [];
  if (!n || n.empty || !root) return out;
  for (let i = n.i0; i <= n.i1; i++) {
    const b = list[i];
    const total = rowUnits(b.parts);
    const a = (i === n.i0) ? n.from.off : 0;
    const z = (i === n.i1) ? n.to.off : total;
    if (z <= a) continue;                       /* 空行没有可高亮的字符 */
    const el = editElOfBlock(root, b.id);
    if (!el) continue;
    const rs = rowTextRangesOf(el, a, z);
    for (let k = 0; k < rs.length; k++) out.push(rs[k]);
  }
  return out;
}

/** 一组 Range → 视口坐标的矩形（浮层兜底方案用；`position:fixed` 直接照这个画）。 */
function rectsOfRanges(ranges) {
  const out = [];
  for (let i = 0; i < (ranges || []).length; i++) {
    let rects = null;
    try { rects = ranges[i].getClientRects() } catch (e) { rects = null }
    if (!rects) continue;
    for (let k = 0; k < rects.length; k++) {
      const r = rects[k];
      if (!r || (r.width <= 0 && r.height <= 0)) continue;
      out.push({ left: r.left, top: r.top, width: r.width, height: r.height });
    }
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 行区间选择（连续多行选择 + 统一操作）                                */
/*                                                                     */
/* 一条小记里「一个块 = 一行」，行与行之间没有共享容器，所以这里不做   */
/* 字符级的跨行选区，只做「选了哪几行」的**行区间**：                    */
/* 选中状态就是两个端点 id（anchor = 起点那行，head = 现在拖到那行），   */
/* 中间是哪些行每次现算。下面这几个都是纯函数，方便单独测试。           */
/* ------------------------------------------------------------------ */

/** 行区间的两个端点。sel = { anchor: 块id, head: 块id }；两个 id 都在才算数，否则回 null。 */
function selRangeOf(blocks, sel) {
  if (!sel) return null;
  const list = blocks || [];
  let i = -1, j = -1;
  for (let k = 0; k < list.length; k++) {
    if (list[k].id === sel.anchor) i = k;
    if (list[k].id === sel.head) j = k;
  }
  if (i < 0 || j < 0) return null;
  return { i0: Math.min(i, j), i1: Math.max(i, j), count: Math.abs(i - j) + 1 };
}

/**
 * 批量删除选中的这几行。
 * 整行整行地删，所以行内的图片原子对象是跟着整块走的，**不会被切开**。
 * 全删光时留一个空文本行（跟 removeBlock 的兜底一致，别把整篇删成 0 块）。
 */
function deleteRange(blocks, i0, i1) {
  const list = blocks || [];
  const next = list.slice(0, i0).concat(list.slice(i1 + 1));
  return next.length ? next : parseDoc('');
}

/** 这一段行是不是**全都是待办**（用来决定「整片转待办」还是「整片取消待办」）。 */
function rangeAllTodo(blocks, i0, i1) {
  const list = blocks || [];
  for (let k = i0; k <= i1; k++) {
    if (!list[k] || list[k].kind !== 'todo') return false;
  }
  return true;
}

/**
 * 批量在「待办 / 普通文字」之间切。
 * 区间里**全都是待办**就整片取消成普通文字；否则整片转成待办。
 * 已经是待办的行保留它自己的勾选态，**不重置**。
 */
function toggleTodoRange(blocks, i0, i1) {
  const list = blocks || [];
  const allTodo = rangeAllTodo(list, i0, i1);
  return list.map((b, k) => {
    if (k < i0 || k > i1) return b;
    if (allTodo) return Object.assign({}, b, { kind: 'text', done: false });
    return Object.assign({}, b, { kind: 'todo', done: b.kind === 'todo' ? !!b.done : false });
  });
}

/**
 * 批量勾选 / 取消勾选：**只动区间里的待办行**，普通文本行原样不动、也不报错。
 * 区间里的待办全都已勾选就整片取消，否则整片勾上。
 * 区间里一个待办都没有时回 null，表示「这一下什么都不用做」。
 */
function toggleDoneRange(blocks, i0, i1) {
  const list = blocks || [];
  let any = false, allDone = true;
  for (let k = i0; k <= i1; k++) {
    const b = list[k];
    if (!b || b.kind !== 'todo') continue;
    any = true;
    if (!b.done) allDone = false;
  }
  if (!any) return null;
  return list.map((b, k) => {
    if (k < i0 || k > i1 || b.kind !== 'todo') return b;
    return Object.assign({}, b, { done: !allDone });
  });
}

/** 把选中的这几行按 Markdown 写出来（复制用，复用现成的整篇序列化）。 */
function rangeMarkdown(blocks, i0, i1) {
  return serializeDoc((blocks || []).slice(i0, i1 + 1));
}

/* ------------------------------------------------------------------ */
/* 字符级跨行选择                                                       */
/*                                                                     */

/** 一行里有几张图片。 */
function imgCount(parts) {
  let n = 0;
  for (let i = 0; i < (parts || []).length; i++) if (parts[i].t === 'img') n++;
  return n;
}

/** 一行的「字符单位数」：文字按字符数算，**图片算 1 个单位**。 */
function rowUnits(parts) {
  return partsTextLen(parts) + imgCount(parts);
}

/**
 * 把「第几个单位」换算成 caretInfo 那套 `{ textOff, imgBefore }`，
 * 这样就能直接复用现成的 `splitPartsAt` / `insertPartsAt`，不必另写一套切分。
 */
function offsetToInfo(parts, off) {
  const list = parts || [];
  let want = Math.max(0, Math.round(Number(off) || 0));
  let textOff = 0;
  let imgBefore = 0;
  for (let i = 0; i < list.length; i++) {
    if (want <= 0) break;
    const p = list[i];
    if (p.t === 'img') { want--; imgBefore++; continue }
    const len = String(p.v || '').length;
    if (want <= len) { textOff += want; want = 0; break }
    want -= len;
    textOff += len;
  }
  return { textOff: textOff, imgBefore: imgBefore };
}

/**
 * 取一行里 `[from, to)` 这一段（单位偏移）。图片整张进或整张不进，绝不切开。
 * 取不到东西时回 `[{t:'text',v:''}]`（空行），跟别处的空行表示保持一致。
 */
function sliceParts(parts, from, to) {
  const list = parts || [];
  const total = rowUnits(list);
  let a = Math.max(0, Math.round(Number(from) || 0));
  let b = (to === undefined || to === null) ? total : Math.round(Number(to));
  if (!isFinite(b)) b = total;
  b = Math.max(a, Math.min(b, total));
  const out = [];
  let idx = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.t === 'img') {
      if (idx >= a && idx < b) out.push(p);
      idx += 1;
      continue;
    }
    const v = String(p.v || '');
    const s0 = idx;
    const s1 = idx + v.length;
    const lo = Math.max(a, s0);
    const hi = Math.min(b, s1);
    if (hi > lo) out.push({ t: 'text', v: v.slice(lo - s0, hi - s0) });
    idx = s1;
  }
  return concatParts(out, []);
}

/** 把 `off` 夹进 `[0, total]`。 */
function clampOff(off, total) {
  const n = Math.round(Number(off) || 0);
  return Math.max(0, Math.min(isFinite(n) ? n : 0, total));
}

/**
 * 规范化字符级选区 → `{ from, to, i0, i1, count, sameRow, empty }`。
 *   from/to 有序（from 一定在前）；i0/i1 是**被覆盖到的行**下标（批量操作用）。
 * 端点 id 找不到（比如撤销后整篇换了 id）→ 回 null。
 * 空的（两端同一个位置）→ 回 `empty: true`，由调用方决定当没有。
 */
function normSel(blocks, sel) {
  if (!sel || !sel.anchor || !sel.head) return null;
  const list = blocks || [];
  const rr = selRangeOf(list, { anchor: sel.anchor.rowId, head: sel.head.rowId });
  if (!rr) return null;
  const ia = list.findIndex((x) => x.id === sel.anchor.rowId);
  const ih = list.findIndex((x) => x.id === sel.head.rowId);
  if (ia < 0 || ih < 0) return null;
  const a = { rowId: sel.anchor.rowId, off: clampOff(sel.anchor.off, rowUnits(list[ia].parts)) };
  const h = { rowId: sel.head.rowId, off: clampOff(sel.head.off, rowUnits(list[ih].parts)) };
  let from, to;
  if (ia === ih) {
    from = a.off <= h.off ? a : h;
    to = a.off <= h.off ? h : a;
  } else if (ia < ih) { from = a; to = h }
  else { from = h; to = a }
  return {
    from: from, to: to,
    i0: rr.i0, i1: rr.i1, count: rr.count,
    sameRow: ia === ih,
    empty: from.rowId === to.rowId && from.off === to.off,
  };
}

/** 整篇全选（Ctrl+A）的字符级选区。 */
function selWholeDoc(blocks) {
  const list = blocks || [];
  if (!list.length) return null;
  const last = list[list.length - 1];
  return {
    anchor: { rowId: list[0].id, off: 0 },
    head: { rowId: last.id, off: rowUnits(last.parts) },
  };
}

/** 哪些行是**被整行完整选中**的（给整行底色用，也给批量操作一个直观参照）。 */
function fullRowIds(blocks, sel) {
  const list = blocks || [];
  const n = normSel(list, sel);
  const out = {};
  if (!n || n.empty) return out;
  for (let i = n.i0; i <= n.i1; i++) {
    const b = list[i];
    const total = rowUnits(b.parts);
    const a = (i === n.i0) ? n.from.off : 0;
    const z = (i === n.i1) ? n.to.off : total;
    if (total > 0 && a === 0 && z === total) out[b.id] = true;
  }
  return out;
}

/**
 * 删掉字符级选区，回 `{ blocks, caret: { rowId, off } }`（没有有效选区回 null）。
 *
 * 算法（照任务口径）：
 *   - 第一行留下 `[0, from.off)`；最后一行留下 `[to.off, 行尾)`；中间行整行删掉；
 *   - 第一行剩余 + 最后一行剩余**并成一行**，身份（kind/done）用现成的 `mergeKind`：
 *     判断依据是**两边剩下的内容**（而不是删之前的样子），这样「把一行整段删空 + 下一行是待办」
 *     合并后仍然是待办，跟 W-H 修的那条一致，不会把勾选框弄丢；
 *   - 至少留一个块；删完光标停在拼接点。
 */
function deleteSelRange(blocks, sel) {
  const list = (blocks || []).slice();
  const n = normSel(list, sel);
  if (!n || n.empty) return null;
  const i0 = n.i0;
  const i1 = n.i1;
  const first = list[i0];
  const last = list[i1];
  const firstRest = sliceParts(first.parts, 0, n.from.off);
  const lastRest = sliceParts(last.parts, n.to.off, rowUnits(last.parts));
  const merged = concatParts(firstRest, lastRest);
  const mk = (i0 === i1)
    ? { kind: first.kind, done: !!first.done }
    : mergeKind(Object.assign({}, first, { parts: firstRest }), Object.assign({}, last, { parts: lastRest }));
  const blk = Object.assign({}, first, { id: nextId(), parts: merged, kind: mk.kind, done: mk.done });
  let out = list.slice(0, i0).concat([blk], list.slice(i1 + 1));
  if (!out.length) out = parseDoc('');
  const caret = out.indexOf(blk) >= 0 ? { rowId: blk.id, off: n.from.off } : { rowId: out[0].id, off: 0 };
  return { blocks: out, caret: caret };
}

/**
 * 把某一行从 `off` 处拆成两行（回车替换选区用：选区删掉后在这里断开）。
 * 新行的类型跟着本行走，跟 `enterAt` 的拆行口径一致。
 */
function splitRowAtOffset(blocks, rowId, off) {
  const list = (blocks || []).slice();
  const i = list.findIndex((x) => x.id === rowId);
  if (i < 0) return null;
  const b = list[i];
  const info = offsetToInfo(b.parts, off);
  const half = splitPartsAt(b.parts, info);
  const nidA = nextId();
  const nidB = nextId();
  const out = list.slice();
  out[i] = Object.assign({}, b, { id: nidA, parts: half[0] });
  out.splice(i + 1, 0, { id: nidB, kind: b.kind, done: false, parts: half[1] });
  return { blocks: out, caret: { rowId: nidB, off: 0 } };
}

/**
 * 选区换成一段文字（打字替换 / 粘贴替换用）。
 * `text` 里的换行照「回车」处理：先删选区，再在拼接点逐行拆开。
 */
function replaceSelRange(blocks, sel, text) {
  const del = deleteSelRange(blocks, sel);
  if (!del) return null;
  const s = String(text == null ? '' : text).replace(/\r\n?/g, '\n');
  let cur = del.blocks;
  let caret = del.caret;
  const parts = s.split('\n');
  /* 第一段插在拼接点前面 */
  if (parts[0]) {
    const i = cur.findIndex((x) => x.id === caret.rowId);
    if (i >= 0) {
      const b = cur[i];
      const merged = concatParts(sliceParts(b.parts, 0, caret.off), concatParts(parseLine(parts[0]), sliceParts(b.parts, caret.off)));
      const nid = nextId();
      cur = cur.slice();
      cur[i] = Object.assign({}, b, { id: nid, parts: merged });
      caret = { rowId: nid, off: caret.off + parts[0].length };
    }
  }
  /* 剩下的段：在拼接点逐次断开 */
  for (let k = 1; k < parts.length; k++) {
    const r = splitRowAtOffset(cur, caret.rowId, caret.off);
    if (!r) break;
    cur = r.blocks;
    const tail = parts.slice(k).join('\n');
    const bi = cur.findIndex((x) => x.id === r.caret.rowId);
    if (bi < 0) break;
    const b2 = cur[bi];
    const merged2 = concatParts(parseLine(parts[k]), b2.parts);
    const nid2 = nextId();
    cur = cur.slice();
    cur[bi] = Object.assign({}, b2, { id: nid2, parts: merged2 });
    caret = { rowId: nid2, off: parts[k].length };
    void tail;
  }
  return { blocks: cur, caret: caret };
}

/**
 * 选区复制成 Markdown。
 *   - 第一行取 `from.off` 之后、最后一行取 `to.off` 之前、中间行整行取；
 *   - **整行被完整选中**的行带待办前缀（`- [ ] ` / `- [x] `）；只选了一部分就只给文本；
 *   - 图片序列化成 `<img …>`；行间用 `\n` 连接。
 */
function selMarkdown(blocks, sel) {
  const list = blocks || [];
  const n = normSel(list, sel);
  if (!n || n.empty) return '';
  const lines = [];
  for (let i = n.i0; i <= n.i1; i++) {
    const b = list[i];
    const total = rowUnits(b.parts);
    const a = (i === n.i0) ? n.from.off : 0;
    const z = (i === n.i1) ? n.to.off : total;
    const body = serializeParts(sliceParts(b.parts, a, z));
    const full = (a === 0 && z === total);
    if (b.kind === 'todo' && full) lines.push('- [' + (b.done ? 'x' : ' ') + '] ' + body);
    else lines.push(body);
  }
  return lines.join('\n');
}

/** 选区一共盖住多少个字符单位（提示带上显示用；跨行时不数换行符）。 */
function selUnitsCount(blocks, sel) {
  const list = blocks || [];
  const n = normSel(list, sel);
  if (!n || n.empty) return 0;
  let total = 0;
  for (let i = n.i0; i <= n.i1; i++) {
    const ru = rowUnits(list[i].parts);
    const a = (i === n.i0) ? n.from.off : 0;
    const z = (i === n.i1) ? n.to.off : ru;
    total += Math.max(0, z - a);
  }
  return total;
}

/** 把一行的片段摊成「一个单位一项」的数组：文字一个字符一项，图片一项。 */function flatUnitsOfParts(parts) {
  const out = [];
  const list = parts || [];
  for (let i = 0; i < list.length; i++) {
    const p = list[i];
    if (p.t === 'img') { out.push({ img: true }); continue }
    const v = String(p.v || '');
    for (let k = 0; k < v.length; k++) out.push({ ch: v[k] });
  }
  return out;
}

/** 双击选词：`off` 落在哪个词上，就回那个词的 `[from, to)`。落在空白/图片上就选它自己一个单位。 */
function wordRangeAt(parts, off) {
  const u = flatUnitsOfParts(parts);
  const n = u.length;
  if (!n) return [0, 0];
  const i = Math.max(0, Math.min(Math.round(Number(off) || 0), n - 1));
  const isWord = (x) => !!(x && !x.img && /\S/.test(x.ch));
  if (!isWord(u[i])) return [i, i + 1];
  let a = i;
  let b = i;
  while (a > 0 && isWord(u[a - 1])) a--;
  while (b < n - 1 && isWord(u[b + 1])) b++;
  return [a, b + 1];
}

/**
 * 顶栏起拖的移动阈值（px）：指针移动超过它才算「拖动」，否则算「点击」。
 * 顶栏几乎全是按钮，只有靠这个阈值才能既保住按钮的点击、又让整条顶栏都能拖。
 */
const DRAG_THRESHOLD = 5;

/** CSS Custom Highlight API 里本插件这条高亮的名字（配合样式里的 `::highlight(qn-sel)`）。 */
const HL_NAME = 'qn-sel';

/**
 * 一次拖动超过这么久还没收到 pointerup，就认定那一次的收尾事件丢了。
 * 丢了不清 dragRef 的话，之后**所有**拖动都会被 `if (dragRef.current) return` 静默忽略。
 */
const DRAG_STALE_MS = 1500;

/** 从按下点移到 (x, y)，够不够得上「这是一次拖动」。 */
function pastDragThreshold(x0, y0, x, y) {
  const dx = Number(x) - Number(x0);
  const dy = Number(y) - Number(y0);
  if (!isFinite(dx) || !isFinite(dy)) return false;
  return (dx * dx + dy * dy) >= (DRAG_THRESHOLD * DRAG_THRESHOLD);
}

/**
 * 普通按住左键拖动时，这一下到底算「点一下 / 行内拖选几个字」还是「整行框选」。
 *
 * 两个条件**都要**满足才算框选：
 *   ① 位移超过 DRAG_THRESHOLD（没超过就是「点一下」，得放行浏览器去落光标）；
 *   ② 指针底下那一行**不是**起始行（还在起始行里 → 那是行内拖选几个字，别抢）。
 * 认不出指针底下是哪一行（拖到面板外面去了）时不算框选，宁可什么都不做。
 */
function selDragDecision(x0, y0, x, y, startId, hoverId) {
  if (!startId || !hoverId) return false;
  if (hoverId === startId) return false;
  return pastDragThreshold(x0, y0, x, y);
}

/** 落光标：at 可以是 'start' / 'end' / 数字（第几个文字字符；图片不占列）。 */
function placeCaret(el, at) {
  try { el.focus() } catch (e) { }
  let sel = null;
  try { sel = window.getSelection() } catch (e) { return }
  if (!sel) return;
  const r = document.createRange();
  if (typeof at === 'number' && isFinite(at)) {
    const units = flatUnits(el);
    let want = Math.max(0, Math.round(at));
    let node = null;
    let off = 0;
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.type !== 't') continue;
      if (want <= u.len) { node = u.node; off = want; break }
      want -= u.len;
    }
    if (node) { r.setStart(node, off); r.collapse(true); }
    else { r.selectNodeContents(el); r.collapse(false); }
  } else {
    r.selectNodeContents(el);
    r.collapse(at === 'start' ? true : false);
  }
  try { sel.removeAllRanges(); sel.addRange(r) } catch (e) { }
}

/** 落光标到第 n 张图片（从 0 数）之后；图片后面没东西就落行尾。 */
function placeCaretAfterImg(el, n) {
  try { el.focus() } catch (e) { }
  let sel = null;
  try { sel = window.getSelection() } catch (e) { return }
  if (!sel) return;
  const units = flatUnits(el);
  let seen = -1;
  let node = null;
  for (let i = 0; i < units.length; i++) {
    if (units[i].type !== 'i') continue;
    seen++;
    if (seen === n) { node = units[i].node; break }
  }
  const r = document.createRange();
  let ok = false;
  if (node && node.parentNode) {
    try { r.setStartAfter(node); r.collapse(true); ok = true } catch (e) { ok = false }
  }
  if (!ok) { r.selectNodeContents(el); r.collapse(false) }
  try { sel.removeAllRanges(); sel.addRange(r) } catch (e) { }
}

/** 往剪贴板写纯文本；新接口不可用就退回一个临时文本框。 */
function copyText(text) {
  const fallback = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ta.setSelectionRange(0, ta.value.length) } catch (e) { }
      const ok = document.execCommand && document.execCommand('copy');
      ta.remove();
      return !!ok;
    } catch (e) { return false }
  };
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () { return true }, function () { return fallback() });
    }
  } catch (e) { }
  return Promise.resolve(fallback());
}

/**
 * 界面上的这一行跟状态里的内容是不是已经一样了。
 * 一样就**别动 DOM**：重建 DOM 会把浏览器原生的「行内打字撤销栈」清掉，
 * 用户在这一行里按 Ctrl+Z 就撤不回刚打的字了。
 */
function domMatchesParts(el, parts) {
  try { return serializeParts(readParts(el)) === serializeParts(parts || []) } catch (e) { return false }
}

/** 读一个 Blob/File 成 dataURL。 */function readAsDataURL(file) {
  return new Promise((resolve) => {
    try {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result || ''));
      fr.onerror = () => resolve('');
      fr.readAsDataURL(file);
    } catch (e) { resolve('') }
  });
}

/** 量一张图的原始像素尺寸（拿不到就给 null）。 */
function imageSize(src) {
  return new Promise((resolve) => {
    try {
      const im = new Image();
      im.onload = () => resolve({ w: im.naturalWidth || 0, h: im.naturalHeight || 0 });
      im.onerror = () => resolve(null);
      im.src = src;
    } catch (e) { resolve(null) }
  });
}

/**
 * 粘进来的图该显示多宽：**容器宽与原始宽取小的那个**，最长边不超过 640px，
 * 下限 40px（跟缩放手柄一致）。量不到原始尺寸时返回 0，表示「交给 CSS 自适应」。
 */
function fitImageWidth(natW, natH, boxW) {
  const w0 = Number(natW) || 0;
  const h0 = Number(natH) || 0;
  const box = Math.max(60, Math.round(Number(boxW) || 480));
  if (!w0 || !h0) return 0;
  const scale = Math.min(1, 640 / Math.max(w0, h0));
  return Math.max(40, Math.min(box, Math.round(w0 * scale)));
}

/* ------------------------------------------------------------------ */
/* 与宿主通信                                                          */
/* ------------------------------------------------------------------ */

async function apiGet(sub, query) {
  let qs = '';
  if (query) {
    const parts = [];
    for (const k in query) {
      if (Object.prototype.hasOwnProperty.call(query, k) && query[k] !== undefined && query[k] !== null) {
        parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(query[k])));
      }
    }
    if (parts.length) qs = '?' + parts.join('&');
  }
  const r = await fetch('/dsh-qn/' + sub + qs, { cache: 'no-store' });
  return r.json();
}

async function apiPost(sub, body) {
  const r = await fetch('/dsh-qn/' + sub, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  return r.json();
}

function diag(kind, detail) {
  if (!/error|fail|throw|skip/.test(kind)) return;
  try { apiPost('diag', { kind, detail }).catch(() => { }); } catch (e) { }
}

const fileUrl = (scope, rel) => '/dsh-qn/file?scope=' + encodeURIComponent(scope) + '&rel=' + encodeURIComponent(rel);

/**
 * 另存为：由对话框里的名字（或默认「当天/会话-副本」）算出新的相对文件名。
 * 只做字符串规整，不读写任何状态；算不出合法名字时返回 ''。
 */
function saveAsDefaultName(fallbackBase) {
  let name = String(fallbackBase == null ? '' : fallbackBase).trim();
  name = name.replace(/[\\/:*?"<>|]/g, '-').replace(/\.md$/i, '').trim();
  return name;
}

function saveAsRel(cur, fallbackBase) {
  let name = String((cur && cur.name) || '').trim();
  if (!name) name = String(fallbackBase || '');
  name = name.replace(/[\\/:*?"<>|]/g, '-').replace(/\.md$/i, '').trim();
  return name ? name + '.md' : '';
}

/**
 * 另存为重名提示里改了文件名：旧的 target（已确认存在的那个文件）立即作废。
 * 这样「确认覆盖该文件」永远不会拿改名前的旧目标去 force 写入；必须按新名字
 * 重新走一次非强制另存为，由宿主再回一次 changed 后才重新确认覆盖。
 */
function saveAsNameInput(cur, value) {
  return Object.assign({}, cur || {}, { name: String(value == null ? '' : value), target: undefined, error: '' });
}

/** 另存为失败（非重名）时的对话框状态：保留已填的名字与原始冲突，只在框里多一条错误。 */
function saveAsErrorState(cur, message) {
  return Object.assign({}, cur || {}, { saveAs: true, error: String(message == null ? '' : message) });
}

/**
 * 另存为遇到目标文件已存在（宿主回 changed）时的对话框状态。
 * 保留进入另存为之前的原始冲突信息（orig），取消时可以原样退回；
 * 原笔记的 relOverride / mtime / exists / dirty 一概不动。
 */
function saveAsConflictState(cur, r, newRel) {
  const orig = cur && cur.targetExists
    ? (cur.orig || null)
    : { bytes: cur && cur.bytes, writeBytes: cur && cur.writeBytes, name: (cur && cur.name) || '', saveAs: true, targetExists: false, orig: null };
  return {
    bytes: r && r.bytes,
    writeBytes: r && r.writeBytes,
    name: newRel.replace(/\.md$/i, ''),
    saveAs: true,
    targetExists: true,
    target: newRel,
    orig: orig,
    error: '',
  };
}


/* ------------------------------------------------------------------ */
/* 删除：目标锁、删除流程、删除后清空现场                                */
/* ------------------------------------------------------------------ */

/**
 * 给「删除」这一下锁定目标：作用域 + 相对路径 + 载入序号。
 * 确认框开着、请求在路上的这段时间里用户可能切走（换日期 / 换会话 / 重载），
 * 之后回来的结果只能用来清理「被锁的那一篇」，绝不能拿来清当前这篇。
 * rel 为空（只读档）时返回 null，不产生锁。
 */
function deleteLock(scope, rel, seq) {
  const r = String(rel == null ? '' : rel);
  if (!r.trim()) return null;
  return { scope: String(scope == null ? '' : scope), rel: r, seq: seq };
}

/** 当前文档还是不是锁定的那一篇：scope / rel / 载入序号三者全等才算。 */
function deleteTargetMatches(lock, scope, rel, seq) {
  if (!lock) return false;
  return lock.scope === String(scope == null ? '' : scope)
    && lock.rel === String(rel == null ? '' : rel)
    && lock.seq === seq;
}

/**
 * 删除的完整流程（与界面无关，方便逐条测）：
 *   lock → canDelete → confirm → sameTarget → begin → waitPending → sameTarget
 *        → send(lock) → sameTarget → onGone / onFailed；抛异常走 onNetFailed；end 永远收尾。
 * 任何一步之后发现「已经切走」→ 直接结束：既不 onGone 也不 onFailed，
 * 免得拿旧请求的结果去清掉/改写另一篇笔记。
 */
async function deleteNoteFlow(deps) {
  const d = deps || {};
  const call = (name, arg) => (typeof d[name] === 'function' ? d[name](arg) : undefined);
  const same = (lk) => (typeof d.sameTarget === 'function' ? !!d.sameTarget(lk) : false);
  let owned = false;
  try {
    const lk = typeof d.lock === 'function' ? d.lock() : null;
    if (!lk) return { ok: false, reason: 'blocked' };
    owned = true;
    if (typeof d.canDelete === 'function' && !d.canDelete()) return { ok: false, reason: 'blocked' };
    const yes = typeof d.confirm === 'function' ? await d.confirm() : false;
    if (!yes) return { ok: false, reason: 'cancelled' };
    if (!same(lk)) return { ok: false, reason: 'switched' };
    if (typeof d.begin === 'function' && d.begin() === false) return { ok: false, reason: 'busy' };
    if (typeof d.waitPending === 'function') await d.waitPending();
    if (!same(lk)) return { ok: false, reason: 'switched' };
    let r;
    try {
      r = await d.send(lk);
    } catch (e) {
      call('onNetFailed', e);
      return { ok: false, reason: 'network' };
    }
    if (!same(lk)) return { ok: false, reason: 'switched' };
    if (r && r.ok) {
      call('onGone', r);
      return { ok: true, gone: r.irreversible === true || r.mode === 'purge' };
    }
    call('onFailed', r);
    return { ok: false, reason: 'failed' };
  } catch (e) {
    call('onNetFailed', e);
    return { ok: false, reason: 'network' };
  } finally {
    if (owned) call('end');
  }
}

/**
 * 删除成功之后把编辑现场彻底清空：DOM、撤销栈、选区、合成/存盘定时器、旧的载入序号全部作废。
 * 序号 +1 让还在路上的旧读取 / 旧 DOM 一律失效；docRenderedSeq=-1 让渲染 effect 重新灌一份空文档。
 * 所有字段都可选（纯函数式收 ref 与 setter，方便在沙箱里测）。
 */
function resetDocAfterDelete(env) {
  const e = env || {};
  const seq = ((e.loadSeqRef && typeof e.loadSeqRef.current === 'number') ? e.loadSeqRef.current : 0) + 1;
  if (e.loadSeqRef) e.loadSeqRef.current = seq;
  if (e.docRenderedSeqRef) e.docRenderedSeqRef.current = -1;
  if (e.pendingCaretRef) e.pendingCaretRef.current = null;
  if (e.structUndoRef) e.structUndoRef.current = [];
  if (e.structRedoRef) e.structRedoRef.current = [];
  if (e.undoRef) e.undoRef.current = [];
  if (e.redoRef) e.redoRef.current = [];
  if (e.lastStructAtRef) e.lastStructAtRef.current = 0;
  if (e.lastNativeAtRef) e.lastNativeAtRef.current = 0;
  if (e.lastConvertRef) e.lastConvertRef.current = null;
  if (e.compTimerRef && e.compTimerRef.current != null) { try { clearTimeout(e.compTimerRef.current) } catch (err) { } e.compTimerRef.current = null; }
  if (e.saveTimerRef && e.saveTimerRef.current != null) { try { clearTimeout(e.saveTimerRef.current) } catch (err) { } e.saveTimerRef.current = null; }
  if (e.composingRef) e.composingRef.current = false;
  if (e.pausedRef) e.pausedRef.current = false;
  if (e.dragRef) {
    const dg = e.dragRef.current;
    if (dg && typeof dg.detach === 'function') { try { dg.detach() } catch (err) { } }
    e.dragRef.current = null;
  }
  if (typeof e.clearNativeSelection === 'function') { try { e.clearNativeSelection() } catch (err) { } }
  const el = typeof e.docEl === 'function' ? e.docEl() : (e.docEl || (e.docRef && e.docRef.current));
  if (el) {
    try {
      if (typeof el.removeChild === 'function' && el.firstChild) { while (el.firstChild) el.removeChild(el.firstChild) }
      else if (typeof el.replaceChildren === 'function') el.replaceChildren();
      else if ('innerHTML' in el) el.innerHTML = '';
      else if ('textContent' in el) el.textContent = '';
    } catch (err) { }
  }
  const call = (fn, arg) => { if (typeof fn === 'function') fn(arg); };
  call(e.setBlocks, typeof e.emptyBlocks === 'function' ? e.emptyBlocks() : []);
  call(e.setSel, null);
  call(e.setFiltered, false);
  call(e.setFinding, false);
  call(e.setConflict, null);
  call(e.setHlRects, null);
  call(e.setStatus, '');
  call(e.setReady, true);
  call(e.setLoadedSeq, seq);
  return seq;
}

/* ------------------------------------------------------------------ */
/* 行的内容模型：一行 = 若干片段（文字 / 图片）                          */
/* ------------------------------------------------------------------ */

let imgSeq = 0;
const nextImgKey = () => 'i' + (++imgSeq);

const IMG_RE = /<img\b([^>]*?)\/?>/gi;

function attrOf(attrs, name) {
  const re = new RegExp(name + '\\s*=\\s*"([^"]*)"', 'i');
  const m = re.exec(attrs);
  if (m) return m[1];
  const re2 = new RegExp(name + "\\s*=\\s*'([^']*)'", 'i');
  const m2 = re2.exec(attrs);
  return m2 ? m2[1] : '';
}

/** 把一行 Markdown 拆成片段。 */
function parseLine(s) {
  const out = [];
  let last = 0;
  let m;
  IMG_RE.lastIndex = 0;
  while ((m = IMG_RE.exec(s)) !== null) {
    if (m.index > last) out.push({ t: 'text', v: s.slice(last, m.index) });
    out.push({ t: 'img', key: nextImgKey(), src: attrOf(m[1], 'src'), width: Number(attrOf(m[1], 'width')) || 0 });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ t: 'text', v: s.slice(last) });
  if (!out.length) out.push({ t: 'text', v: '' });
  return out;
}

/** 片段拼回一行 Markdown。 */
function serializeParts(parts) {
  let s = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.t === 'img') s += '<img src="' + p.src + '"' + (p.width ? ' width="' + Math.round(p.width) + '">' : '>');
    else s += p.v;
  }
  return s;
}

function partText(parts) {
  let s = '';
  for (let i = 0; i < parts.length; i++) if (parts[i].t === 'text') s += parts[i].v;
  return s;
}
function hasImg(parts) {
  for (let i = 0; i < parts.length; i++) if (parts[i].t === 'img') return true;
  return false;
}
function firstTextPart(parts) {
  return parts.length && parts[0].t === 'text' ? parts[0] : null;
}

/** 这一行是不是「只有图片、没别的内容」。 */
function isPureImage(parts) {
  if (!parts || !parts.length) return false;
  let img = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.t === 'img') { img++; continue }
    if (String(p.v || '').trim()) return false;
  }
  return img > 0;
}

/** 这一行是不是空的：没文字也没图片。 */
function isEmptyParts(parts) {
  if (!parts || !parts.length) return true;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.t === 'img') return false;
    if (String(p.v || '').trim()) return false;
  }
  return true;
}

/** 一行里的文字字符数（图片不算）。 */
function partsTextLen(parts) {
  let n = 0;
  for (let i = 0; i < parts.length; i++) if (parts[i].t === 'text') n += String(parts[i].v || '').length;
  return n;
}

/** 把两段片段接起来：空文字丢掉、相邻文字并成一段，免得越接越碎。 */
function concatParts(a, b) {
  const out = [];
  const push = (list) => {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (p.t === 'img') { out.push(p); continue }
      const v = String(p.v || '');
      if (!v) continue;
      const last = out[out.length - 1];
      if (last && last.t === 'text') last.v += v;
      else out.push({ t: 'text', v: v });
    }
  };
  push(a || []);
  push(b || []);
  if (!out.length) out.push({ t: 'text', v: '' });
  return out;
}

/**
 * 按光标把一行切成两半。info 就是 caretInfo 的结果。
 * 图片是整块归一侧，绝不切开。
 */
function splitPartsAt(parts, info) {
  const left = [];
  const right = [];
  let text = 0;
  let imgs = 0;
  let done = false;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (done) { right.push(p); continue }
    if (p.t === 'img') {
      if (imgs < info.imgBefore) { left.push(p); imgs++; }
      else { right.push(p); done = true }
      continue;
    }
    const v = String(p.v || '');
    if (text + v.length <= info.textOff) {
      if (v) left.push(p);
      text += v.length;
      continue;
    }
    const cut = Math.max(0, info.textOff - text);
    if (cut > 0) left.push({ t: 'text', v: v.slice(0, cut) });
    if (v.length > cut) right.push({ t: 'text', v: v.slice(cut) });
    text += v.length;
    done = true;
  }
  if (!left.length) left.push({ t: 'text', v: '' });
  if (!right.length) right.push({ t: 'text', v: '' });
  return [left, right];
}

/** 在「第 info.textOff 个文字字符、第 info.imgBefore 张图之后」插入几个片段。 */
function insertPartsAt(parts, info, add) {
  const out = [];
  let placed = false;
  const flush = () => {
    if (placed) return;
    for (let i = 0; i < add.length; i++) out.push(add[i]);
    placed = true;
  };
  let text = 0;
  let imgs = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (!placed) {
      if (p.t === 'img') {
        if (imgs >= info.imgBefore) flush();
        else imgs++;
      } else {
        const v = String(p.v || '');
        if (text + v.length > info.textOff) {
          const cut = Math.max(0, info.textOff - text);
          if (cut > 0) out.push({ t: 'text', v: v.slice(0, cut) });
          flush();
          if (v.length > cut) out.push({ t: 'text', v: v.slice(cut) });
          text += v.length;
          continue;
        }
        text += v.length;
      }
    }
    out.push(p);
  }
  flush();
  return concatParts(out, []);
}

/** 删掉第 n 张图（从 0 数），返回新片段和「删完光标该停在第几个文字字符」。 */
function dropImgAt(parts, n) {
  let seen = 0;
  let hit = -1;
  let textBefore = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.t === 'img') {
      if (seen === n) { hit = i; break }
      seen++;
    } else textBefore += String(p.v || '').length;
  }
  if (hit < 0) return null;
  const out = [];
  for (let i = 0; i < parts.length; i++) if (i !== hit) out.push(parts[i]);
  return { parts: concatParts(out, []), at: textBefore };
}

/**
 * 外链图片（http/https/blob/data）不落进正文：只留本机 images/ 里的图。
 * 返回 { parts, dropped }。
 */
function localizeParts(parts) {
  const out = [];
  let dropped = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.t === 'img') {
      if (/^images\//i.test(String(p.src || ''))) out.push(p);
      else dropped++;
      continue;
    }
    if (String(p.v || '')) out.push(p);
  }
  if (!out.length) out.push({ t: 'text', v: '' });
  return { parts: out, dropped: dropped };
}

/** 粘进来的一整行 → 一个块；行首带 `- [ ] ` 这类前缀就落成待办。 */
function blockFromLine(line, fallbackKind) {
  const s = String(line == null ? '' : line);
  const m = matchTodoPrefix(s);
  const body = m ? m.rest : s;
  const lp = localizeParts(parseLine(body));
  return {
    id: nextId(),
    kind: m ? 'todo' : (fallbackKind === 'todo' ? 'todo' : 'text'),
    done: m ? m.done : false,
    parts: lp.parts,
  };
}

/**
 * 富文本粘贴：只取文字。`<br>` 和块级标签当换行，样式与链接一律丢掉，
 * 图片（外链的）丢掉并记一笔，好提示「外链图片没有保存」。
 */
function htmlToText(html) {
  let dropped = 0;
  let s = String(html || '');
  s = s.replace(/<img\b[^>]*>/gi, () => { dropped++; return '' });
  s = s.replace(/<\s*br\s*\/?>/gi, '\n');
  s = s.replace(/<\/(p|div|li|h[1-6]|tr|section|article|blockquote|pre)\s*>/gi, '\n');
  s = s.replace(/<li\b[^>]*>/gi, '');
  s = s.replace(/<[^>]+>/g, '');
  s = s.replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/gi, '&');
  return { text: s, dropped: dropped };
}

/* ------------------------------------------------------------------ */
/* 三个键「该干什么」的纯判定                                           */
/* 判定和动手分开写：这样每个键的三态/四态都能单独测试，不会搅在 DOM 里   */
/* ------------------------------------------------------------------ */

/**
 * 回车：光标不在行尾 → 从光标处拆行；在行尾 → 下面续一个同类型的空块。
 *
 * - 空文本行回车也建行，可以连续堆空行；
 * - 空待办行回车仍是待办，不退出待办。退出待办只留两条路：顶栏第三个按钮、自定义快捷键（默认 Alt+T）。
 */
function enterPlan(info, parts, kind) {
  if (info && !info.atEnd) return 'split';
  return 'new-block';
}

/**
 * 退格（按优先级从上到下）：
 *   'del-img'        光标紧贴行内图片之后 → 先删掉那张图
 *   'browser'        不在行首 → 交给浏览器正常删字符
 *   'restore-prefix' 刚被自动转成待办的这一行 → 把刚敲的前缀文字还回来
 *   'todo-to-text'   行首的待办 → 只转普通行，内容与光标都不动
 *   'none'           行首、整篇第一块 → 什么都不做（不删到 0 块）
 *   'drop-line'      行首、空普通行 → 删掉这一行，光标落上一行行尾
 *   'merge'          行首、非空普通行 → 并入上一行，光标停拼接点
 */
function backspacePlan(info, parts, kind, hasPrev, freshConvert) {
  if (!info) return 'browser';
  if (info.beforeImg && info.imgBefore > 0) return 'del-img';
  if (!info.atStart) return 'browser';
  if (kind === 'todo') return (freshConvert && isEmptyParts(parts)) ? 'restore-prefix' : 'todo-to-text';
  if (!hasPrev) return 'none';
  return isEmptyParts(parts) ? 'drop-line' : 'merge';
}
/**
 * 行尾 Delete：
 *   'browser' 不在行尾 → 交给浏览器删字符
 *   'none'    本块是最后一块 → 不凭空造块
 *   'del-img' 下一块是纯图片块 → 只删那张图
 *   'merge'   并入下一块，光标停拼接点
 */
function deletePlan(info, hasNext, nextPureImage) {
  if (!info || !info.atEnd) return 'browser';
  if (!hasNext) return 'none';
  return nextPureImage ? 'del-img' : 'merge';
}

/**
 * 两行合并之后，这一行算「待办」还是「普通文字」、勾没勾。
 *
 * `a` = 留下来的那一行（合并结果写回它），`b` = 被并掉的那一行。
 * 规矩：**a 是个空行、而 b 是待办 → 认 b 的待办身份**；否则认 a 自己的。
 *
 * 合并时如果只搬文字（parts）、身份（kind/done）一律跟 a 走，空行吞掉下一行待办后勾选框会凭空消失。
 * 对称场景不受影响：待办行行尾 Delete 并下一行时，a 是待办、非空 → 仍然取 a，还是待办。
 */
function mergeKind(a, b) {
  const A = a || {};
  const B = b || {};
  if (isEmptyParts(A.parts) && B.kind === 'todo') {
    return { kind: 'todo', done: !!B.done };
  }
  const isTodo = A.kind === 'todo';
  return { kind: isTodo ? 'todo' : 'text', done: isTodo ? !!A.done : false };
}

/**
 * 光标是不是在这一行的**第一行 / 最后一行**（一行太长会折成好几行视觉行）。
 * ↑ 只有在第一行、↓ 只有在最后一行，才该跨到上一块 / 下一块；
 * 否则应该先在折行里上下走，交给浏览器。
 */
function caretAtVisualEdge(elTop, elBottom, caretTop, caretBottom, lineH, dir) {
  const lh = Number(lineH) > 0 ? Number(lineH) : 20;
  const et = Number(elTop);
  const eb = Number(elBottom);
  const ct = Number(caretTop);
  const cb = Number(caretBottom);
  /* 量不到（空行里折叠光标可能全是 0）→ 当作在边上，至少键盘还能用 */
  if (!isFinite(et) || !isFinite(eb) || !isFinite(ct) || !isFinite(cb) || (ct === 0 && cb === 0)) return true;
  if (dir < 0) return (ct - et) < lh * 0.5;
  return (eb - cb) < lh * 0.5;
}

/** 剪贴板纯文本 → 行数组：`\t` 转 4 空格、按 `\r?\n` 拆、末尾空行丢掉。 */
function pasteLines(text) {
  const clean = String(text || '').replace(/\t/g, '    ');
  const lines = clean.split(/\r?\n/);
  while (lines.length > 1 && !lines[lines.length - 1].trim()) lines.pop();
  return lines;
}

/**
 * 粘贴的排版：把拆好的行变成「这一块怎么改 + 下面插哪几块」。
 *   空行上粘   → 首行就是这一行的新内容（顺带按前缀规则转待办），其余行各成一块；
 *   行中间粘   → 首行拼到光标处，光标停拼接点，其余行各成一块插在下面。
 * 返回 { head, inserts, caretAt, emptyLine }。
 */
function planPaste(lines, info, parts, kind) {
  const first = lines.length ? lines[0] : '';
  const emptyLine = !info || (info.atStart && info.atEnd);
  const inserts = [];
  if (emptyLine) {
    for (let k = 1; k < lines.length; k++) inserts.push(blockFromLine(lines[k], kind));
    return { head: blockFromLine(first, kind), inserts: inserts, caretAt: 'end', emptyLine: true };
  }
  const half = splitPartsAt(parts, info);
  const mid = localizeParts(parseLine(first)).parts;
  const head = {
    id: nextId(),
    kind: kind,
    done: false,
    parts: concatParts(concatParts(half[0], mid), half[1]),
  };
  for (let k = 1; k < lines.length; k++) inserts.push(blockFromLine(lines[k], kind));
  return { head: head, inserts: inserts, caretAt: partsTextLen(half[0]) + first.length, emptyLine: false };
}

/** 从 contenteditable 的 DOM 里读回片段。stat 可选，用来记「丢了几张外链图」。 */
function readParts(el, stat) {
  const out = [];
  const pushText = (v) => {
    if (!v) return;
    const last = out[out.length - 1];
    if (last && last.t === 'text') last.v += v;
    else out.push({ t: 'text', v: v.replace(/\n/g, ' ') });
  };
  /* 只有本机 images/ 里的图才认；外链/blob/data 一律丢掉，绝不写出 <img src=""> */
  const pushImg = (src, width, key) => {
    const s = String(src || '');
    if (!/^images\//i.test(s)) { if (stat) stat.dropped = (stat.dropped || 0) + 1; return }
    out.push({ t: 'img', key: key || nextImgKey(), src: s, width: Number(width) || 0 });
  };
  const walk = (node) => {
    const kids = node.childNodes;
    for (let i = 0; i < kids.length; i++) {
      const n = kids[i];
      if (n.nodeType === 3) { pushText(n.nodeValue || ''); continue }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (n.getAttribute && n.getAttribute('data-qn-img') === '1') {
        pushImg(n.getAttribute('data-src'), n.getAttribute('data-width'), n.getAttribute('data-qn-key'));
      } else if (tag === 'IMG') {
        /* 从别处粘进来的裸 img 只有 src，回退读它 */
        pushImg(n.getAttribute('src') || n.getAttribute('data-src'), 0, null);
      } else if (tag === 'BR') {
        pushText(' ');
      } else {
        walk(n);
      }
    }
  };
  walk(el);
  if (!out.length) out.push({ t: 'text', v: '' });
  return out;
}

/** 造一个行内图片对象：contenteditable=false，浏览器当它一个整字符。 */
function makeImgNode(part, scope, onResize) {
  const wrap = document.createElement('span');
  wrap.className = 'qn-imgobj';
  wrap.setAttribute('contenteditable', 'false');
  wrap.setAttribute('data-qn-img', '1');
  wrap.setAttribute('data-qn-key', part.key || nextImgKey());
  wrap.setAttribute('data-src', part.src || '');
  wrap.setAttribute('data-width', String(part.width || 0));

  const img = document.createElement('img');
  img.loading = 'lazy';
  img.decoding = 'async';
  img.className = 'qn-imgobj-img';
  img.src = fileUrl(scope, part.src || '');
  img.draggable = false;
  img.alt = '';
  if (part.width) img.style.width = part.width + 'px';
  wrap.appendChild(img);

  /*
   * 四个角都是缩放手柄，**被拖的那个角跟着指针走**：
   * 右边两个角改宽度就行；左边两个角还要同步补一个 margin-left，
   * 否则左边缘不动、只有右边在长，手感与指针方向正好相反。
   * 最小 40px，最大不超过这一行的可用宽度。
   */
  const corners = [
    ['tl', 'nwse-resize', -1],
    ['tr', 'nesw-resize', 1],
    ['bl', 'nesw-resize', -1],
    ['br', 'nwse-resize', 1],
  ];
  for (let i = 0; i < corners.length; i++) {
    (function (cls, cursor, dir) {
      const hd = document.createElement('span');
      hd.className = 'qn-imgobj-h qn-imgobj-h-' + cls;
      hd.style.cursor = cursor;
      hd.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const startX = e.clientX;
        const startW = Number(wrap.getAttribute('data-width')) || img.getBoundingClientRect().width || 200;
        const startML = parseFloat(wrap.style.marginLeft) || 0;
        const host = wrap.parentElement;
        const maxW = Math.max(40, Math.round((host && host.clientWidth ? host.clientWidth : 600) - 8));
        const leftSide = dir < 0;
        let cur = Math.round(startW);
        const move = (ev) => {
          const delta = (ev.clientX - startX) * (leftSide ? -1 : 1);
          cur = Math.max(40, Math.min(maxW, Math.round(startW + delta)));
          img.style.width = cur + 'px';
          wrap.setAttribute('data-width', String(cur));
          if (leftSide) wrap.style.marginLeft = Math.round(startML + (startW - cur)) + 'px';
        };
        const up = () => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          if (typeof onResize === 'function') onResize(wrap.getAttribute('data-qn-key'), cur);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', up);
      });
      wrap.appendChild(hd);
    })(corners[i][0], corners[i][1], corners[i][2]);
  }
  return wrap;
}

/* ------------------------------------------------------------------ */
/* 文档模型                                                            */
/* ------------------------------------------------------------------ */

function parseDoc(text) {
  const out = [];
  const raw = String(text || '');
  const lines = raw.split(/\r?\n/);
  /*
   * serializeDoc 结尾固定补一个 '\n'，所以拆出来总会多一个空元素。
   * **只吃掉这一个**：既不能多（否则空行会一行一行被吃掉），
   * 也不能少（否则每读一次就凭空多一行空行）。
   * 剩下的空行一律落成一个空块 —— 空行必须存得住。
   */
  if (lines.length > 1 && lines[lines.length - 1] === '' && /\r?\n$/.test(raw)) lines.pop();
  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].replace(/\s+$/, '');
    if (!s.trim()) {
      out.push({ id: nextId(), kind: 'text', done: false, parts: [{ t: 'text', v: '' }] });
      continue;
    }
    const todo = /^\s*[-*]\s*\[([ xX])\]\s?([\s\S]*)$/.exec(s);
    if (todo) {
      out.push({ id: nextId(), kind: 'todo', done: todo[1].toLowerCase() === 'x', parts: parseLine(todo[2]) });
      continue;
    }
    out.push({ id: nextId(), kind: 'text', done: false, parts: parseLine(s) });
  }
  if (!out.length) out.push({ id: nextId(), kind: 'text', done: false, parts: [{ t: 'text', v: '' }] });
  return out;
}

function serializeDoc(blocks) {
  const lines = [];
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    const body = serializeParts(b.parts || []);
    if (b.kind === 'todo') lines.push('- [' + (b.done ? 'x' : ' ') + '] ' + body);
    else lines.push(body);
  }
  return lines.join('\n') + '\n';
}

/** 这一篇是不是「什么都没写」：纯空行、空待办都算没写。 */
function docIsEmpty(blocks) {
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (hasImg(b.parts || [])) return false;
    if (partText(b.parts || []).trim()) return false;
  }
  return true;
}

/**
 * 这一篇是不是「用户压根没动过」——用来决定「没写东西的那天不建文件」。
 *
 * 跟 docIsEmpty 的区别：**按过回车就算动过**。空行也得存进文件，
 * 否则一切换日期 / 刷新页面就没了。判据：新开的一篇永远只有一块，所以「不止一块」就等于按过回车。
 */
function docUntouched(blocks) {
  if (!blocks || !blocks.length) return true;
  if (blocks.length > 1) return false;
  const b = blocks[0];
  return b.kind !== 'todo' && isEmptyParts(b.parts);
}

/** 行首的待办标记：匹配上就转成待办。 */
function matchTodoPrefix(text) {
  let m = /^[-*]\s*\[\s*([xX ]?)\s*\]\s+/.exec(text);
  if (m) return { done: m[1].toLowerCase() === 'x', rest: text.slice(m[0].length) };
  m = /^\[\s*([xX ]?)\s*\]\s+/.exec(text);
  if (m) return { done: m[1].toLowerCase() === 'x', rest: text.slice(m[0].length) };
  m = /^[-*]\s+/.exec(text);
  if (m) return { done: false, rest: text.slice(m[0].length) };
  return null;
}

/* ================================================================== */
/* 单编辑框（整篇一个 contenteditable）—— 真正的 Markdown 文字逻辑      */
/* ================================================================== */
/*
 * 单编辑框架构：整篇只有 **一个** contenteditable（.qn-doc），一行 = 它内部一个
 * 普通块级 .qn-line；勾选框与图片是行内 contenteditable="false" 的原子元素。
 * 于是浏览器原生的跨行选择 / 撤销 / 输入法 / 双击选词 全部自动可用。
 *
 * 三条铁律（改这段代码前先读）：
 *   铁律 1  contenteditable **只在 .qn-doc 上**；.qn-line / .qn-box /
 *           .qn-imgobj 一律没有自己的 contenteditable="true"。
 *           只要出现第二个编辑宿主，浏览器就不再做跨宿主的选择/撤销/输入法。
 *   铁律 2  .qn-doc 的直接子元素**永远**只有 .qn-line（浏览器塞进来的野
 *           <div>/<font>/<p> 一律由 qnNormalizeDoc 规范化掉）。
 *   铁律 3  一行之内**不许有换行**：Enter = 新建一行；
 *           Shift+Enter 不做行内换行。
 *
 * 为什么勾选框放在**行的最后一个子节点**、并且**绝对定位**：
 *   放行首的话，光标可以落在它**前面**（DOM 偏移 0 就在它之前）——
 *   一打字文字就跑到勾选框前面去了；按退格还可能把勾选框本身删掉。
 *   放最后 + 脱离文档流（position:absolute 到左侧留白区）之后，
 *   正文从 .qn-line 的 padding-left 开始，光标偏移 0 天然就是「正文最前面」，
 *   **不存在「在勾选框前面」这个位置**；而且它不参与原生选区，
 *   不会出现「选中一片文字、勾选框被涂成蓝色」。
 */
const USE_SINGLE_EDITOR = true;

/** 行元素判定。 */
function qnIsLineEl(n) {
  return !!n && n.nodeType === 1 && !!n.classList && n.classList.contains('qn-line');
}
/** 勾选框元素判定（它是控件，不进正文，也不进选区）。 */
function qnIsBoxEl(n) {
  return !!n && n.nodeType === 1 && !!n.classList && n.classList.contains('qn-box');
}
/** 行内图片对象判定（原子元素）。 */
function qnIsImg(n) {
  return !!n && n.nodeType === 1 && !!n.classList && n.classList.contains('qn-imgobj');
}
/** 浏览器会塞进来的块级标签：出现在行里就说明「这里其实该是一行」。 */
const QN_BLOCK_TAGS = {
  DIV: 1, P: 1, TABLE: 1, UL: 1, OL: 1, LI: 1, H1: 1, H2: 1, H3: 1,
  H4: 1, H5: 1, H6: 1, BLOCKQUOTE: 1, PRE: 1, SECTION: 1, ARTICLE: 1, TR: 1,
};

/** 某个节点属于哪一行（没有就回 null）。 */
function qnLineOfNode(n) {
  try {
    if (!n) return null;
    if (n.nodeType === 1) return qnIsLineEl(n) ? n : (n.closest ? n.closest('.qn-line') : null);
    return n.parentElement && n.parentElement.closest ? n.parentElement.closest('.qn-line') : null;
  } catch (e) { return null }
}

/** .qn-doc 的直接子元素里的行（按 DOM 顺序）。 */
function qnLines(docEl) {
  const out = [];
  if (!docEl) return out;
  const kids = docEl.childNodes || [];
  for (let i = 0; i < kids.length; i++) if (qnIsLineEl(kids[i])) out.push(kids[i]);
  return out;
}

// 六点手柄只用伪元素绘制，不把控件混进可编辑内容、剪贴板和 Markdown。
function qnGripHit(x, y, rect, height) {
  return x >= rect.left - 18 && x < rect.left && y >= rect.top && y < rect.top + height;
}
function qnGripKind(kind) { return kind === 'todo' ? 'text' : 'todo' }
function qnLineKind(line) {
  return line && line.getAttribute && line.getAttribute('data-kind') === 'todo' ? 'todo' : 'text';
}
function qnLineDone(line) {
  return !!(line && line.getAttribute && line.getAttribute('data-done') === '1');
}
function qnBoxOf(line) {
  if (!line || !line.children) return null;
  for (let i = 0; i < line.children.length; i++) if (qnIsBoxEl(line.children[i])) return line.children[i];
  return null;
}

/**
 * 一行里「按顺序排好的行内内容」。
 * 勾选框跳过（它是控件）；<br> 跳过（空行占位）；未知内联元素**递归取内容**
 * （宁可丢样式，不可丢字）。
 */
function qnInlineItems(lineEl) {
  const out = [];
  const walk = (n) => {
    const kids = n.childNodes || [];
    for (let i = 0; i < kids.length; i++) {
      const c = kids[i];
      if (c.nodeType === 3) { out.push({ node: c, text: String(c.nodeValue || '') }); continue }
      if (c.nodeType !== 1) continue;
      if (qnIsBoxEl(c)) continue;
      if (qnIsImg(c)) { out.push({ node: c, img: true }); continue }
      if (c.tagName === 'BR') continue;
      walk(c);
    }
  };
  walk(lineEl);
  return out;
}

/** 这一行有没有真内容（有字或有图）。 */
function qnHasInline(line) {
  const items = qnInlineItems(line);
  for (let i = 0; i < items.length; i++) {
    if (items[i].img) return true;
    if (String(items[i].text || '').replace(/\u00A0/g, ' ').trim()) return true;
  }
  return false;
}

/**
 * 读一行的正文（DOM → Markdown 片段）。
 *
 * ① `\u00A0`（&nbsp;）必须还原成普通空格：浏览器会把行尾/连续空格存成 nbsp，
 *    不还原就会把 0xC2 0xA0 写进文件。
 * ② 勾选框跳过；③ 图片按 `data-src`/`data-width` 生成标签（**不是**读 img.src，
 *    那是 /dsh-qn/file?... 的代理地址）；④ <br> 不产出任何字符；
 * ⑤ 行尾空白一律去掉 —— 因为 parseDoc 读入时就去掉了，不去的话
 *    「写一次 → 读一次 → 再写一次」会越写越脏。
 */
function qnReadLineInline(lineEl) {
  let s = '';
  const items = qnInlineItems(lineEl);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.img) s += qnImgTagOf(it.node);
    else s += String(it.text || '').replace(/\u00A0/g, ' ');
  }
  return s.replace(/\s+$/, '');
}

/** 行内图片元素 → Markdown 标签（宽度 0 就不带 width，照抄 serializeParts 的口径）。 */
function qnImgTagOf(el) {
  const src = el.getAttribute('data-src') || '';
  const w = Number(el.getAttribute('data-width')) || 0;
  return '<img src="' + src + '"' + (w ? ' width="' + Math.round(w) + '">' : '>');
}

/**
 * 一行的行内文字（**不去行尾空白**）。
 * 专给「前缀识别」与「光标偏移比较」用：`- ` 这种前缀本身就以空格结尾，
 * 用去了行尾空白的 qnReadLineInline 去判，`- ` 会变成 `-`，前缀就永远识别不出来。
 */
function qnLineRawText(lineEl) {
  let s = '';
  const items = qnInlineItems(lineEl);
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.img) s += '\uFFFC';                 /* 图片占一个位置（不参与前缀匹配） */
    else s += String(it.text || '').replace(/\u00A0/g, ' ');
  }
  return s;
}

/** 一行 DOM → Markdown 一行（含待办前缀；空待办是 `- [ ] ` 带一个尾空格）。 */
function qnSerializeLineEl(lineEl) {
  const body = qnReadLineInline(lineEl);
  if (qnLineKind(lineEl) === 'todo') return '- [' + (qnLineDone(lineEl) ? 'x' : ' ') + '] ' + body;
  return body;
}

/* ------------------------------------------------------------------ */
/* 按选区切片（复制 / 剪切用）                                          */
/* ------------------------------------------------------------------ */

/**
 * 一行的「单位总数」：文字按字符数、图片算 1 格。
 * 与 `qnOffsetIn` / `qnRangeAtOffset` 用的是**同一套坐标**，别另立一套。
 */
function qnItemsUnits(items) {
  let n = 0;
  for (let i = 0; i < (items || []).length; i++) {
    const it = items[i];
    n += it.img ? 1 : String(it.text || '').length;
  }
  return n;
}

/** 待办前缀（`- [ ] ` / `- [x] `）；普通行回空串。 */
function qnTodoPrefixOf(lineEl) {
  if (qnLineKind(lineEl) !== 'todo') return '';
  return '- [' + (qnLineDone(lineEl) ? 'x' : ' ') + '] ';
}

/**
 * ★ 纯函数：把一行的行内 items **按单位区间** `[from,to)` 切成一段 Markdown。
 *
 * 规则：
 *   ① **文字**：只取与 `[from,to)` 相交的那一段子串。
 *   ② **图片**：图片在单位坐标里只占 **1 格**（`qnOffsetIn` 就是这么算的），
 *      所以「选区碰到这张图」＝这张图被选中 → **整块带上**。
 *      图片是不可分割的原子元素，**绝不切成半张**。
 *      （选区边界落在图片内部时，`qnOffsetIn` 会把它归到图片前/后的整数格。）
 *   ③ `\u00A0`（&nbsp;）还原成普通空格：浏览器会把连续/行尾空格存成 nbsp，
 *      不还原就会把 0xC2 0xA0 复制出去（与 `qnReadLineInline` 同一口径）。
 *   ④ **切到行尾时去掉行尾空白**：这样「整行」的输出与 `qnSerializeLineEl` 逐字节一致；
 *      **行中间切片不动空白**（要等于用户选的那部分）。
 *   ⑤ `prefix` 由调用方给，**只有「从行首开始选」才给** —— 行内中间选中的片段不带 `- [ ] `。
 *
 * @param items  `qnInlineItems()` 的结果（`{node,text}` 或 `{node,img:true}`）
 * @param from   起始单位偏移（含）
 * @param to     结束单位偏移（不含）
 * @param prefix '' 或 '- [ ] ' / '- [x] '
 * @returns      Markdown 片段
 */
function qnSliceItemsMarkdown(items, from, to, prefix) {
  const list = items || [];
  const total = qnItemsUnits(list);
  const a = Math.max(0, Math.min(Math.round(Number(from) || 0), total));
  const b = Math.max(a, Math.min(Math.round(Number(to) || 0), total));
  let out = '';
  let acc = 0;
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    if (it.img) {
      if (a <= acc && acc < b) out += qnImgTagOf(it.node);   /* 整块进或整块不进 */
      acc += 1;
      continue;
    }
    const text = String(it.text || '').replace(/\u00A0/g, ' ');
    const len = text.length;
    const s = Math.max(a, acc);
    const e = Math.min(b, acc + len);
    if (s < e) out += text.slice(s - acc, e - acc);
    acc += len;
  }
  if (b >= total) out = out.replace(/\s+$/, '');   /* 切到行尾：与整行序列化对齐（规则④） */
  return (prefix || '') + out;
}

/** 一行 DOM + 单位区间 → Markdown 片段；前缀按「是否从行首开始选」决定。 */
function qnSliceLineMarkdown(lineEl, from, to) {
  const items = qnInlineItems(lineEl);
  const prefix = (Math.round(Number(from) || 0) <= 0) ? qnTodoPrefixOf(lineEl) : '';
  return qnSliceItemsMarkdown(items, from, to, prefix);
}

/**
 * 在一行里**按单位区间删掉** `[from,to)` 的内容：文字删子串、图片整块删。
 * 勾选框不参与（它是控件，不在单位坐标里）。
 *
 * 顺序讲究：**先删图片再改文字** —— 图片与文字节点是兄弟，删图片不影响
 * 各文字节点内部的偏移；反过来也一样。偏移都是删除前算好的。
 */
function qnDeleteUnitsInLine(lineEl, items, from, to) {
  let acc = 0;
  const imgs = [];
  const texts = [];
  for (let i = 0; i < (items || []).length; i++) {
    const it = items[i];
    if (it.img) {
      if (from <= acc && acc < to) imgs.push(it.node);
      acc += 1;
      continue;
    }
    const len = String(it.text || '').length;
    const s = Math.max(from, acc);
    const e = Math.min(to, acc + len);
    if (s < e) texts.push({ node: it.node, s: s - acc, e: e - acc });
    acc += len;
  }
  for (let i = 0; i < imgs.length; i++) {
    const nd = imgs[i];
    if (nd && nd.parentNode) nd.parentNode.removeChild(nd);
  }
  for (let i = 0; i < texts.length; i++) {
    const ed = texts[i];
    const v = String(ed.node.nodeValue || '');
    ed.node.nodeValue = v.slice(0, ed.s) + v.slice(ed.e);
  }
  try { lineEl.normalize() } catch (e) { }   /* 合并相邻文字节点、清掉空的（纯整洁，不改语义） */
  qnFinishLine(lineEl);
}

/**
 * ★ 把原生选区那一段**按单位精确删掉**（剪切用）。
 *
 * 与复制的硬约定：**删掉的部分必须正好等于复制出去的部分** ——
 * 所以这里**不走「删整行」**，而是逐行删 `[from,to)`：
 *   · 整行都被选中（`from<=0 && to>=该行总长`）→ 删掉整行元素；
 *   · 否则只删行内那一段。
 *
 * ⚠️ **首尾两行不合并**（有意为之）：删完首行剩「选区起点之前」、末行剩「选区终点之后」，
 * 各自还是一条独立行。这样**绝不丢内容**、也不改行的种类（待办/普通）。
 *
 * @returns 无（光标已经放好）
 */
function qnDeleteSelectionUnits(docEl, r) {
  if (!docEl || !r) return;
  const lines = r.lines || [];
  const n = lines.length;
  for (let i = 0; i < n; i++) {
    const line = lines[i];
    if (!line || !line.parentNode) continue;
    const items = qnInlineItems(line);
    const total = qnItemsUnits(items);
    const from = (i === 0) ? r.sOff : 0;
    const to = (i === n - 1) ? r.eOff : total;
    if (from <= 0 && to >= total) {
      line.parentNode.removeChild(line);          /* 整行被选中 → 整行删掉 */
      continue;
    }
    qnDeleteUnitsInLine(line, items, from, to);
  }
  /* 至少留一行（全删光时补一个空普通行），跟别处的兜底口径一致 */
  if (!qnLines(docEl).length) {
    const nl = qnNewLine('text', false);
    qnFinishLine(nl);
    docEl.appendChild(nl);
  }
  /* 光标：优先落在「选区起点那一行」的起点偏移；那一行被整行删了就落到它原来的位置 */
  const left = qnLines(docEl);
  const sLine = lines[0];
  let target = null;
  let off = 0;
  if (sLine && sLine.parentNode === docEl) {
    target = sLine;
    off = Math.min(Math.max(0, r.sOff), qnItemsUnits(qnInlineItems(sLine)));
  } else {
    target = left[Math.max(0, Math.min(left.length - 1, r.lo))];
    off = 0;
  }
  if (target) qnPlaceCaretInLine(target, off);
}

/**
 * 整篇 DOM → Markdown 文本。**这是唯一的「DOM → 状态」入口**（I5）。
 * 与 serializeDoc(parseDoc(t)) 逐字节一致。
 */
function serializeDocDom(docEl) {
  const lines = [];
  if (docEl) {
    const kids = docEl.childNodes || [];
    for (let i = 0; i < kids.length; i++) {
      const c = kids[i];
      if (qnIsLineEl(c)) { lines.push(qnSerializeLineEl(c)); continue }
      /* 规范化之前偶尔会有游离的裸文本：只取有内容的，别把它丢了 */
      if (c.nodeType === 3) {
        const t = String(c.nodeValue || '').replace(/\u00A0/g, ' ');
        if (t.trim()) lines.push(t.replace(/\s+$/, ''));
      }
    }
  }
  if (!lines.length) lines.push('');
  return lines.join('\n') + '\n';
}

/** 勾选框元素：contenteditable=false + role=checkbox，绝对定位在行左侧留白区。 */
function qnMakeBoxEl(done) {
  const box = document.createElement('span');
  box.className = 'qn-box' + (done ? ' qn-on' : '');
  box.title = tr("box.title");
  box.setAttribute('contenteditable', 'false');
  box.setAttribute('role', 'checkbox');
  box.setAttribute('aria-checked', done ? 'true' : 'false');
  box.setAttribute('tabindex', '-1');
  return box;
}

/** 建一个空行骨架（内容后面再填）。 */
function qnNewLine(kind, done) {
  const line = document.createElement('div');
  line.className = 'qn-line';
  line.setAttribute('data-kind', kind === 'todo' ? 'todo' : 'text');
  if (kind === 'todo') line.setAttribute('data-done', done ? '1' : '0');
  return line;
}

/**
 * 收尾一行，保证三条不变式：
 *   ① 没有内容 → 补一个 <br> 占位（否则空行塌掉、点不进光标）；
 *   ② 待办行 → 恰好一个勾选框，且**必须是最后一个子节点**；
 *   ③ 普通行 → 不许留勾选框。
 */
function qnFinishLine(line) {
  if (!line) return;
  const kind = qnLineKind(line);
  let box = qnBoxOf(line);
  if (kind !== 'todo' && box) { line.removeChild(box); box = null }
  if (!qnHasInline(line)) {
    const br = document.createElement('br');
    if (box) line.insertBefore(br, box); else line.appendChild(br);
  }
  if (kind === 'todo') {
    if (!box) line.appendChild(qnMakeBoxEl(qnLineDone(line)));
    else if (line.lastChild !== box) line.appendChild(box);   /* 勾选框必须最后 */
  }
}

/** 把一行的正文清空（保留勾选框）。 */
function qnClearLineContent(line) {
  const kids = Array.prototype.slice.call(line.childNodes);
  for (let i = 0; i < kids.length; i++) if (!qnIsBoxEl(kids[i])) line.removeChild(kids[i]);
}

/** 去掉行里所有 <br> 占位（准备往这行放内容时用；<br> 不参与序列化，删了不影响）。 */
function qnDropBr(line) {
  const kids = Array.prototype.slice.call(line.childNodes);
  for (let i = 0; i < kids.length; i++) if (kids[i].nodeType === 1 && kids[i].tagName === 'BR') line.removeChild(kids[i]);
}

/** 往行尾（勾选框之前）放一个节点。 */
function qnAppendNode(line, node) {
  qnDropBr(line);
  const box = qnBoxOf(line);
  if (box) line.insertBefore(node, box); else line.appendChild(node);
}

/** 往行尾追加一段文字。 */
function qnAppendText(line, s) {
  if (!s) return;
  qnAppendNode(line, document.createTextNode(s));
}

/** 把 src 行的正文整体搬到 dst 行尾（节点直接搬，图片的拖拽手柄跟着走）。 */
function qnAppendLineContent(dst, src) {
  const items = qnInlineItems(src);
  for (let i = 0; i < items.length; i++) qnAppendNode(dst, items[i].node);
}

/** 行内偏移：从行首数起，图片算 1 个单位，勾选框与 <br> 不算。 */
function qnOffsetIn(lineEl, node, nodeOff) {
  /*
   * 光标直接落在**行容器本身**上（不是落在文字节点里）时也要算对：
   * 图片是 contenteditable=false 的原子元素，光标经常停在 `.qn-line` 这个 DIV 上，
   * 偏移指的是「第几个子节点」。这里按子节点数一遍。
   */
  if (node === lineEl) {
    const kids = lineEl.childNodes || [];
    let acc = 0;
    const upto = Math.max(0, Math.min(Number(nodeOff) || 0, kids.length));
    for (let i = 0; i < upto; i++) {
      const c = kids[i];
      if (c.nodeType === 3) acc += String(c.nodeValue || '').length;
      else if (c.nodeType === 1) {
        if (qnIsBoxEl(c) || c.tagName === 'BR') continue;
        if (qnIsImg(c)) acc += 1;
        else acc += qnInlineItems(c).reduce(function (n, it) { return n + (it.img ? 1 : String(it.text || '').length) }, 0);
      }
    }
    return acc;
  }
  const items = qnInlineItems(lineEl);
  let acc = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.img) { acc += 1; continue }
    if (it.node === node) return acc + Math.max(0, Math.min(Number(nodeOff) || 0, it.text.length));
    acc += it.text.length;
  }
  return acc;
}

/** 行内偏移 → DOM 落点（把光标放回去用）。 */
function qnRangeAtOffset(lineEl, off) {
  const items = qnInlineItems(lineEl);
  let acc = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    if (it.img) {
      if (off <= acc) return { before: it.node };
      if (off === acc + 1) return { after: it.node };
      acc += 1;
      continue;
    }
    const len = it.text.length;
    if (off <= acc + len) return { node: it.node, off: Math.max(0, off - acc) };
    acc += len;
  }
  return { end: true };
}

/** 把光标放进某一行的某个偏移。 */
function qnPlaceCaretInLine(lineEl, off) {
  try {
    if (!lineEl) return;
    const sel = window.getSelection();
    if (!sel) return;
    const at = qnRangeAtOffset(lineEl, Math.max(0, Number(off) || 0));
    const r = document.createRange();
    if (at.node) { r.setStart(at.node, at.off); r.collapse(true) }
    else if (at.before) { r.setStartBefore(at.before); r.collapse(true) }
    else if (at.after) { r.setStartAfter(at.after); r.collapse(true) }
    else { r.selectNodeContents(lineEl); r.collapse(false) }
    sel.removeAllRanges();
    sel.addRange(r);
  } catch (e) { }
}

/**
 * 光标紧贴着的那张行内图片（没有就回 null）。
 * 用来实现「图后按退格一次删掉整张图」：图片是 contenteditable=false 的原子元素，
 * 光标通常停在 .qn-line 这个容器里、偏移指向图片后面那个位置。
 */
function qnImgBeforeCaret(line) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    if (!r.collapsed) return null;
    const node = r.startContainer;
    const off = r.startOffset;
    let prev = null;
    if (node.nodeType === 1) {
      prev = node.childNodes[off - 1] || null;
    } else if (node.nodeType === 3) {
      if (off > 0) return null;                 /* 文字节点中间：前面是字，不是图 */
      prev = node.previousSibling;
    }
    /* 跳过空的文本节点（浏览器偶尔会留一个） */
    while (prev && prev.nodeType === 3 && !String(prev.nodeValue || '').length) prev = prev.previousSibling;
    return (prev && qnIsImg(prev)) ? prev : null;
  } catch (e) { return null }
}

/** 当前光标在第几行、行内第几个字符（重建 DOM 后要把光标放回来的依据）。 */function qnCaretInfo(docEl) {
  const cur = qnCurrentLine(docEl);
  if (!cur) return null;
  const lines = qnLines(docEl);
  return { line: lines.indexOf(cur.line), off: cur.off };
}

/** 当前光标所在的 { line, off, text }；拿不到回 null。 */
function qnCurrentLine(docEl) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount) return null;
    const r = sel.getRangeAt(0);
    let line = qnLineOfNode(r.startContainer);
    if (!line && docEl && docEl.contains && docEl.contains(r.startContainer)) {
      const lines = qnLines(docEl);
      line = lines[Math.min(Number(r.startOffset) || 0, lines.length - 1)] || lines[0] || null;
    }
    if (!line || (docEl && !docEl.contains(line))) return null;
    return { line: line, off: qnOffsetIn(line, r.startContainer, r.startOffset), text: qnLineRawText(line) };
  } catch (e) { return null }
}

/** 按「行号 + 行内偏移」落光标（重建 DOM 之后用）。 */
function qnPlaceCaretAt(docEl, lineIdx, off) {
  const lines = qnLines(docEl);
  if (!lines.length) return;
  const i = Math.max(0, Math.min(lines.length - 1, Number(lineIdx) || 0));
  qnPlaceCaretInLine(lines[i], off);
}

/** 改一行的身份（普通 ⇄ 待办），顺带把勾选框补/去干净。 */
function qnSetLineKind(line, kind, done) {
  if (!line) return;
  line.setAttribute('data-kind', kind === 'todo' ? 'todo' : 'text');
  if (kind === 'todo') line.setAttribute('data-done', done ? '1' : '0');
  else line.removeAttribute('data-done');
  qnFinishLine(line);
}

/** 一行的身份 + 正文，转成 mergeKind 认的形状（合并两行时定身份用）。 */
function qnLineAsBlock(line) {
  return { kind: qnLineKind(line), done: qnLineDone(line), parts: [{ t: 'text', v: qnReadLineInline(line) }] };
}

/** 在 line 下面插一个新行（身份跟着原行走）。 */
function qnInsertLineAfter(line, kind, done) {
  const nl = qnNewLine(kind, done);
  qnFinishLine(nl);
  if (line && line.parentNode) line.parentNode.insertBefore(nl, line.nextSibling);
  return nl;
}

/**
 * 从光标处把一行拆成两行：前一半留在原行，后一半进新行（放在原行下面）。
 * 新行的 data-kind 跟原行一致。
 */
function qnSplitLineAt(line, off) {
  const kind = qnLineKind(line);
  const done = qnLineDone(line);
  const nl = qnNewLine(kind, done);
  const items = qnInlineItems(line);
  let acc = 0;
  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const len = it.img ? 1 : it.text.length;
    if (acc >= off) { nl.appendChild(it.node); acc += len; continue }
    if (acc + len <= off) { acc += len; continue }
    /* 落在某个文字节点中间：从中间切开 */
    const cut = off - acc;
    const node = it.node;
    const tail = String(node.nodeValue || '').slice(cut);
    node.nodeValue = String(node.nodeValue || '').slice(0, cut);
    nl.appendChild(document.createTextNode(tail));
    acc += len;
  }
  line.parentNode.insertBefore(nl, line.nextSibling);
  qnFinishLine(line);
  qnFinishLine(nl);
  return nl;
}

/**
 * 规范化：把浏览器塞进来的野 DOM 收干净（只做这几件事，别扩大）。
 *   N1  .qn-doc 的直接子元素出现非 .qn-line → 包进一个 .qn-line（纯空白文本直接删）
 *   N2  行里出现块级元素（浏览器把 <div> 塞进了行里）→ 拆成独立的一行
 *   N3  行里有非首尾的 <br> → 拆行
 *   N4  只有一个 <br> 的行 → 保留（这就是空行）
 *   N5  行内出现浏览器加的 contenteditable → 摘掉
 *   N6  文本里的 \u00A0 **不在这里改**（序列化时再还原，在 DOM 里改会动光标）
 *   N7  首行/末行的空白行 **不删**（用户要空行）
 *
 * 红线：**尽量不动 DOM**。返回值 = 有没有真的改过；没改就一个字节都不碰，
 * 否则每次打字都会闪、会丢光标。
 */
function qnNormalizeDoc(docEl) {
  if (!docEl) return false;
  let changed = false;

  /* N1 */
  const kids = Array.prototype.slice.call(docEl.childNodes);
  for (let i = 0; i < kids.length; i++) {
    const n = kids[i];
    if (qnIsLineEl(n)) continue;
    if (n.nodeType === 3) {
      const t = String(n.nodeValue || '').replace(/\u00A0/g, ' ');
      if (!t.trim()) { docEl.removeChild(n); changed = true; continue }
      const line = qnNewLine('text', false);
      line.appendChild(document.createTextNode(t.replace(/\s+$/, '')));
      docEl.insertBefore(line, n);
      docEl.removeChild(n);
      qnFinishLine(line);
      changed = true;
      continue;
    }
    if (n.nodeType === 1) {
      const line = qnNewLine('text', false);
      while (n.firstChild) line.appendChild(n.firstChild);
      docEl.insertBefore(line, n);
      docEl.removeChild(n);
      qnFinishLine(line);
      changed = true;
    }
  }

  /* N2 / N3 / N5 */
  const lines = qnLines(docEl);
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].parentNode && qnFlattenLine(lines[i])) changed = true;
  }
  return changed;
}

/** 找出这一行里第一个「该断行」的位置：块级元素，或后面还有内容的 <br>。 */
function qnFindSplitPoint(line) {
  const kids = Array.prototype.slice.call(line.childNodes);
  let seen = false;
  for (let i = 0; i < kids.length; i++) {
    const c = kids[i];
    if (c.nodeType === 3) { if (String(c.nodeValue || '').replace(/\u00A0/g, '').length) seen = true; continue }
    if (c.nodeType !== 1) continue;
    if (qnIsBoxEl(c)) continue;
    if (qnIsImg(c)) { seen = true; continue }
    if (c.tagName === 'BR') { if (seen) return { node: c } ; continue }
    if (QN_BLOCK_TAGS[c.tagName]) return { node: c, block: true };
    seen = true;
  }
  return null;
}

/** 把一行里的「断点」拆开：断点之前留本行，之后的进新行。 */
function qnFlattenLine(line) {
  let changed = false;
  let guard = 0;
  while (guard++ < 50) {
    const sp = qnFindSplitPoint(line);
    if (!sp) break;
    const nl = qnNewLine(qnLineKind(line), qnLineDone(line));
    const node = sp.node;
    if (sp.block) { while (node.firstChild) nl.appendChild(node.firstChild) }
    let sib = node.nextSibling;
    node.parentNode.removeChild(node);
    while (sib) { const nx = sib.nextSibling; nl.appendChild(sib); sib = nx }
    line.parentNode.insertBefore(nl, line.nextSibling);
    qnFinishLine(line);
    qnFinishLine(nl);
    changed = true;
  }
  /* N5：行内不许有 contenteditable（勾选框与图片自己那份要留着） */
  try {
    const all = line.querySelectorAll ? line.querySelectorAll('[contenteditable]') : [];
    for (let i = 0; i < all.length; i++) {
      if (qnIsBoxEl(all[i]) || qnIsImg(all[i])) continue;
      all[i].removeAttribute('contenteditable');
      changed = true;
    }
  } catch (e) { }
  return changed;
}

/** 整篇空不空（只有一块、且是空普通行）→ 决定要不要显示「写点什么」。 */
function qnUpdateBlank(docEl) {
  try {
    if (!docEl) return;
    const lines = qnLines(docEl);
    const blank = lines.length === 1 && qnLineKind(lines[0]) === 'text' && !qnHasInline(lines[0]);
    if (blank) docEl.classList.add('qn-blank'); else docEl.classList.remove('qn-blank');
  } catch (e) { }
}

/** 整篇 DOM → 行元素数组，供批量操作用。 */
function qnSelectedLines(docEl) {
  try {
    const sel = window.getSelection();
    if (!sel || !sel.rangeCount || sel.isCollapsed) return null;
    const r = sel.getRangeAt(0);
    const a = qnLineOfNode(r.startContainer);
    const b = qnLineOfNode(r.endContainer);
    if (!a || !b || !docEl.contains(a) || !docEl.contains(b)) return null;
    const kids = qnLines(docEl);
    const i0 = kids.indexOf(a), i1 = kids.indexOf(b);
    if (i0 < 0 || i1 < 0) return null;
    const lo = Math.min(i0, i1), hi = Math.max(i0, i1);
    const sLine = i0 <= i1 ? a : b, eLine = i0 <= i1 ? b : a;
    const sNode = i0 <= i1 ? r.startContainer : r.endContainer;
    const sOff = i0 <= i1 ? r.startOffset : r.endOffset;
    const eNode = i0 <= i1 ? r.endContainer : r.startContainer;
    const eOff = i0 <= i1 ? r.endOffset : r.startOffset;
    return {
      lo: lo, hi: hi, rows: hi - lo + 1, lines: kids.slice(lo, hi + 1),
      sLine: sLine, sOff: qnOffsetIn(sLine, sNode, sOff),
      eLine: eLine, eOff: qnOffsetIn(eLine, eNode, eOff),
    };
  } catch (e) { return null }
}

/**
 * 按 {sLine,sOff}–{eLine,eOff} 把原生选区重建回来。
 * **本插件自己改 DOM 会让原生选区失效**（浏览器会把 selection 重置），
 * 所以每个批量操作都必须「先算好选区 → 再改 DOM → 再重建选区」。
 */
function qnRestoreSelection(docEl, sel) {
  try {
    if (!sel) return;
    const kids = qnLines(docEl);
    const a = kids.indexOf(sel.sLine), b = kids.indexOf(sel.eLine);
    if (a < 0 || b < 0) return;
    const ra = qnRangeAtOffset(kids[a], sel.sOff);
    const rb = qnRangeAtOffset(kids[b], sel.eOff);
    const mk = (at, line) => {
      const r = document.createRange();
      if (at.node) { r.setStart(at.node, at.off); r.collapse(true) }
      else if (at.before) { r.setStartBefore(at.before); r.collapse(true) }
      else if (at.after) { r.setStartAfter(at.after); r.collapse(true) }
      else { r.selectNodeContents(line); r.collapse(false) }
      return r;
    };
    const r0 = mk(ra, kids[a]);
    const r1 = mk(rb, kids[b]);
    const s = window.getSelection();
    if (!s) return;
    s.removeAllRanges();
    s.setBaseAndExtent(r0.startContainer, r0.startOffset, r1.startContainer, r1.startOffset);
  } catch (e) { }
}

/** 建一行并填好内容（Markdown 块 → 行元素）。 */
function qnBuildLineEl(b, scope, onResize) {
  const kind = b && b.kind === 'todo' ? 'todo' : 'text';
  const line = qnNewLine(kind, b && b.done);
  const parts = (b && b.parts) || [];
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p.t === 'img') line.appendChild(makeImgNode(p, scope, onResize));
    else if (p.v) line.appendChild(document.createTextNode(p.v));
  }
  qnFinishLine(line);
  return line;
}

/**
 * 整篇 Markdown → DOM。**这是新架构唯一的「状态 → DOM」入口**（I4）。
 * 只在「换文档 / 冲突重载 / 撤销 / 另存为」时调用，打字期间一次都不调。
 */
function buildDocDom(docEl, text, scope, onResize) {
  if (!docEl) return docEl;
  docEl.textContent = '';
  const blocks = parseDoc(text);
  for (let i = 0; i < blocks.length; i++) docEl.appendChild(qnBuildLineEl(blocks[i], scope, onResize));
  if (!docEl.children.length) docEl.appendChild(qnBuildLineEl({ kind: 'text', done: false, parts: [{ t: 'text', v: '' }] }, scope, onResize));
  return docEl;
}

/**
 * 单编辑框宿主：React 只渲染一个**空壳**，内容全部由 effect 灌进去。
 * 这就是不变量 I2：打字期间 React 不参与，DOM 是唯一真源。
 *
 * ⚠️ 这里**故意不写 onBeforeInput**：React 的 onBeforeInput 是**自己合成的**
 * （BeforeInputEventPlugin 靠 keypress / textInput / compositionend 拼出来），
 * 它**收不到** `insertParagraph` 这类原生 inputType —— 按回车时
 * 原生 beforeinput 的冒泡阶段 defaultPrevented 仍是 false，也就是处理器根本没跑。
 * 所以键盘接管一律走**原生 beforeinput 监听**（在下面的 effect 里挂到 .qn-doc 上）。
 */
function DocHost(props) {
  return h('div', {
    ref: props.hostRef,
    className: 'qn-doc', tabIndex: 0, 'aria-readonly': props.readOnly,
    contentEditable: props.readOnly ? 'false' : 'true',
    suppressContentEditableWarning: true,
    spellCheck: false,
    role: 'textbox',
    'aria-multiline': 'true',
    onKeyDown: props.onKeyDown,
    onInput: props.onInput,
    onPaste: props.onPaste,
    onCopy: props.onCopy,
    onCut: props.onCut,
    onCompositionStart: props.onCompStart,
    onCompositionUpdate: props.onCompUpdate,
    onCompositionEnd: props.onCompEnd,
    onPointerDown: props.onPointerDown,
    onBlur: props.onBlur,
  });
}

/* ------------------------------------------------------------------ */
/* 当前会话                                                            */
/* ------------------------------------------------------------------ */

function findCurrentSession(ctx) {
  try {
    const sessions = ctx.get('sessions');
    if (sessions && sessions.list && typeof sessions.list.getSnapshot === 'function') {
      const snap = sessions.list.getSnapshot();
      const ids = (snap && snap.ids) || [];
      for (let i = 0; i < ids.length; i++) {
        try {
          const info = sessions.retainInfo(ids[i]).getSnapshot();
          const n = info && info.retainedBy ? info.retainedBy.mainView : 0;
          if ((n || 0) > 0) return ids[i];
        } catch (e) { }
      }
    }
  } catch (e) { }
  return null;
}

function sessionTitleOf(ctx, id) {
  if (!id) return '';
  try {
    const snap = ctx.get('sessions').list.getSnapshot();
    const row = snap && snap.byId ? snap.byId[id] : null;
    if (!row) return '';
    return row.title || row.name || row.summary || '';
  } catch (e) {
    return '';
  }
}

/* ------------------------------------------------------------------ */
/* 图标                                                                */
/* ------------------------------------------------------------------ */

function svg(paths, size) {
  const s = size || 16;
  return h('svg', {
    className: 'qn-ico',
    width: s, height: s, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round',
    'aria-hidden': 'true', focusable: 'false',
  }, paths.map((d, i) => h('path', { key: i, d })));
}

/* 所有图标都按同一个 16×16 画布、同一套墨迹范围（约 3.6~12.4）来画，
   这样它们并排时大小一致、水平中线也对得上。 */
const ICON = {
  /** 设置：横向三个点 */
  dots: () => h('svg', {
    className: 'qn-ico', width: 16, height: 16, viewBox: '0 0 16 16',
    fill: 'currentColor', 'aria-hidden': 'true', focusable: 'false',
  }, [
    h('circle', { key: 0, cx: 3.7, cy: 8, r: 1.35 }),
    h('circle', { key: 1, cx: 8, cy: 8, r: 1.35 }),
    h('circle', { key: 2, cx: 12.3, cy: 8, r: 1.35 }),
  ]),
  swap: () => svg(['M3.6 6.2h8.4l-2.1-2.1', 'M12.4 9.8H4l2.1 2.1']),
  chevLeft: () => svg(['M9.8 4.6L6.4 8l3.4 3.4']),
  chevRight: () => svg(['M6.2 4.6L9.6 8l-3.4 3.4']),
  cal: () => svg([
    'M3.6 6.6a1.6 1.6 0 0 1 1.6-1.6h5.6a1.6 1.6 0 0 1 1.6 1.6v4.2a1.6 1.6 0 0 1-1.6 1.6H5.2a1.6 1.6 0 0 1-1.6-1.6z',
    'M3.6 8.6h8.8', 'M6.2 3.6v2.4', 'M9.8 3.6v2.4',
  ]),
  check: () => svg(['M3.8 8l3 3L12.2 5.2'], 10),
  /** 待办：带勾的方框 */
  todo: () => svg([
    'M3.4 5.2a1.9 1.9 0 0 1 1.9-1.9h5.4a1.9 1.9 0 0 1 1.9 1.9v5.6a1.9 1.9 0 0 1-1.9 1.9H5.3a1.9 1.9 0 0 1-1.9-1.9z',
    'M5.5 8.2l1.8 1.8 3.4-3.9',
  ]),
  trash: () => svg([
    'M3.8 5h8.4',
    'M6.5 5V4a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1',
    'M5.2 5l.6 6.4a1.5 1.5 0 0 0 1.5 1.4h1.4a1.5 1.5 0 0 0 1.5-1.4L10.8 5',
  ]),
  /** 恢复默认：一个转圈的箭头 */
  reset: () => svg(['M12.9 8.6a5 5 0 1 1-1.6-3.9', 'M13 2.6v3.2h-3.2']),
  /** 打开文件夹：一个开着的文件夹（官方图标取不到时的退路） */
  folderOpen: () => svg([
    'M1.8 12.2V3.9a1 1 0 0 1 1-1h2.4c.25 0 .48.09.66.25l1.4 1.24c.18.16.42.25.66.25h4.2a1 1 0 0 1 1 1v1.8',
    'M2.3 7.6h11.4a.9.9 0 0 1 .87 1.13l-1.1 4a1 1 0 0 1-.97.75H2.1a.9.9 0 0 1-.87-1.13l1.1-4a1 1 0 0 1 .97-.75z',
  ]),
};

/**
 * 图标专用的错误边界：官方图标万一渲染不出来，只把这一个图标换成退路，
 * 不让整个设置面板（乃至整个随手记）跟着崩。
 */
const IconBoundary = (function () {
  const Base = react && react.Component;
  if (!Base) return null;
  return class QNIconBoundary extends Base {
    constructor(props) {
      super(props);
      this.state = { err: false };
    }
    static getDerivedStateFromError() { return { err: true } }
    componentDidCatch(e) { diag('icon-error', String((e && e.message) || e)); }
    render() { return this.state.err ? (this.props.fallback || null) : this.props.children; }
  };
})();

/**
 * 官方那个「打开文件夹」图标 `IconFolderOpenOutlineRegular`。
 * 取不到（官方改版、模块表变了、不是官方前端）就返回 null，由调用方退回自绘的 ICON.folderOpen()。
 * 全程 try/catch：**绝不允许因为一个图标取不到就把设置面板弄崩**。
 */
let OFFICIAL_FOLDER_ICON = null;
let officialFolderIconTried = false;
function officialFolderIcon() {
  if (officialFolderIconTried) return OFFICIAL_FOLDER_ICON;
  officialFolderIconTried = true;
  try {
    const req = ENV && typeof ENV.require === 'function' ? ENV.require : null;
    if (req) {
      const p = req('@deepseek-ai/dsh-client-ui-primitives');
      if (p && typeof p.IconFolderOpenOutlineRegular === 'function') OFFICIAL_FOLDER_ICON = p.IconFolderOpenOutlineRegular;
    }
  } catch (e) {
    OFFICIAL_FOLDER_ICON = null;
  }
  return OFFICIAL_FOLDER_ICON;
}

function railEditIcon() {
  const fallback = h('svg', {
    width: 18, height: 18, viewBox: '0 0 16 16', fill: 'none',
    stroke: 'currentColor', 'aria-hidden': true, focusable: false,
  }, h('path', { vectorEffect: 'non-scaling-stroke',
    d: 'M8.856 2.2H4.2a2 2 0 0 0-2 2v7.6a2 2 0 0 0 2 2h7.6a2 2 0 0 0 2-2V7.899M7.785 8.239l6.103-6.103' }));
  try {
    const Edit = ENV.require?.('@deepseek-ai/dsh-client-ui-primitives')?.IconEditOutlineRegular;
    if (!Edit) return fallback;
    const icon = h(Edit, { size: 18 });
    return IconBoundary ? h(IconBoundary, { fallback }, icon) : icon;
  } catch { return fallback; }
}

/** 「打开文件夹」按钮里那个图标：优先官方，取不到或渲染失败就退回自绘。 */
function folderIcon(size) {
  const off = officialFolderIcon();
  if (!off) return ICON.folderOpen();
  const inner = h(off, { size: size || 14 });
  if (!IconBoundary) return inner;
  return h(IconBoundary, { fallback: ICON.folderOpen(), key: 'fi' }, inner);
}

/* ------------------------------------------------------------------ */
/* 居中确认框                                                          */
/* ------------------------------------------------------------------ */

function showConfirm(opts) {
  const o = opts || {};
  return new Promise((resolve) => {
    const mask = document.createElement('div');
    mask.className = 'qn-mask';
    const box = document.createElement('div');
    box.className = 'qn-modal';

    const title = document.createElement('div');
    title.className = 'qn-modal-title';
    title.textContent = o.title || tr("confirm.title");
    const msg = document.createElement('div');
    msg.className = 'qn-modal-msg';
    msg.textContent = o.message || '';
    const foot = document.createElement('div');
    foot.className = 'qn-modal-foot';
    const cancel = document.createElement('button');
    cancel.className = 'qn-mbtn';
    cancel.textContent = o.cancelText || tr("confirm.cancel");
    const ok = document.createElement('button');
    ok.className = 'qn-mbtn ' + (o.danger ? 'qn-mbtn-danger' : 'qn-mbtn-primary');
    ok.textContent = o.confirmText || tr("confirm.ok");
    foot.appendChild(cancel);
    foot.appendChild(ok);
    box.appendChild(title);
    box.appendChild(msg);
    box.appendChild(foot);
    mask.appendChild(box);
    document.body.appendChild(mask);

    let settled = false;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); done(false) }
      else if (e.key === 'Enter' && !e.isComposing) {
        e.stopPropagation();
        /* 回车只有在焦点确实落在「确认」上时才算确认。
           焦点在别处（默认就在「取消」上）时，回车一律当取消 ——
           删除这类不可恢复的操作，绝不能因为习惯性按一下回车就执行。 */
        done(document.activeElement === ok);
      }
    };
    const done = (v) => {
      if (settled) return;
      settled = true;
      try { window.removeEventListener('keydown', onKey, true) } catch (e) { }
      try { mask.remove() } catch (e) { }
      resolve(v);
    };
    cancel.addEventListener('click', () => done(false));
    ok.addEventListener('click', () => done(true));
    mask.addEventListener('mousedown', (e) => { if (e.target === mask) done(false) });
    window.addEventListener('keydown', onKey, true);
    /* 默认焦点给「取消」：要真的删，得先用 Tab 或鼠标挪到确认键上 */
    try { cancel.focus() } catch (e) { }
  });
}

/* ------------------------------------------------------------------ */
/* 嵌进官方右栏：把官方内容压小，本插件的面板塞在它下面                     */
/* ------------------------------------------------------------------ */

/*
 * 压缩状态按「被压的那个官方内容根」分别记，不是全模块共用一个变量。
 * 两份面板实例（左栏内联那份、官方卡片那份）同时活着时，各自压的是同一个节点，
 * 但记录挂在这个节点自己身上，谁先释放都不会把另一方的记录弄丢；
 * 官方把节点重建后，旧记录跟着节点一起被回收，不会留脏。
 */
const SQUEEZED = new WeakMap();   /* 官方内容根 → 它原本的行内样式 */
const SQUEEZED_LIST = [];         /* 现在压着的官方内容根（WeakMap 不能遍历，另记一份清单） */

/** 官方右栏服务（每次现取，热更新后可能已经换成新对象）。 */
function srService() {
  try {
    const ctx = ENV && ENV.ctx;
    return ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
  } catch (e) { return null }
}

/**
 * 官方右栏现在展开着吗？回 true / false；拿不到服务就回 null（表示「不知道」）。
 * 必须问官方服务，不能靠量矩形：右栏收起时官方只是把里面的子节点挪走，
 * 面板根本身的宽高还是正常的，量矩形会一直误判成「右栏开着」。
 */
function rightExpanded() {
  const sr = srService();
  if (!sr || typeof sr.isExpanded !== 'function') return null;
  try { return sr.isExpanded() === true } catch (e) { return null }
}

/** 元素算出来的样式是不是真的看得见（藏起来的保活实例要排除掉）。 */
function elVisible(el) {
  try {
    const cs = window.getComputedStyle(el);
    if (cs) {
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      if (Number(cs.opacity) === 0) return false;
    }
    return el.getClientRects().length > 0;
  } catch (e) { return true }
}

/**
 * 官方右栏现在可用吗？可用回 { el, rect }，不可用回 null（不瞎猜）。
 * 判据四步，缺一不可：
 *   1. 官方服务 isExpanded() 必须是 true —— 这是真源；
 *   2. 面板根必须带 [data-sidebar-right-open]（只有真正展开的那个实例才有）；
 *   3. 全屏模式（data-sidebar-right-panel="fullscreen"）不算「右下可用」，
 *      那时面板铺满整屏，挤它会把整屏内容压没；
 *   4. 宽 >= 40、高 >= 120，而且算出来的样式确实可见。
 */
function rightSurface() {
  if (rightExpanded() !== true) return null;
  let all = null;
  try { all = document.querySelectorAll('[data-sidebar-right-session][data-sidebar-right-open]') } catch (e) { return null }
  for (let i = 0; i < all.length; i++) {
    const el = all[i];
    try {
      if (el.getAttribute('data-sidebar-right-panel') === 'fullscreen') continue;
      if (!elVisible(el)) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 40 || r.height < 120) continue;
      return { el: el, rect: { left: r.left, top: r.top, width: r.width, height: r.height } };
    } catch (e) { }
  }
  return null;
}

function rightSurfaceRect() {
  const s = rightSurface();
  return s ? s.rect : null;
}

/** 官方右栏是不是处于全屏模式？（全屏时官方自己会铺满，本插件不再插手） */
function rightFullscreen() {
  try {
    return !!document.querySelector('[data-sidebar-right-session][data-sidebar-right-panel="fullscreen"]');
  } catch (e) { return false }
}

/** 两个矩形是不是一样（差半像素以内当一样，免得每 1.2 秒白重渲染一次）。 */
function sameRect(a, b) {
  if (!a || !b) return (!a && !b);
  return Math.abs(a.left - b.left) < 0.6 && Math.abs(a.top - b.top) < 0.6
    && Math.abs(a.width - b.width) < 0.6 && Math.abs(a.height - b.height) < 0.6;
}

/**
 * ==================================================================
 * 侧边栏尺寸的「现场量」层
 * ==================================================================
 * 下面这一层**只做一件事：把尺寸量出来**。任何具体像素值都不许写死；
 * 量不到时一律退到**官方自己的常量/公式**（注释里会写明出处），绝不自己编一个数。
 */

/** 读某个元素的某个计算样式里的像素值；读不到回 null。 */
function qnPx(el, prop) {
  try {
    const cs = el ? window.getComputedStyle(el) : null;
    if (!cs) return null;
    const v = parseFloat(cs[prop]);
    return Number.isFinite(v) ? v : null;
  } catch (e) { return null }
}

/** 读某个元素上某个 CSS 自定义属性的字符串值（会继承）；读不到回 ''。 */
function qnVar(el, name) {
  try {
    const cs = el ? window.getComputedStyle(el) : null;
    if (!cs) return '';
    return String(cs.getPropertyValue(name) || '').trim();
  } catch (e) { return '' }
}

/** 官方左栏的根元素（用来量内边距、页脚区）。从常驻锚点往上找。 */
function leftRootEl() {
  try {
    let n = G.leftAnchor;
    for (let i = 0; i < 16 && n && n !== document.body; i++) {
      if (isOfficialLeftRoot(n)) return n;
      n = n.parentElement;
    }
  } catch (e) { }
  return null;
}

/**
 * 左栏的**左右内边距**（像素）。
 *
 * 官方左栏根自己定义了 `--dsh-sidebar-inline-padding`（`@deepseek-ai/dsh-client-ui-sidebar`
 * 的 `SidebarRoot.module.css`：`.hHd-Xa_root{--dsh-sidebar-inline-padding:12px; padding:6px var(...)}`）。
 * 这个变量**会继承**，所以从那个常驻锚点上也读得到，不必非得拿到根元素。
 * 再优先用根元素真实的 computed `padding-left`（那是最终生效值）。
 */
function leftInlinePadding() {
  try {
    const root = leftRootEl();
    const pl = qnPx(root, 'paddingLeft');
    if (pl !== null) return Math.max(0, pl);
    const v = qnVar(G.leftAnchor || root, '--dsh-sidebar-inline-padding');
    const n = parseFloat(v);
    return Number.isFinite(n) ? Math.max(0, n) : 0;
  } catch (e) { return 0 }
}

/** 本插件的面板此刻是不是就在这个容器里面？（面板外层固定是 `.qn-wrap`） */
function qnPanelInside(el) {
  try {
    if (!el || !el.querySelector) return false;
    return !!el.querySelector('.qn-wrap');
  } catch (e) { return false }
}

/**
 * 左栏底部那块「页脚容器」的度量 —— 左下那个落点框就贴在它的设置行上方。
 *
 * ⚠️ 官方左栏底部有一个 `footArea`（类名是构建哈希出来的，所以用松匹配 `[class*="footArea"]`），
 * 它是「**本插件的小记面板 + 官方设置行**」的**合并容器** ——
 * 面板就挂在它里面的 `sidebar.footer.action` 槽位上。
 * 所以**绝不能把 `footArea.height` 整个当成「设置行高度」**，否则会把面板高度**减两次**。
 *
 * 正确口径：
 *   `settingsRowH = footArea.height − panelHeight`（面板在里面时才减）
 *   `top = footArea.bottom − settingsRowH − panelHeight`
 * 面板在左栏时 top 正好 = `footArea.top`（面板就贴在容器顶部）；
 * 面板不在左栏时 footArea 只剩设置行，top 就是「它会落的那块」。
 *
 * 量不到 footArea → 回 null，由调用方走保守兜底（**绝不许退化成占满整栏**）。
 *
 * @param panelH 当前生效的小记面板高度（像素）
 * @returns { bottom, height, settingsRowH, containsPanel } 或 null
 */
function leftFootAreaMetrics(panelH) {
  try {
    const root = leftRootEl();
    if (!root || !root.querySelector) return null;
    const cands = root.querySelectorAll('[class*="footArea"]');
    let best = null;
    for (let i = 0; i < cands.length; i++) {
      const r = cands[i].getBoundingClientRect();
      if (r.height <= 0) continue;
      if (!best || r.height > best.h) best = { el: cands[i], h: r.height, bottom: r.bottom };
    }
    if (!best) return null;
    /* 面板此刻在里面 → 它的高度要从容器高度里扣掉，剩下的才是设置行 */
    const inside = qnPanelInside(best.el);
    const ph = (inside && Number.isFinite(panelH)) ? Math.max(0, panelH) : 0;
    return {
      bottom: Math.round(best.bottom),
      height: Math.round(best.h),
      settingsRowH: Math.max(0, Math.round(best.h - ph)),
      containsPanel: inside,
    };
  } catch (e) { return null }
}

/**
 * 官方「右栏第一次打开时的默认宽度」。
 *
 * 出处：`@deepseek-ai/dsh-client-ui-layout/lib/client.js`
 *   `const RIGHTBAR_DEFAULT_RATIO = .45;`
 *   `d.layoutInfo.rightbar ??= Math.max(300, Math.round(d.layoutInfo.viewportWidth * RIGHTBAR_DEFAULT_RATIO));`
 * ——这是官方默认，不是本插件编的。
 */
const OFFICIAL_RIGHTBAR_DEFAULT_RATIO = 0.45;   /* 与官方同名常量一致 */
const OFFICIAL_RIGHTBAR_MIN = 300;              /* 官方同一行的下限 */
function officialRightbarDefaultWidth(vw) {
  const w = Number.isFinite(vw) ? vw : (window.innerWidth || 1280);
  return Math.max(OFFICIAL_RIGHTBAR_MIN, Math.round(w * OFFICIAL_RIGHTBAR_DEFAULT_RATIO));
}

/**
 * 官方正文区（中间那一列）的矩形。
 *
 * 官方中间列的类名也是构建哈希（例如 `pI_x6G_centerCol` 那一族），所以用松匹配
 * `[class*="centerCol"]`；量不到回 null，由调用方退回「左栏右边 → 右栏左边」。
 */
function officialCenterColumnRect() {
  try {
    let el = document.querySelector('[class*="centerCol"]');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return null;
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  } catch (e) { return null }
}

/** 上一次量到的**真实右栏矩形**（右栏收起时用它，比编一个数靠谱）。 */
let LAST_RIGHT_RECT = null;

function rememberRightRect(rect) {
  try {
    if (rect && Number.isFinite(rect.left) && Number.isFinite(rect.width) && rect.width >= 40) {
      LAST_RIGHT_RECT = { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
    }
  } catch (e) { }
}

/**
 * 「右栏那一列」的矩形：**给落点框用**。
 *   ① 右栏开着 → 现量（并顺手记进缓存，供收起后用）；
 *   ② 右栏收起 → 用**上一次量到的真实矩形**（只换宽度/位置到视口右边，保持用户拖过的宽度）；
 *   ③ 从没量到过 → 用**官方默认宽度**（见 `officialRightbarDefaultWidth`）。
 * 三种情况都**不写死任何尺寸**。
 */
function rightRectForZones(vw, vh, leftCol) {
  const real = rightSurfaceRect();
  if (real) { rememberRightRect(real); return real }
  const w0 = Number.isFinite(vw) ? vw : (window.innerWidth || 1280);
  const h0 = Number.isFinite(vh) ? vh : (window.innerHeight || 800);
  let w = LAST_RIGHT_RECT && Number.isFinite(LAST_RIGHT_RECT.width) ? LAST_RIGHT_RECT.width : 0;
  if (!w) w = officialRightbarDefaultWidth(w0);
  w = Math.max(0, Math.min(Math.round(w), Math.round(w0)));
  /* 右栏贴视口右边（官方右栏就是 `position:absolute; right:0`） */
  return { left: Math.max(0, Math.round(w0 - w)), top: 0, width: w, height: Math.round(h0) };
}

/** 内容区（左栏右边 → 视口右边）：只用于兜底，不参与「正文区居中」。 */
function fallbackRightRectOf(vw, leftCol) {
  const w0 = Number.isFinite(vw) ? vw : (window.innerWidth || 1280);
  const vh = (typeof window !== 'undefined' && window.innerHeight) || 800;
  const real = rightSurfaceRect();
  if (real) return real;
  return rightRectForZones(w0, vh, leftCol);
}

function fallbackRightRect() {
  return fallbackRightRectOf(window.innerWidth || 1280, null);
}

/**
 * 「正文区」= 官方**中间那一列**（`[class*="centerCol"]`）。
 *
 * 优先**现场量官方中间列**；量不到退回「左栏右边 → 右栏左边」（右栏收起时右边界就是视口右边）。
 * 两条路都**只依赖量到的矩形**，不写死任何尺寸。
 *
 * 这是**纯函数**（`env.center` 是可选注入点）。
 */
function contentAreaRect(env) {
  const e = env || {};
  const vw = Number.isFinite(e.vw) ? e.vw : (window.innerWidth || 1280);
  const vh = Number.isFinite(e.vh) ? e.vh : (window.innerHeight || 800);
  /* env.center 是可选注入点（正常调用不传）。 */
  if (e.center && Number.isFinite(e.center.left) && Number.isFinite(e.center.width)) {
    return { left: e.center.left, top: e.center.top || 0, width: e.center.width, height: e.center.height || vh };
  }
  const measured = officialCenterColumnRect();
  if (measured) return measured;
  const leftCol = e.left || leftColumnRect();
  const l = Math.max(0, leftCol.left + leftCol.width);
  const right = (e.right && Number.isFinite(e.right.left)) ? e.right.left : vw;
  return { left: l, top: 0, width: Math.max(0, right - l), height: vh };
}

/**
 * 「真实落位」的唯一算法。落点框与实际位置**都调这一个函数**，不许各写一份。
 *
 * 四档：
 *   - left         官方左栏那一列的**整宽**（虚线框与侧边栏同宽）＋ 只在**底部小记那块**的高度；
 *   - right-full   官方右栏那一整列（现量 / 上次量到 / 官方默认宽度）；
 *   - right-bottom 右栏那一列的下半部分（高度 = 右栏高 × 用户拖出来的 rightSplit）；
 *   - float        正文区（官方中间列）居中 —— **它只是落位，不画框**。
 *
 * ⚠️ 这里给的是**虚线框（= 侧边栏尺寸）**；**面板**要比它左右各窄一点，那是 `panelRectOf` 的事。
 *
 * @param pos  'left' | 'right-bottom' | 'right-full' | 'float'
 * @param env  { left, right, split, vw, vh, leftHeight, foot } 现量到的环境值
 *              （`foot` = `leftFootAreaMetrics()` 的结果，里面已经算好设置行高度）
 *              （`pad` 已不用：左下档的框与侧边栏同宽；面板内缩由 `panelInsetPad()` 现取）
 * @returns    { left, top, width, height }
 */
function dockRectOf(pos, env) {
  const e = env || {};
  const vw = Number.isFinite(e.vw) ? e.vw : (window.innerWidth || 1280);
  const vh = Number.isFinite(e.vh) ? e.vh : (window.innerHeight || 800);
  const leftCol = e.left || leftColumnRect();
  const right = (e.right && Number.isFinite(e.right.left) && Number.isFinite(e.right.width))
    ? e.right
    : rightRectForZones(vw, vh, leftCol);

  if (pos === 'left') {
    /*
     * 左下：宽度 = **整个左栏**（左右都对齐侧边栏的边界）。
     * 垂直方向**只覆盖小记实际会占的那块**（贴左栏底部、设置行上方），不占满整个左栏。
     *
     * ⚠️ **这是「虚线框」与「面板」两条口径的分离**：
     *   - **虚线框** = 跟侧边栏**同宽**；
     *   - **面板本身** = 比侧边栏**略窄一点**，绝不许盖住原生分界线。
     *   左下档的面板本来就由官方槽位内缩（左右各 `leftInlinePadding()`，通常是 12px），
     *   所以这里把框放到整栏宽之后，**框比面板宽**是**有意为之**，不是 bug。
     *
     * ⚠️ 取舍：**框画成小记的实际位置，但拖拽命中判定仍用整个左栏**（见 hitZone）。
     *
     * ⚠️ 垂直位置**必须走 `leftFootAreaMetrics`**：footArea 是面板+设置行的合并容器，
     * 不能直接把 footArea 高度当设置行高度。
     */
    const lh = Number.isFinite(e.leftHeight) && e.leftHeight >= 70
      ? Math.round(e.leftHeight)
      : Math.round(Math.min(vh * 0.4, 340));          /* 产品默认高度（没拖过时），与界面一致 */
    const m = e.foot || leftFootAreaMetrics(lh);
    let bottom, rowH;
    if (m) {
      bottom = m.bottom;
      rowH = m.settingsRowH;                          /* = footArea 高 − 面板高（面板在里面时） */
    } else {
      /*
       * 保守兜底（量不到 footArea 时才走）：把面板贴在左栏最底下、设置行按 0 算。
       * 结果只可能比真实位置**低**一点点，**绝不会退化成「占满整个左栏」** ——
       * 占满整栏会让用户以为整条左栏都是落点，那是错的。
       */
      bottom = Math.round(leftCol.top + leftCol.height);
      rowH = 0;
    }
    const h = Math.max(0, Math.min(lh, Math.max(0, bottom - rowH)));
    return {
      left: Math.round(leftCol.left),
      top: Math.round(bottom - rowH - h),
      width: Math.max(0, Math.round(leftCol.width)),
      height: Math.round(h),
    };
  }
  if (pos === 'right-full') {
    return { left: right.left, top: right.top, width: right.width, height: right.height };
  }
  if (pos === 'right-bottom') {
    let split = Number(e.split);
    if (!Number.isFinite(split)) split = 0.45;
    split = Math.max(0.15, Math.min(0.85, split));
    const h = Math.min(Math.max(120, Math.round(right.height * split)), Math.max(0, right.height - 110));
    return { left: right.left, top: right.top + right.height - h, width: right.width, height: h };
  }

  /*
   * float：**在正文区（官方中间列）里居中**的一块独立浮动面板。
   * **它只是落位，不画落点框**。
   *
   * 两条硬要求：
   *   ① 左缘**绝不许压住「左下」那一列** —— 下限 = 左栏右边 + 8px 的缝；
   *   ② 右缘只跟视口有关（`maxRight = 视口宽 − 8`）。
   *      小窗是官方的**浮动面板**，浮在右栏之上本来就是官方允许的形态；
   *      「位置稳定」这条优先级高于「不压右栏」。
   *
   * 两头都放不下时**优先缩宽**，左缘不动：先按 420 算，放不下退到 220，
   * 220 还放不下才继续缩（下限 1px），但**绝不与「左下」框重叠**。
   */
  const gap = 8;
  const content = contentAreaRect(e);
  const edge = Math.round(leftCol.left + leftCol.width);   /* 左栏右边 */
  const maxRight = Math.max(0, Math.round(vw) - gap);
  const room = Math.max(0, maxRight - edge);
  const minX = Math.max(0, Math.min(edge + (room > gap ? gap : 0), vw));
  const avail = Math.max(0, maxRight - minX);
  const fh = Math.min(460, vh - 160);
  const h = Math.max(140, Math.min(fh, vh - 16));
  let w = Math.max(220, Math.min(420, vw - 16));           /* 理想 420；放不下先缩到 220 */
  if (w > avail) w = Math.max(0, avail);
  const cx = content.left + content.width / 2;
  let x = Math.round(cx - w / 2);
  if (x + w > maxRight) x = maxRight - w;
  if (x < minX) x = minX;
  if (x + w > maxRight) w = Math.max(0, maxRight - x);
  if (x + w > vw) {
    x = Math.max(minX, vw - w);
    if (x + w > maxRight) w = Math.max(0, maxRight - x);
  }
  let y = 96;
  if (y + h > vh) y = Math.max(0, vh - h);
  if (y < 0) y = 0;
  return { left: Math.round(x), top: Math.round(y), width: Math.round(w), height: Math.round(h) };
}

/**
 * 「插件面板」比「侧边栏」左右各内缩多少 —— **虚线框与面板两条口径的分离点**。
 *
 * **虚线框 = 侧边栏整宽**（`dockRectOf` 给的原矩形），
 * **面板 = 那个矩形左右各内缩这么多**（本函数 + `panelRectOf`）。
 * 两者**故意不一样宽**：别为了「看着整齐」把虚线框改窄、或把面板放宽。
 *
 * ⚠️ 内缩量**不写死**：直接取官方左栏那条现成的内边距变量
 * （`--dsh-sidebar-inline-padding`，官方 `SidebarRoot` 定义、会继承，见 `leftInlinePadding`）。
 * 这样换主题 / 官方改内边距时两边自动跟着走。
 */
function panelInsetPad() {
  return leftInlinePadding();
}

/**
 * 把「侧边栏矩形」收成「面板矩形」：左右各内缩 pad，**垂直方向一动不动**。
 *
 * 只给**右栏两档的面板**用（左下档的面板由官方槽位自己内缩，不用这个）。
 * 虚线框**不许**走这里 —— 它要保持侧边栏整宽。
 */
function panelRectOf(rect, pad) {
  const src = rect || { left: 0, top: 0, width: 0, height: 0 };
  const raw = Number.isFinite(pad) ? pad : panelInsetPad();
  const p = Math.max(0, Math.round(raw));
  return {
    left: Math.round(src.left) + p,
    top: src.top,
    width: Math.max(0, Math.round(src.width) - p * 2),
    height: src.height,
  };
}

/**
 * 官方右栏里**那条竖向分界线**是哪来的？
 *
 * 答案：**是官方右栏面板元素自己的 `border-left`**（例如 `_tabHost_…_pane_`）。
 * 它不是一条独立的线元素。
 *
 * ⚠️ **结构：**
 *     surface           `panel`
 *       └ panelBody     `panelBody`  ← **不能压它**
 *           └ …         `_surface_` / `_tabLayout_` / `_tabCell_`
 *               └ pane  `_tabHost_…_pane_`  ← **画 border-left 的是它**
 *                   ├ header
 *                   └ body   `_tabHostBody_ _paneBody_` ← ★ 该压的是它
 * 压 `panelBody` 的高度 → 它的后代 `pane` 跟着变矮 → `pane` 的 `border-left`
 * 只画到变矮后的高度，视觉上分界线从中间断掉。
 * **所以绝不能压 `panelBody`，要压它内部那个内容体。**
 *
 * ⚠️ **只认「可见」的带边框元素，同深度取最高的那个**：
 * 右栏开着文件时，官方为每个标签页各渲染一个 pane，两个 pane 可能同深度；
 * 排在前面的可能是当前隐藏标签页的 pane（`rect=[0,0,0,0]`）。
 * 所以两条一起用：**可见判据（宽高都 > 0）** + **同深度取更高者**。
 *
 * 找不到（官方再次大改）→ 回 null，由调用方走降级路径（**宁可不压**）。
 */
function rightDividerEl(surfaceEl) {
  try {
    if (!surfaceEl) return null;
    const bounds = surfaceEl.getBoundingClientRect();
    // 先认正文的直接父级，避免把开始页内带边框的按钮当作分栏。
    const content = rightContentBodyOf(surfaceEl);
    if (content && content.getBoundingClientRect().width >= bounds.width - 24 &&
        content.parentElement.getBoundingClientRect().height >= bounds.height - 4) return content.parentElement;
    let best = null;
    let bestDepth = -1;
    let bestH = -1;
    const walk = (el, d) => {
      if (!el || d > 12) return;
      const cs = window.getComputedStyle(el);
      if (parseFloat(cs.borderLeftWidth) > 0) {
        let r = null;
        try { r = el.getBoundingClientRect() } catch (e) { r = null }
        /* 隐藏标签页的 pane 是 0×0，直接排除；只认真的占着地方的那个 */
        if (r && r.width >= bounds.width - 24 && r.height >= bounds.height - 4) {
          /* 优先最深；**同深度时取更高的那个**（真正那一列 pane 的高度 = 右栏高度） */
          if (d > bestDepth || (d === bestDepth && r.height > bestH)) {
            best = el; bestDepth = d; bestH = r.height;
          }
        }
      }
      const kids = el.children;
      for (let i = 0; i < kids.length; i++) walk(kids[i], d + 1);
    };
    walk(surfaceEl, 0);
    return best;
  } catch (e) { return null }
}

/**
 * 在「画分界线的那个元素」**内部**找内容体 —— 该压的是它。
 *
 * 用松匹配（`[class*="paneBody"], [class*="tabHostBody"]`）：官方的类名带构建哈希前缀，会变。
 * ⚠️ 必须**从 pane 里面**找，不能从 surface 找：surface 下面那个 `panelBody`
 * 也匹配 `paneBody`，但它正是**不能压**的那一个（压了会截断分界线）。
 *
 * ⚠️ **只认可见的内容体；一个可见的都没有 → 回 `null`**：
 * 隐藏标签页的 pane 里那个内容体是 `[0,0,0,0]`。返回 `null` 是让调用方**宁可不压**，
 * 而不是硬塞一个不可用的元素进去。
 */
function rightContentBodyOf(paneEl) {
  try {
    if (!paneEl || !paneEl.querySelector) return null;
    const cands = paneEl.querySelectorAll('[class*="paneBody"], [class*="tabHostBody"]');
    let best = null;
    let bestH = 0;
    for (let i = 0; i < cands.length; i++) {
      let r = null;
      try { r = cands[i].getBoundingClientRect() } catch (e) { r = null }
      if (!r || r.width <= 0 || r.height <= 0) continue;   /* 只认可见的 */
      if (r.height > bestH) { best = cands[i]; bestH = r.height }
    }
    return best;    /* 一个可见的都没有 → null */
  } catch (e) { return null }
}

/**
 * 把本插件上一版留在 `panelBody` 上的行内 `maxHeight` 擦掉。
 *
 * 本文件是**热更新**件：换版时模块状态（SQUEEZED）会重置，但 DOM 上那些行内样式会留在页面里。
 * 只擦「长得就是本插件写的」那一种（`calc(100% - 数字px)`），绝不碰官方自己设的值。
 */
function qnClearStaleSqueeze(el) {
  try {
    if (!el || !el.style) return;
    if (/^calc\(100% - \d+px\)$/.test(String(el.style.maxHeight || ''))) {
      el.style.maxHeight = '';
      el.style.overflow = '';
    }
  } catch (e) { }
}

/**
 * 从 `fromEl` 一路往上擦到 `stopEl`（含两端），把**旧版留在祖先链上的残留压缩**清掉。
 *
 * 旧版压的是 `panelBody`（pane 的**祖先**），热更新换版后那条 `calc(100% - Npx)` 还留在 DOM 上，
 * 不清掉的话分界线照样是断的。`qnClearStaleSqueeze` 只擦「长得就是本插件写的」那一种，官方自己设的值一个不碰。
 */
function qnClearStaleSqueezeChain(fromEl, stopEl) {
  try {
    let n = fromEl;
    for (let i = 0; i < 14 && n; i++) {
      qnClearStaleSqueeze(n);
      if (n === stopEl) break;
      n = n.parentElement;
    }
  } catch (e) { }
}

let SQUEEZE_DEGRADED_LOGGED = false;

/**
 * 右下档：优先限制正文；开始页缺少标准正文时在右栏外框内预留底部空间。
 *
 * 严格约束（多一条都不做）：
 *   - 只有右栏展开、非全屏、面板根还在的时候才动；
 *   - **压的是「画分界线元素内部的内容体」**，不是面板元素本身（否则截断分界线，见 `rightDividerEl`）；
 *   - **硬校验：被压元素必须是「画分界线那个 pane 的后代」**（`pane.contains(target)`）；
 *   - 备用布局使用外框内边距，实际测量正文底边，不满足时回左下；
 *     也不往官方子树里插节点、删节点；
 *   - 离开这一档、面板根被官方重建、组件卸载、出任何异常 → 立刻还原成原样。
 * @returns 官方右栏的矩形；量不到回 null（调用方按「本档不可用」处理，不改设置）。
 */
function squeezeForBottom(split) {
  const s = rightSurface();
  if (!s) { releaseSqueeze(); return null }

  const zone = dockRectOf('right-bottom', { right: s.rect, split, left: {} });
  if (zone.height < 80) { releaseSqueeze(); return null }

  /*
   * 选目标：**只许压「画分界线那个 pane 的后代」**（见下面的硬校验）。
   * `legacy`（`surface.firstElementChild` = `panelBody`）**只用来擦残留**，绝不再当压缩目标 ——
   * 压它就是把 pane 的祖先压矮，分界线的 `border-left` 会跟着只画一半。
   */
  const pane = rightDividerEl(s.el);
  const body = pane ? rightContentBodyOf(pane) : null;
  const legacy = s.el ? s.el.firstElementChild : null;

  /*
   * 先擦掉**旧版**留在 DOM 上的残留压缩（热更新换版时模块状态重置、行内样式留在页面里）。
   * 从 pane 一路擦到 surface：旧版压的 `panelBody` 正好在这条链上。
   * 注意顺序 —— 必须先擦、后设，否则会把本插件这一次刚要设的值也擦掉；
   * 而**本插件自己的 target 是 pane 的后代、不在这条链上**，所以擦不到它，安全。
   */
  qnClearStaleSqueezeChain(pane || s.el, s.el);
  if (legacy) qnClearStaleSqueeze(legacy);

  /*
   * ★★ 硬校验（结构性防线）：被压元素必须是「画分界线那个 pane 的**后代**」。
   *
   * 为什么：压 pane 的**祖先**会连带把 pane 压矮，pane 的 `border-left` 就画不到底
   * → **分界线从中间断掉**。
   *
   * 无标准正文时，让右栏容器在自身高度内预留底部空间。不再叠在原内容上。
   */
  const target = (pane && body && pane.contains(body) && body.getBoundingClientRect().width >= s.rect.width - 24) ? body : s.el;
  if (target === s.el) {
    if (!SQUEEZED.has(target)) {
      releaseSqueeze();
      SQUEEZED.set(target, { reserve: true });
      SQUEEZED_LIST.push(target);
    }
    target.style.setProperty('--qn-reserved', zone.height + 'px');
    target.setAttribute('data-qn-reserve', '');
    const upper = Array.from(target.children).find(child => {
      const b = child.getBoundingClientRect();
      return b.width >= s.rect.width - 24 && b.height > 50;
    });
    if (!upper || upper.getBoundingClientRect().bottom > zone.top + 1) {
      releaseSqueeze();
      return null;
    }
    if (!SQUEEZE_DEGRADED_LOGGED) {
      SQUEEZE_DEGRADED_LOGGED = true;
      diag('squeeze-reserve', tr("diag.squeeze-reserve"));
    }
    return s.rect;
  }

  /*
   * 目标变了（换了标签页、官方重建了 pane）→ **先把上一个还原**，再压新的。
   * 不还原的话，旧那个身上会一直留着 `calc(100% - Npx)`（例如：右栏从「只开随手记」
   * 切到「开着文件」后，旧 pane 的 body 上就挂着一条 447px 的旧值）——
   * 用户切回那个标签页时内容会莫名其妙被压矮。还原是幂等的，重复调用无副作用。
   */
  if (!SQUEEZED.has(target)) releaseSqueeze();

  if (!SQUEEZED.has(target)) {
    SQUEEZED.set(target, { maxH: target.style.maxHeight, minH: target.style.minHeight, overflow: target.style.overflow, box: target.style.boxSizing });
    SQUEEZED_LIST.push(target);
  }
  /*
   * 预留高度要**加上内容体上面那个头部（标签栏）的高度**：
   * 内容体的顶不在 0、而在 header 之下，所以要多留 header 那么多，
   * 「官方内容底部」才会正好停在本插件面板的上缘（header 高 38px）。
   */
  target.style.boxSizing = 'border-box';
  target.style.minHeight = '0px';
  target.style.maxHeight = Math.max(0, Math.floor(zone.top - target.getBoundingClientRect().top)) + 'px';
  target.style.overflow = 'auto';
  if (target.getBoundingClientRect().bottom > zone.top + 1) {
    releaseSqueeze();
    return null;
  }
  return s.rect;
}

/** 还原所有被本插件压过的官方内容根；没压过就什么都不做，重复调用也只还原一次（幂等）。 */
function releaseSqueeze() {
  for (let i = 0; i < SQUEEZED_LIST.length; i++) {
    const el = SQUEEZED_LIST[i];
    const s = SQUEEZED.get(el);
    if (!s) continue;
    SQUEEZED.delete(el);
    try {
      if (s.reserve) {
        el.removeAttribute('data-qn-reserve');
        el.style.removeProperty('--qn-reserved');
        continue;
      }
      el.style.minHeight = s.minH;
      el.style.boxSizing = s.box;
      el.style.maxHeight = s.maxH;
      el.style.overflow = s.overflow;
    } catch (e) { }
  }
  SQUEEZED_LIST.length = 0;
}

function ensureRightOpen(ctx) {
  try {
    const sr = ctx.get('sidebarRight');
    if (!sr) return tr('diag.right.noSr');
    if (typeof sr.isExpanded !== 'function') return tr('diag.right.noIsExpanded');
    let ex = null;
    try { ex = sr.isExpanded() } catch (e) { return tr('diag.right.isExpandedThrew', { detail: (e && e.message) || e }) }
    if (ex === false) {
      if (typeof sr.toggleExpanded !== 'function') return tr('diag.right.noToggle');
      try { sr.toggleExpanded() } catch (e) { return tr('diag.right.toggleThrew', { detail: (e && e.message) || e }) }
      return tr('diag.right.wasCollapsed');
    }
    return 'expanded=' + String(ex);
  } catch (e) {
    return tr('diag.right.outerThrew', { detail: (e && e.message) || e });
  }
}

/* ------------------------------------------------------------------ */
/* 官方右栏的原生插槽：把随手记注册成右栏里的一个标签页                  */
/* ------------------------------------------------------------------ */

const TAB_TYPE_ID = 'dsh-docknote';
const TAB_KIND = 'docknote';

function registerRightTab(ctx) {
  if (G.tabReg) return G.tabReg;
  try {
    const tabs = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRightTabs') : null;
    const slots = ctx && typeof ctx.get === 'function' ? ctx.get('slots') : null;
    const sr = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
    if (!tabs || typeof tabs.register !== 'function') { diag('tab-reg', tr("diag.tabReg.noTabs")); return null }
    if (!slots || typeof slots.register !== 'function') { diag('tab-reg', tr("diag.tabReg.noSlots")); return null }

    const typeDis = tabs.register({
      id: TAB_TYPE_ID,
      kind: TAB_KIND,
      keepMounted: true,
      title: function () { return tr("tab.title") },
    });

    const registerBody = () => slots.register({ name: 'sidebar.right.pane.tab', key: TAB_TYPE_ID }, RightTabPanel);
    const bodyDis = typeof slots.inject === 'function'
      ? slots.inject('sidebar.right.pane.tab', registerBody)
      : registerBody();

    /* 官方卡片被关掉之前，先把正在编辑的内容存盘（没改动就什么都不做）。 */
    let closeDis = null;
    try {
      if (sr && typeof sr.registerCloseHandler === 'function') {
        closeDis = sr.registerCloseHandler(TAB_KIND, function () {
          diag('close-hook', tr("diag.close.save"));
          flushAll();
        });
      } else {
        diag('close-hook', tr("diag.close.noHandler"));
      }
    } catch (e) { diag('close-hook', tr('diag.close.regFailed', { detail: (e && e.message) || e })) }

    G.tabReg = function () {
      try { if (typeof closeDis === 'function') closeDis() } catch (e) { }
      try { if (typeof bodyDis === 'function') bodyDis() } catch (e) { }
      try { if (typeof typeDis === 'function') typeDis() } catch (e) { }
      G.tabReg = null;
    };
    diag('tab-reg', tr("diag.tabReg.ok"));
    return G.tabReg;
  } catch (e) {
    diag('tab-reg', tr('diag.tabReg.failed', { detail: (e && e.message) || e }));
    return null;
  }
}

/* ---- 存盘钩子：谁在编辑谁登记一个，关卡片前统一喊一遍 ---- */

function addFlusher(fn) {
  if (!G.flushers) G.flushers = new Set();
  G.flushers.add(fn);
  return function () { try { G.flushers.delete(fn) } catch (e) { } };
}

function flushAll() {
  if (!G.flushers) return;
  const list = [];
  try { G.flushers.forEach(function (f) { list.push(f) }) } catch (e) { }
  for (let i = 0; i < list.length; i++) { try { list[i]() } catch (e) { } }
}

/**
 * 官方的打开清单里本插件那一行。
 * 清单是跨会话的，所以要按当前屏幕会话过滤，不然会认错别人的卡片。
 * 这一份数据才是「卡片开没开」的真源，不要用自己缓存的布尔值。
 */
function ourTabRow(sr) {
  try {
    const src = sr && sr.openTabs;
    const rows = src && typeof src.getSnapshot === 'function' ? src.getSnapshot() : null;
    if (!rows || typeof rows.length !== 'number') return null;
    let mounted = null;
    try { mounted = sr.mounted && typeof sr.mounted.getSnapshot === 'function' ? sr.mounted.getSnapshot() : null } catch (e) { }
    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.kind !== TAB_KIND) continue;
      if (mounted && row.sessionId !== mounted) continue;
      return row;
    }
  } catch (e) { }
  return null;
}

function ourTabId() {
  const row = ourTabRow(srService());
  return row ? row.tabId : null;
}

function qnClosedFloat(pos, previous, mounted, rows) {
  /* 关闭整栏标签和浮窗都回左下。收起右栏不会从清单移除标签。 */
  return (pos === 'float' || pos === 'right-full') && !!previous && previous.kind === TAB_KIND &&
    mounted != null && previous.sessionId === mounted &&
    Array.isArray(rows) && !rows.some(row => row && row.kind === TAB_KIND && row.sessionId === mounted);
}

function ourTabOpen() {
  return !!ourTabRow(srService());
}

function openRightTab(ctx) {
  try {
    const sr = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
    if (!sr || typeof sr.openTab !== 'function') { diag('tab-open', tr("diag.tabOpen.noApi")); return false }
    if (ourTabRow(sr)) return true;
    sr.openTab(TAB_KIND);
    bump();
    diag('tab-open', tr("diag.tabOpen.ok"));
    return true;
  } catch (e) {
    diag('tab-open', tr('diag.tabOpen.failed', { detail: (e && e.message) || e }));
    return false;
  }
}

function closeRightTab(ctx) {
  try {
    const sr = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
    if (!sr || typeof sr.close !== 'function') return;
    const row = ourTabRow(sr);
    if (!row) return;
    sr.close(row.tabId);
    bump();
    diag('tab-close', tr('diag.tabClose.ok', { id: row.tabId }));
  } catch (e) {
    diag('tab-close', tr('diag.tabClose.failed', { detail: (e && e.message) || e }));
  }
}

/**
 * 把小窗拎起来。注意官方的硬规矩：rect 只在「从停靠转浮动」那一次生效，
 * 已经浮着的再调直接什么都不做；而且它不校验宽高，传 0 会得到看不见的面板。
 */
function floatRightTab(ctx, rect) {
  try {
    const sr = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
    if (!sr || typeof sr.float !== 'function') { diag('float', tr("diag.float.noApi")); return false }
    const row = ourTabRow(sr);
    if (!row) { diag('float', tr("diag.float.noCard")); return false }
    let previous;
    try { previous = JSON.parse(localStorage.getItem('dsh-quicknote.floatRect')) } catch (e) {}
    const r = normalizeFloatRect(previous || rect);
    sr.float(row.tabId, r);
    diag('float', tr('diag.float.floated', { x: r.x, y: r.y, w: r.width, h: r.height }));
    return true;
  } catch (e) {
    diag('float', tr('diag.float.failed', { detail: (e && e.message) || e }));
    return false;
  }
}

/** 兜底最小 220×140（官方交互缩放的下限），并保证整个小窗落在视口里。 */
function normalizeFloatRect(rect) {
  const MINW = 220, MINH = 140;
  let x = Number(rect && rect.x), y = Number(rect && rect.y);
  let w = Number(rect && rect.width), h = Number(rect && rect.height);
  if (!Number.isFinite(x)) x = 160;
  if (!Number.isFinite(y)) y = 120;
  if (!Number.isFinite(w) || w < MINW) w = MINW;
  if (!Number.isFinite(h) || h < MINH) h = MINH;
  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 800;
  if (w > vw) w = Math.min(vw, Math.max(MINW, vw - 16));
  if (h > vh) h = Math.min(vh, Math.max(MINH, vh - 16));
  /* y 官方只保证 >= 0；x 官方完全不夹取，得本插件自己保证别跑到屏幕外 */
  if (x < 0) x = 0;
  if (y < 0) y = 0;
  if (x + w > vw) x = Math.max(0, vw - w);
  if (y + h > vh) y = Math.max(0, vh - h);
  return { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) };
}

/**
 * 小窗档的默认矩形：与拖动落点框共用同一个算法（见 dockRectOf）。
 * 这里**故意不传 split**：小窗那一档跟右下档的分割线比例无关，
 * dockRectOf 的 float 分支根本不读它，传不传结果都一样，免得出现「两个来源」的误会。
 */
function floatRectFromSurface() {
  const box = dockRectOf('float', {
    left: leftColumnRect(),
    right: rightSurfaceRect(),
    vw: window.innerWidth,
    vh: window.innerHeight,
  });
  return { x: box.left, y: box.top, width: box.width, height: box.height };
}

/** 本插件的卡片现在是在官方浮动面板里，还是停靠在右栏？公开接口不给，只能量 DOM。 */
function tabHostOf(tabId) {
  try {
    const cell = document.querySelector('[data-sidebar-right-tab="' + tabId + '"]');
    if (!cell) return null;
    return cell.closest('[data-dockkit-float]') ? 'float' : 'dock';
  } catch (e) { return null }
}

/** 浮动面板的 paneId（停靠要用它）；从 DOM 属性上读。 */
function floatPaneIdOf(tabId) {
  try {
    const cell = document.querySelector('[data-sidebar-right-tab="' + tabId + '"]');
    const host = cell && cell.closest ? cell.closest('[data-dockkit-float]') : null;
    return host ? host.getAttribute('data-dockkit-float') : null;
  } catch (e) { return null }
}

/** 把浮着的小窗送回停靠（离开小窗档时用）。 */
function dockOurTab(ctx) {
  try {
    const sr = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
    if (!sr || typeof sr.dock !== 'function') return false;
    const id = ourTabId();
    if (!id) return false;
    const paneId = floatPaneIdOf(id);
    if (!paneId) { diag('dock', tr("diag.dock.noPane")); return false }
    sr.dock(paneId);
    diag('dock', tr('diag.dock.docked', { id: paneId }));
    return true;
  } catch (e) {
    diag('dock', tr('diag.dock.failed', { detail: (e && e.message) || e }));
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* 位置                                                                */
/* ------------------------------------------------------------------ */

const POS_KEY = 'dsh-quicknote.position';
const SPLIT_KEY = 'dsh-quicknote.rightSplit';
const HEIGHT_KEY = 'dsh-quicknote.leftHeight';
const POSITIONS = ['left', 'right-bottom', 'right-full', 'float'];
const POS_LABEL = {};
POSITIONS.forEach(function (k) { Object.defineProperty(POS_LABEL, k, { enumerable: true, get: function () { return tr('pos.' + k); } }); });

function readPos() {
  try {
    const v = localStorage.getItem(POS_KEY);
    return POSITIONS.indexOf(v) >= 0 ? v : 'left';
  } catch (e) { return 'left' }
}
function readSplit() {
  try {
    const v = Number(localStorage.getItem(SPLIT_KEY));
    return Number.isFinite(v) && v >= 0.15 && v <= 0.85 ? v : 0.45;
  } catch (e) { return 0.45 }
}
/** 左栏位置的框高（像素）；没设过回 0，表示用默认的 min(40vh,340px)。 */
function readLeftHeight() {
  try {
    const v = Number(localStorage.getItem(HEIGHT_KEY));
    return Number.isFinite(v) && v >= 70 ? Math.round(v) : 0;
  } catch (e) { return 0 }
}

/* ------------------------------------------------------------------ */
/* 跨组件共享的运行态：左栏槽位与右栏卡片要同时知道现在停在哪            */
/* 挂到 globalThis，热更新换掉模块也不会丢                              */
/* ------------------------------------------------------------------ */

const G = (function () {
  const g = typeof globalThis !== 'undefined' ? globalThis : window;
  const old = g.__dshQuicknote;
  if (old && old.v === 1) return old;
  const next = { v: 1, pos: '', subs: new Set(), tabReg: null, leftAnchor: null, inline: false, flushers: null };
  g.__dshQuicknote = next;
  return next;
})();

/**
 * 热更新后对账：G 是模块级状态，一律不信，全部按真源重算。
 *   - 位置以 localStorage 为准（只有用户在界面上主动改才会写它）；
 *   - 「卡片开没开」的真源是官方打开清单 ourTabRow()，不在 G 里另存一份死状态。
 */
function reconcileG(ctx) {
  G.pos = readPos();
  const sr = ctx && typeof ctx.get === 'function' ? ctx.get('sidebarRight') : null;
  const row = sr ? ourTabRow(sr) : null;
  // 升级前已关掉的卡片没有后续关闭事件；只在首次载入本修复时恢复一次。
  try {
    const key = 'dsh-quicknote.restored.0.11.1';
    if (!localStorage.getItem(key) && Array.isArray(sr?.openTabs?.getSnapshot?.())) {
      if (!row && (G.pos === 'float' || G.pos === 'right-full')) {
        localStorage.setItem(POS_KEY, 'left');
        G.pos = 'left';
      }
      localStorage.setItem(key, '1');
    }
  } catch (err) { /* 本地设置不可用时仍提供手动找回入口 */ }
  diag('reconcile', 'pos=' + G.pos + ' tab=' + ((row && row.tabId) || 'none'));
}

function getPos() {
  if (!G.pos) G.pos = readPos();
  return G.pos;
}

function setPos(v) {
  const next = POSITIONS.indexOf(v) >= 0 ? v : 'left';
  G.pos = next;
  try { localStorage.setItem(POS_KEY, next) } catch (e) { }
  bump();
}

/** 让所有盯着位置看的组件重渲染。 */
function bump() {
  /* 注意：G.subs 是 Set，Set 没有 length，用 slice.call 拿到的永远是空数组，必须老老实实遍历。 */
  const subs = [];
  try { G.subs.forEach(function (f) { subs.push(f) }) } catch (e) { }
  for (let i = 0; i < subs.length; i++) { try { subs[i]() } catch (e) { } }
}

function usePos() {
  const pair = useState(0);
  const force = pair[1];
  useEffect(() => {
    /* 用计数器强制重渲染：位置字符串没变、但「卡片开没开」变了也要跟着更新 */
    const f = () => force((n) => n + 1);
    G.subs.add(f);
    return () => { G.subs.delete(f) };
  }, []);
  return getPos();
}

/**
 * 官方左栏那一列的矩形。
 *
 * 量的是 LeftSlot 里那个「永远挂着」的 0 尺寸隐形锚点：它在官方左栏槽位里，
 * 不管当前是哪一档都在，所以不会在卡片/小窗档量到官方右栏那一列。
 *
 * 量不到时的兜底：宽度用**官方自己的左栏最小宽度 264**
 * （`@deepseek-ai/dsh-client-ui-layout/lib/client.js`：`clampWidth(sidebar, 264, 420)`），
 * 不是本插件编的数字。
 */
const OFFICIAL_SIDEBAR_MIN = 264;
function leftColumnRect() {
  const el = G.leftAnchor;
  const r = el ? findLeftColumn(el) : null;
  if (r) return r;
  return { left: 0, top: 0, width: OFFICIAL_SIDEBAR_MIN, height: (window.innerHeight || 800) };
}

/**
 * 这个元素**自己**定义了某个 CSS 自定义属性吗（而不是从祖先那里继承来的）？
 *
 * ⚠️ **CSS 自定义属性是会继承的** —— 这是这里最大的坑：
 * `--dsh-sidebar-inline-padding` 是官方左栏根（`hHd-Xa_root`）在自己身上定义的，
 * 但它的**所有后代**（页脚区、按钮组……）`getComputedStyle` 一样读得到这个值。
 * 所以「读得到这个变量」**不能**证明「这个元素就是左栏根」。
 * 判据改成：跟父元素的值比 —— 父元素读不到、或者读到的值不一样，才算自己定义的。
 */
function definesOwnVar(n, name) {
  try {
    const self = window.getComputedStyle(n);
    const mine = self ? String(self.getPropertyValue(name) || '').trim() : '';
    if (!mine) return false;
    let up = '';
    try {
      const p = n.parentElement;
      const ps = p ? window.getComputedStyle(p) : null;
      up = ps ? String(ps.getPropertyValue(name) || '').trim() : '';
    } catch (e) { up = '' }
    return mine !== up;
  } catch (e) { return false }
}

/**
 * 这个节点是不是官方左栏的根？
 *
 * 两条判据，**强度不一样**：
 *   ① 类名里有 `hHd-Xa_root` —— 强判据，直接认（但类名是构建哈希出来的，可能变）；
 *   ② 自己定义了 `--dsh-sidebar-inline-padding` —— 弱判据，用 `definesOwnVar` 排除掉继承。
 * 只写「读得到这个变量」不行：变量会继承 → 左栏里**最内层**那个后代
 * （页脚区 `footArea`，只有 420 高）也会被当成根，落点框就只覆盖了左栏下半部分。
 */
function isOfficialLeftRoot(n) {
  try {
    const cls = n.className;
    if (typeof cls === 'string' && cls.indexOf('hHd-Xa_root') >= 0) return true;
    return definesOwnVar(n, '--dsh-sidebar-inline-padding');
  } catch (e) { return false }
}

/**
 * 从给定节点往上找「官方左栏那一整列」；找不到回 null（由调用方兜底）。
 *
 * **为什么不能用「第一个够大的祖先」**：左栏底部槽位外面先碰到的是左栏里的一个**子块**
 * （页脚区，只有 420 高），于是「左下」落点框只覆盖左栏下半部分。
 *
 * 做法：
 *    ① 一路往上把「像一列」的祖先全记下来，**留最外层那个**（最外层才是整条左栏）；
 *    ② 判据里的高度下限抬到「视口高的 60%」，把左栏里的矮子块先筛掉；
 *    ③ 认出官方左栏的根（根类名 / 自己定义的官方左栏变量）就优先用它。
 *
 * ⚠️ ③ 的两个候选都**越往上越覆盖**：循环从内往外走，锁住第一个匹配会锁到最内层那个后代。
 * 详见 `isOfficialLeftRoot` 上面关于「CSS 变量会继承」的说明。
 */
function findLeftColumn(el) {
  const vh = window.innerHeight || 800;
  const minH = Math.max(240, Math.round(vh * 0.6));
  let best = null;
  let official = null;
  let officialCls = null;      /* 类名判据（强）：优先用它 */
  let n = el;
  for (let i = 0; i < 16 && n && n !== document.body; i++) {
    let r = null;
    try { r = n.getBoundingClientRect() } catch (e) { r = null }
    if (r && r.width >= 40) {
      const box = { left: r.left, top: r.top, width: r.width, height: r.height };
      if (r.width <= 560 && isOfficialLeftRoot(n)) {
        official = box;                                   /* 越往上越覆盖 → 最后留最外层 */
        try {
          const cls = n.className;
          if (typeof cls === 'string' && cls.indexOf('hHd-Xa_root') >= 0) officialCls = box;
        } catch (e) { }
      }
      /* 越往上越外层：一路覆盖，最后留下的就是最外层那个「像一列」的祖先 */
      if (r.width <= 560 && r.height >= minH) best = box;
    }
    n = n.parentElement;
  }
  return officialCls || official || best;
}

/* ------------------------------------------------------------------ */
/* 月历                                                                */
/* ------------------------------------------------------------------ */

function buildWeeks(y, m) {
  const first = new Date(y, m, 1);
  const start = new Date(y, m, 1 - first.getDay());
  const weeks = [];
  for (let w = 0; w < 6; w++) {
    const row = [];
    for (let d = 0; d < 7; d++) {
      const dt = new Date(start.getFullYear(), start.getMonth(), start.getDate() + w * 7 + d);
      row.push({ key: dayKey(dt), day: dt.getDate(), outside: dt.getMonth() !== m });
    }
    weeks.push(row);
  }
  return weeks;
}

const pendingDates = new Map();
function recordPending(scope, rel, r) {
  if (scope !== 'day' || !/^\d{4}-\d{2}-\d{2}\.md$/.test(rel)) return false;
  pendingDates.delete(rel);
  if (!/^[^\S\r\n]*[-*][^\S\r\n]*\[ \][^\S\r\n]*\S/m.test(r.text)) return false;
  if (r.mtimeMs) pendingDates.set(rel,r.mtimeMs);
  if (pendingDates.size > 366) pendingDates.delete(pendingDates.keys().next().value);
  return true;
}

function Calendar(props) {
  const base = parseKey(props.value);
  const [cur, setCur] = useState({ y: base.getFullYear(), m: base.getMonth() });
  const weeks = useMemo(() => buildWeeks(cur.y, cur.m), [cur.y, cur.m]);
  const today = todayKey();
  const [dates, setDates] = useState(null);
  useEffect(() => {
    let active = true;
    // 只在展开时列一次目录。相邻月的补位日也能直接查，不读笔记正文。
    apiGet('list', { scope: 'day' }).then((r) => {
      if (!active || !r || !r.ok || !Array.isArray(r.entries)) return;
      const keys = new Map();
      for (const e of r.entries) {
        if (e && !e.dir && /^\d{4}-\d{2}-\d{2}\.md$/i.test(e.name)) keys.set(e.name.slice(0, 10),e.mtimeMs);
      }
      setDates(keys);
    }).catch(() => { /* 目录暂不可用时仍然能选日期 */ });
    return () => { active = false };
  }, []);
  const step = (dm, dy) => setCur((c) => {
    const d = new Date(c.y + (dy || 0), c.m + (dm || 0), 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const dot = { display: 'inline-block', width: 4, height: 4, borderRadius: '50%', background: BRAND };
  const cell = (c) => {
    const selected = c.key === props.value;
    const marked = dates && dates.has(c.key);
    const pending = marked && dates.get(c.key) && pendingDates.get(c.key+'.md') === dates.get(c.key);
    const label = c.key + (pending ? tr('cal.pendingSuffix') : marked ? tr('cal.markedSuffix') : '');
    return h('button', {
      key: c.key, type: 'button', title: label, 'aria-label': label,
      'aria-current': c.key === today ? 'date' : undefined, 'aria-pressed': selected,
      className: 'qn-calday' + (c.outside ? ' qn-out' : '') + (selected ? ' qn-sel' : '') + (c.key === today ? ' qn-today' : ''),
      style: { position: 'relative', padding: '0 0 2px' },
      onClick: () => props.onPick(c.key),
    }, String(c.day), marked ? h('span', { 'aria-hidden': true, style: {
      ...dot, position: 'absolute', bottom: 2, left: '50%',
      width: pending ? 10 : 4, marginLeft: pending ? -5 : -2, borderRadius: 3, background: selected ? 'currentColor' : BRAND,
    } }) : null);
  };
  return h('div', { className: 'qn-pop qn-cal' },
    h('div', { className: 'qn-calhead' },
      h('button', { type: 'button', className: 'qn-icobtn', title: tr("cal.prevYear"), onClick: () => step(0, -1) }, svg(['M11 6l-6 6 6 6', 'M18 6l-6 6 6 6'], 13)),
      h('button', { type: 'button', className: 'qn-icobtn', title: tr("cal.prevMonth"), onClick: () => step(-1, 0) }, ICON.chevLeft()),
      h('div', { className: 'qn-caltitle', 'aria-live': 'polite' }, tr('cal.monthTitle', { year: cur.y, month: cur.m + 1 })),
      h('button', { type: 'button', className: 'qn-icobtn', title: tr("cal.nextMonth"), onClick: () => step(1, 0) }, ICON.chevRight()),
      h('button', { type: 'button', className: 'qn-icobtn', title: tr("cal.nextYear"), onClick: () => step(0, 1) }, svg(['M13 6l6 6-6 6', 'M6 6l6 6-6 6'], 13)),
    ),
    h('div', { className: 'qn-calgrid' },
      tr('cal.weekdays').split(',').map((w, i) => h('div', { key: 'w' + i, className: 'qn-calwd' }, w)),
      weeks.map((row, ri) => h(Fragment, { key: 'r' + ri }, row.map(cell))),
    ),
    h('div', { className: 'qn-calfoot', style: { alignItems: 'center' } },
      dates && dates.size ? h('span', { title: tr('cal.legendTitle'), style: { marginRight: 'auto', fontSize: FS2 } }, tr('cal.legend')) : null,
      h('button', { type: 'button', className: 'qn-tbtn', onClick: () => props.onPick(todayKey()) }, tr('cal.today'))),
  );
}

function Yesterday(props) {
  const yesterday = props.day === todayKey() ? shiftKey(props.day, -1) : null;
  const [pendingDay, setPendingDay] = useState(null);
  useEffect(() => {
    setPendingDay(null);
    if (!yesterday) return;
    let active = true;
    apiGet('read', { scope: 'day', rel: yesterday + '.md' }).then((r) => {
      if (!active || !r || !r.ok || !r.exists) return;
      // 与 parseDoc 的待办语法一致；仅判断有没有非空未勾选项，不构建整篇编辑块。
      if (recordPending('day',yesterday+'.md',r)) setPendingDay(yesterday);
    }).catch(() => { /* 提示不可用不影响编辑 */ });
    return () => { active = false };
  }, [yesterday]);
  if (!yesterday || pendingDay !== yesterday) return null;
  return h('button', {
    type: 'button', className: 'qn-tbtn qn-yesterday', title: tr('yesterday.title', { date: yesterday }),
    style: { flexShrink: 0, alignSelf: 'flex-start', maxWidth: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
    onClick: () => props.onPick(yesterday),
  }, tr('yesterday.label'));
}

/* 只监听正文里的单击；四角手柄、拖选、键盘输入仍由编辑器处理。 */
function ImageViewer({ docRef, docKey }) {
  const [photo, setPhoto] = useState(null);
  const [scale, setScale] = useState(null);
  const [notice, setNotice] = useState('');
  const dialogRef = useRef(null);
  const stageRef = useRef(null);
  const fullRef = useRef(null);
  const anchorRef = useRef(null);
  const close = () => setPhoto(null);

  useLayoutEffect(() => {
    const host = docRef.current;
    if (!host) return;
    let start;
    function down(e) {
      start = e.target.matches('.qn-imgobj > img.qn-imgobj-img') && e.button === 0
        ? { img: e.target, x: e.clientX, y: e.clientY } : null;
    }
    function open(e) {
      const hit = start;
      start = null;
      if (!hit || hit.img !== e.target || e.defaultPrevented || e.button !== 0 ||
          e.shiftKey || e.altKey || e.ctrlKey || e.metaKey ||
          Math.hypot(e.clientX - hit.x, e.clientY - hit.y) > 5) return;
      const img = hit.img;
      if (!img.naturalWidth || !img.naturalHeight) return;
      const url = new URL(img.currentSrc || img.src, location.href);
      if (url.origin !== location.origin || url.pathname !== '/dsh-qn/file') return;
      setNotice('');
      setScale(null);
      setPhoto({ src: url.href, w: img.naturalWidth, h: img.naturalHeight });
    }
    host.addEventListener('pointerdown', down);
    host.addEventListener('click', open);
    return () => {
      host.removeEventListener('pointerdown', down);
      host.removeEventListener('click', open);
    };
  }, [docRef, docKey]);
  useLayoutEffect(() => { setPhoto(null) }, [docKey]);

  function fit() {
    const stage = stageRef.current;
    return Math.min(1, stage.clientWidth / photo.w, stage.clientHeight / photo.h) || 1;
  }
  function zoom(factor, x, y) {
    const stage = stageRef.current;
    const rect = fullRef.current.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    const px = x == null ? box.left + stage.clientWidth / 2 : x;
    const py = y == null ? box.top + stage.clientHeight / 2 : y;
    anchorRef.current = { px, py, u: (px - rect.left) / rect.width, v: (py - rect.top) / rect.height };
    setScale(old => Math.max(fit() / 2, Math.min(8, (old || fit()) * factor)));
  }
  useLayoutEffect(() => {
    if (!photo) return;
    const dialog = dialogRef.current;
    const stage = stageRef.current;
    dialog.showModal();
    function wheel(e) {
      if (!e.deltaY) return;
      e.preventDefault();
      e.stopPropagation();
      zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY);
    }
    stage.addEventListener('wheel', wheel, { passive: false });
    return () => {
      stage.removeEventListener('wheel', wheel);
      anchorRef.current = null;
      dialog.close();
    };
  }, [photo]);
  useLayoutEffect(() => {
    const pos = anchorRef.current;
    anchorRef.current = null;
    if (!pos || !scale || !photo) return;
    const rect = fullRef.current.getBoundingClientRect();
    stageRef.current.scrollBy(rect.left + pos.u * rect.width - pos.px, rect.top + pos.v * rect.height - pos.py);
  }, [scale, photo]);

  async function copy() {
    const img = fullRef.current;
    if (!navigator.clipboard?.write || typeof ClipboardItem === 'undefined') {
      setNotice('manual');
      return;
    }
    try {
      if (!img.naturalWidth || img.naturalWidth * img.naturalHeight > 24000000) throw Error('size');
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      canvas.getContext('2d').drawImage(img, 0, 0);
      const png = new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('png')), 'image/png'));
      setNotice('copying');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      if (fullRef.current === img) setNotice('copied');
    } catch (err) {
      if (fullRef.current === img) setNotice('manual');
    }
  }

  if (!photo) return null;
  const button = (label, title, action, disabled) => h('button', {
    type: 'button', className: 'qn-tbtn', title, 'aria-label': title, onClick: action, disabled,
    style: { height: 30, minWidth: 32, fontVariantNumeric: 'tabular-nums' },
  }, label);
  return h('dialog', {
    ref: dialogRef, 'aria-label': tr("viewer.dialogAria"),
    onCancel: e => { e.preventDefault(); close() },
    onKeyDown: e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); close() }
    },
    onClick: e => { e.stopPropagation(); if (e.target === e.currentTarget) close() },
    onPointerDown: e => e.stopPropagation(),
    style: {
      margin: 'auto', padding: 0, width: '94vw', height: '92vh', border: '1px solid ' + L,
      borderRadius: R_LG, background: ON_BRAND, color: 'var(--dsw-alias-label-primary)',
      fontFamily: 'var(--dsw-font-family)', fontSize: FS2, overflow: 'hidden',
    },
  }, h('div', { style: { height: '100%', display: 'flex', flexDirection: 'column' } },
    h('div', {
      ref: stageRef, style: { display: 'flex', flex: 1, minHeight: 0, overflow: 'auto', overscrollBehavior: 'contain' },
      onClick: e => { if (e.target === e.currentTarget) close() },
    }, h('img', {
      ref: fullRef, src: photo.src, alt: tr("viewer.alt"), draggable: false,
      style: { margin: 'auto', flex: 'none', width: scale ? photo.w * scale : 'auto', height: 'auto',
        maxWidth: scale ? 'none' : '100%', maxHeight: scale ? 'none' : '100%', objectFit: 'contain' },
    })),
    h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', padding: '8px 12px', borderTop: '1px solid ' + L4 } },
      h('span', { role: 'status', style: { color: TXT2, marginRight: 'auto' } }, notice ? tr('viewer.' + notice) : photo.w + ' × ' + photo.h),
      button('−', tr('viewer.zoomOut'), () => zoom(0.8)),
      button(scale ? Math.round(scale * 100) + '%' : tr('viewer.fit'), tr('viewer.fit'), () => setScale(null)),
      button('+', tr('viewer.zoomIn'), () => zoom(1.25)),
      button(tr('viewer.copy'), tr('viewer.copyFull'), copy, notice === 'copying'),
      button(tr('viewer.close'), tr('viewer.closeTitle'), close))));
}


/* ------------------------------------------------------------------ */
/* 菜单 / 设置                                                         */
/* ------------------------------------------------------------------ */

function Settings(props) {
  const cfg = props.cfg;
  const [font, setFont] = useState(cfg.fontSize);
  const [dayRoot, setDayRoot] = useState(cfg.dayRoot || '');
  const [sessionRoot, setSessionRoot] = useState(cfg.sessionRoot || '');
  const [trashRoot, setTrashRoot] = useState(cfg.trashRoot || '');
  const [deleteMode, setDeleteMode] = useState(cfg.deleteMode || 'trash');
  const [keyText, setKeyText] = useState(cfg.shortcutTodo || 'Alt+T');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  /* 宿主回的短错误码统一交给 errText：按当前界面语言显示成一句话，不把错误码丢给用户。 */

  /**
   * 「打开文件夹」：把三个目录之一交给系统资源管理器打开。
   *
   * 只把「哪一个目录」（which）发给宿主，**不把路径发过去** ——
   * 宿主自己按配置取路径、自己再校验一次范围，这样页面里就算路径被改坏也开不了别的地方。
   * 目录还没建时宿主回 exists:false，这里问一句要不要建，用户点了才带 create:true 再发一次。
   */
  const openFolder = async (which, label) => {
    setMsg('');
    let r = null;
    try { r = await apiPost('openFolder', { which: which }) } catch (e) { r = null }
    if (!r) { setMsg(tr('settings.openFailedNet')); return }

    if (r.ok && r.exists === false) {
      const yes = await showConfirm({
        title: tr("settings.notCreatedTitle"),
        message: tr('settings.notCreatedMsg', { label: label || tr('settings.thisFolder') }),
        confirmText: tr("settings.createOpen"),
        cancelText: tr("settings.cancelCreate"),
      });
      if (!yes) return;
      try { r = await apiPost('openFolder', { which: which, create: true }) } catch (e) { r = null }
      if (!r) { setMsg(tr('settings.mkdirNet')); return }
      /* 建好并打开成功 → 静默（不显示额外提示）。 */
      if (r.ok) { diag('open-folder', which + ' created'); return }
      setMsg(tr('settings.mkdirFailed', { error: errText(r.error, r) }));
      diag('open-folder', which + ' mkdir-err=' + ((r && r.error) || ''));
      return;
    }

    /* 打开成功 → 静默；失败一律说出来，不许静默 */
    if (r.ok) { diag('open-folder', which + ' ok'); return }
    setMsg(tr('settings.openFailed', { error: errText(r.error, r) }));
    diag('open-folder', which + ' err=' + ((r && r.error) || ''));
  };

  /** 三个路径框后面那个小图标按钮。 */
  const folderBtn = (which, label) => h('button', {
    className: 'qn-icobtn', title: tr('settings.openFolderTitle', { label: label }),
    'aria-label': tr("settings.openFolder"),
    onClick: () => openFolder(which, label),
  }, folderIcon(14));

  const save = async () => {
    setBusy(true);
    setMsg('');
    const r = await apiPost('configSet', {
      config: {
        fontSize: Number(font),
        dayRoot: String(dayRoot),
        sessionRoot: String(sessionRoot),
        trashRoot: String(trashRoot),
        deleteMode: deleteMode,
        shortcutTodo: String(keyText),
      },
    });
    setBusy(false);
    diag('cfg-save-result', 'ok=' + !!(r && r.ok) + ' hasConfig=' + !!(r && r.config) + ' err=' + ((r && r.error) || ''));
    if (r && r.ok) {
      props.onSaved(r.config);
      /* 保存成功就把设置界面收起来 */
      props.onClose();
    } else {
      setMsg(tr('settings.saveFailed', { error: errText(r && r.error, r) }));
    }
  };

  return h('div', { className: 'qn-pop qn-settings' },
    h('div', { className: 'qn-pop-title' }, tr("menu.settings")),

    /* 第一行：字号 */
    h('div', { className: 'qn-setrow' },
      h('span', { className: 'qn-setlab' }, tr("settings.fontSize")),
      h('input', { className: 'qn-range', type: 'range', min: 10, max: 32, step: 1, value: font, onChange: (e) => setFont(Number(e.target.value)) }),
      h('span', { className: 'qn-setval' }, String(font) + ' px'),
    ),

    /* 第二行：删除方式 + 快捷键 + 恢复默认的刷新圈 */
    h('div', { className: 'qn-setrow' },
      h('span', { className: 'qn-setlab' }, tr("settings.delete")),
      h('select', { className: 'qn-select qn-select-sm', value: deleteMode, onChange: (e) => setDeleteMode(e.target.value) },
        h('option', { value: 'trash' }, tr("settings.trash")),
        h('option', { value: 'purge' }, tr("delete.confirmPurge")),
      ),
      h('span', { className: 'qn-setlab' }, tr("settings.shortcut")),
      h('input', {
        className: 'qn-input qn-keyinput', type: 'text', value: keyText, readOnly: true, spellCheck: false,
        title: tr("settings.shortcutTip"),
        placeholder: tr("settings.shortcutPlaceholder"),
        onKeyDown: (e) => { e.preventDefault(); e.stopPropagation(); const s = comboFromEvent(e); if (s) setKeyText(s) },
      }),
      h('button', { className: 'qn-icobtn', title: tr("settings.resetShortcut"), onClick: () => setKeyText('Alt+T') }, ICON.reset()),
    ),

    /* 第三、四、五行：目录，各自独占一行；每行后面挂一个「打开文件夹」图标 */
    h('div', { className: 'qn-setrow qn-setcol' },
      h('span', { className: 'qn-setlab' }, tr("settings.dayRoot")),
      h('div', { className: 'qn-setline' },
        h('input', { className: 'qn-input', type: 'text', value: dayRoot, spellCheck: false, onChange: (e) => setDayRoot(e.target.value) }),
        folderBtn('day', tr("settings.dayRoot")),
      ),
    ),
    h('div', { className: 'qn-setrow qn-setcol' },
      h('span', { className: 'qn-setlab' }, tr("settings.sessionRoot")),
      h('div', { className: 'qn-setline' },
        h('input', { className: 'qn-input', type: 'text', value: sessionRoot, spellCheck: false, onChange: (e) => setSessionRoot(e.target.value) }),
        folderBtn('session', tr("settings.sessionRoot")),
      ),
    ),
    deleteMode === 'trash'
      ? h('div', { className: 'qn-setrow qn-setcol' },
        h('span', { className: 'qn-setlab' }, tr("settings.trashRoot")),
        h('div', { className: 'qn-setline' },
          h('input', { className: 'qn-input', type: 'text', value: trashRoot, spellCheck: false, onChange: (e) => setTrashRoot(e.target.value) }),
          folderBtn('trash', tr("settings.trashRoot")),
        ),
      )
      : null,

    /* 最后一行：保存 / 关闭 */
    h('div', { className: 'qn-pop-foot' },
      h('button', { className: 'qn-tbtn', disabled: busy, onClick: save }, busy ? tr('settings.saving') : tr('settings.save')),
      msg ? h('span', { className: 'qn-setmsg' }, msg) : null,
      h('button', { className: 'qn-tbtn qn-ghost', onClick: props.onClose }, tr("viewer.close")),
    ),
  );
}

// 只缓存滚动距离，不保留正文、选区对象或 DOM。
const noteOffsets = new Map();
function rememberOffset(key, y) {
  noteOffsets.delete(key);
  noteOffsets.set(key, y);
  if (noteOffsets.size > 80) noteOffsets.delete(noteOffsets.keys().next().value);
}

function matchOffsets(text, term) {
  if (!term) return [];
  const literal = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return Array.from(text.replace(/\u00a0/g, ' ').matchAll(new RegExp(literal, 'giu')), m => [m.index, m.index + m[0].length]);
}

function NoteFind({docRef, inputRef, close, filtered}) {
  const [term, setTerm] = useState('');
  const [index, setIndex] = useState(0);
  const [hits, setHits] = useState([]);
  useLayoutEffect(() => { inputRef.current.focus() }, []);
  useEffect(() => {
    const doc = docRef.current;
    if (!doc || !term) { setHits([]); return }
    let timer;
    const refresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const found = [];
        for (const line of qnLines(doc)) {
          if (filtered && qnLineDone(line)) continue;
          const items = qnInlineItems(line);
          const text = items.map(i => i.img ? '\uFFFC' : i.text).join('');
          let pos = 0, n = 0;
          function point(offset) {
            while (n < items.length) {
              const item = items[n], len = item.img ? 1 : item.text.length;
              if (!item.img && pos + len >= offset) return [item.node, offset - pos];
              n++; pos += len;
            }
            return null;
          }
          for (const [a,b] of matchOffsets(text, term)) {
            const start = point(a), end = point(b);
            if (!start || !end) continue;
            const range = document.createRange();
            range.setStart(...start); range.setEnd(...end);
            found.push({line,range});
          }
        }
        setHits(found); setIndex(0);
      }, 100);
    };
    refresh();
    const observer = new MutationObserver(refresh);
    observer.observe(doc, {childList:true, subtree:true, characterData:true});
    return () => { clearTimeout(timer); observer.disconnect() };
  }, [term, filtered]);
  useLayoutEffect(() => {
    const hit = hits[index];
    if (!hit || !hit.line.isConnected) return;
    const sc = docRef.current.parentElement;
    const rect = hit.range.getBoundingClientRect();
    if (inputRef.current === document.activeElement) sc.scrollTop += rect.top - sc.getBoundingClientRect().top - (sc.clientHeight - rect.height) / 2;
    if (!window.CSS?.highlights || !window.Highlight) {
      hit.line.classList.add('qn-hit');
      return () => hit.line.classList.remove('qn-hit');
    }
    const mark = new Highlight(hit.range);
    CSS.highlights.set('qn-hit', mark);
    return () => { if (CSS.highlights.get('qn-hit') === mark) CSS.highlights.delete('qn-hit') };
  }, [hits,index]);
  const move = d => { inputRef.current.focus(); if (hits.length) setIndex(i => (i + d + hits.length) % hits.length) };
  const btn = (label, icon, fn) => h('button', {type:'button', className:'qn-icobtn', title:label, 'aria-label':label, onClick:fn}, icon);
  return h('div',{className:'qn-find'},
    h('input',{ref:inputRef, placeholder:filtered ? tr("find.placeholderFiltered") : tr("find.placeholder"), 'aria-label':tr("find.placeholder"), value:term,
      onChange:e => setTerm(e.target.value), onKeyDown:e => {
        e.stopPropagation(); if (e.nativeEvent.isComposing || e.keyCode === 229) return;
        if (e.key === 'Enter') { e.preventDefault(); move(e.shiftKey ? -1 : 1) }
        if (e.key === 'Escape') { e.preventDefault(); close() }
      }}),
    h('span',{role:'status'},term ? (hits.length ? (index+1)+'/'+hits.length : tr("find.notFound")) : ''),
    btn(tr("find.prev"), ICON.chevLeft(), () => move(-1)), btn(tr("find.next"),ICON.chevRight(), () => move(1)), btn(tr("find.close"),'×',close));
}

function Menu(props) {
  const items = [
    ['filter', props.filtered ? tr("menu.showAll") : tr("menu.hideDone")],
    ['left', tr("menu.pos.left")],
    ['right-bottom', tr("menu.pos.right-bottom")],
    ['right-full', tr("menu.pos.right-full")],
    ['float', tr("menu.pos.float")],
    ['settings', tr("menu.settings")],
    ['delete', tr("menu.delete")],
  ];
  return h('div', { className: 'qn-pop qn-menu' },
    items.map((it) => h('button', {
      key: it[0],
      className: 'qn-menu-item' + (props.position === it[0] ? ' qn-menu-on' : '') + (it[0] === 'delete' ? ' qn-danger' : ''),
      disabled: (it[0] === 'delete' && props.filtered) || (props.locked && ['filter','delete'].includes(it[0])),
      onClick: () => props.onPick(it[0]),
    }, it[1])),
  );
}

/* ------------------------------------------------------------------ */
/* 一行                                                                */
/* ------------------------------------------------------------------ */

const DEFAULT_CFG = { dayRoot: '', sessionRoot: '', trashRoot: '', deleteMode: 'trash', fontSize: 14, shortcutTodo: 'Alt+T' };

/** 快捷键匹配：把 'Alt+T' 这样的字符串跟键盘事件对上。 */
function matchShortcut(e, spec) {
  const parts = String(spec || '').split('+').map((s) => s.trim().toLowerCase()).filter(Boolean);
  if (!parts.length) return false;
  const mods = ['alt', 'ctrl', 'control', 'shift', 'cmd', 'meta', 'mod'];
  let wantAlt = false, wantCtrl = false, wantShift = false, key = '';
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    if (p === 'alt') wantAlt = true;
    else if (p === 'ctrl' || p === 'control' || p === 'cmd' || p === 'meta' || p === 'mod') wantCtrl = true;
    else if (p === 'shift') wantShift = true;
    else if (mods.indexOf(p) < 0) key = p;
  }
  if (!key) return false;
  if (!!e.altKey !== wantAlt) return false;
  if (!!(e.ctrlKey || e.metaKey) !== wantCtrl) return false;
  if (!!e.shiftKey !== wantShift) return false;
  if (e.isComposing || e.nativeEvent?.isComposing || e.keyCode === 229) return false;
  const got = String(e.key || '').toLowerCase();
  if ((wantCtrl || wantAlt) && /^[a-z]$/.test(key) && !/^[a-z]$/.test(got) && e.code === 'Key'+key.toUpperCase()) return true;
  return got === (key === 'space' ? ' ' : key);
}

/** 把一次键盘事件拼成 'Alt+T' 这样的字符串；只按修饰键时回空串。 */
function comboFromEvent(e) {
  const parts = [];
  if (e.ctrlKey || e.metaKey) parts.push('Ctrl');
  if (e.altKey) parts.push('Alt');
  if (e.shiftKey) parts.push('Shift');
  const k = String(e.key || '');
  if (!k || k === 'Alt' || k === 'Control' || k === 'Shift' || k === 'Meta' || k === 'CapsLock') return '';
  let name = k.length === 1 ? k.toUpperCase() : k;
  if (name === ' ') name = 'Space';
  parts.push(name);
  return parts.join('+');
}

function safeCfg(v) {
  return v && typeof v === 'object' ? v : DEFAULT_CFG;
}

/**
 * 错误边界：随手记内部出错时把原因写在框里，而不是整个界面消失。
 */
const Boundary = (function () {
  const Base = react && react.Component;
  if (!Base) return null;
  return class QNBoundary extends Base {
    constructor(props) {
      super(props);
      this.state = { err: '' };
    }
    static getDerivedStateFromError(e) {
      return { err: String((e && e.message) || e) };
    }
    componentDidCatch(e) {
      diag('render-error', String((e && e.message) || e));
    }
    render() {
      if (this.state.err) {
        return h('div', { className: 'qn-wrap qn-left' },
          h('div', { style: { padding: '8px 4px', fontSize: '12px', lineHeight: 1.6 } },
            tr('errorBoundary', { detail: this.state.err })));
      }
      return this.props.children;
    }
  };
})();

/**
 * 一行的编辑框。
 *
 * 三条硬规矩：
 *  1. **DOM 是这一行的真源**：打字过程中绝不重建 DOM，也不回灌内容；
 *     只有「状态被程序改过」（撤销、粘贴、删图…）且这一行没聚焦时，才按状态重灌一次。
 *  2. **输入法合成期间什么都不做**：不拦按键、不 setState 内容、不触发前缀转换，
 *     合成结束（compositionend）后才把最终文字写进状态一次，并补跑一次前缀识别。
 *  3. 落光标一律按「行首 / 行尾 / 第几个文字字符 / 第几张图之后」来定，不用字符数猜。
 */
function Editable(props) {
  const ref = useRef(null);
  const inited = useRef(false);
  const composing = useRef(false);
  const compTimer = useRef(null);

  const syncEmpty = (el) => {
    try {
      const parts = readParts(el);
      el.classList.toggle('qn-empty', !hasImg(parts) && !partText(parts).trim());
    } catch (e) { }
  };

  const fillDom = (el, parts) => {
    el.textContent = '';
    const ps = parts || [];
    for (let i = 0; i < ps.length; i++) {
      const p = ps[i];
      if (p.t === 'img') el.appendChild(makeImgNode(p, props.scope, props.onResize));
      else if (p.v) el.appendChild(document.createTextNode(p.v));
    }
    syncEmpty(el);
  };

  /* 挂载时灌一次 DOM */
  useEffect(() => {
    const el = ref.current;
    if (!el || inited.current) return;
    fillDom(el, props.parts);
    inited.current = true;
  }, []);

  /* 状态里被程序改过的内容：只在「没聚焦、也没在合成、而且界面确实跟状态不一样」时才补进 DOM */
  useEffect(() => {
    const el = ref.current;
    if (!el || composing.current) return;
    if (typeof document !== 'undefined' && document.activeElement === el) return;
    if (domMatchesParts(el, props.parts)) { syncEmpty(el); return }
    fillDom(el, props.parts);
  }, [props.parts]);

  /* 落光标：focusReq 支持 { at: 'start' | 'end' | 数字 }，另加 { img: n }（第 n 张图之后） */
  useEffect(() => {
    const fr = props.focusReq;
    if (fr && fr.id === props.blockId && ref.current) {
      if (typeof fr.img === 'number') placeCaretAfterImg(ref.current, fr.img);
      else placeCaret(ref.current, fr.at === undefined ? 'end' : fr.at);
      if (typeof props.onFocusDone === 'function') props.onFocusDone();
    }
  }, [props.focusReq]);

  const endComp = (el) => {
    if (compTimer.current) { clearTimeout(compTimer.current); compTimer.current = null }
    if (!composing.current) return;
    composing.current = false;
    syncEmpty(el);
    props.onInput(readParts(el));
  };

  /* 老浏览器可能不发 compositionend：只要还在收 compositionupdate / input 就续命，
     停手 300ms 才兜底补一次，绝不会打断正在选词的合成。 */
  const bumpComp = () => {
    if (!composing.current) return;
    if (compTimer.current) clearTimeout(compTimer.current);
    compTimer.current = setTimeout(() => {
      compTimer.current = null;
      if (composing.current && ref.current) endComp(ref.current);
    }, 300);
  };

  useEffect(() => () => { if (compTimer.current) clearTimeout(compTimer.current) }, []);

  const handleInput = (e) => {
    const el = e.currentTarget;
    syncEmpty(el);
    /* 合成期间：只续命，不动状态、不重建 DOM，免得打断候选框、丢词 */
    if (composing.current) { bumpComp(); return }
    props.onInput(readParts(el));
  };

  const handleKeyDown = (e) => {
    /* 合成期间一律不拦：回车交给输入法上屏，退格删候选，方向键选词 */
    if (composing.current || e.isComposing || e.keyCode === 229) return;
    if (props.readOnly && !((e.ctrlKey || e.metaKey) && (e.key === 'a' || e.key === 'A'))) return;
    if (typeof props.onKeyDown === 'function') props.onKeyDown(e);
  };

  const handleBlur = (e) => {
    const el = e.currentTarget;
    if (composing.current) endComp(el);   /* 合成中失焦：先把内容落一次再走 */
    syncEmpty(el);
    if (typeof props.onBlur === 'function') props.onBlur();
  };

  return h('div', {
    ref,
    className: 'qn-edit' + (props.done ? ' qn-done' : '') + (props.readOnly ? ' qn-ro' : ''),
    contentEditable: !props.readOnly,
    suppressContentEditableWarning: true,
    spellCheck: false,
    'data-ph': props.placeholder || '',
    'data-qn-block': props.blockId,
    onInput: handleInput,
    onKeyDown: handleKeyDown,
    onPaste: props.onPaste,
    onFocus: props.onFocus,
    onBlur: handleBlur,
    onCompositionStart: () => { composing.current = true; bumpComp() },
    onCompositionUpdate: bumpComp,
    onCompositionEnd: (e) => endComp(e.currentTarget),
  });
}

/* 包一层 memo：打字时只有正在改的那一行重渲染，长文档才不卡。
   （打桩环境里没有 react.memo，退回原函数。） */
const memoFn = (typeof react.memo === 'function') ? react.memo : function (f) { return f };

/** 一行：勾选框 + 编辑框。 */
const Row = memoFn(function Row(props) {
  const b = props.block;
  const isTodo = b.kind === 'todo';
  /* 一行只有图片、没有文字时，勾选框没有「文字基线」可对，就整行居中（见 CSS 的 .qn-imground） */
  const imgOnly = isTodo && isPureImage(b.parts);
  return h('div', {
    className: 'qn-row' + (isTodo ? ' qn-todorow' : '') + (imgOnly ? ' qn-imground' : '')
      + (props.selected ? ' qn-row-sel' : ''),
  },
    isTodo
      ? h('div', { key: 'g', className: 'qn-gutter' },
        h('button', {
          className: 'qn-check' + (b.done ? ' qn-on' : ''),
          title: b.done ? tr("row.uncheck") : tr("row.check"),
          'aria-label': b.done ? tr("row.uncheck") : tr("row.check"),
          onClick: () => props.onToggle(b.id),
        }, b.done ? ICON.check() : null),
      )
      : null,
    h('div', { key: 'c', className: 'qn-content' },
      h(Editable, {
        blockId: b.id,
        parts: b.parts,
        scope: props.scope,
        readOnly: props.readOnly,
        done: isTodo && b.done,
        /* 占位串由整篇决定（只有整篇完全为空时才给），不是每行都显示「写点什么」 */
        placeholder: isTodo ? '' : (props.placeholder || ''),
        onInput: (parts) => props.onInput(b.id, parts),
        onKeyDown: (e) => props.onKeyDown(e, b),
        onPaste: (e) => props.onPaste(e, b),
        onResize: (key, w) => props.onResize(b.id, key, w),
        onFocus: () => props.onFocus(b.id),
        onBlur: props.onBlur,
        focusReq: props.focusReq,
        onFocusDone: props.onFocusDone,
      }),
    ),
  );
});

/* ------------------------------------------------------------------ */
/* 主体                                                                */
/* ------------------------------------------------------------------ */

function NotePanel(props) {
  const ctx = ENV.ctx;

  const [cfg, setCfg] = useState(DEFAULT_CFG);
  const [mode, setMode] = useState('day');
  const [day, setDay] = useState(todayKey());
  const [sessionId, setSessionId] = useState(null);
  const [blocks, setBlocks] = useState(() => parseDoc(''));
  const [status, setStatus] = useState('');
  const [ready, setReady] = useState(false);
  const [loadedSeq, setLoadedSeq] = useState(-1);
  const [failed, setFailed] = useState(false);
  const [pop, setPop] = useState('');
  const [filtered, setFiltered] = useState(false);
  const [finding, setFinding] = useState(false);
  const findRef = useRef(null);
  const [focusReq, setFocusReq] = useState(null);
  const [conflict, setConflict] = useState(null);      /* 外部改动：三选一 */
  const [relOverride, setRelOverride] = useState(null);/* 「另存为新文件」之后改写的目标 */
  const position = usePos();
  /* 呈现方式：left = 左栏内联；tab = 官方右栏原生卡片；float = 右栏下部浮层 */
  const variant = (props && props.variant) ? props.variant : (position === 'left' ? 'left' : 'float');
  const [rightSplit, setRightSplit] = useState(readSplit);
  const [leftHeight, setLeftHeight] = useState(readLeftHeight);
  /* 视口尺寸：落点框与真实落位都按它算，窗口一变大变小就要跟着更新 */
  const [vp, setVp] = useState(function () {
    return { w: window.innerWidth || 1280, h: window.innerHeight || 800 };
  });
  const [lastBlock, setLastBlock] = useState(null);
  const [strips, setStrips] = useState([]);
  const [drag, setDrag] = useState(null);
  /*
   * 字符级选择：{ anchor: {rowId, off}, head: {rowId, off} }；null = 没在选择。
   * 存的是**字符单位偏移**（拖到哪个字就选哪些字），不是「选了哪几行」。
   */
  const [sel, setSel] = useState(null);
  /* 高亮渲染：优先 CSS Custom Highlight API（不改 DOM）；不可用时退回浮层矩形 */
  const [hlRects, setHlRects] = useState(null);
  const hlModeRef = useRef('');

  const mtimeRef = useRef(0);
  const dirtyRef = useRef(false);
  const existsRef = useRef(false);
  const saveTimer = useRef(null);
  const blocksRef = useRef(blocks);
  blocksRef.current = blocks;
  /* 渲染期现算一次规范化选区：from/to（有序）、i0/i1（被覆盖到的行）、count、empty */
  const selNorm = normSel(blocks, sel);
  const selActive = !!(selNorm && !selNorm.empty);
  const selRef = useRef(sel);
  selRef.current = sel;
  /*
   * 批量操作（转待办 / 勾选 / 删除 / 复制）认的是「被选区覆盖到的行」。
   * 这里给的就是那套 { i0, i1, count }，由字符级选区换算成行区间。
   */
  const selRangeRef = useRef(null);
  selRangeRef.current = selActive ? selNorm : null;
  /* 整行被完整选中的行（整行底色 + 批量操作时给用户一个直观参照） */
  const selFull = fullRowIds(blocks, sel);
  const selNormRef = useRef(selNorm);
  selNormRef.current = selNorm;
  const selActiveRef = useRef(selActive);
  selActiveRef.current = selActive;
  const dragRef = useRef(null);
  const dragSeqRef = useRef(0);            /* 每次拖动一个编号：残留的旧监听靠它识别，不误改新拖动 */
  /**
   * 把「正在拖」的状态清干净，**连那一次留在 window 上的 move/up 监听一起摘掉**。
   * 上一次拖动没收尾（pointerup 丢了）时，那对监听会一直挂着 —— 不摘掉的话，
   * 它们不但会刷新时间戳让自愈判断失效，还会拿旧落点框去改新拖动的状态。
   */
  const clearBarDrag = (why) => {
    const d = dragRef.current;
    if (!d) return;
    dragRef.current = null;
    if (typeof d.detach === 'function') { try { d.detach() } catch (e) { } }
    setDrag(null);
    if (why) diag('drag-stale', why);
  };
  const panelRef = useRef(null);
  const barRef = useRef(null);
  const scrollRef = useRef(null);        /* 正文滚动区：框选时用来判边缘、自动滚 */

  /* ---- 单编辑框（整篇一个 contenteditable）用到的几样 ---- */
  const docRef = useRef(null);            /* 那个唯一的编辑宿主 .qn-doc */
  const phRef = useRef(null);             /* 「写点什么」占位（独立浮层，不动 className，免得跟 React 打架） */
  const [docKey, setDocKey] = useState(0);/* +1 就重灌 DOM；只有四种情况才许 +1，见 renderDoc */
  const pendingCaretRef = useRef(null);   /* 重灌 DOM 之后要把光标放回哪（行号 + 行内偏移） */
  const composingRef = useRef(false);     /* 输入法正在合成 */
  const compTimerRef = useRef(null);      /* 老浏览器不发 compositionend 时的兜底 */
  const structUndoRef = useRef([]);       /* 自建「结构变更栈」 */
  const structRedoRef = useRef([]);
  const lastStructAtRef = useRef(0);      /* 上一次结构变更 / 原生输入的时刻，双栈靠它比谁更新 */
  const lastNativeAtRef = useRef(0);
  /* 浮层（设置 / 日历 / 菜单）：popRef 记当前开着哪个，popBoxRef 指向浮层外壳 */
  const popRef = useRef(pop);
  popRef.current = pop;
  const popBoxRef = useRef(null);
  const startBarDragRef = useRef(null);
  const applyPosRef = useRef(null);
  const rightRectRef = useRef(null);
  const splitRef = useRef(rightSplit);
  splitRef.current = rightSplit;
  const cfgRef = useRef(cfg);
  cfgRef.current = cfg;

  /*
   * 画字符级选区的高亮。**运行时自适应两条路**：
   *   ① 有 CSS Custom Highlight API → `new Highlight(...ranges)` + `CSS.highlights.set`，**不改 DOM**（首选）；
   *   ② 没有 → 退回「浮层矩形」：对每个 Range 取 `getClientRects()`，在正文上层画半透明矩形
   *      （`position:fixed` + `pointer-events:none`）。
   * 走了哪条记在 hlModeRef 里，便于诊断。
   */
  useEffect(() => {
    const clearApi = () => {
      try { if (typeof CSS !== 'undefined' && CSS.highlights && CSS.highlights.delete) CSS.highlights.delete(HL_NAME) } catch (e) { }
    };
    const root = panelRef.current;
    if (!selActive || !root) {
      hlModeRef.current = '';
      clearApi();
      setHlRects(null);
      return undefined;
    }
    const ranges = selSegmentsOf(blocks, sel, root);
    if (!ranges.length) {
      hlModeRef.current = '';
      clearApi();
      setHlRects(null);
      return undefined;
    }
    if (highlightApiOk()) {
      try {
        const hl = new Highlight();
        for (let i = 0; i < ranges.length; i++) hl.add(ranges[i]);
        CSS.highlights.set(HL_NAME, hl);
        hlModeRef.current = 'api';
        setHlRects(null);
        return clearApi;
      } catch (e) {
        diag('hl-api-fail', String((e && e.message) || e).slice(0, 60));
        /* 掉到下面的浮层兜底 */
      }
    }
    hlModeRef.current = 'rects';
    clearApi();
    setHlRects(rectsOfRanges(ranges));
    return () => setHlRects(null);
  }, [sel, selActive, blocks, variant, vp.w, vp.h, cfg.fontSize, leftHeight, rightSplit]);

  /* 浮层矩形是视口坐标，滚动 / 改尺寸要重算（Highlight API 那条不需要） */
  useEffect(() => {
    if (!hlRects || hlModeRef.current !== 'rects') return undefined;
    const root = panelRef.current;
    if (!root) return undefined;
    let raf = 0;
    const redo = () => {
      raf = 0;
      const ranges = selSegmentsOf(blocksRef.current, selRef.current, root);
      setHlRects(ranges.length ? rectsOfRanges(ranges) : null);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(redo) };
    const sc = scrollRef.current;
    if (sc) sc.addEventListener('scroll', onScroll, true);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) { try { cancelAnimationFrame(raf) } catch (e) { } }
      if (sc) sc.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, [hlRects, sel, blocks]);

  /* 存盘用的几样：rev 每次改动 +1；回包时 rev 没变才敢清 dirty。
     否则「存盘期间又打进去的字」会被错标成已保存，然后丢在内存里。 */
  const revRef = useRef(0);
  const chainRef = useRef(null);
  const deleteBusyRef = useRef(false);  /* 删除确认之后到结果落地之前：暂停一切自动存盘 */
  const pausedRef = useRef(false);      /* 外部改动后暂停自动存盘 */
  const loadSeqRef = useRef(0);
  const skipLoadRef = useRef(null);     /* 「另存为」换了目标文件，别再回头读一遍 */
  const undoRef = useRef([]);
  const redoRef = useRef([]);
  const lastBlockRef = useRef(null);
  lastBlockRef.current = lastBlock;
  const lastConvertRef = useRef(null);  /* 刚被自动转成待办的那一行，退格一次能把前缀文字还回来 */

  const scope = mode === 'day' ? 'day' : 'session';
  const baseRel = mode === 'day' ? (day + '.md') : (sessionId ? sessionId + '.md' : null);
  const rel = relOverride || baseRel;
  const readOnly = !rel;
  const relRef = useRef(rel);
  relRef.current = rel;
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const readOnlyRef = useRef(readOnly);
  readOnlyRef.current = readOnly || filtered || !ready;

  /* ---- 配置 ---- */
  useEffect(() => {
    diag('body-mounted', 'pos=' + position);
    let alive = true;
    apiGet('configGet')
      .then((r) => { if (alive && r && r.ok) { setCfg(safeCfg(r.config)); diag('cfg', JSON.stringify(r.config)) } })
      .catch((e) => diag('cfg-error', String((e && e.message) || e)));
    return () => { alive = false; };
  }, []);

  /* ---- 当前会话 ---- */
  useEffect(() => {
    /* 会话被切走之前，先把当前内容存进原会话文件，存成功才切。 */
    let curSid = null, switching = false, disposed = false;
    const upd = () => {
      const id = findCurrentSession(ctx);
      if (disposed || switching || id === curSid || pausedRef.current || composingRef.current) return;
      const apply = () => { curSid = id; setSessionId(id) };
      if (dirtyRef.current && !pausedRef.current) {
        switching = true;
        flush(false).then((ok) => {
          switching = false;
          if (disposed) return;
          if (!ok) setStatus(tr('status.unsavedStaySession'));
          else if (!dirtyRef.current && !pausedRef.current && !composingRef.current && id === findCurrentSession(ctx)) apply();
          else if (!dirtyRef.current) upd();
        });
      } else apply();
    };
    upd();
    let stop = null;
    try {
      const sessions = ctx.get('sessions');
      if (sessions && sessions.list && typeof sessions.list.subscribe === 'function') stop = sessions.list.subscribe(upd);
    } catch (e) { }
    /*
     * 性能：会话列表的变化由官方 `sessions.list.subscribe` 事件驱动，
     * 定时器只是「订阅没送到时的兜底」，从 2.5 秒拉长到 5 秒。
     * `upd()` 自己带「会话 id 没变就 return」，所以它本身不重，但也没必要一秒问两次。
     */
    const t = setInterval(() => { if (!document.hidden) upd() }, 5000);
    return () => {
      disposed = true;
      if (typeof stop === 'function') { try { stop() } catch (e) { } }
      clearInterval(t);
    };
  }, []);

  /* ---- 视口尺寸：窗口变化时更新，落点框才跟着变 ---- */
  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth || 1280;
      const h2 = window.innerHeight || 800;
      setVp(function (prev) { return (prev.w === w && prev.h === h2) ? prev : { w: w, h: h2 } });
    };
    window.addEventListener('resize', onResize);
    return () => { window.removeEventListener('resize', onResize) };
  }, []);

  /* ---- 右下档的浮层：按官方右栏的矩形实时摆好，逐帧跟手 ---- */
  const rightRect = (props && props.rightRect) || null;
  useLayoutEffect(() => {
    if (variant !== 'float') { releaseSqueeze(); rightRectRef.current = null; return undefined }
    let stopped = false;
    let retry = 0;
    let failures = 0;
    let raf = 0;
    let observed = null;
    let ro = null;

    const apply = () => {
      raf = 0;
      if (stopped) return;
      const el = panelRef.current;
      /* 只有官方右栏展开着、量得到矩形时才会走到这里（不可用时由外层回落成左栏显示） */
      const r = squeezeForBottom(rightSplit);
      if (!r) {
        rightRectRef.current = null;
        if (el) el.style.visibility = 'hidden';
        if (rightSurface() && getPos() === 'right-bottom' && !retry) {
          if (++failures >= 4) applyPosRef.current?.('left');
          else retry = setTimeout(() => { retry = 0; schedule() }, 150);
        }
        return;
      }
      failures = 0;
      rightRectRef.current = r;
      if (!el) return;
      /*
       * 落位框（虚线框）与面板是**两条口径**（见 panelInsetPad 的说明）：
       *   - 虚线框 = 官方右栏那一列**整宽**；
       *   - 面板   = 那个矩形**左右各内缩 panelInsetPad()**，让开原生分界线。
       * 所以先拿 dockRectOf 算「侧边栏矩形」，再过 panelRectOf 收成「面板矩形」。
       * 内缩量 = 官方侧边栏内边距（不写死），换主题/换字号都自动跟着走。
       */
      const zoneBox = dockRectOf('right-bottom', { right: r, split: rightSplit, vw: window.innerWidth, vh: window.innerHeight });
      const box = panelRectOf(zoneBox, panelInsetPad());
      const left = Math.round(box.left) + 'px';
      const width = Math.round(box.width) + 'px';
      const top = Math.round(box.top) + 'px';
      const height = Math.round(box.height) + 'px';
      if (el.style.left !== left) el.style.left = left;
      if (el.style.width !== width) el.style.width = width;
      if (el.style.top !== top) el.style.top = top;
      if (el.style.height !== height) el.style.height = height;
      el.style.visibility = 'visible';
    };

    const schedule = () => { if (!stopped && !raf) raf = requestAnimationFrame(apply) };

    /* 跟手：官方右栏面板根尺寸一变（拖侧栏宽度）就重摆 */
    const watch = (initial) => {
      const s = rightSurface();
      const el = s ? s.el : null;
      if (el === observed) return;
      observed = el;
      if (ro) { try { ro.disconnect() } catch (e) { } ro = null }
      if (el && typeof ResizeObserver !== 'undefined') {
        try { ro = new ResizeObserver(schedule); ro.observe(el) } catch (e) { ro = null }
      }
      /* 换了实例 → 落位得跟着新实例重算一次（首次装配时下面已经 apply() 过了，不用重复） */
      if (!initial) schedule();
    };

    watch(true);
    apply();
    /*
     * 跟手：官方右栏面板根尺寸一变（拖侧栏宽度）就重摆 —— 主力是上面那个 ResizeObserver，
     * 还有下面 window 的 resize。定时器**只负责捡漏「换了一个新实例」**，
     * 所以它只调 watch()（一次查询 + 比对象），**不顺手 schedule()**，避免待机时反复量 DOM。
     *
     * 「右栏里又开了一个文件」这种变化由订阅官方标签页清单处理：
     * 开/关标签页时它会立刻喊本插件，打开文件那一瞬间就重算落位与挤压，平时一次都不跑。
     */
    let stopTabSub = null;
    try {
      const sr = srService();
      if (sr && sr.openTabs && typeof sr.openTabs.subscribe === 'function') stopTabSub = sr.openTabs.subscribe(schedule);
    } catch (e) { }
    const iv = setInterval(() => { if (!document.hidden) watch() }, 1500);
    window.addEventListener('resize', schedule);
    return () => {
      stopped = true;
      clearTimeout(retry);
      clearInterval(iv);
      window.removeEventListener('resize', schedule);
      if (raf) { try { cancelAnimationFrame(raf) } catch (e) { } }
      if (ro) { try { ro.disconnect() } catch (e) { } }
      if (typeof stopTabSub === 'function') { try { stopTabSub() } catch (e) { } }
      releaseSqueeze();
    };
  }, [variant, rightSplit, rightRect && rightRect.left, rightRect && rightRect.top, rightRect && rightRect.width, rightRect && rightRect.height]);

  /*
   * 右栏整栏档：面板挂在**官方标签页**里，宽度是官方那一格给的，会一直顶到左边那条原生分界线
   * （分界线手柄会被压住，看起来就是「分界线被截断」）。
   *
   * 所以这里给本插件自己那个 `.qn-wrap` 左右各加 `panelInsetPad()` 的边距，让界面比侧边栏略窄一点。
   *
   * ⚠️ **只收「面板」，虚线框仍然是官方右栏整宽** —— 所以这里**绝不能**去改 `dockRectOf('right-full')`。
   * ⚠️ 只动**本插件自己**这个元素的行内 margin/width，不碰官方任何节点。
   *     宽度用 `calc(100% - 2*pad)`：块级父容器与弹性父容器两种情况下都左右对称。
   */
  useEffect(() => {
    const el = panelRef.current;
    if (!el) return;
    if (variant !== 'tab') {
      /*
       * 离开整栏档：把这两条边距摘掉，否则切到左栏 / 右下档时面板会被推偏。
       * **不在这里清 width** —— 那两个档的宽度各有各的来源
       * （左栏由官方槽位 + 下面那个清理 effect，右下由浮层 effect 的 dockRectOf 给）。
       */
      el.style.marginLeft = '';
      el.style.marginRight = '';
      return;
    }
    const p = panelInsetPad();
    el.style.marginLeft = p + 'px';
    el.style.marginRight = p + 'px';
    el.style.width = 'calc(100% - ' + (p * 2) + 'px)';
  }, [variant, position, vp.w, vp.h]);

  /*
   * 从右栏浮层 / 卡片切回左栏时，把行内写死的那几项清掉，免得残留的宽高限制住左栏。
   *
   * ⚠️ **`height` 不能清成空串**：左栏那一档的高度是**由 React 的 style prop 给的**。
   * React 只在 prop 值**变化**时才重写行内样式；清成 '' 之后 prop 值没变，React 就不会再写回来，
   * 面板高度会塌成官方容器给的那点。所以这里**把左栏该有的高度显式写回去**。
   */
  useEffect(() => {
    if (variant === 'float' || variant === 'tab') return;
    const el = panelRef.current;
    if (!el) return;
    el.style.left = '';
    el.style.top = '';
    el.style.width = '';
    el.style.height = (leftHeight >= 70 ? Math.round(leftHeight) + 'px' : 'min(40vh,340px)');
    el.style.visibility = '';
    el.style.background = '';
    el.style.borderLeft = '';
  }, [variant, leftHeight]);

  /* ---- 回落显示时，把「为什么暂时显示在左栏」写到状态条上 ---- */
  useEffect(() => {
    const t = (props && props.hint) || '';
    if (t) setStatus(t);
  }, [props && props.hint]);

  /* ---- 载入当前这篇 ---- */
  const loadDoc = useCallback(async (scope2, rel2) => {
    const seq = ++loadSeqRef.current;
    setFailed(false);
    docRenderedSeqRef.current = -1;
    pendingCaretRef.current = null;
    setFiltered(false);
    setFinding(false);
    structUndoRef.current = [];
    structRedoRef.current = [];
    lastNativeAtRef.current = lastStructAtRef.current = 0;
    if (compTimerRef.current) clearTimeout(compTimerRef.current);
    composingRef.current = false;
    if (!rel2) { setBlocks(parseDoc('')); setLoadedSeq(seq); setReady(true); return false }
    setReady(false);
    try {
      const r = await apiGet('read', { scope: scope2, rel: rel2 });
      if (seq !== loadSeqRef.current) return false;
      if (r && r.ok) {
        mtimeRef.current = r.mtimeMs || 0;
        existsRef.current = r.exists === true;
        recordPending(scope2,rel2,r);
        setBlocks(parseDoc(r.text));
        dirtyRef.current = false;
        revRef.current++;
        undoRef.current = [];
        redoRef.current = [];
        setStatus('');
        diag('doc', scope2 + '/' + rel2 + ' exists=' + r.exists);
      } else {
        setBlocks(parseDoc(''));
        setStatus(tr('status.loadFailed', { error: errText(r && r.error, r) }));
        setFailed(true);
        return false;
      }
      setLoadedSeq(seq);
      setReady(true);
      return true;
    } catch (e) {
      if (seq !== loadSeqRef.current) return false;
      setBlocks(parseDoc(''));
      setFailed(true);
      setStatus(tr("status.noHost"));
      diag('doc-throw', String((e && e.message) || e));
      return false;
    }
  }, []);

  useLayoutEffect(() => {
    /* 「另存为新文件」刚改目标：界面上的内容就是当前正文，不再回读。 */
    if (rel && skipLoadRef.current === rel) { skipLoadRef.current = null; return undefined }
    pausedRef.current = false;
    setConflict(null);
    loadDoc(scope, rel);
    return undefined;
  }, [scope, rel, loadDoc]);

  /*
   * ---- 存盘 ----
   *
   * 单编辑框下「真源是 DOM」：存盘时必须**从 DOM 现读**，不能读 blocks 状态 ——
   * 打字期间本插件刻意不 setState（不变量 I1/I2），状态是旧的。
   * 开关关掉时仍旧走 blocks。
   *
   * ⚠️ 安全红线：
   *   单编辑框模式下，**编辑宿主没就位、或一行都没有时，一律返回 null 表示「不许存」**，
   *   **绝不退回 `serializeDoc(blocksRef.current)`**。因为 blocksRef 可能是
   *   「上一次渲染的旧状态」甚至「刚挂载时的空状态」——热更新重挂、组件重建的那一瞬间
   *   就是这种状态；拿它去存盘，等于用一份不完整的正文覆盖文件。
   *   宁可这一次不存，也绝不用可疑数据写文件。
   */
  const docRenderedSeqRef = useRef(-1);   /* DOM 是第几次载入的结果；-1 = 还没灌过 */

  const currentText = useCallback(() => {
    if (USE_SINGLE_EDITOR) {
      const el = docRef.current;
      if (!el || !qnLines(el).length) {
        diag('save-skip', tr("diag.saveSkip.noRows"));
        return null;
      }
      /*
       * 第二道闸门：这个 DOM 必须是**当前这次载入**渲染出来的。
       * 载入序号对不上（刚换了文档、还没灌完）→ 这次不存。
       */
      if (docRenderedSeqRef.current !== loadSeqRef.current) {
        diag('save-skip', tr('diag.saveSkip.seqMismatch', { rendered: docRenderedSeqRef.current, loaded: loadSeqRef.current }));
        return null;
      }
      return serializeDocDom(el);
    }
    return serializeDoc(blocksRef.current);
  }, []);
  const currentBlocks = useCallback(() => {
    if (USE_SINGLE_EDITOR) {
      const el = docRef.current;
      if (!el || !qnLines(el).length) return null;
      return parseDoc(serializeDocDom(el));
    }
    return blocksRef.current;
  }, []);

  const onExternalChange = (r) => {
    /* 文件在别处被改过：暂停自动存盘，弹三选一，绝不静默覆盖也绝不静默失败 */
    pausedRef.current = true;
    setConflict({ bytes: r && r.bytes, writeBytes: r && r.writeBytes, name: '', saveAs: false });
    setStatus(tr('status.conflictPaused'));
  };

  const doSave = useCallback(async (force, ignorePause) => {
    if (deleteBusyRef.current) return false;   /* 正在删除这一篇：绝不再写回去 */
    const target = relRef.current;
    if (!target) return !dirtyRef.current;
    if (pausedRef.current && !ignorePause) return false;
    if (!dirtyRef.current) return true;
    const myRev = revRef.current;
    const text = currentText();
    /* currentText() 回 null = 编辑宿主没就位：本次不存（红线，见上面的说明） */
    if (text === null) return false;
    const blocksNow = existsRef.current ? null : (USE_SINGLE_EDITOR ? parseDoc(text) : currentBlocks());
    /*
     * 用户压根没动过这一篇（新开的一篇、只有一块空的）→ 不建文件。
     * 按过回车就不算没动过：堆出来的空行也得存住。
     */
    if (!existsRef.current && docUntouched(blocksNow)) { dirtyRef.current = false; setStatus(''); return true }
    try {
      const r = await apiPost('save', {
        scope: scopeRef.current, rel: target, text: text,
        ifMtimeMs: mtimeRef.current, force: force === true,
      });
      if (r && r.ok) {
        mtimeRef.current = r.mtimeMs;
        recordPending(scopeRef.current,target,{text,mtimeMs:r.mtimeMs});
        existsRef.current = true;
        /* 只有「这次改动之后没再打一个字」才敢把这一篇标成已保存 */
        if (revRef.current === myRev) { dirtyRef.current = false; setStatus('') }
        /* 存盘成功一律不播报：状态条只留给失败 / 冲突 / 位置回落 */
        return true;
      }
      if (r && r.error === 'changed') { onExternalChange(r); return false }
      setStatus(tr('status.saveFailed', { error: errText(r && r.error, r) }));
      return false;
    } catch (e) {
      setStatus(tr("status.saveFailedNet"));
      return false;
    }
  }, []);

  /* 存盘串行化：上一次没回包就排队，避免两次写互相盖 */
  const flush = useCallback((force, ignorePause) => {
    const run = () => doSave(force, ignorePause);
    const prev = chainRef.current || Promise.resolve(true);
    const p = prev.then(run, run);
    chainRef.current = p.then(function () { return true }, function () { return true });
    return p;
  }, [doSave]);

  /*
   * 单编辑框下的「防抖存盘」：打字不 setState，所以不能靠 [blocks] 那个 effect 触发，
   * 改成由输入/结构变更处主动喊一声。延迟 650ms。
   */
  const scheduleSave = useCallback(() => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    if (deleteBusyRef.current) { saveTimer.current = null; return; }
    saveTimer.current = setTimeout(() => { flush(false) }, 650);
  }, [flush]);

  useEffect(() => {
    if (USE_SINGLE_EDITOR) return undefined;      /* 单编辑框由 scheduleSave 主动触发 */
    if (!ready || !dirtyRef.current || pausedRef.current) return undefined;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => { flush(false) }, 650);
    return () => { if (saveTimer.current) clearTimeout(saveTimer.current) };
  }, [blocks, ready, flush]);

  /* 关页面 / 刷新：beacon 是唯一还来得及发出去的写法 */
  const beaconSave = useCallback(() => {
    if (deleteBusyRef.current) return;
    const target = relRef.current;
    if (!target || !dirtyRef.current || pausedRef.current) return;
    const text = currentText();
    if (text === null) return;                     /* 宿主没就位：不发（红线） */
    if (!existsRef.current && docUntouched(USE_SINGLE_EDITOR ? parseDoc(text) : currentBlocks())) return;
    try {
      if (typeof navigator === 'undefined' || typeof navigator.sendBeacon !== 'function' || typeof Blob === 'undefined') return;
      const blob = new Blob([JSON.stringify({
        scope: scopeRef.current, rel: target, text: text, ifMtimeMs: mtimeRef.current, force: false,
      })], { type: 'application/json' });
      navigator.sendBeacon('/dsh-qn/save', blob);
    } catch (e) { }
  }, []);

  useEffect(() => {
    const onHide = () => beaconSave();
    window.addEventListener('beforeunload', onHide);
    return () => {
      window.removeEventListener('beforeunload', onHide);
      if (saveTimer.current) clearTimeout(saveTimer.current);
      if (dirtyRef.current && !pausedRef.current && !deleteBusyRef.current) flush(false);
    };
  }, [flush, beaconSave]);

  /* ---- 关官方卡片前先存盘：登记一个存盘钩子，官方关闭回调会统一喊一遍 ---- */
  useEffect(() => {
    return addFlusher(function () { flush(false) });
  }, [flush]);

  /* ---- 块操作 ---- */

  /**
   * 任何改动都走这里：标脏 + rev 加一。
   * **不写状态条**：状态条只留给「保存失败 / 外部改动冲突 / 位置回落」这三类必须让用户知道的事。
   */
  const markDirty = useCallback(() => {
    dirtyRef.current = true;
    revRef.current++;
  }, []);

  /* 撤销栈：只装「插件自己造成的内容变更」。行内打字的撤销仍交给浏览器原生栈。 */
  const snap = useCallback(() => {
    const list = blocksRef.current || [];
    return {
      blocks: list.map((b) => Object.assign({}, b, { parts: (b.parts || []).map((p) => Object.assign({}, p)) })),
      idx: Math.max(0, list.findIndex((b) => b.id === lastBlockRef.current)),
    };
  }, []);

  const pushUndo = useCallback(() => {
    undoRef.current.push(snap());
    if (undoRef.current.length > 60) undoRef.current.shift();
    redoRef.current = [];
  }, [snap]);

  const applySnapshot = useCallback((state) => {
    /* 复原时全换新 id：每一行都会按老内容重建 DOM，状态和界面不会脱节 */
    const fresh = (state.blocks || []).map((b) => Object.assign({}, b, { id: nextId(), parts: (b.parts || []).map((p) => Object.assign({}, p)) }));
    if (!fresh.length) fresh.push({ id: nextId(), kind: 'text', done: false, parts: [{ t: 'text', v: '' }] });
    const i = Math.min(Math.max(0, state.idx || 0), fresh.length - 1);
    dirtyRef.current = true;
    revRef.current++;
    setBlocks(fresh);
    setLastBlock(fresh[i].id);
    setFocusReq({ id: fresh[i].id, at: 'end' });
  }, []);

  const undo = useCallback(() => {
    if (!undoRef.current.length) return false;
    const cur = snap();
    const prev = undoRef.current.pop();
    redoRef.current.push(cur);
    if (redoRef.current.length > 60) redoRef.current.shift();
    applySnapshot(prev);
    setStatus(tr("status.undo"));
    return true;
  }, [snap, applySnapshot]);

  const redo = useCallback(() => {
    if (!redoRef.current.length) return false;
    const cur = snap();
    const next = redoRef.current.pop();
    undoRef.current.push(cur);
    applySnapshot(next);
    setStatus(tr("status.redo"));
    return true;
  }, [snap, applySnapshot]);

  /**
   * 把某一行在「待办」和「普通文字」之间来回切（工具栏按钮 / 自定义快捷键）。
   * 有行区间选择时**整片一起切**。
   */
  const toggleTodoAt = useCallback((id) => {
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return }
    const list = blocksRef.current;
    const r = selRangeRef.current;
    if (r) {
      const allTodo = rangeAllTodo(list, r.i0, r.i1);
      pushUndo();
      markDirty();
      lastConvertRef.current = null;
      setBlocks(toggleTodoRange(list, r.i0, r.i1));
      setSel(null);
      setStatus(allTodo ? tr('status.todoRangeOff', { count: r.count }) : tr('status.todoRangeOn', { count: r.count }));
      return;
    }
    const b = list.filter((x) => x.id === id)[0];
    if (!b) return;
    pushUndo();
    markDirty();
    lastConvertRef.current = null;
    setBlocks((prev) => prev.map((x) => (x.id === id ? Object.assign({}, x, { kind: x.kind === 'todo' ? 'text' : 'todo', done: false }) : x)));
  }, [pushUndo, markDirty]);

  /** 点勾选框：只切勾选态，不改文字、不动光标、不换顺序。
      行区间选择里点到其中一行的勾选框 → **区间里的待办一起勾/取消**（统一操作之一）；
      区间里的普通文本行不受影响、也不报错。 */
  const onToggleDone = useCallback((id) => {
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return }
    const r = selRangeRef.current;
    if (r) {
      const next = toggleDoneRange(blocksRef.current, r.i0, r.i1);
      if (next) {
        pushUndo();
        markDirty();
        setBlocks(next);
        setSel(null);
        setStatus(tr('status.toggleDoneRange', { count: r.count }));
      } else {
        setStatus(tr('status.noTodoInRange', { count: r.count }));
      }
      return;
    }
    const b = blocksRef.current.filter((x) => x.id === id)[0];
    if (!b) return;
    pushUndo();
    markDirty();
    setBlocks((prev) => prev.map((x) => (x.id === id ? Object.assign({}, x, { done: !x.done }) : x)));
  }, [pushUndo, markDirty]);

  /* ---- 字符级选区的统一操作 ---- */

  /**
   * 把当前字符级选区**整体删掉**（Delete / 退格 / 批量删除都走这里）。
   * 算法在纯函数 `deleteSelRange` 里（首尾剩余并成一行、身份走 `mergeKind`、至少留一块）。
   */
  const deleteSelRows = useCallback(() => {
    const cur = selRef.current;
    if (!cur) return false;
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return true }
    const plan = deleteSelRange(blocksRef.current, cur);
    if (!plan) return false;
    pushUndo();
    markDirty();
    lastConvertRef.current = null;
    setBlocks(plan.blocks);
    setSel(null);
    setLastBlock(plan.caret.rowId);
    setFocusReq({ id: plan.caret.rowId, at: plan.caret.off });
    const n = selRangeRef.current;
    setStatus(n ? tr('status.deletedSel', { count: n.count }) : tr('status.deletedSelSimple'));
    return true;
  }, [pushUndo, markDirty]);

  /** 复制选区（写进剪贴板的是 Markdown：整行被完整选中才带待办前缀）。 */
  const copySelRows = useCallback(() => {
    const cur = selRef.current;
    if (!cur) return false;
    const text = selMarkdown(blocksRef.current, cur);
    if (!text) return false;
    const n = selRangeRef.current;
    copyText(text).then((ok) => {
      setStatus(ok ? (n ? tr('status.copiedSelWithRows', { count: n.count }) : tr('status.copiedSel')) : tr('status.copyFailed'));
    });
    return true;
  }, []);

  /** 剪切：先复制成 Markdown，再把选区删掉。 */
  const cutSelRows = useCallback(() => {
    const cur = selRef.current;
    if (!cur) return false;
    const text = selMarkdown(blocksRef.current, cur);
    if (text) copyText(text).catch(() => { });
    return deleteSelRows();
  }, [deleteSelRows]);

  /** 打字 / 粘贴替换整个选区（`replaceSelRange` 会把里面的换行按回车拆行）。 */
  const replaceSelRows = useCallback((text) => {
    const cur = selRef.current;
    if (!cur) return false;
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return true }
    const plan = replaceSelRange(blocksRef.current, cur, text);
    if (!plan) return false;
    pushUndo();
    markDirty();
    lastConvertRef.current = null;
    setBlocks(plan.blocks);
    setSel(null);
    setLastBlock(plan.caret.rowId);
    setFocusReq({ id: plan.caret.rowId, at: plan.caret.off });
    return true;
  }, [pushUndo, markDirty]);

  /** 回车替换选区：删掉选区后**在拼接点把这一行断开**（等于「用换行替换选中的字」）。 */
  const enterSelRows = useCallback(() => {
    const cur = selRef.current;
    if (!cur) return false;
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return true }
    const del = deleteSelRange(blocksRef.current, cur);
    if (!del) return false;
    const sp = splitRowAtOffset(del.blocks, del.caret.rowId, del.caret.off);
    const fin = sp || del;
    pushUndo();
    markDirty();
    lastConvertRef.current = null;
    setBlocks(fin.blocks);
    setSel(null);
    setLastBlock(fin.caret.rowId);
    setFocusReq({ id: fin.caret.rowId, at: fin.caret.off });
    return true;
  }, [pushUndo, markDirty]);

  /**
   * 浏览器自己拖出来的**跨行原生选区**：不让浏览器删（它会直接删 DOM，和 React 状态脱节），
   * 改成插件按「行区间」统一删。返回 true 表示这一下已经处理掉了。
   */
  const deleteNativeSelRows = useCallback(() => {
    if (!hasCrossRowSel()) return false;
    const ids = nativeSelRowIds();
    if (!ids) return false;
    const list = blocksRef.current;
    const i = list.findIndex((x) => x.id === ids[0]);
    const j = list.findIndex((x) => x.id === ids[1]);
    if (i < 0 || j < 0) return false;
    const i0 = Math.min(i, j), i1 = Math.max(i, j);
    clearNativeSel();
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return true }
    const next = deleteRange(list, i0, i1);
    pushUndo();
    markDirty();
    const at = Math.min(Math.max(0, i0 - 1), next.length - 1);
    const target = next[at];
    setBlocks(next);
    setSel(null);
    if (target) { setLastBlock(target.id); setFocusReq({ id: target.id, at: 'end' }) }
    setStatus(tr('status.deletedLines', { count: i1 - i0 + 1 }));
    return true;
  }, [pushUndo, markDirty]);

  const removeBlock = useCallback((id) => {
    markDirty();
    setBlocks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      return next.length ? next : parseDoc('');
    });
  }, [markDirty]);

  const insertAfter = useCallback((id, block) => {
    markDirty();
    setBlocks((prev) => {
      const i = prev.findIndex((b) => b.id === id);
      const next = prev.slice();
      next.splice(i < 0 ? next.length : i + 1, 0, block);
      return next;
    });
    setLastBlock(block.id);
    setFocusReq({ id: block.id, at: 'end' });
  }, [markDirty]);

  /* ---- 输入 ---- */
  const onInputBlock = useCallback((id, parts) => {
    const b = blocksRef.current.filter((x) => x.id === id)[0];
    if (!b) return;
    if (readOnlyRef.current) return;
    if (b.kind === 'text') {
      /* 行首前缀转待办：只在「前缀就是本行全部已输入内容」时才转（Notion 口径）。
         已经写了字再把光标挪到行首敲 `- ` 不转，否则永远写不出以 `- ` 开头的普通行。 */
      const lead = firstTextPart(parts);
      const m = (lead && parts.length === 1) ? matchTodoPrefix(lead.v) : null;
      if (m && m.rest === '') {
        pushUndo();
        markDirty();
        const nid = nextId();
        const rest = parts.slice();
        rest[0] = { t: 'text', v: m.rest };
        /* 记一笔：紧接着按退格能把刚敲的前缀文字原样还回来 */
        lastConvertRef.current = { id: nid, prefix: lead.v, at: Date.now() };
        setBlocks((prev) => prev.map((x) => (x.id === id
          ? Object.assign({}, x, { id: nid, kind: 'todo', done: m.done, parts: rest })
          : x)));
        setLastBlock(nid);
        setFocusReq({ id: nid, at: 'start' });
        return;
      }
    } else if (parts.length === 1) {
      /* 待办行里敲 `[x] ` / `[ ] ` / `[] `：就地改勾选态、去掉前缀。
         这样 `- [x] 已办` 才打得出来（否则 `- ` 一敲就转成待办，后面的 [x] 变成正文）。 */
      const lead = firstTextPart(parts);
      const m2 = lead ? /^\[\s*([xX ]?)\s*\]\s+$/.exec(lead.v) : null;
      if (m2) {
        pushUndo();
        markDirty();
        const nid = nextId();
        lastConvertRef.current = null;
        setBlocks((prev) => prev.map((x) => (x.id === id
          ? Object.assign({}, x, { id: nid, done: m2[1].toLowerCase() === 'x', parts: [{ t: 'text', v: '' }] })
          : x)));
        setLastBlock(nid);
        setFocusReq({ id: nid, at: 'start' });
        return;
      }
    }
    markDirty();
    setBlocks((prev) => prev.map((x) => (x.id === id ? Object.assign({}, x, { parts: parts }) : x)));
  }, [pushUndo, markDirty]);

  const onResizePart = useCallback((blockId, key, width) => {
    pushUndo();
    markDirty();
    setBlocks((prev) => prev.map((b) => {
      if (b.id !== blockId) return b;
      const parts = (b.parts || []).map((p) => (p.t === 'img' && p.key === key ? Object.assign({}, p, { width: width }) : p));
      return Object.assign({}, b, { parts: parts });
    }));
  }, [pushUndo, markDirty]);

  /* ---- 键盘 ---- */

  /**
   * 回车：光标不在行尾 → 从光标处拆行；在行尾 → 下面续一个同类型的空块。
   * 空行回车也建行（连续按就连着堆空行）；空待办回车续的还是待办，不退出。
   */
  const enterAt = useCallback((el, b) => {
    const info = caretInfo(el);
    const parts = readParts(el);
    const plan = enterPlan(info, parts, b.kind);
    if (plan === 'split') {
      pushUndo();
      markDirty();
      const half = splitPartsAt(parts, info);
      const nidA = nextId();
      const nidB = nextId();
      setBlocks((prev) => {
        const i = prev.findIndex((x) => x.id === b.id);
        if (i < 0) return prev;
        const next = prev.slice();
        next[i] = Object.assign({}, prev[i], { id: nidA, parts: half[0] });
        next.splice(i + 1, 0, { id: nidB, kind: b.kind, done: false, parts: half[1] });
        return next;
      });
      setLastBlock(nidB);
      setFocusReq({ id: nidB, at: 'start' });
      return;
    }
    pushUndo();
    markDirty();
    const nid = nextId();
    setBlocks((prev) => {
      const i = prev.findIndex((x) => x.id === b.id);
      const next = prev.slice();
      next.splice(i < 0 ? next.length : i + 1, 0, { id: nid, kind: b.kind, done: false, parts: [{ t: 'text', v: '' }] });
      return next;
    });
    setLastBlock(nid);
    setFocusReq({ id: nid, at: 'start' });
  }, [pushUndo, markDirty]);

  /**
   * 退格。返回 true 表示这次按键插件自己处理了。
   *
   * 第一道闸门：**本行里选中了一段内容**（非折叠选区）→ 直接交还浏览器，
   * 让浏览器只把选中的内容删掉、留一行空的。这样「选中整行再按退格」就是删空这一行，
   * 而不是并进上一行。
   */
  const backspaceAt = useCallback((el, b) => {
    /* 跨行原生选区：先自己按行区间处理掉，绝不交给浏览器直接删 DOM（会和状态脱节） */
    if (deleteNativeSelRows()) return true;
    if (hasSelIn(el)) return false;

    const info = caretInfo(el);
    const parts = readParts(el);
    const i = blocksRef.current.findIndex((x) => x.id === b.id);
    const prev = i > 0 ? blocksRef.current[i - 1] : null;
    const last = lastConvertRef.current;
    const fresh = !!(last && last.id === b.id && Date.now() - last.at < 60000);
    const plan = backspacePlan(info, parts, b.kind, !!prev, fresh);

    if (plan === 'browser') return false;
    if (plan === 'none') return true;

    if (plan === 'del-img') {
      const cut = dropImgAt(parts, info.imgBefore - 1);
      if (!cut) return false;
      pushUndo();
      markDirty();
      const nid = nextId();
      lastConvertRef.current = null;
      setBlocks((prevList) => prevList.map((x) => (x.id === b.id ? Object.assign({}, x, { id: nid, parts: cut.parts }) : x)));
      setLastBlock(nid);
      setFocusReq({ id: nid, at: cut.at });
      return true;
    }

    if (plan === 'restore-prefix') {
      /* 刚被自动转成待办的这一行：退格一次把前缀文字原样还回来。 */
      pushUndo();
      markDirty();
      const nid = nextId();
      lastConvertRef.current = null;
      setBlocks((prevList) => prevList.map((x) => (x.id === b.id
        ? Object.assign({}, x, { id: nid, kind: 'text', done: false, parts: [{ t: 'text', v: last.prefix }] })
        : x)));
      setLastBlock(nid);
      setFocusReq({ id: nid, at: 'end' });
      return true;
    }

    if (plan === 'todo-to-text') {
      /* 行首的待办：只转普通行，内容和光标都不动 */
      pushUndo();
      markDirty();
      const nid = nextId();
      lastConvertRef.current = null;
      setBlocks((prevList) => prevList.map((x) => (x.id === b.id ? Object.assign({}, x, { id: nid, kind: 'text', done: false }) : x)));
      setLastBlock(nid);
      setFocusReq({ id: nid, at: 'start' });   /* 光标留在行首，不跳到行尾 */
      return true;
    }

    pushUndo();
    markDirty();
    if (plan === 'drop-line') {
      removeBlock(b.id);
      setFocusReq({ id: prev.id, at: 'end' });
      return true;
    }
    /* merge：并入上一行，光标停在拼接点 */
    const merged = concatParts(prev.parts, parts);
    const tail = (prev.parts || []);
    const at = (tail.length && tail[tail.length - 1].t === 'img') ? 'end' : partsTextLen(prev.parts);
    const nid = nextId();
    /* 身份取「留下来的那一行」（上一行），但上一行是空行、本行是待办时要认本行，
       否则待办并进空行之后勾选框会消失（跟 Delete 方向是同一个 bug 的镜像） */
    const mk = mergeKind(prev, b);
    lastConvertRef.current = null;
    setBlocks((prevList) => {
      const out = prevList.filter((x) => x.id !== b.id);
      const j = out.findIndex((x) => x.id === prev.id);
      if (j >= 0) out[j] = Object.assign({}, out[j], { id: nid, parts: merged, kind: mk.kind, done: mk.done });
      return out;
    });
    setLastBlock(nid);
    setFocusReq({ id: nid, at: at });
    return true;
  }, [pushUndo, markDirty, removeBlock]);

  /**
   * 行尾 Delete：并入下一行；下一行是纯图片块 → 删图。返回 true 表示已处理。
   *
   * 跟退格一样，第一道闸门是「本行里选中了一段内容」→ 交还浏览器删选区、留空行。
   */
  const deleteAt = useCallback((el, b) => {
    /* 跨行原生选区：先自己按行区间处理掉，绝不交给浏览器直接删 DOM（会和状态脱节） */
    if (deleteNativeSelRows()) return true;
    if (hasSelIn(el)) return false;

    const info = caretInfo(el);
    const i = blocksRef.current.findIndex((x) => x.id === b.id);
    const next = i >= 0 ? blocksRef.current[i + 1] : null;
    const plan = deletePlan(info, !!next, !!(next && isPureImage(next.parts)));
    if (plan === 'browser') return false;
    if (plan === 'none') return true;
    pushUndo();
    markDirty();
    if (plan === 'del-img') {
      /* 下一块是纯图片：只删掉那张图（那一块随之消失），不合并文字 */
      removeBlock(next.id);
      return true;
    }
    const mine = readParts(el);
    const merged = concatParts(mine, next.parts);
    const at = (mine.length && mine[mine.length - 1].t === 'img') ? 'end' : partsTextLen(mine);
    const nid = nextId();
    /*
     * 身份取「留下来的那一行」（本行）；本行是空行、下一行是待办时要认下一行，
     * 否则空行吞掉下面那行待办之后勾选框会消失。
     */
    const mk = mergeKind(b, next);
    lastConvertRef.current = null;
    setBlocks((prev) => {
      const out = prev.filter((x) => x.id !== next.id);
      const j = out.findIndex((x) => x.id === b.id);
      if (j >= 0) out[j] = Object.assign({}, out[j], { id: nid, parts: merged, kind: mk.kind, done: mk.done });
      return out;
    });
    setLastBlock(nid);
    setFocusReq({ id: nid, at: at });
    return true;
  }, [pushUndo, markDirty, removeBlock]);

  const onKeyDown = useCallback((e, b) => {
    const el = e.currentTarget;
    const mod = e.ctrlKey || e.metaKey;
    /* 本行光标现在在第几个单位（Shift 扩选的起点要用） */
    const caretOffsetOf = (node) => {
      const info = caretInfo(node);
      if (!info) return 0;
      /* caretInfo 只给「第几个文字字符 + 前面几张图」，换算成单位就是两者相加 */
      return info.textOff + info.imgBefore;
    };

    /* Ctrl+A：**第一次按 = 字符级全选整篇（界面上看得见），再按一次才复制整篇**。 */
    if (mod && !e.altKey && (e.key === 'a' || e.key === 'A')) {
      e.preventDefault();
      const list0 = blocksRef.current;
      const allSel = !!selRef.current
        && selRef.current.anchor.rowId === list0[0].id && selRef.current.anchor.off === 0
        && selRef.current.head.rowId === list0[list0.length - 1].id
        && selRef.current.head.off === rowUnits(list0[list0.length - 1].parts);
      if (!allSel) {
        setSel(selWholeDoc(list0));
        setStatus(tr('status.selectedAll', { count: list0.length }));
      } else {
        copyText(serializeDoc(list0)).then((ok) => {
          setStatus(ok ? tr('status.copiedAll') : tr('status.copyFailed'));
          try { el.focus() } catch (err) { }
        });
      }
      return;
    }

    /* Ctrl+C / Ctrl+X：有字符级选区就复制 / 剪切它的 Markdown；没有就不拦，交给浏览器原生 */
    if (mod && !e.altKey && (e.key === 'c' || e.key === 'C')) {
      if (copySelRows()) e.preventDefault();
      return;
    }
    if (mod && !e.altKey && (e.key === 'x' || e.key === 'X')) {
      if (cutSelRows()) e.preventDefault();
      return;
    }

    /* Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y：插件自己的撤销栈；
       栈空时不拦，交给浏览器原生的「行内打字」撤销 */
    if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
      const ok = e.shiftKey ? redo() : undo();
      if (ok) { setSel(null); e.preventDefault() }   /* 复原会整篇换 id，选区跟着作废 */
      return;
    }
    if (mod && !e.altKey && (e.key === 'y' || e.key === 'Y')) {
      if (redo()) { setSel(null); e.preventDefault() }
      return;
    }

    /* Esc：收起字符级选区，回到单行编辑 */
    if (e.key === 'Escape') {
      if (selRef.current) { e.preventDefault(); setSel(null); setStatus(tr("status.deselected")) }
      return;
    }

    /*
     * Shift+↑/↓：把 head 往上 / 下挪一行（anchor 不动）—— 正常编辑器的扩选。
     * 行内偏移尽量保持「同一列」，到行尾就贴行尾。
     */
    if (e.shiftKey && !mod && !e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
      e.preventDefault();
      const list = blocksRef.current;
      const s = selRef.current;
      const cur = s || { anchor: { rowId: b.id, off: caretOffsetOf(el) }, head: { rowId: b.id, off: caretOffsetOf(el) } };
      const hi = list.findIndex((x) => x.id === cur.head.rowId);
      const ni = hi + (e.key === 'ArrowDown' ? 1 : -1);
      if (hi < 0 || ni < 0 || ni >= list.length) return;   /* 到头了就停住，不循环 */
      const want = cur.head.off;
      const total = rowUnits(list[ni].parts);
      const next = Object.assign({}, cur, { head: { rowId: list[ni].id, off: Math.min(want, total) } });
      setSel(next);
      const nn = normSel(list, next);
      setStatus(nn ? tr('status.selected', { rows: nn.count, chars: selUnitsCount(list, next) }) : '');
      return;
    }

    /* Shift+Home/End：把 head 挪到本行行首 / 行尾（anchor 不动） */
    if (e.shiftKey && !mod && !e.altKey && (e.key === 'Home' || e.key === 'End')) {
      e.preventDefault();
      const list = blocksRef.current;
      const s = selRef.current;
      const cur = s || { anchor: { rowId: b.id, off: caretOffsetOf(el) }, head: { rowId: b.id, off: caretOffsetOf(el) } };
      const hi = list.findIndex((x) => x.id === cur.head.rowId);
      if (hi < 0) return;
      const off = e.key === 'Home' ? 0 : rowUnits(list[hi].parts);
      setSel(Object.assign({}, cur, { head: { rowId: list[hi].id, off: off } }));
      return;
    }

    /* 自定义快捷键：把光标所属的这一行切成待办 / 切回来（有字符级选区时整片一起切） */
    if (!mod && matchShortcut(e, cfgRef.current.shortcutTodo)) {
      e.preventDefault();
      setLastBlock(b.id);
      toggleTodoAt(b.id);
      return;
    }

    /* 有字符级选区时：Delete / 退格 = 把选中的**内容**删掉（不是删一整行） */
    if (selRef.current && (e.key === 'Backspace' || e.key === 'Delete')) {
      e.preventDefault();
      deleteSelRows();
      return;
    }

    /* 有字符级选区时按回车：删掉选区并在拼接点断开（等于「用换行替换选中的字」） */
    if (selRef.current && e.key === 'Enter') {
      e.preventDefault();
      if (e.shiftKey) { setSel(null); return }   /* Shift+Enter 依旧不做行内换行 */
      enterSelRows();
      return;
    }

    /*
     * ←/→：**收起选区并把光标挪一格**（正常编辑器行为）。
     * 本行内就自己精确落点（用单位偏移，行里有图片也不会落错）；跨行则交给浏览器。
     */
    if (selRef.current && !e.shiftKey && !mod && !e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      const n = selNormRef.current;
      const target = (e.key === 'ArrowLeft') ? (n ? n.from : null) : (n ? n.to : null);
      setSel(null);
      if (target && target.rowId === b.id) {
        e.preventDefault();
        placeCaretAtOffset(el, target.off);
      }
      return;
    }

    /*
     * 有字符级选区时打字（可打印字符）→ **用这个字符替换整个选区**。
     * 先删选区、再把字符插在拼接点；顺手把这一下拦下来，免得浏览器把字符插进原来那一行。
     */
    if (selRef.current && !mod && !e.altKey && typeof e.key === 'string' && e.key.length === 1) {
      e.preventDefault();
      replaceSelRows(e.key);
      return;
    }

    /*
     * 光标要移走 → 先收起字符级选区，回到单行编辑（既定口径）。
     * 只认「会动光标 / 会改内容」的键，单按 Shift/Ctrl 这类修饰键不算，
     * 否则 Shift+点击的途中一按 Shift 就把选区取消了。
     */
    if (selRef.current) {
      const k = e.key;
      const editing = k === 'Enter' || k === 'Backspace' || k === 'Delete'
        || k === 'ArrowUp' || k === 'ArrowDown' || k === 'ArrowLeft' || k === 'ArrowRight'
        || k === 'Home' || k === 'End' || k === 'PageUp' || k === 'PageDown' || k === 'Tab'
        || (typeof k === 'string' && k.length === 1);
      if (editing) setSel(null);
    }

    if (e.key === 'Enter') {
      /* Shift+Enter 明确不做行内换行：现状是悄悄变成一个空格，存盘后换行就没了 */
      e.preventDefault();
      if (e.shiftKey) return;
      enterAt(el, b);
      return;
    }

    if (e.key === 'Backspace') {
      if (backspaceAt(el, b)) e.preventDefault();
      return;
    }

    if (e.key === 'Delete') {
      if (deleteAt(el, b)) e.preventDefault();
      return;
    }

    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const i = blocksRef.current.findIndex((x) => x.id === b.id);
      const dir = e.key === 'ArrowDown' ? 1 : -1;
      const j = i + dir;
      /* 长行会折成几行：光标还没走到这一行的最上 / 最下时，先在折行里走，交给浏览器 */
      let edge = true;
      try {
        const sel = window.getSelection();
        if (sel && sel.rangeCount) {
          const cr = sel.getRangeAt(0).getBoundingClientRect();
          const er = el.getBoundingClientRect();
          const lh = parseFloat(window.getComputedStyle ? window.getComputedStyle(el).lineHeight : '') || 20;
          edge = caretAtVisualEdge(er.top, er.bottom, cr.top, cr.bottom, lh, dir);
        }
      } catch (err) { edge = true }
      if (!edge) return;
      e.preventDefault();
      if (i < 0 || j < 0 || j >= blocksRef.current.length) return;   /* 首尾不循环：停在原地 */
      const info = caretInfo(el);
      setLastBlock(blocksRef.current[j].id);
      setFocusReq({ id: blocksRef.current[j].id, at: info ? info.textOff : 0 });
      return;
    }

    if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      if (mod) {
        const list = blocksRef.current;
        const t = e.key === 'Home' ? list[0] : list[list.length - 1];
        if (!t) return;
        setLastBlock(t.id);
        setFocusReq({ id: t.id, at: e.key === 'Home' ? 'start' : 'end' });
      } else {
        placeCaret(el, e.key === 'Home' ? 'start' : 'end');
      }
      return;
    }
  }, [enterAt, backspaceAt, deleteAt, toggleTodoAt, undo, redo, deleteSelRows, copySelRows, cutSelRows, replaceSelRows, enterSelRows]);

  /* ---- 粘贴：文本按行拆块，图片落盘后插到光标处 ---- */

  /** 把几张图落盘 → 变成可以直接写进正文的片段（宽度在这里就算好）。 */
  const uploadImages = useCallback(async (files) => {
    const out = [];
    for (let k = 0; k < files.length; k++) {
      const dataUrl = await readAsDataURL(files[k]);
      if (!dataUrl) continue;
      if (dataUrl.length > 16 * 1024 * 1024) { setStatus(tr("status.imageTooLarge")); continue }
      let r = null;
      try { r = await apiPost('putImage', { scope: scopeRef.current, dataUrl: dataUrl }) } catch (e) { r = null }
      if (!r || !r.ok) { setStatus(tr('status.imageSaveFailed', { error: errText(r && r.error, r) })); continue }
      /* 宽度取「容器宽与原始宽的小者」，最长边不超过 640px */
      const nat = await imageSize(dataUrl);
      const boxW = ((panelRef.current && panelRef.current.clientWidth) || 480) - 34;
      const w = fitImageWidth(nat && nat.w, nat && nat.h, boxW);
      out.push({ t: 'img', key: nextImgKey(), src: r.rel, width: w });
    }
    return out;
  }, []);

  const onPasteBlock = useCallback((e, b) => {
    const dt = e.clipboardData;
    if (!dt) return;
    if (readOnlyRef.current) { e.preventDefault(); setStatus(tr("status.readOnly")); return }

    const files = [];
    try {
      const items = dt.items || [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === 'file' && it.type && it.type.indexOf('image/') === 0) {
          const f = it.getAsFile();
          if (f) files.push(f);
        }
      }
    } catch (err) { }

    let text = '';
    try { text = dt.getData('text/plain') || '' } catch (err) { text = '' }
    let droppedHtmlImg = 0;
    if (!text) {
      let html = '';
      try { html = dt.getData('text/html') || '' } catch (err) { html = '' }
      if (html) { const c = htmlToText(html); text = c.text; droppedHtmlImg = c.dropped }
    }

    /* 只有外链图片、没有别的可插：不插，只提示一句 */
    if (!text && !files.length) {
      if (droppedHtmlImg) { e.preventDefault(); setStatus(tr("status.externalImage")) }
      return;
    }
    e.preventDefault();

    /* 上限：别把页面卡死 */
    if (text.length > 16 * 1024 * 1024 || text.split(/\r?\n/).length > 200) {
      setStatus(tr("status.pasteTooLarge"));
      return;
    }

    /*
     * 有字符级选区时：粘贴 = **用剪贴板内容替换整个选区**（正常编辑器行为）。
     * 走 `replaceSelRange`，里面的换行会按回车拆行。
     */
    if (selRef.current && selActiveRef.current) {
      if (!text && files.length) {
        setStatus(tr("status.pasteImageWithSel"));
        return;
      }
      replaceSelRows(text);
      return;
    }

    const el = e.currentTarget;
    const info = el ? caretInfo(el) : null;
    const parts = el ? readParts(el) : (b.parts || []);
    const lines = pasteLines(text);

    /* 先记一笔撤销点（异步落图之前就记，撤销才回到「粘之前」） */
    pushUndo();
    markDirty();

    /* 落图是异步的，所以整次粘贴最后只做一次 setBlocks：文本和图一起进状态，
       不会出现「图写进旧内容」这种脱节 */
    const apply = (imgs) => {
      const list = blocksRef.current;
      const i = list.findIndex((x) => x.id === b.id);
      const plan = planPaste(lines, info, parts, b.kind);
      const head = plan.head;
      const inserts = plan.inserts;
      const caretAt = plan.caretAt;

      let imgIdx = -1;
      if (imgs.length) {
        /* 第一张插在光标处（空行上就是插进这一行），其余的各自成块排在它下面 */
        const infoForImg = plan.emptyLine ? (info || { textOff: 0, imgBefore: 0 }) : { textOff: caretAt, imgBefore: 0 };
        head.parts = insertPartsAt(head.parts, infoForImg, [imgs[0]]);
        /* 光标要停在这张图之后：数一数它前面还有几张图 */
        let n = 0;
        for (let k = 0; k < head.parts.length; k++) {
          if (head.parts[k] === imgs[0]) { imgIdx = n; break }
          if (head.parts[k].t === 'img') n++;
        }
        for (let k = 1; k < imgs.length; k++) inserts.unshift({ id: nextId(), kind: 'text', done: false, parts: [imgs[k]] });
      }

      const next = list.slice();
      if (i >= 0) next[i] = Object.assign({}, list[i], head);
      else next.push(head);
      const at = (i >= 0 ? i : next.length - 1) + 1;
      for (let k = 0; k < inserts.length; k++) next.splice(at + k, 0, inserts[k]);
      setBlocks(next);
      setLastBlock(head.id);
      setFocusReq(imgIdx >= 0 ? { id: head.id, img: imgIdx } : { id: head.id, at: caretAt });
      if (droppedHtmlImg) setStatus(tr("status.externalImage"));
    };

    if (files.length) uploadImages(files).then(apply, () => apply([]));
    else apply([]);
  }, [pushUndo, markDirty, uploadImages]);

  /* ---- 日期 / 模式：切换前必须先存成功，存不成功就不切 ---- */
  const goDay = useCallback((k) => {
    flush(false).then((ok) => {
      if (dirtyRef.current || composingRef.current || pausedRef.current) return;
      if (!ok) { setStatus(tr('status.unsavedStay')); return }
      setRelOverride(null);
      setDay(k);
    });
  }, [flush]);

  const setMode2 = useCallback((m) => {
    flush(false).then((ok) => {
      if (dirtyRef.current || composingRef.current || pausedRef.current) return;
      if (!ok) { setStatus(tr('status.unsavedStay')); return }
      setRelOverride(null);
      setMode(m);
    });
  }, [flush]);

  /** 换位置也先存成功再切（拖动落点、菜单选位置都走这里） */
  const applyPos = useCallback((z) => {
    flush(false).then((ok) => {
      if (dirtyRef.current || composingRef.current || pausedRef.current) return;
      if (!ok) { setStatus(tr('status.unsavedStayPos')); return }
      setPos(z);
      diag('position', z);
    });
  }, [flush]);

  /* ---- 外部改动：三选一 ---- */
  const resolveConflict = async (kind) => {
    const cur = conflict || {};
    if (kind === 'reload') {
      setConflict(null);
      pausedRef.current = false;
      await loadDoc(scopeRef.current, relRef.current);
      setStatus(tr('status.reloaded'));
      return;
    }
    if (kind === 'keep') {
      setConflict(null);
      pausedRef.current = false;
      const ok = await flush(true, true);
      setStatus(ok ? tr('status.overwritten') : tr('status.overwriteFailed'));
      return;
    }
    if (kind === 'saveas') setConflict(Object.assign({}, cur, { saveAs: true }));
    if (kind === 'cancel-saveas') { if (!cur.orig) pausedRef.current = false; setConflict(cur.orig || null); }
  };

  /*
   * 另存为（非强制）：先按新名字写一份，只有写成功之后才把当前目标切到新文件。
   * 目标已存在（宿主回 changed）或写失败时，原笔记的 rel / relOverride / mtime /
   * exists / dirty 一律不动，只是留在对话框里换名字或明确确认覆盖。
   */
  const saveAsBusyRef = useRef(false);
  const commitSaveAs = (targetRel, r, text, myRev) => {
    skipLoadRef.current = targetRel;
    relRef.current = targetRel;
    setRelOverride(targetRel);
    mtimeRef.current = r.mtimeMs;
    existsRef.current = true;
    recordPending(scopeRef.current, targetRel, { text: text, mtimeMs: r.mtimeMs });
    if (revRef.current === myRev) dirtyRef.current = false;
    pausedRef.current = false;
    setConflict(null);
    setStatus(tr('status.savedAs', { name: targetRel }));
  };
  const doSaveAsTo = async (targetRel, force, cur) => {
    if (saveAsBusyRef.current) return false;
    if (typeof deleteBusyRef !== 'undefined' && deleteBusyRef && deleteBusyRef.current) return false;
    const text = currentText();
    if (text === null) return false;      /* 编辑宿主没就位：绝不拿可疑内容写新文件 */
    const myRev = revRef.current;
    saveAsBusyRef.current = true;
    try {
      const r = await apiPost('save', {
        scope: scopeRef.current, rel: targetRel, text: text,
        ifMtimeMs: 0, force: force === true,
      });
      if (r && r.ok) {
        commitSaveAs(targetRel, r, text, myRev);
        return true;
      }
      if (r && r.error === 'changed') {
        /* 目标文件已存在：留在对话框里，让用户换名字或明确确认覆盖 */
        pausedRef.current = true;
        setConflict(saveAsConflictState(cur || {}, r, targetRel));
        setStatus(tr('status.saveAsExists'));
        return false;
      }
      const msg = tr('status.saveAsError', { error: errText(r && r.error, r) });
      setConflict(typeof saveAsErrorState === 'function' ? saveAsErrorState(cur || {}, msg) : Object.assign({}, cur || {}, { saveAs: true, error: msg }));
      setStatus(msg);
      return false;
    } catch (e) {
      const msg = tr('status.saveAsNet');
      setConflict(typeof saveAsErrorState === 'function' ? saveAsErrorState(cur || {}, msg) : Object.assign({}, cur || {}, { saveAs: true, error: msg }));
      setStatus(msg);
      return false;
    } finally {
      saveAsBusyRef.current = false;
    }
  };
  const saveAsBase = () => (mode === 'day' ? day : (sessionId || 'session')) + '-' + tr('save.copySuffix');
  const doSaveAs = async () => {
    let cur = conflict || {};
    const def = typeof saveAsDefaultName === 'function' ? saveAsDefaultName(saveAsBase()) : saveAsBase();
    const newRel = saveAsRel(cur, def);
    if (!newRel) return;
    /* 名字留空：先把默认副本名写回输入框（看得见），再按这个名字另存；
       失败时也带着这个名字回对话框，不会又变回空白。 */
    if (!String(cur.name || '').trim() && def) {
      cur = Object.assign({}, cur, { name: def, target: undefined, error: '' });
      if (typeof setConflict === 'function') setConflict(cur);
    }
    await doSaveAsTo(newRel, false, cur);
  };
  /* 目标已存在时的「确认覆盖该文件」：只有用户点了这个按钮才带 force: true。
     target 只在宿主刚回过 changed 时存在；输入框改名后 target 被清掉，
     此时退回普通另存为（非强制），由宿主重新判断新名字是否已存在。 */
  const doSaveAsOverwrite = async () => {
    const cur = conflict || {};
    const targetRel = cur.target;
    if (!targetRel) { await doSaveAs(); return; }
    await doSaveAsTo(targetRel, true, cur);
  };

  /* 鼠标按住左键拖动 → 字符级框选 */
  /** 某一行 DOM 对应的块 id（编辑框上带着 data-qn-block）。 */
  const blockIdOfRow = blockIdOfRowEl;

  /** 屏幕某一点底下是哪一行的块 id；拖出正文上下边缘时算首/末行，好一路选到底。 */
  const rowIdAtPoint = (x, y) => {    try {
      const under = document.elementFromPoint(x, y);
      const row = (under && under.closest) ? under.closest('.qn-row') : null;
      if (row) return blockIdOfRow(row);
      const sc = scrollRef.current;
      const list = blocksRef.current;
      if (sc && list.length) {
        const r = sc.getBoundingClientRect();
        if (x >= r.left && x <= r.right) {
          if (y > r.bottom) return list[list.length - 1].id;
          if (y < r.top) return list[0].id;
        }
      }
    } catch (err) { }
    return null;
  };

  /**
   * 把焦点放到某一行（按块 id 找）的编辑框上，但**不动光标、不滚动页面**。
   * 框选完要能直接按 Delete / Alt+T，靠的就是焦点还在正文里。
   */
  const focusRowEditor = (id) => {
    try {
      const root = panelRef.current || document;
      const el = root.querySelector('[data-qn-block="' + String(id).replace(/"/g, '') + '"]');
      if (el && typeof el.focus === 'function') {
        try { el.focus({ preventScroll: true }) } catch (err) { el.focus() }
      }
    } catch (err) { }
  };

  /**
   * 鼠标在正文里按住左键拖动 → **字符级框选**（拖到哪个字就选哪些字）。
   *
   * `immediate` = true（按住 Shift）：按下就进选择 —— 键盘党的额外便利。
   * `immediate` = false（普通按住）：**先不下结论**。
   *    可能是「点一下放光标」，也可能是「按住左键一路拖过去选一片字」，
   *    所以起手**不** `preventDefault`（否则点一下落不了光标），只挂监听；
   *    等位移超过 `DRAG_THRESHOLD` **并且指针离开了起始行**，才真正切到本插件自己的字符级模型：
   *    清掉浏览器那段原生选区 + 正文临时 `user-select:none`（否则原生蓝底和本插件的高亮打架）。
   *    没超过阈值、或者一直在起始行里 → 放行浏览器原生行为（点一下放光标 / **行内拖选几个字**）。
   *
   * 事件用 pointer 三件套 + `setPointerCapture`，拖出面板也不会断；
   * 贴着上下边缘拖会自动滚，能一路选到看不见的行。
   */
  const beginSelDrag = useCallback((e, rowEl, immediate) => {
    const list = blocksRef.current;
    const startId = blockIdOfRow(rowEl) || lastBlockRef.current || (list[0] && list[0].id);
    if (!startId) return;
    /* 起点是「哪一行的第几个字」—— 字符级，不是整行 */
    const at0 = offsetAtPoint(e.clientX, e.clientY);
    const startOff = (at0 && at0.rowId === startId) ? at0.off : 0;
    const s = selRef.current;
    const anchorPt = immediate && s && s.anchor ? s.anchor : { rowId: startId, off: startOff };
    /* 按下的是按钮（比如勾选框）时，松手那一下**不许清选区** ——
       否则「选中一片内容 → 点其中一个勾选框 → 一起勾」这条会失效
       （pointerup 先把选区清了，紧接着的 click 就只看得到单行）。 */
    const onButton = !!(e.target && e.target.closest && e.target.closest('button'));

    const pid = e.pointerId;
    const x0 = e.clientX, y0 = e.clientY;
    let lastX = x0, lastY = y0;
    let active = false;
    let raf = 0;
    let captured = false;

    /*
     * ⚠️ **起手时绝不能 setPointerCapture**。
     * 指针一旦被捕获，浏览器就不再在 contenteditable 里做原生文字选择了 ——
     * 会破坏「在同一行里按住拖选几个字」。
     * 所以捕获只在**确认要切进本插件自己的跨行模型之后**（enter() 里）才做；
     * 在那之前靠 window 捕获阶段的监听拿 pointermove 就够。
     */
    const capEl = () => scrollRef.current || barRef.current || panelRef.current;

    /* 拖动期间禁掉原生选字（只在切进本插件自己的模型之后），否则浏览器的蓝底会和本插件的高亮打架 */
    const markDragging = (on) => {
      const p = panelRef.current;
      if (p && p.classList) { try { p.classList.toggle('qn-seldrag', !!on) } catch (err) { } }
    };

    /** 指针底下那一点 → 字符级 head；认不出来就保持上一次的 head（别乱跳）。 */
    const setHeadAt = (x, y) => {
      const p = offsetAtPoint(x, y);
      if (!p) return;
      setSel({ anchor: anchorPt, head: p });
    };

    const enter = () => {
      active = true;
      markDragging(true);
      clearNativeSel();
      setSel({ anchor: anchorPt, head: anchorPt });
      setHeadAt(lastX, lastY);
      /* 到这里才抢指针：拖出面板、拖到窗口外面，事件还回得来 */
      const ce = capEl();
      try {
        if (ce && typeof ce.setPointerCapture === 'function') { ce.setPointerCapture(pid); captured = true }
      } catch (err) { captured = false; }
      /* 焦点落到起点那一行的编辑框：这样选完直接按 Delete / Alt+T 就有反应
         （Shift 那条路起手 preventDefault 了，浏览器不会自己把焦点放进来） */
      focusRowEditor(anchorPt.rowId);
    };

    /* 贴着上下边缘拖：自动滚一格并继续扩选 */
    const tick = () => {
      raf = 0;
      if (!active) return;
      const sc = scrollRef.current;
      if (sc) {
        const r = sc.getBoundingClientRect();
        const EDGE = 24;
        let dy = 0;
        if (lastY < r.top + EDGE) dy = -Math.max(2, Math.round((r.top + EDGE - lastY) / 3));
        else if (lastY > r.bottom - EDGE) dy = Math.max(2, Math.round((lastY - (r.bottom - EDGE)) / 3));
        if (dy) { sc.scrollTop += dy; setHeadAt(lastX, lastY); }
      }
      raf = requestAnimationFrame(tick);
    };

    const move = (ev) => {
      if (ev.pointerId !== pid) return;
      lastX = ev.clientX; lastY = ev.clientY;
      if (!active) {
        /* 够不够得上「跨行框选」由纯函数判：位移过阈值 + 已经离开起始行（见 selDragDecision） */
        if (!selDragDecision(x0, y0, lastX, lastY, startId, rowIdAtPoint(lastX, lastY))) return;
        enter();
        raf = requestAnimationFrame(tick);
        return;
      }
      ev.preventDefault();
      setHeadAt(lastX, lastY);
    };

    const finish = (ev) => {
      if (ev && ev.pointerId !== undefined && ev.pointerId !== pid) return;
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', finish, true);
      window.removeEventListener('pointercancel', finish, true);
      if (raf) { try { cancelAnimationFrame(raf) } catch (err) { } raf = 0; }
      markDragging(false);
      if (captured) {
        try { const ce = capEl(); if (ce && typeof ce.releasePointerCapture === 'function') ce.releasePointerCapture(pid) } catch (err) { }
        captured = false;
      }
      if (active) {
        /*
         * 真拖过：紧跟着的那一次 click 吃掉。
         * 松手的位置底下可能正好是个勾选框 —— 用户只是想框选一片字，
         * 不该顺手把某一行的勾选给切了。
         */
        const eat = (ce) => {
          try { ce.preventDefault(); ce.stopPropagation() } catch (err) { }
          try { window.removeEventListener('click', eat, true) } catch (err) { }
        };
        window.addEventListener('click', eat, true);
        setTimeout(() => { try { window.removeEventListener('click', eat, true) } catch (err) { } }, 0);
        /*
         * ⚠️ 收尾再收一次浏览器自己那段选区：
         * 起手时虽然清过一次，但浏览器仍按 mousedown 的锚点留着一段原生选区，
         * 而原生选区是**按行框画**的 —— 在「图+字」那一行，行框被图片撑到 80 多像素高，
         * 于是那一小段原生选区会被画成一根**从图片顶一直到文字底的高蓝条**。
         * 这里再清一次，只留本插件自己的高亮。
         */
        clearNativeSel();
        return;
      }
      /* 没拖成（就是点了一下）→ 收起字符级选区，光标交给浏览器落；但按在按钮上的那一下不清 —— 见上面 onButton 的说明。 */
      if (!onButton && selRef.current) setSel(null);
    };

    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', finish, true);
    window.addEventListener('pointercancel', finish, true);

    if (immediate) {
      e.preventDefault();          /* Shift 那条路按下就进选择，先掐掉浏览器原生选区 */
      enter();
    }
  }, []);

  const onBodyDown = useCallback((e) => {
    if (e.button !== 0) return;
    const t = e.target;
    const rowEl = (t && t.closest) ? t.closest('.qn-row') : null;

    /* Shift+点某一行（按住还能继续拖）：立刻扩选到那一行 —— 保留给键盘党 */
    if (rowEl && e.shiftKey) {
      beginSelDrag(e, rowEl, true);
      return;
    }
    /*
     * 双击 / 三击：用字符级区间表达（像正常编辑器）。
     *   双击某个字 → 选中那个词；
     *   三击某行 → 选中那一整行（off 从 0 到行尾）。
     * 放在拖动判定**之前**：双击/三击的第二次、第三次按下不该再起一次拖动。
     */
    if (rowEl && !e.shiftKey && e.detail >= 2) {
      const rid = blockIdOfRow(rowEl);
      const blk = rid ? blocksRef.current.filter((x) => x.id === rid)[0] : null;
      if (blk) {
        e.preventDefault();
        if (e.detail >= 3) {
          /* 三击：整行（行级，但用字符级区间表达） */
          setSel({ anchor: { rowId: rid, off: 0 }, head: { rowId: rid, off: rowUnits(blk.parts) } });
          setStatus(tr("status.selectedRow"));
        } else {
          /* 双击：那个词 */
          const at = offsetAtPoint(e.clientX, e.clientY);
          const off = (at && at.rowId === rid) ? at.off : 0;
          const wr = wordRangeAt(blk.parts, off);
          setSel({ anchor: { rowId: rid, off: wr[0] }, head: { rowId: rid, off: wr[1] } });
        }
        setLastBlock(rid);
        focusRowEditor(rid);
        clearNativeSel();
        return;
      }
    }

    /*
     * 普通按住某一行：交给 beginSelDrag 去分辨「点一下」「行内拖选几个字」还是「跨行框选」。
     * 这里**不** preventDefault，否则点一下落不了光标。
     */
    if (rowEl) {
      beginSelDrag(e, rowEl, false);
      return;
    }
    /* 点行下面的空白：也算「点别处」，先取消选择 */
    if (selRef.current) setSel(null);
    const sc = e.currentTarget;
    try {
      const r = sc.getBoundingClientRect();
      if (e.clientX - r.left > sc.clientWidth) return;     /* 点在滚动条上：不处理 */
    } catch (err) { }
    e.preventDefault();
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return }
    const list = blocksRef.current;
    const last = list[list.length - 1];
    if (!last) return;
    /*
     * 最后一块是空待办时**不把它转成普通行**：
     * 退出待办只留给 Alt+T 和顶栏第三个按钮，光标照样落到这一行行尾。
     */
    if (isPureImage(last.parts)) {
      /* 最后一块是纯图片：没有能落光标的地方，补一个空文本块 */
      pushUndo();
      insertAfter(last.id, { id: nextId(), kind: 'text', done: false, parts: [{ t: 'text', v: '' }] });
      return;
    }
    setLastBlock(last.id);
    setFocusReq({ id: last.id, at: 'end' });
  }, [pushUndo, insertAfter, beginSelDrag]);

  /* 点面板外面（别处）就收起字符级选区 */
  useEffect(() => {
    const onDown = (ev) => {
      if (!selRef.current) return;
      const p = panelRef.current;
      const t = ev.target;
      if (p && t && p.contains && p.contains(t)) return;
      setSel(null);
    };
    window.addEventListener('mousedown', onDown, true);
    return () => { try { window.removeEventListener('mousedown', onDown, true) } catch (e) { } };
  }, []);

  /*
   * 点浮层外面（设置 / 日历 / 菜单）就把它关掉。
   *
   * 用**捕获阶段的 pointerdown**：它比 click 早，能在别的东西（正文落光标、拖顶栏）抢走
   * 这一下之前先把浮层关掉。三种情况不关：
   *   ① 点在浮层内部 —— 设置里有输入框和按钮、日历有日期格、菜单有菜单项，都得正常用；
   *   ② 点在**触发按钮**上 —— 那一下是「开↔关」的切换，交给按钮自己的 onClick；
   *   ③ 压根没开浮层。
   */
  useEffect(() => {
    const onDown = (ev) => {
      if (!popRef.current) return;
      const t = ev.target;
      if (!t || typeof t.closest !== 'function') return;
      const box = popBoxRef.current;
      if (box && typeof box.contains === 'function' && box.contains(t)) return;   /* ① 浮层内部 */
      if (t.closest('.qn-pop')) return;            /* ① 的兜底：万一 ref 还没挂上也认得出浮层 */
      if (t.closest('[data-qn-poptrigger]')) return;                             /* ② 触发按钮 */
      setPop('');
    };
    document.addEventListener('pointerdown', onDown, true);
    return () => { try { document.removeEventListener('pointerdown', onDown, true) } catch (e) { } };
  }, []);

  /*
   * Esc 关浮层（三个浮层都覆盖，不用管焦点在哪儿）。
   * **输入法合成期间一律不拦**：那时候的 Esc 是给输入法取消候选用的，
   * 这是本插件的硬红线，不能因为加浮层就破掉。
   */
  useEffect(() => {
    const onKey = (ev) => {
      if (!popRef.current) return;
      if (ev.isComposing || ev.keyCode === 229) return;
      if (ev.key === 'Escape' || ev.key === 'Esc') setPop('');
    };
    document.addEventListener('keydown', onKey, true);
    return () => { try { document.removeEventListener('keydown', onKey, true) } catch (e) { } };
  }, []);

  /* 传给 Row 的回调都是稳定的（useCallback），memo 才拦得住没变的那几行 */
  const onFocusDone = useCallback(() => setFocusReq(null), []);

  /* 删除成功后的现场清理：把各类 ref / setter 收进 resetDocAfterDelete（定义在文件上方）。 */
  const purgeDocAfterDelete = useCallback(() => {
    const clearNativeSelection = () => {
      try {
        const doc = docRef.current;
        if (doc && typeof doc.focus === 'function') doc.blur();
        if (typeof window !== 'undefined' && typeof window.getSelection === 'function') {
          const s = window.getSelection();
          if (s && typeof s.removeAllRanges === 'function') s.removeAllRanges();
        }
        clearNativeSel();
      } catch (e) { }
    };
    resetDocAfterDelete({
      dragRef, clearNativeSelection,
      loadSeqRef, docRenderedSeqRef, pendingCaretRef,
      structUndoRef, structRedoRef, undoRef, redoRef,
      lastStructAtRef, lastNativeAtRef, lastConvertRef,
      compTimerRef, saveTimerRef: saveTimer, composingRef, pausedRef, docRef,
      setBlocks, setSel, setFiltered, setFinding, setConflict, setHlRects, setStatus, setReady, setLoadedSeq,
      emptyBlocks: () => parseDoc(''),
    });
  }, []);

  /* ---- 删除 ---- */
  const doDelete = useCallback(async () => {
    if (!rel) return;
    if (readOnlyRef.current) { setStatus(tr("status.readOnly")); return }
    const p = cfg.deleteMode === 'purge';
    /* 锁住这一下要删的目标：确认框/请求期间切走，结果就不能再拿来清当前这篇。 */
    const lock = deleteLock(scopeRef.current, relRef.current, loadSeqRef.current);
    if (!lock) return;
    const sameTarget = (lk) => deleteTargetMatches(lk, scopeRef.current, relRef.current, loadSeqRef.current);
    let begun = false;
    const result = await deleteNoteFlow({
      lock: () => lock,
      canDelete: () => !readOnlyRef.current,
      confirm: () => showConfirm({
        title: tr("delete.title"),
        message: p ? tr('delete.msgPurge') : tr('delete.msgTrash'),
        confirmText: p ? tr('delete.confirmPurge') : tr('delete.confirmTrash'),
        danger: p,
      }),
      sameTarget: sameTarget,
      begin: () => {
        if (deleteBusyRef.current) return false;
        deleteBusyRef.current = true;
        begun = true;
        /* 取消挂起的防抖存盘：删除落地之后它不许再把旧正文写回来 */
        if (saveTimer.current) { try { clearTimeout(saveTimer.current) } catch (e) { } saveTimer.current = null }
        return true;
      },
      waitPending: () => {
        const c = chainRef.current;
        return c && typeof c.then === 'function' ? c.then(() => undefined, () => undefined) : undefined;
      },
      send: (lk) => apiPost('delete', { scope: lk.scope, rel: lk.rel }),
      onGone: (r) => {
        /* 删除整篇没有 Ctrl+Z 撤回：单编辑器没有整篇撤销栈；回收站可手动取回，直接删除不可恢复。 */
        mtimeRef.current = 0;
        existsRef.current = false;
        dirtyRef.current = false;
        revRef.current++;
        const gone = r.irreversible === true || r.mode === 'purge';
        /* 清空 DOM、撤销栈、选区、定时器与旧载入序号，旧内容不能再冒出来 */
        purgeDocAfterDelete();
        setStatus(gone ? tr('status.deletedPurge') : tr('status.deletedTrash'));
      },
      onFailed: (r) => {
        setStatus(tr('status.deleteFailed', { error: errText(r && r.error, r) }));
      },
      onNetFailed: () => {
        setStatus(tr('status.deleteFailedNet'));
      },
      end: () => { if (begun) { begun = false; deleteBusyRef.current = false; } },
    });
    if (result && result.reason === 'switched') setStatus(tr('status.deleteSwitched'));
  }, [rel, cfg.deleteMode]);

  /* ---- 拖动换位置 ---- */
  /*
   * 三个落点框：
   *   左下 = 官方左栏的内容区、只在底部小记那块高度（贴设置行上方）；
   *   右栏整栏 = 官方右栏那一整列；
   *   右下 = 右栏那一列的下半部分（高度跟着 rightSplit 走）。
   *
   * **渲染时只画「不是当前位置」的框** —— 已经在哪儿了就别再画「放到这儿」；
   * **命中判定仍用全部三个**（见 hitZone），否则「已经在左下、又拖到左栏松手」会因为框没画而变成小窗。
   *
   * **拖到这三个框以外 → 变成小窗**。
   *
   * 每个尺寸都**现场量**：左栏宽、左栏内边距、设置行高度（走 leftFootAreaMetrics）、
   * 右栏宽（或上次量到的 / 官方默认）。
   */
  const zonesFor = useCallback(() => {
    const left = leftColumnRect();
    const lh = leftHeight >= 70 ? Math.round(leftHeight) : Math.round(Math.min(vp.h * 0.4, 340));
    const env = {
      left: left,
      right: rightRectForZones(vp.w, vp.h, left),
      split: rightSplit,
      vw: vp.w,
      vh: vp.h,
      leftHeight: leftHeight,
      pad: leftInlinePadding(),
      foot: leftFootAreaMetrics(lh),
    };
    return {
      left: dockRectOf('left', env),
      'right-full': dockRectOf('right-full', env),
      'right-bottom': dockRectOf('right-bottom', env),
    };
    /* 依赖里必须有 rightSplit / leftHeight / 视口尺寸：拖过分割线、拖过左栏高度、
       或者改过窗口大小之后，框要按新值重画，不然还停在旧尺寸上。 */
  }, [rightSplit, leftHeight, vp.w, vp.h]);

  /*
   * 落点判定：命中三个框之一 → 切到那一档；**一个都没命中 → 小窗**。
   *
   * 命中顺序：小的、靠里的先判（右下在右栏整栏里），左下最后兜底。
   * ⚠️ 「左下」的**命中区**比画出来的框大：画的是小记实际那块，命中用**整个左栏**。
   */
  const hitZone = (zones, x, y) => {
    const order = ['right-bottom', 'right-full'];
    for (let i = 0; i < order.length; i++) {
      const r = zones[order[i]];
      if (r && x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height) return order[i];
    }
    /* 左下：命中判定用整个左栏那一列（不是画出来的那一小块） */
    const lc = leftColumnRect();
    if (x >= lc.left && x <= lc.left + lc.width && y >= lc.top && y <= lc.top + lc.height) return 'left';
    return 'float';
  };

  /*
   * 顶栏拖动换位置。
   * 官方停靠系统把整个卡片正文当成它自己的拖拽区，会先一步吃掉指针事件，
   * 所以这里用「原生捕获阶段监听 + 抢指针 + 掐断冒泡」把它挡在后面。
   */
  const startBarDrag = useCallback((e) => {
    /*
     * 已经在拖了就别重复起（拖拽条和窗口捕获两条路可能同时喊到这里）。
     * 但**上一次拖动如果没收到 pointerup**（指针在窗口外松开、拖拽条被重渲染换掉），
     * dragRef 会一直非空，之后所有拖动都被静默忽略、再也拖不动 ——
     * 所以：
     *   - 正常的重复喊（同一次拖动、时间很近）→ 忽略；
     *   - 超过 1.5 秒没动静 → 认定那一次丢了，**连它的监听一起摘掉**再重来（拖动自愈）。
     * 真正的主力兜底在下面 window 捕获的 onDown 里：**新的一次按下就说明上一次早结束了**。
     */
    const prevDrag = dragRef.current;
    if (prevDrag) {
      if (Date.now() - (prevDrag.at || 0) < DRAG_STALE_MS) return;
      clearBarDrag(tr('diag.drag.staleForced'));
    }
    e.preventDefault();
    e.stopPropagation();
    /* 开始拖顶栏换位置：先把浮层关掉，别让它跟着一起飘 */
    setPop('');
    const barEl = (e.currentTarget && typeof e.currentTarget.setPointerCapture === 'function') ? e.currentTarget : barRef.current;
    try { if (barEl && typeof barEl.setPointerCapture === 'function') barEl.setPointerCapture(e.pointerId) } catch (err) { }
    const zones = zonesFor();
    const dump = ['left', 'right-full', 'right-bottom'].map((k) => k + ':' + Math.round(zones[k].left) + ',' + Math.round(zones[k].top) + ',' + Math.round(zones[k].width) + 'x' + Math.round(zones[k].height)).join(' | ');
    diag('drag-start', variant + ' | ' + dump);
    const move = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      const cur = dragRef.current;
      if (!cur || cur.token !== token) return;      /* 上一次拖动的残监听：不许改这一次的状态 */
      cur.at = Date.now();                          /* 还在动：刷新时间戳 */
      cur.zone = hitZone(cur.zones, ev.clientX, ev.clientY);
      setDrag({ zones: cur.zones, zone: cur.zone });
    };
    const up = (ev) => {
      if (ev.pointerId !== e.pointerId) return;
      detachDrag();
      try { if (barEl && typeof barEl.releasePointerCapture === 'function') barEl.releasePointerCapture(ev.pointerId) } catch (err) { }
      const cur = dragRef.current;
      if (!cur || cur.token !== token) return;      /* 已经被自愈清掉了：这一下不算数 */
      dragRef.current = null;
      setDrag(null);
      if (ev.type === 'pointercancel') return;
      const z = hitZone(cur.zones, ev.clientX, ev.clientY);
      diag('drag-drop', tr('diag.drag.drop', { zone: String(z), x: Math.round(ev.clientX), y: Math.round(ev.clientY) }));
      /*
       * hitZone 现在**永远回一个档**（没命中三个框就是 'float'），所以这里只需判「跟现在不一样」。
       * 这是「用户拖拽落点」这条路 —— setPos 的合法入口之一。
       */
      if (z !== position || (z === 'right-full' && tabHostOf(ourTabId()) === 'float')) {
        if (z === position) dockOurTab(ENV.ctx);
        else applyPosRef.current(z);
      }
    };
    /* 这一次拖动的编号：残留的旧监听靠它识别，不会误改新拖动 */
    const token = 'd' + (++dragSeqRef.current);
    const detachDrag = () => {
      window.removeEventListener('pointermove', move, true);
      window.removeEventListener('pointerup', up, true);
      window.removeEventListener('pointercancel', up, true);
    };
    dragRef.current = { zones: zones, zone: null, at: Date.now(), token: token, detach: detachDrag };
    setDrag({ zones: zones, zone: null });
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
  }, [position, variant, zonesFor]);
  startBarDragRef.current = startBarDrag;
  applyPosRef.current = applyPos;

  /*
   * 拖动收尾的兜底：窗口失去焦点（比如指针拖到窗口外松手、切到别的程序）时，
   * pointerup 可能永远收不到 —— 这里把拖动状态清干净，下一次还能正常拖（拖动自愈）。
   */
  useEffect(() => {
    const onBlur = () => {
      if (!dragRef.current) return;
      clearBarDrag(tr('diag.drag.blur'));
    };
    window.addEventListener('blur', onBlur);
    return () => { try { window.removeEventListener('blur', onBlur) } catch (e) { } };
  }, []);

  /*
   * 路一（主力）：在窗口的捕获阶段自己按坐标判断。
   * 官方停靠系统会在更靠前的地方把指针事件拦掉，元素级监听（哪怕挂到 body）
   * 都可能轮不到；但同一次事件里，同一目标上的其它监听不会被 stopPropagation 掐掉，
   * 所以挂 window 捕获是最靠前、也最稳的一层。
   *
   * **移动阈值**：按下那一点命中 <button> 不能直接放弃起拖（顶栏几乎全是按钮，能按的空白只剩窄缝）。
   * 现在按下只记起点；指针移动超过 5px 才真正起拖，没超过就把这一下完整留给按钮 —— 点还是点，拖还是拖。
   */
  useEffect(() => {
    const onDown = (e) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      /*
       * 拖动自愈的主力兜底：**新的一次按下就说明上一次拖动早就结束了**。
       * 上一次如果没收到 pointerup（指针在窗口外松开），dragRef 会一直非空，
       * 之后所有拖动都会被 startBarDrag 开头的「已经在拖了」静默挡掉、再也拖不动 ——
       * 在这里先清干净（连它残留的监听一起摘掉），拖动就自愈了。
       */
      if (dragRef.current) clearBarDrag(tr('diag.drag.staleNewDown'));
      const el = barRef.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) return;
      let onButton = false;
      try {
        const hit = document.elementFromPoint(e.clientX, e.clientY);
        onButton = !!(hit && hit.closest && hit.closest('button'));
      } catch (err) { }
      diag('bar-hit', variant + ' onButton=' + onButton);

      const startX = e.clientX;
      const startY = e.clientY;
      const pid = e.pointerId;
      let started = false;
      let suppressClick = false;

      /* 拖过之后紧跟着的那一次 click 不是「点按钮」，吃掉它：
         否则松手落到某个按钮上会顺手触发它的功能 */
      const onClick = (ev) => {
        if (!suppressClick) return;
        try { ev.preventDefault(); ev.stopPropagation() } catch (err) { }
      };
      const detach = () => {
        window.removeEventListener('pointermove', onMove, true);
        window.removeEventListener('pointerup', onUp, true);
        window.removeEventListener('pointercancel', onUp, true);
        /* click 要晚一拍再撤：它在 pointerup 之后才派发 */
        setTimeout(() => {
          try { window.removeEventListener('click', onClick, true) } catch (err) { }
          suppressClick = false;
        }, 0);
      };
      const onMove = (ev) => {
        if (ev.pointerId !== pid) return;
        if (started) return;
        if (!pastDragThreshold(startX, startY, ev.clientX, ev.clientY)) return;
        started = true;
        suppressClick = true;
        const f = startBarDragRef.current;
        if (typeof f === 'function') f(e);
      };
      const onUp = (ev) => {
        if (ev.pointerId !== pid) return;
        detach();
      };

      window.addEventListener('pointermove', onMove, true);
      window.addEventListener('pointerup', onUp, true);
      window.addEventListener('pointercancel', onUp, true);
      window.addEventListener('click', onClick, true);
    };
    window.addEventListener('pointerdown', onDown, true);
    return () => { try { window.removeEventListener('pointerdown', onDown, true) } catch (err) { } };
  }, [variant, position]);

  /* 路二：顶栏空白处盖一层「拖拽条」挂到 body，绕开官方那棵子树。四档都生成。 */
  useEffect(() => {
    if (!createPortal) { setStrips((prev) => (prev.length ? [] : prev)); return undefined }
    const inkLeft = (el) => {
      const cs = Array.prototype.slice.call(el.children);
      if (!cs.length) return el.getBoundingClientRect().left;
      let v = Infinity;
      for (let i = 0; i < cs.length; i++) v = Math.min(v, cs[i].getBoundingClientRect().left);
      return v;
    };
    const inkRight = (el) => {
      const cs = Array.prototype.slice.call(el.children);
      if (!cs.length) return el.getBoundingClientRect().right;
      let v = -Infinity;
      for (let i = 0; i < cs.length; i++) v = Math.max(v, cs[i].getBoundingClientRect().right);
      return v;
    };
    /*
     * 性能：顶栏那几条「拖拽条」的几何**只取决于顶栏自己的矩形**。
     * 所以先量顶栏一个矩形、跟上次比：没变就直接早退，不去逐个量子元素、也不 setStrips。
     *
     * 更要紧的是**不许在 ResizeObserver 回调里同步量**：
     * RO 的回调是在浏览器**排版过程中**调用的，这时候调 getBoundingClientRect 会强制**立刻重排**，
     * 拖侧边栏时每帧一次 → 一帧里反复「排版→量→改样式→再排版」。
     * 所以统一走 rAF 合并：**一帧最多量一次**，而且推到排版之后再做。
     * 定时器兜底与 resize 事件也都走同一条路。
     */
    let lastKey = '';
    let pending = 0;
    const measureNow = () => {
      pending = 0;
      const el = barRef.current;
      if (!el) { lastKey = ''; setStrips((prev) => (prev.length ? [] : prev)); return }
      const br = el.getBoundingClientRect();
      const key = Math.round(br.left) + ',' + Math.round(br.top) + ',' + Math.round(br.width) + ',' + Math.round(br.height);
      if (key === lastKey) return;
      lastKey = key;
      const g = Array.prototype.slice.call(el.children);
      const bands = [];
      /* 门槛从 10px 降到 4px：窄档（小窗）顶栏本来就挤，留一点缝也要能用 */
      const push = (a, b) => { if (b - a > 4) bands.push({ left: a, top: br.top, width: b - a, height: br.height }) };
      if (g.length >= 3) {
        push(inkRight(g[0]), inkLeft(g[1]));
        push(inkRight(g[1]), inkLeft(g[2]));
        push(inkRight(g[2]), br.right);
      } else if (g.length === 1) {
        push(inkRight(g[0]), br.right);
      }
      setStrips((prev) => {
        if (prev.length === bands.length && prev.every((p, i) => Math.abs(p.left - bands[i].left) < 0.6 && Math.abs(p.top - bands[i].top) < 0.6 && Math.abs(p.width - bands[i].width) < 0.6 && Math.abs(p.height - bands[i].height) < 0.6)) return prev;
        if (!prev.length && bands.length) {
          diag('strips', bands.map((b) => Math.round(b.left) + ',' + Math.round(b.top) + ' ' + Math.round(b.width) + 'x' + Math.round(b.height)).join(' | '));
        }
        return bands;
      });
    };
    /* 一帧最多一次；同一帧里被喊多次只跑一遍 */
    const measure = () => { if (!pending) { try { pending = requestAnimationFrame(measureNow) } catch (e) { measureNow() } } };
    measureNow();
    /* 顶栏一变形就重测；兜底轮询拉长到 3 秒（上面有「外形没变就早退」，它基本不花钱） */
    let ro = null;
    try {
      if (typeof ResizeObserver !== 'undefined' && barRef.current) {
        ro = new ResizeObserver(measure);
        ro.observe(barRef.current);
      }
    } catch (e) { ro = null }
    const t = setInterval(() => { if (!document.hidden) measure() }, 3000);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(t);
      window.removeEventListener('resize', measure);
      if (pending) { try { cancelAnimationFrame(pending) } catch (e) { } pending = 0 }
      if (ro) { try { ro.disconnect() } catch (e) { } }
    };
  }, [variant]);

  /* 左栏位置：拖最上面那条线改框的高度 */
  const startHeightDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const el = panelRef.current;
    const startY = e.clientY;
    const fallbackH = leftHeight >= 70 ? leftHeight : Math.min(window.innerHeight * 0.4, 340);
    const startH = (el && el.getBoundingClientRect().height) || fallbackH;
    let cur = Math.round(startH);
    const move = (ev) => {
      cur = Math.max(70, Math.min(window.innerHeight - 140, Math.round(startH + (startY - ev.clientY))));
      if (el) el.style.height = cur + 'px';
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      setLeftHeight(cur);
      try { localStorage.setItem(HEIGHT_KEY, String(cur)) } catch (err) { }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const startSplitDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const rect = rightRectRef.current;
    const total = (rect && rect.height) || window.innerHeight;
    const startY = e.clientY;
    const startSplit = rightSplit;
    let cur = startSplit;
    const move = (ev) => {
      const dy = (ev.clientY - startY) / Math.max(1, total);
      cur = Math.max(0.15, Math.min(0.85, startSplit - dy));
      setRightSplit(cur);
      const el = panelRef.current;
      if (el && rect) {
        const box = dockRectOf('right-bottom', { right: rect, split: cur, vw: window.innerWidth, vh: window.innerHeight });
        el.style.top = Math.round(box.top) + 'px';
        el.style.height = Math.round(box.height) + 'px';
      }
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      try { localStorage.setItem(SPLIT_KEY, String(cur)) } catch (err) { }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  };

  const pickMenu = useCallback((key) => {
    if (key === 'settings') { setPop('settings'); return }
    setPop('');
    if (key === 'delete') { doDelete(); return }
    if (key === 'filter') { setFinding(false); setFiltered(v => !v); return }
    applyPos(key);
  }, [applyPos, doDelete]);

  const sessionLabel = sessionId ? (sessionTitleOf(ctx, sessionId) || tr("session.current")) : tr("session.none");

  /* ================================================================== */
  /* 单编辑框引擎（整篇一个 contenteditable）                            */
  /* ================================================================== */
  /*
   * 六条不可违反的不变量（改这段之前先读，破了就会丢光标 / 丢字）：
   *   I1 打字期间不 setState      —— input / beforeinput 里只碰 ref 和 DOM
   *   I2 打字期间不重建 DOM       —— .qn-doc 是 React 渲染的空壳，内容由 effect 灌
   *   I3 合成期间什么都不做       —— 连规范化都跳过（不打断候选框、不丢词）
   *   I4 状态 → DOM 只有一个入口  —— renderDoc()，只在「换文档 / 重载 / 撤销 / 另存为」调
   *   I5 DOM → 状态 只有一个入口  —— serializeDocDom()，只在存盘时调
   *   I6 结构变更只改 DOM         —— 拆行/建行/合并/转待办/勾选/删图：改 DOM + 记栈，不 setState
   */

  /** 把整篇文本重灌进 DOM，并把光标按 {line, off} 放回去（I4）。 */
  const renderDoc = useCallback((caret) => {
    const el = docRef.current;
    if (!el) return;
    buildDocDom(el, serializeDoc(blocksRef.current), scopeRef.current, (key, w) => qnAfterImgResize(key, w));
    qnUpdateBlank(el);
    /*
     * 记下「这个 DOM 是第几次载入的结果」。
     * 存盘时会检查它必须等于当前载入序号 —— 保证**绝不把一份跟当前文档对不上的
     * DOM 写进文件**（这是数据安全的关键闸门，详见 doSave 里的说明）。
     */
    docRenderedSeqRef.current = loadSeqRef.current;
    const c = caret || pendingCaretRef.current;
    pendingCaretRef.current = null;
    if (c) qnPlaceCaretAt(el, c.line, c.off);
  }, []);

  /** 图片拖完宽度：只记一笔（宽度已由 makeImgNode 写进 data-width），不 setState（I6）。 */
  const qnAfterImgResize = useCallback(() => {
    lastNativeAtRef.current = Date.now();
    dirtyRef.current = true;
    revRef.current++;
    scheduleSave();
  }, [scheduleSave]);

  /** 结构变更之后的统一收尾：记脏、排队存盘、刷新占位。 */
  const qnAfterStruct = useCallback(() => {
    const el = docRef.current;
    if (el) qnUpdateBlank(el);
    dirtyRef.current = true;
    revRef.current++;
    lastStructAtRef.current = Date.now();
    /*
     * 结构变更后主动作废原生撤销栈：原生栈里那些快照对应的 DOM 结构已经不存在了，
     * 再放行原生撤销会恢复出一个「结构还不存在」的乱状态（风险 2）。
     */
    lastNativeAtRef.current = 0;
    scheduleSave();
  }, [scheduleSave]);

  /** 自建「结构变更栈」：只装跨块操作，行内打字仍归浏览器原生栈。 */
  const qnPushStructUndo = useCallback(() => {
    const el = docRef.current;
    if (!el) return;
    structUndoRef.current.push({ text: serializeDocDom(el), caret: qnCaretInfo(el), top: scrollRef.current?.scrollTop });
    if (structUndoRef.current.length > 60) structUndoRef.current.shift();
    structRedoRef.current = [];
  }, []);

  const qnApplyStructSnapshot = useCallback((st, label) => {
    const el = docRef.current;
    if (!el || !st) return;
    buildDocDom(el, st.text, scopeRef.current, (key, w) => qnAfterImgResize(key, w));
    qnUpdateBlank(el);
    /* 撤销重建出来的 DOM 仍然属于「当前这次载入」 */
    docRenderedSeqRef.current = loadSeqRef.current;
    if (st.caret) qnPlaceCaretAt(el, st.caret.line, st.caret.off);
    if (scrollRef.current && st.top != null) scrollRef.current.scrollTop = st.top;
    dirtyRef.current = true;
    revRef.current++;
    lastStructAtRef.current = Date.now();
    lastNativeAtRef.current = 0;
    scheduleSave();
    setStatus(label);
  }, [qnAfterImgResize, scheduleSave]);

  /*
   * 撤销双栈的分流：`beforeinput` 收到 historyUndo / historyRedo（规范里**可取消**）时，
   * 谁更新就撤谁 —— 结构变更比原生输入新 → 本插件接管；否则放行给原生。
   * 「凡本插件 preventDefault 的，原生栈里没有；凡放行的，原生栈里有」，
   * 所以两个栈天然互斥、不会互相污染。
   */
  const qnTryStructUndo = useCallback(() => {
    if (lastStructAtRef.current <= lastNativeAtRef.current) return false;
    const st = structUndoRef.current.pop();
    if (!st) return false;
    const el = docRef.current;
    if (el) structRedoRef.current.push({ text: serializeDocDom(el), caret: qnCaretInfo(el), top: scrollRef.current?.scrollTop });
    qnApplyStructSnapshot(st, tr("status.undo"));
    return true;
  }, [qnApplyStructSnapshot]);

  const qnTryStructRedo = useCallback(() => {
    if (lastStructAtRef.current <= lastNativeAtRef.current) return false;
    const st = structRedoRef.current.pop();
    if (!st) return false;
    const el = docRef.current;
    if (el) structUndoRef.current.push({ text: serializeDocDom(el), caret: qnCaretInfo(el), top: scrollRef.current?.scrollTop });
    qnApplyStructSnapshot(st, tr("status.redo"));
    return true;
  }, [qnApplyStructSnapshot]);

  /* ---- Enter（insertParagraph）：光标在行尾时新建行 ---- */
  const qnDoEnter = useCallback(() => {
    const el = docRef.current;
    const cur = qnCurrentLine(el);
    if (!el || !cur) return;
    const line = cur.line;
    const kind = qnLineKind(line);
    qnPushStructUndo();
    if (cur.off < cur.text.length) {
      /* 光标不在行尾：从光标处把这一行拆成两行，新行身份跟原行一致 */
      const nl = qnSplitLineAt(line, cur.off);
      qnPlaceCaretInLine(nl, 0);
    } else {
      /*
       * 光标在行尾（含空行、空待办）：在下面插一个新行，身份跟当前行一致。
       *   - 待办行回车 → 还是待办
       *   - 空待办行回车 → 仍是待办，**不退出待办**
       *   - 空普通行回车 → 又是一个空普通行，所以能连续堆空行
       * 新行的勾选态一律是「未勾」。
       */
      const nl = qnInsertLineAfter(line, kind, false);
      qnPlaceCaretInLine(nl, 0);
    }
    qnAfterStruct();
  }, [qnPushStructUndo, qnAfterStruct]);

  /* ---- Backspace（deleteContentBackward）四态 ---- */
  const qnDoBackspace = useCallback(() => {
    const el = docRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return false;
    if (!sel.isCollapsed) return false;                  /* 有选区：放行，让原生删 */
    const cur = qnCurrentLine(el);
    if (!cur) return false;
    const line = cur.line;
    const off = cur.off;

    /* ① 光标紧贴行内图片之后 → 一次删掉整张图 */
    const imgBefore = qnImgBeforeCaret(line);
    if (imgBefore) {
      qnPushStructUndo();
      if (imgBefore.parentNode) imgBefore.parentNode.removeChild(imgBefore);
      qnFinishLine(line);
      qnPlaceCaretInLine(line, Math.max(0, off - 1));
      qnAfterStruct();
      return true;
    }
    if (off > 0) return false;                           /* 行内、不在行首：放行 */

    const lines = qnLines(el);
    const i = lines.indexOf(line);
    if (qnLineKind(line) === 'todo') {
      /* ② 待办行首退格：先只把身份改回普通行，**正文与光标都不动** */
      const lc = lastConvertRef.current;
      if (lc && lc.line === line && (Date.now() - lc.at) < 4000) {
        /* 刚被前缀自动转成待办的那一行：退格一次把前缀文字还回来 */
        qnPushStructUndo();
        lastConvertRef.current = null;
        qnClearLineContent(line);
        qnSetLineKind(line, 'text', false);
        qnAppendText(line, lc.prefix);
        qnFinishLine(line);
        qnPlaceCaretInLine(line, lc.prefix.length);
        qnAfterStruct();
        return true;
      }
      qnPushStructUndo();
      qnSetLineKind(line, 'text', false);
      qnPlaceCaretInLine(line, 0);
      qnAfterStruct();
      return true;
    }
    if (i <= 0) return false;                            /* 第一行行首：放行（原生什么都不做） */
    const prev = lines[i - 1];
    if (!qnHasInline(line)) {
      /* ③ 空普通行 → 删掉这一行，光标落到上一行行尾 */
      qnPushStructUndo();
      const offPrev = qnReadLineInline(prev).length;
      if (line.parentNode) line.parentNode.removeChild(line);
      qnPlaceCaretInLine(prev, offPrev);
      qnAfterStruct();
      return true;
    }
    /* ④ 非空普通行 → 正文接到上一行末尾，删掉本行；身份用现成的 mergeKind 算 */
    qnPushStructUndo();
    const offPrev = qnReadLineInline(prev).length;
    const mk = mergeKind(qnLineAsBlock(prev), qnLineAsBlock(line));
    qnAppendLineContent(prev, line);
    if (line.parentNode) line.parentNode.removeChild(line);
    qnSetLineKind(prev, mk.kind, mk.done);
    qnPlaceCaretInLine(prev, offPrev);
    qnAfterStruct();
    return true;
  }, [qnPushStructUndo, qnAfterStruct]);

  /* ---- Delete（deleteContentForward）三态 ---- */
  const qnDoDelete = useCallback(() => {
    const el = docRef.current;
    const sel = window.getSelection();
    if (!el || !sel || !sel.rangeCount) return false;
    if (!sel.isCollapsed) return false;                  /* 有选区：放行 */
    const cur = qnCurrentLine(el);
    if (!cur) return false;
    const line = cur.line;
    if (cur.off < cur.text.length) return false;         /* 不在行尾：放行 */
    const lines = qnLines(el);
    const i = lines.indexOf(line);
    if (i < 0 || i >= lines.length - 1) return false;    /* 最后一行：什么都不做 */
    const next = lines[i + 1];

    /* 下一行是纯图片行 → 删掉那张图 */
    const items = qnInlineItems(next);
    let hasText = false;
    const imgs = [];
    for (let k = 0; k < items.length; k++) {
      if (items[k].img) imgs.push(items[k].node);
      else if (String(items[k].text || '').trim()) hasText = true;
    }
    if (!hasText && imgs.length === 1 && qnLineKind(next) === 'text') {
      qnPushStructUndo();
      if (imgs[0].parentNode) imgs[0].parentNode.removeChild(imgs[0]);
      qnFinishLine(next);
      qnAfterStruct();
      return true;
    }
    /* 其它情况：把下一行正文接到本行末尾、删掉下一行；身份用 mergeKind 算 */
    qnPushStructUndo();
    const off = cur.off;
    const mk = mergeKind(qnLineAsBlock(line), qnLineAsBlock(next));
    qnAppendLineContent(line, next);
    if (next.parentNode) next.parentNode.removeChild(next);
    qnSetLineKind(line, mk.kind, mk.done);
    qnPlaceCaretInLine(line, off);
    qnAfterStruct();
    return true;
  }, [qnPushStructUndo, qnAfterStruct]);

  /* ---- 前缀转待办：只在「前缀＝本行全部已输入内容」时转换（Notion 口径） ---- */
  const qnTryPrefixConvert = useCallback(() => {
    const el = docRef.current;
    if (!el) return;
    const cur = qnCurrentLine(el);
    if (!cur) return;
    const line = cur.line;
    /* 用**不去行尾空白**的原始文本判前缀：`- ` 这种前缀本身就以空格结尾 */
    const text = qnLineRawText(line);
    const m = matchTodoPrefix(text);
    if (!m || m.rest !== '') return;                     /* 前缀必须就是整行内容 */
    const isTodo = qnLineKind(line) === 'todo';
    if (isTodo) {
      /* 已经是待办：`[x] ` / `[ ] ` / `[] ` 就地改勾选态（这样 `- [x] 已办` 才打得出来） */
      if (text.charAt(0) !== '[') return;
      qnPushStructUndo();
      qnClearLineContent(line);
      qnSetLineKind(line, 'todo', m.done);
      qnPlaceCaretInLine(line, 0);
      qnAfterStruct();
      return;
    }
    /* 普通行 → 就地转待办：前缀从正文里删掉，加勾选框，光标留行首 */
    qnPushStructUndo();
    lastConvertRef.current = { line: line, at: Date.now(), prefix: text };
    qnClearLineContent(line);
    qnSetLineKind(line, 'todo', m.done);
    qnPlaceCaretInLine(line, 0);
    qnAfterStruct();
  }, [qnPushStructUndo, qnAfterStruct]);

  /* ---- beforeinput 分发器：跨块操作本插件全接管，块内操作全放行 ---- */
  /*
   * 为什么用 beforeinput 而不是 keydown：beforeinput 按**意图**分类（inputType），
   * 天然免疫输入法（合成期间发的是 insertCompositionText，规范里不可取消，直接跳过）；
   * keydown 在中文输入法下要自己判 isComposing / keyCode===229。
   *
   * ⚠️ 必须挂**原生**监听，不能用 React 的 onBeforeInput：React 那个是它自己合成的
   * （靠 keypress / textInput / compositionend 拼），收不到 insertParagraph ——
   * 按回车时原生事件冒泡阶段的 defaultPrevented 还是 false，等于处理器没跑。
   */
  const beforeInputRef = useRef(null);

  useEffect(() => {
    if (!USE_SINGLE_EDITOR) return undefined;
    const el = docRef.current;
    if (!el) return undefined;
    const h2 = (e) => {
      const f = beforeInputRef.current;
      if (typeof f === 'function') f(e);
    };
    el.addEventListener('beforeinput', h2);
    return () => { try { el.removeEventListener('beforeinput', h2) } catch (e) { } };
  }, [docKey, ready, rel]);

  const onDocBeforeInput = useCallback((e) => {
    if (readOnlyRef.current) { e.preventDefault(); return }
    const it = String(e.inputType || '');

    /*
     * 合成期间（输入法正在选词）：
     *   - 文本插入（insertCompositionText）规范里**不可取消**，交给浏览器，本插件什么都不做（I3）；
     *   - 但**结构性的换行操作一律吞掉** —— 合成中按回车只上屏，不多行。
     *     输入法一般会把回车吃掉；可一旦某种输入法/浏览器把它漏下来，
     *     浏览器就会真的插一个段落，把一行拆成两行。这里主动拦住，双保险。
     *   - 退格**不拦**：合成期间退格是在删拼音字母，拦了就没法选词了。
     */
    if (composingRef.current || e.isComposing) {
      if (e.cancelable && (it === 'insertParagraph' || it === 'insertLineBreak')) e.preventDefault();
      return;
    }

    if (it === 'insertParagraph') { e.preventDefault(); qnDoEnter(); return }
    if (it === 'insertLineBreak') {
      /*
       * Shift+Enter：不做行内换行，吞掉什么都不做。
       *
       * ⚠️ 但**回车也可能是 insertLineBreak**：光标贴着行内图片（contenteditable=false
       * 的原子元素）时，Chromium 把普通回车报成 insertLineBreak 而不是 insertParagraph。
       * 如果一律吞掉，用户在「有图的那一行」按回车就会**毫无反应**。
       * 所以按 shiftKey 区分：没按 Shift 就是回车，照常建行。
       */
      e.preventDefault();
      if (!e.shiftKey) qnDoEnter();
      return;
    }
    if (it === 'historyUndo') { if (qnTryStructUndo()) e.preventDefault(); return }
    if (it === 'historyRedo') { if (qnTryStructRedo()) e.preventDefault(); return }
    if (it === 'insertFromPaste') return;                          /* paste 事件已经接管 */
    if (it === 'deleteContentBackward') { if (qnDoBackspace()) e.preventDefault(); return }
    if (it === 'deleteContentForward') { if (qnDoDelete()) e.preventDefault(); return }
    /* 拖放会塞进非法结构，直接忽略；富文本格式本插件不做 */
    if (it === 'insertFromDrop' || it === 'deleteByDrag') { e.preventDefault(); return }
    if (it.indexOf('format') === 0) { e.preventDefault(); return }
  }, [qnDoEnter, qnDoBackspace, qnDoDelete, qnTryStructUndo, qnTryStructRedo]);
  /* 原生监听拿的是最新那一份（必须在 onDocBeforeInput 声明**之后**赋值，否则 TDZ 报错） */
  beforeInputRef.current = onDocBeforeInput;

  /* ---- input：只做「前缀识别 + 规范化 + 记脏」，绝不 setState（I1） ---- */
  const onDocInput = useCallback((e) => {
    const el = docRef.current;
    if (!el) return;
    /* 合成期间的 input（isComposing=true）什么都不做（I3） */
    const composing = !!(e && (e.isComposing === true || (e.nativeEvent && e.nativeEvent.isComposing === true)));
    if (composing) return;
    /*
     * 非合成的 input = 合成**真的结束了**（有些浏览器不发 compositionend）。
     * 在这里把合成标记清掉，避免「标记一直挂着、后续操作全被当成合成」。
     */
    composingRef.current = false;
    lastNativeAtRef.current = Date.now();
    dirtyRef.current = true;
    revRef.current++;
    scheduleSave();
    qnNormalizeDoc(el);
    qnUpdateBlank(el);
    qnTryPrefixConvert();
  }, [scheduleSave, qnTryPrefixConvert]);

  /** 把当前内容落一次（记脏 + 排队存盘 + 规范化 + 前缀识别）。 */
  const qnFlushComp = useCallback(() => {
    const el = docRef.current;
    if (!el) return;
    lastNativeAtRef.current = Date.now();
    dirtyRef.current = true;
    revRef.current++;
    scheduleSave();
    qnNormalizeDoc(el);
    qnUpdateBlank(el);
    qnTryPrefixConvert();
  }, [scheduleSave, qnTryPrefixConvert]);

  /* ---- 输入法：合成期间不碰 DOM、不 setState；结束补跑一次规范化与前缀识别 ---- */
  const qnEndComp = useCallback(() => {
    if (compTimerRef.current) { clearTimeout(compTimerRef.current); compTimerRef.current = null }
    if (!composingRef.current) return;
    composingRef.current = false;
    qnFlushComp();
  }, [qnFlushComp]);

  /*
   * 老浏览器可能不发 compositionend：停手 300ms 兜底把内容落一次。
   * ⚠️ 只落内容、**不清合成标记** —— 否则「用户还在选词、只是停手超过 300ms」会被误判成合成结束。
   * 合成标记只由 compositionend 或「一次非合成的 input」来清。
   */
  const qnBumpComp = useCallback(() => {
    if (!composingRef.current) return;
    if (compTimerRef.current) clearTimeout(compTimerRef.current);
    compTimerRef.current = setTimeout(qnFlushComp, 300);
  }, [qnFlushComp]);

  useEffect(() => () => { if (compTimerRef.current) clearTimeout(compTimerRef.current) }, []);

  /* ---- 点勾选框：切换 data-done（事件委托，勾选框在行尾） ---- */
  const dragStop = useRef(null);
  useLayoutEffect(() => () => dragStop.current?.(), [rel,scope,ready,filtered]);
  const onDocPointerDown = useCallback((e) => {
    const t = e.target;
    const box = t && t.closest ? t.closest('.qn-box') : null;
    if (e.button !== 0 || composingRef.current || readOnlyRef.current || e.isPrimary === false) return;
    const line = box ? qnLineOfNode(box) : t;
    if (!line?.classList?.contains('qn-line') || line.parentNode !== docRef.current) return;
    if (!box && !qnGripHit(e.clientX,e.clientY,line.getBoundingClientRect(),parseFloat(getComputedStyle(line).lineHeight))) return;
    e.preventDefault();          /* 别让焦点跑掉、别让光标动 */
    e.stopPropagation();
    /*
     * 点勾选框时，如果编辑区**本来就没焦点**（比如刚点过页面别处），
     * 顺手把焦点还给编辑区、光标放到这一行行尾。
     * 为什么必须还：焦点在别处时 Ctrl+Z 会被那个元素吃掉，点完勾选再按撤销会没反应。
     * 光标放行尾而不是行首，是为了不打断「勾完接着往下写」的手感。
     */
    const el = docRef.current;
    if (el && document.activeElement !== el) {
      try { el.focus() } catch (err) { }
      qnPlaceCaretInLine(line, qnReadLineInline(line).length);
    }
    const {clientX:x, clientY:y, pointerId:id} = e;
    let moved = false, target = null, after = false;
    dragStop.current?.();
    const move = ev => {
      if (ev.pointerId !== id) return;
      if (!moved && Math.hypot(ev.clientX-x,ev.clientY-y) < 5) return;
      moved = true;
      const sc = scrollRef.current, edge = sc.getBoundingClientRect();
      if (ev.clientX >= edge.left && ev.clientX <= edge.right && ev.clientY >= edge.top && ev.clientY <= edge.bottom) {
        if (ev.clientY < edge.top + 18) sc.scrollTop -= 8;
        else if (ev.clientY > edge.bottom - 18) sc.scrollTop += 8;
      }
      target?.removeAttribute('data-drop');
      const hit = document.elementFromPoint(ev.clientX,ev.clientY);
      const row = (hit === el && ev.clientX < edge.left + 18
        ? document.elementFromPoint(edge.left + 19,ev.clientY) : hit)?.closest('.qn-line');
      target = row && row !== line && row.parentNode === el ? row : null;
      if (!target) return;
      const rect = target.getBoundingClientRect();
      after = ev.clientY > rect.top + rect.height/2;
      target.setAttribute('data-drop',after ? 'after':'before');
    };
    const stop = () => {
      target?.removeAttribute('data-drop');
      window.removeEventListener('pointermove',move,true);
      window.removeEventListener('pointerup',up,true);
      window.removeEventListener('pointercancel',stop,true);
      window.removeEventListener('blur',stop);
      dragStop.current = null;
    };
    const up = ev => {
      if (ev.pointerId !== id) return;
      move(ev); stop();
      if (el !== docRef.current || line.parentNode !== el || readOnlyRef.current || composingRef.current || (moved && !target)) return;
      qnPushStructUndo();
      if (moved) {
        el.insertBefore(line, after ? target.nextSibling : target);
        qnPlaceCaretInLine(line,qnLineRawText(line).length);
      } else if (box) qnSetLineKind(line, 'todo', !qnLineDone(line));
      else {
        qnSetLineKind(line, qnGripKind(qnLineKind(line)), false);
        qnPlaceCaretInLine(line,qnLineRawText(line).length);
      }
      qnAfterStruct();
    };
    dragStop.current = stop;
    window.addEventListener('pointermove',move,true);
    window.addEventListener('pointerup',up,true);
    window.addEventListener('pointercancel',stop,true);
    window.addEventListener('blur',stop);
  }, [qnPushStructUndo, qnAfterStruct]);

  /*
   * ---- 复制 / 剪切：**按选区精确切片**成 Markdown（不是 sel.toString()，那会丢前缀和 <img>） ----
   *
   * 选择是字符级的，所以逐行按偏移切片：
   *   · **首行**只取「选区起点 → 行尾」；**末行**只取「行首 → 选区终点」；**中间整行**原样；
   *   · **待办前缀只在从行首开始选时才带** —— 行内中间选中的片段不带 `- [ ] `
   *     （中间整行仍然带前缀，因为整行都选了）。
   * 切片规则与「图片整块带」的理由见 `qnSliceItemsMarkdown` 的注释。
   */
  const qnSelMarkdown = useCallback(() => {
    const el = docRef.current;
    if (!el) return '';
    const r = qnSelectedLines(el);
    if (!r) return '';
    const lines = r.lines || [];
    const n = lines.length;
    const out = [];
    for (let i = 0; i < n; i++) {
      const line = lines[i];
      if (filtered && qnLineDone(line)) continue;
      const items = qnInlineItems(line);
      const total = qnItemsUnits(items);
      const from = (i === 0) ? r.sOff : 0;
      const to = (i === n - 1) ? r.eOff : total;
      out.push(qnSliceItemsMarkdown(items, from, to, from <= 0 ? qnTodoPrefixOf(line) : ''));
    }
    return out.join('\n');
  }, [filtered]);

  const onDocCopy = useCallback((e) => {
    try {
      const md = qnSelMarkdown();
      if (!md || !e.clipboardData) return;
      e.preventDefault();
      e.clipboardData.setData('text/plain', md);
      setStatus(tr('status.copiedLines', { count: md.split('\n').length }));
    } catch (err) { }
  }, [qnSelMarkdown]);

  const onDocCut = useCallback((e) => {
    const el = docRef.current;
    if (!el || readOnlyRef.current) return;
    try {
      const md = qnSelMarkdown();
      if (!md || !e.clipboardData) return;
      const r = qnSelectedLines(el);
      if (!r) return;
      e.preventDefault();
      e.clipboardData.setData('text/plain', md);
      /*
       * ⚠️ **删掉的必须正好等于复制出去的**（`qnDeleteSelectionUnits` 按同一套偏移删），
       * 绝不许「复制了片段却删了整行」—— 那是数据丢失。
       */
      qnPushStructUndo();
      qnDeleteSelectionUnits(el, r);
      qnAfterStruct();
    } catch (err) { }
  }, [qnSelMarkdown, qnPushStructUndo, qnAfterStruct]);

  /* ---- 粘贴：一律先 preventDefault 再自己插，绝不让浏览器直接落 DOM ---- */
  const onDocPaste = useCallback((e) => {
    const dt = e.clipboardData;
    if (!dt) return;
    if (readOnlyRef.current) { e.preventDefault(); setStatus(tr("status.readOnly")); return }

    const files = [];
    try {
      const items = dt.items || [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === 'file' && it.type && it.type.indexOf('image/') === 0) {
          const f = it.getAsFile();
          if (f) files.push(f);
        }
      }
    } catch (err) { }

    let text = '';
    try { text = dt.getData('text/plain') || '' } catch (err) { text = '' }
    let droppedHtmlImg = 0;
    if (!text) {
      let html = '';
      try { html = dt.getData('text/html') || '' } catch (err) { html = '' }
      if (html) { const c = htmlToText(html); text = c.text; droppedHtmlImg = c.dropped }
    }
    /* 只有外链图片、没有别的可插：不插，只提示一句 */
    if (!text && !files.length) {
      if (droppedHtmlImg) { e.preventDefault(); setStatus(tr("status.externalImage")) }
      return;
    }
    e.preventDefault();
    if (text.length > 16 * 1024 * 1024 || text.split(/\r?\n/).length > 200) {
      setStatus(tr("status.pasteTooLarge"));
      return;
    }

    const el = docRef.current;
    if (!el) return;

    const pasteSeq = loadSeqRef.current;
    const apply = (imgs) => {
      const docEl = docRef.current;
      if (!docEl || docEl !== el || pasteSeq !== loadSeqRef.current || readOnlyRef.current) return;
      if (deleteBusyRef.current || docRenderedSeqRef.current !== loadSeqRef.current) return;
      qnPushStructUndo();

      /* 有选区：先把选区覆盖到的内容清掉（首行留下，接上选区末尾之后的内容） */
      const r = qnSelectedLines(docEl);
      if (r) {
        const sText = qnReadLineInline(r.sLine);
        const eText = qnReadLineInline(r.eLine);
        const head = sText.slice(0, r.sOff);
        const tail = (r.eLine === r.sLine) ? sText.slice(r.eOff) : eText.slice(r.eOff);
        for (let i = 1; i < r.lines.length; i++) {
          const l = r.lines[i];
          if (l.parentNode) l.parentNode.removeChild(l);
        }
        qnClearLineContent(r.sLine);
        qnSetLineKind(r.sLine, 'text', false);
        qnAppendText(r.sLine, head + tail);
        qnFinishLine(r.sLine);
        qnPlaceCaretInLine(r.sLine, head.length);
      }

      const cur = qnCurrentLine(docEl);
      if (!cur) return;
      const line = cur.line;
      const off = cur.off;
      const kind = qnLineKind(line);
      const lineText = qnReadLineInline(line);
      /* 光标后面的内容先挪到下面一行，粘贴内容插在中间 */
      let tail = null;
      if (off < lineText.length) tail = qnSplitLineAt(line, off);

      const lines = pasteLines(text);
      let anchor = line;
      for (let i = 0; i < lines.length; i++) {
        if (i === 0) { qnAppendText(line, lines[0]); qnFinishLine(line); anchor = line; continue }
        const nl = qnInsertLineAfter(anchor, kind, false);
        qnDropBr(nl);
        qnAppendText(nl, lines[i]);
        qnFinishLine(nl);
        anchor = nl;
      }
      if (!lines.length) anchor = line;

      /* 图片：第一张插在光标处那一行，其余各占一行 */
      if (imgs.length) {
        for (let i = 0; i < imgs.length; i++) {
          const node = makeImgNode(imgs[i], scopeRef.current, (key, w) => qnAfterImgResize(key, w));
          if (i === 0) { qnAppendNode(anchor, node); qnFinishLine(anchor) }
          else {
            const nl = qnInsertLineAfter(anchor, 'text', false);
            nl.appendChild(node);
            qnFinishLine(nl);
            anchor = nl;
          }
        }
      }
      qnFinishLine(anchor);
      qnPlaceCaretInLine(anchor, qnReadLineInline(anchor).length);
      if (droppedHtmlImg) setStatus(tr("status.externalImage"));
      qnAfterStruct();
    };

    if (files.length) uploadImages(files).then(apply, () => apply([]));
    else apply([]);
  }, [qnPushStructUndo, qnAfterStruct, qnAfterImgResize, uploadImages]);

  /* ---- 重灌 DOM：只有「换文档 / 重载 / 撤销 / 另存为」才 +1（I2） ---- */
  useLayoutEffect(() => {
    if (!USE_SINGLE_EDITOR || !ready || !docRef.current || loadedSeq !== loadSeqRef.current) return;
    if (docRenderedSeqRef.current !== loadSeqRef.current) renderDoc(null);
    const sc = scrollRef.current, key = scope + ':' + rel;
    sc.scrollTop = noteOffsets.get(key) || 0;
    return () => { if (rel) rememberOffset(key, sc.scrollTop) };
  }, [docKey, ready, loadedSeq, scope, rel, renderDoc]);

  /* 原生编辑不会每次都触发 React 渲染。聚焦由 CSS 立即隐藏，失焦和程序改文档时按 DOM 重算。 */
  useLayoutEffect(() => {
    if (!USE_SINGLE_EDITOR) return;
    const el = docRef.current;
    const ph = phRef.current;
    if (!el || !ph) return;
    const sync = () => {
      const line = el.firstElementChild;
      const blank = !readOnly && el.childElementCount === 1 && line &&
        qnLineKind(line) === 'text' && !el.textContent.trim() && !qnHasInline(line);
      ph.style.display = blank ? '' : 'none';
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(el, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['data-kind'] });
    el.addEventListener('blur', sync);
    return () => { observer.disconnect(); el.removeEventListener('blur', sync) };
  }, [ready, readOnly, rel, scope]);

  /* 光标守卫：万一光标落进了勾选框（或它前面），把它挪回正文行首 */
  useEffect(() => {
    if (!USE_SINGLE_EDITOR) return undefined;
    const onSelChange = () => {
      try {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return;
        const r = sel.getRangeAt(0);
        const el = docRef.current;
        if (!el || !el.contains(r.startContainer)) return;
        const box = r.startContainer.nodeType === 1 && qnIsBoxEl(r.startContainer)
          ? r.startContainer
          : (r.startContainer.parentElement && r.startContainer.parentElement.closest
            ? r.startContainer.parentElement.closest('.qn-box') : null);
        if (!box) return;
        const line = qnLineOfNode(box);
        if (line) qnPlaceCaretInLine(line, 0);
      } catch (e) { }
    };
    document.addEventListener('selectionchange', onSelChange);
    return () => { try { document.removeEventListener('selectionchange', onSelChange) } catch (e) { } };
  }, []);

  /* 工具条那个「待办」按钮：单编辑框下认「光标所在的那一行」 */
  const qnToggleTodoAtCaret = useCallback(() => {
    const el = docRef.current;
    if (!el) return false;
    const cur = qnCurrentLine(el);
    if (!cur) return false;
    qnPushStructUndo();
    qnSetLineKind(cur.line, qnLineKind(cur.line) === 'todo' ? 'text' : 'todo', false);
    qnAfterStruct();
    return true;
  }, [qnPushStructUndo, qnAfterStruct]);

  /* 自定义快捷键（Alt+T）与工具条按钮都走这里：有跨行选区就整片一起转 */
  const qnToggleTodoSmart = useCallback((fallbackId) => {
    if (readOnlyRef.current || composingRef.current) return false;
    const el = docRef.current;
    if (USE_SINGLE_EDITOR && el) {
      const r = qnSelectedLines(el);
      if (r) {
        let allTodo = true;
        for (let i = 0; i < r.lines.length; i++) if (qnLineKind(r.lines[i]) !== 'todo') { allTodo = false; break }
        qnPushStructUndo();
        for (let i = 0; i < r.lines.length; i++) qnSetLineKind(r.lines[i], allTodo ? 'text' : 'todo', false);
        qnRestoreSelection(el, r);
        qnAfterStruct();
        setStatus(allTodo ? tr('status.todoRangeOff', { count: r.rows }) : tr('status.todoRangeOn', { count: r.rows }));
        return true;
      }
      return qnToggleTodoAtCaret();
    }
    toggleTodoAt(fallbackId);
    return true;
  }, [qnPushStructUndo, qnAfterStruct, qnToggleTodoAtCaret, toggleTodoAt]);

  /* 点勾选框一起勾：单编辑框下认「选区覆盖到的待办行」 */
  const qnToggleDoneSmart = useCallback((fallbackId) => {
    if (readOnlyRef.current || composingRef.current) return false;
    const el = docRef.current;
    if (USE_SINGLE_EDITOR && el) {
      const r = qnSelectedLines(el);
      if (r) {
        const todos = [];
        for (let i = 0; i < r.lines.length; i++) if (qnLineKind(r.lines[i]) === 'todo') todos.push(r.lines[i]);
        if (!todos.length) return true;
        let allDone = true;
        for (let i = 0; i < todos.length; i++) if (!qnLineDone(todos[i])) { allDone = false; break }
        qnPushStructUndo();
        for (let i = 0; i < todos.length; i++) qnSetLineKind(todos[i], 'todo', !allDone);
        qnRestoreSelection(el, r);
        qnAfterStruct();
        return true;
      }
      const cur = qnCurrentLine(el);
      if (cur && qnLineKind(cur.line) === 'todo') {
        qnPushStructUndo();
        qnSetLineKind(cur.line, 'todo', !qnLineDone(cur.line));
        qnAfterStruct();
        return true;
      }
      return true;
    }
    onToggleDone(fallbackId);
    return true;
  }, [qnPushStructUndo, qnAfterStruct, onToggleDone]);

  /* 键盘上只留三件事：撤销/重做的兜底、自定义快捷键（Alt+T）、Esc 关浮层。
     其余（方向键、Home/End、双击选词、Shift 扩选）全部交给浏览器。 */
  const onDocKeyDown = useCallback((e) => {
    if (composingRef.current || e.isComposing || e.keyCode === 229) return;   /* 合成期间一律不拦 */
    if (readOnlyRef.current) return;
    const mod = e.ctrlKey || e.metaKey;
    /*
     * ⚠️ 撤销为什么还要在 keydown 里兜一层：
     * 规范允许本插件在 `beforeinput` 的 historyUndo 里接管，但**浏览器只在原生撤销栈非空时
     * 才发这个事件**。而本插件自己 preventDefault 掉的跨块操作（拆行/建行/勾选/转待办）
     * 浏览器压根没做变更 → 原生栈是空的 → 按 Ctrl+Z 时**连 historyUndo 都不发**，
     * 本插件那套结构栈就永远轮不到。
     * 所以在 keydown 里兜一层：只有「本插件的结构栈确实更新」时才 preventDefault 自己撤，
     * 否则原样放行给浏览器（行内打字仍走原生栈）。
     */
    if (mod && !e.altKey && (e.key === 'z' || e.key === 'Z')) {
      if (e.shiftKey ? qnTryStructRedo() : qnTryStructUndo()) e.preventDefault();
      return;
    }
    if (mod && !e.altKey && (e.key === 'y' || e.key === 'Y')) {
      if (qnTryStructRedo()) e.preventDefault();
      return;
    }
    if (matchShortcut(e, cfgRef.current.shortcutTodo)) {
      e.preventDefault();
      qnToggleTodoSmart(null);
      return;
    }
    if (e.key === 'Escape') { setPop(''); setSel(null); return }
  }, [qnToggleTodoSmart, qnTryStructUndo, qnTryStructRedo]);

  /* ================= 组装 ================= */

  const menuBtn = h('button', {
    className: 'qn-icobtn' + (pop === 'menu' ? ' qn-on' : ''), title: tr("bar.settingsAndPos"),
    /* 标记这是浮层的触发按钮：点它时「点外部关闭」的监听要让路，不然会关了又被打开 */
    'data-qn-poptrigger': 'menu',
    onClick: () => setPop(pop === 'menu' ? '' : 'menu'),
  }, ICON.dots());

  const modeBtn = h('button', {
    className: 'qn-icobtn', title: mode === 'day' ? tr("bar.toSession") : tr("bar.toDay"),
    onClick: () => (mode === 'day' ? setMode2('session') : setMode2('day')),
  }, ICON.swap());

  const curRow = lastBlock ? blocks.filter((x) => x.id === lastBlock)[0] : null;
  const todoBtn = h('button', {
    disabled: filtered || readOnly || !ready,
    className: 'qn-icobtn' + (curRow && curRow.kind === 'todo' ? ' qn-on' : ''),
    title: tr('bar.todoTip', { shortcut: cfg.shortcutTodo || tr('bar.shortcutUnset') }),
    /* 单编辑框下没有「当前块」这个概念了，认的是**光标所在的那一行** */
    onClick: () => qnToggleTodoSmart(lastBlock),
  }, ICON.todo());

  const openFind = () => {
    setPop(''); setFinding(true);
    findRef.current?.select();
  };
  const closeFind = () => { setFinding(false); docRef.current?.focus({preventScroll:true}) };
  const findBtn = h('button', {
    className: 'qn-icobtn' + (finding ? ' qn-on' : ''), title: tr("bar.findTitle"), 'aria-label':tr("find.placeholder"),
    disabled: !ready || readOnly, onClick: finding ? closeFind : openFind,
  }, svg(['M10.6 6.8a3.8 3.8 0 1 1-7.6 0a3.8 3.8 0 1 1 7.6 0','M9.6 9.6L13 13']));

  const mid = mode === 'day'
    ? [
      h('button', { key: 'p', className: 'qn-icobtn qn-navprev', title: tr("bar.prevDay"), onClick: () => goDay(shiftKey(day, -1)) }, ICON.chevLeft()),
      h('button', { key: 'd', className: 'qn-daylabel' + (day === todayKey() ? ' qn-now' : ''), title: tr('bar.dayTitle', { day: day }), onClick: () => goDay(todayKey()) },
        h('span',{className:'qn-year'},day.slice(0,5)), day.slice(5), h('span',{className:'qn-week'},weekOf(day))),
      h('button', { key: 'n', className: 'qn-icobtn qn-navnext', title: tr("bar.nextDay"), onClick: () => goDay(shiftKey(day, 1)) }, ICON.chevRight()),
      h('button', {
        key: 'c', className: 'qn-icobtn' + (pop === 'cal' ? ' qn-on' : ''), title: tr("bar.pickDate"),
        /* 同上：这是日历浮层的触发按钮，点外部关闭的监听要放它过去 */
        'data-qn-poptrigger': 'cal',
        onClick: () => setPop(pop === 'cal' ? '' : 'cal'),
      }, ICON.cal()),
    ]
    : h('span', { className: 'qn-sesslabel', title: sessionId || '' }, sessionLabel);

  const bar = h('div', { className: 'qn-bar', ref: barRef, title: tr("bar.dragTip") },
    h('div', { className: 'qn-bar-left' }, menuBtn, modeBtn, todoBtn),
    h('div', { className: 'qn-bar-mid' }, mid),
    h('div', { className: 'qn-bar-right' }, findBtn),
  );

  /*
   * 占位「写点什么」只在**整篇完全为空**时显示。
   * 判据是「只有一块、而且那一块是空的」：新开的一篇就是这样；
   * 一旦按过回车（能堆空行了）或者写了任何字，占位就全部收起来，
   * 免得一堆空行每行都挂一句「写点什么」刷屏。
   */
  const docBlank = blocks.length === 1 && isEmptyParts(blocks[0].parts) && blocks[0].kind !== 'todo';
  const ph = docBlank ? tr("doc.placeholder") : '';

  /*
   * 单编辑框：整篇只有一个 contenteditable，行是它内部的普通块级 .qn-line。
   * React 在这里只渲染一个**空壳** + 一个独立的占位浮层；正文全部由 renderDoc 灌进去。
   * 这样打字期间 React 完全不参与，浏览器原生的跨行选择 / 撤销 / 输入法 / 双击选词全部可用。
   */
  const singleRows = (ready && USE_SINGLE_EDITOR)
    ? [
      h(DocHost, {
        key: 'doc',
        hostRef: docRef,
        readOnly: readOnly || filtered,
        onInput: onDocInput,
        onKeyDown: onDocKeyDown,
        onPaste: onDocPaste,
        onCopy: onDocCopy,
        onCut: onDocCut,
        onCompStart: () => { composingRef.current = true; qnBumpComp() },
        onCompUpdate: qnBumpComp,
        onCompEnd: qnEndComp,
        onPointerDown: onDocPointerDown,
        onBlur: () => { if (composingRef.current) qnEndComp() },
      }),
      h(ImageViewer, {key:'viewer', docRef, docKey:scope+':'+rel}),
      h('div', {
        key: 'ph', ref: phRef, className: 'qn-doc-ph', 'aria-hidden': true,
        style: { display: 'none' },
      }, tr("doc.placeholder")),
    ]
    : null;

  const rows = (ready && USE_SINGLE_EDITOR)
    ? singleRows
    : (ready
      ? blocks.map((b, bi) => h(Row, {
        key: b.id,
        block: b,
        scope: scope,
        readOnly: readOnly,
        placeholder: ph,
        focusReq: focusReq,
        /* 整行被完整选中的行加底色；字符级高亮由下面的 hlLayer / Highlight API 画 */
        selected: !!selFull[b.id],
        onInput: onInputBlock,
        onKeyDown: onKeyDown,
        onPaste: onPasteBlock,
        onResize: onResizePart,
        onFocus: setLastBlock,
        onToggle: onToggleDone,
        onFocusDone: onFocusDone,
      }))
      : failed ? h('button',{className:'qn-tbtn',onClick:()=>loadDoc(scope,rel)},tr("doc.reload")) : h('div', { className: 'qn-loading' }, tr("doc.loading")));

  /* 会话模式没有当前会话：只读 + 显眼提示，不许「能打字却存不进去」 */
  const roBanner = readOnly
    ? h('div', { className: 'qn-ro' }, tr("doc.readOnlyBanner"))
    : null;

  /* 字符级选择提示带：**单编辑框下用浏览器原生选区**，这条自建提示带只在旧路径用 */
  const selBar = (selActive && !USE_SINGLE_EDITOR)
    ? h('div', { className: 'qn-selbar' },
      tr('doc.selBar', { rows: selRangeRef.current.count, chars: selUnitsCount(blocks, sel), shortcut: cfg.shortcutTodo || 'Alt+T' }))
    : null;

  /* 浮层矩形兜底（浏览器没有 CSS Custom Highlight API 时用）：position:fixed，不吃鼠标事件 */
  const hlLayer = (hlRects && hlRects.length && createPortal && !USE_SINGLE_EDITOR)
    ? createPortal(h('div', { className: 'qn-hllayer' }, hlRects.map((r, i) => h('div', {
      key: 'hl' + i,
      className: 'qn-hlrect',
      style: {
        left: Math.round(r.left) + 'px',
        top: Math.round(r.top) + 'px',
        width: Math.round(r.width) + 'px',
        height: Math.round(r.height) + 'px',
      },
    }))), document.body)
    : null;

  /*
   * 用 pointerdown（不是 mousedown）：旧路径的框选要 pointerId + setPointerCapture。
   * **单编辑框下不挂它**：跨行选择、双击选词、Shift 扩选全部是浏览器原生的，
   * 再挂一层自建框选只会跟原生抢指针事件。
   */
  const body = h('div', {
    className: 'qn-scroll' + (USE_SINGLE_EDITOR ? ' qn-scroll-single' : '') + (filtered ? ' qn-filtered' : ''),
    ref: scrollRef,
    onPointerDown: USE_SINGLE_EDITOR ? undefined : onBodyDown,
  }, roBanner, rows);

  /* 外部改动三选一：重新载入 / 保留我的并覆盖 / 另存为新文件；另存为遇到重名时再多一步确认 */
  const targetExists = !!(conflict && conflict.targetExists);
  const conflictBox = conflict ? h('div', { className: 'qn-mask' },
    h('div', { className: 'qn-modal' },
      h('div', { className: 'qn-modal-title' }, targetExists ? tr("conflict.targetExistsTitle") : tr("conflict.title")),
      h('div', { className: 'qn-modal-msg' },
        targetExists
          ? tr('conflict.targetExists', { name: conflict.target || '' })
          : tr('conflict.message', {
            disk: conflict.bytes == null ? tr('conflict.unknownSize') : tr('conflict.bytes', { count: conflict.bytes }),
            mine: conflict.writeBytes == null ? tr('conflict.unknownSize') : tr('conflict.bytes', { count: conflict.writeBytes }),
          })),
      conflict.saveAs
        ? h('div', { className: 'qn-setrow' },
          h('span', { className: 'qn-setlab' }, tr("conflict.newName")),
          h('input', {
            className: 'qn-input', type: 'text', spellCheck: false,
            value: conflict.name || '',
            placeholder: saveAsDefaultName((mode === 'day' ? day : (sessionId || 'session')) + '-' + tr('save.copySuffix')),
            onChange: (e) => setConflict(saveAsNameInput(conflict, e.target.value)),
            onKeyDown: (e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); doSaveAs() } },
          }),
          h('button', { className: 'qn-tbtn', onClick: doSaveAs }, tr("settings.save")),
        )
        : null,
      (conflict.saveAs && conflict.error)
        ? h('div', { className: 'qn-modal-err', role: 'alert' }, conflict.error)
        : null,
      (conflict.saveAs && !String(conflict.name || '').trim())
        ? h('div', { className: 'qn-modal-hint' },
          tr('conflict.blankNameHint', { name: saveAsDefaultName((mode === 'day' ? day : (sessionId || 'session')) + '-' + tr('save.copySuffix')) }))
        : null,
      targetExists
        ? h('div', { className: 'qn-modal-foot' },
          h('button', { className: 'qn-mbtn', onClick: () => resolveConflict('cancel-saveas') }, tr("conflict.back")),
          conflict.target
            ? h('button', { className: 'qn-mbtn qn-mbtn-primary', onClick: doSaveAsOverwrite }, tr("conflict.overwriteTarget"))
            : null,
        )
        : h('div', { className: 'qn-modal-foot' },
          h('button', { className: 'qn-mbtn', onClick: () => resolveConflict('reload') }, tr("conflict.reload")),
          h('button', { className: 'qn-mbtn', onClick: () => resolveConflict('saveas') }, tr("conflict.saveAs")),
          h('button', { className: 'qn-mbtn qn-mbtn-primary', onClick: () => resolveConflict('keep') }, tr("conflict.keep")),
        ),
    )) : null;

  const panels = [
    pop === 'settings' ? h(Settings, { key: 's', cfg: cfg, onSaved: (c) => setCfg(safeCfg(c)), onClose: () => setPop('') }) : null,
    pop === 'cal' ? h(Calendar, { key: 'c', value: day, onPick: (k) => { setPop(''); goDay(k) } }) : null,
    pop === 'menu' ? h(Menu, { key: 'm', position, onPick: pickMenu, filtered, locked: !ready || readOnly }) : null,
  ];

  /*
   * 浮层外壳：只用来让「点外部关闭」的监听认得「点在浮层里」。
   * 它自己不定位、不占高度（里面那几个 .qn-pop 是绝对定位的），
   * 所以不会影响浮层原来摆的位置。
   */
  const popBox = pop ? h('div', { className: 'qn-popbox', ref: popBoxRef }, panels) : null;

  /* ---- 呈现方式：左栏内联 / 右栏原生卡片 / 右栏下部浮层 ---- */
  const style = { fontSize: (cfg.fontSize || 14) + 'px' };
  if (variant === 'left') style.height = (leftHeight >= 70 ? Math.round(leftHeight) + 'px' : 'min(40vh,340px)');

  const cls = 'qn-wrap' + (variant === 'left' ? ' qn-left' : (variant === 'tab' ? ' qn-tab' : ' qn-fixed'));

  const inner = h('div', { ref: panelRef, className: cls, style: style, onKeyDownCapture:e => {
    if (!ready || readOnly || pop || conflict || composingRef.current || e.nativeEvent.isComposing || e.keyCode === 229 || e.target.closest('dialog')) return;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'f') {
      e.preventDefault(); e.stopPropagation(); openFind();
    } else if (finding && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closeFind() }
  } },
    variant === 'left'
      ? h('div', { className: 'qn-topgrip', title: tr("grip.title"), onPointerDown: startHeightDrag })
      : (variant === 'float' && position === 'right-bottom'
        ? h('div', { className: 'qn-divider', title: tr("grip.divider"), onPointerDown: startSplitDrag })
        : null),
    bar,
    finding && ready ? h(NoteFind,{docRef,inputRef:findRef,close:closeFind,filtered}) : null,
    filtered ? h('button',{className:'qn-tbtn', onClick:() => setFiltered(false)},tr("filter.hidden")) : null,
    mode === 'day' && ready && !relOverride ? h(Yesterday,{day,onPick:goDay}) : null,
    selBar,
    body,
    status ? h('div', { className: 'qn-status' }, status) : null,
    popBox,
    conflictBox,
  );
  const tree = Boundary ? h(Boundary, { key: 'b' }, inner) : inner;

  const overlay = drag ? h('div', { className: 'qn-draglayer' },
    /*
     * **只画「不是当前位置」的落点框** —— 已经在左下档，就别再画一个「放到左下」的框，多余又让人困惑。
     *
     * ⚠️ 这里只影响**渲染**。**命中判定（hitZone）仍然用全部三个框**：
     * 否则「本来就在左下、拖动后松手还在左栏」会因为那个框没画而变成小窗。
     */
    ['left', 'right-full', 'right-bottom'].filter((k) => k !== position).map((k) => {
      const r = drag.zones[k];
      if (!r) return null;
      return h('div', {
        key: k,
        className: 'qn-zone' + (drag.zone === k ? ' qn-zone-on' : ''),
        style: { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' },
      }, h('span', { className: 'qn-zone-label' }, POS_LABEL[k]));
    }),
  ) : null;

  const dragLayer = overlay ? (createPortal ? createPortal(overlay, document.body) : overlay) : null;

  /*
   * 顶栏空白处盖一层「拖拽条」，挂在 body 上，绕开官方那棵子树。
   * **四档都生成**（只在整栏档生成的话，左下 / 右下 / 小窗三档的空白处按了没反应）。
   */
  const stripLayer = (createPortal && strips.length)
    ? createPortal(h(Fragment, null, strips.map((b, i) => h('div', {
      key: 'st' + i,
      className: 'qn-dragstrip',
      title: tr("strip.title"),
      style: { left: b.left + 'px', top: b.top + 'px', width: b.width + 'px', height: b.height + 'px' },
    }))), document.body)
    : null;

  if (variant === 'float' && createPortal) {
    /* 右栏下部：官方右栏只支持左右分栏，上下分不了，这一档只能用浮层贴在官方右栏下半部分 */
    return h(Fragment, null, createPortal(tree, document.body), dragLayer, stripLayer, hlLayer);
  }
  return h(Fragment, null, tree, dragLayer, stripLayer, hlLayer);
}

/* ------------------------------------------------------------------ */
/* 两个落点：左栏底部槽位（常驻）与官方右栏卡片正文                      */
/* ------------------------------------------------------------------ */

/**
 * 左栏底部槽位里的常驻壳。它一直在，所以由它负责：
 *   - 注册官方右栏的卡片类型；
 *   - 盯着官方右栏的可用性（展开/收起、全屏、矩形）；
 *   - 按当前位置决定自己显示成什么、官方那边开还是关。
 *
 * 一条铁规矩：**只有用户在界面上的主动操作**（拖顶栏、点菜单、点官方按钮）
 * 才允许改位置设置。官方那边量不到、开不出来，一律只影响这一次的显示。
 */
function LeftSlot(props) {
  const position = usePos();
  const [surf, setSurf] = useState(function () { return rightSurfaceRect() });
  const [tabOn, setTabOn] = useState(function () { return ourTabOpen() });
  const [host, setHost] = useState(null);          /* 本插件的卡片：'dock' 停靠 / 'float' 浮动 */
  useEffect(() => {
    if (position !== 'float' || host !== 'float') return;
    const remember = () => {
      try {
        const id = ourTabId();
        const frame = id && document.querySelector('[data-sidebar-right-tab="'+CSS.escape(id)+'"]')?.closest('[data-dockkit-float]');
        if (!frame) return;
        const rect = frame.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const value = JSON.stringify(normalizeFloatRect(rect));
        if (localStorage.getItem('dsh-quicknote.floatRect') !== value) localStorage.setItem('dsh-quicknote.floatRect',value);
      } catch (e) {}
    };
    const finish = e => { if (e.target.closest?.('[data-dockkit-float]')) remember() };
    window.addEventListener('pointerup',finish,true);
    window.addEventListener('pagehide',remember);
    return () => { window.removeEventListener('pointerup',finish,true); window.removeEventListener('pagehide',remember) };
  }, [host,position]);
  const [phase, setPhase] = useState('idle');      /* 小窗档：opening 正在拎起 / floating 已浮起 / failed 没拎起来 */
  /*
   * 宽限期：刚切档 / 刚打开页面时，官方那边还没把右栏或小窗撑出来，
   * 这期间不显示「回落」提示，免得闪一句没影的话。
   * 初值就是 true：页面刚加载时位置直接就是存档值，没有「位置变化」这个动作，
   * 若初值是 false，停在右栏两档刷新页面时会先闪一句错的回落提示。
   */
  const [grace, setGrace] = useState(true);

  /*
   * 位置一变，先把「上一档的残留状态」在这一帧里就清干净。
   * 放在渲染里做（React 的派生状态写法）：否则切换后的第一帧还带着旧值，
   * 会闪一句「官方小窗关掉了」这种没影的话。
   */
  const [posSeen, setPosSeen] = useState(position);
  if (posSeen !== position) {
    setPosSeen(position);
    setHost(null);
    setPhase(position === 'float' ? 'opening' : 'idle');
    setGrace(true);
  }

  /* 装载后先对账，再注册卡片类型 */
  useEffect(() => {
    reconcileG(ENV.ctx);
    if (getPos() !== position) bump();
    const dis = registerRightTab(ENV.ctx);
    return () => { if (typeof dis === 'function') { try { dis() } catch (e) { } } };
  }, []);

  /*
   * 盯着官方右栏：展开/收起、全屏、被拖宽，都要跟着变。
   *
   * 事件源：
   *   ① 官方 `openTabs.subscribe` + 挂在那块 DOM 上的 `ResizeObserver` + 窗口 resize，
   *      这三条已经覆盖「展开/收起/换实例/被拖宽」；
   *   ② 定时器只当**捡漏兜底**（RO 看不见「换了一个新实例」），间隔 3 秒；
   *   ③ 每次只查一次 `rightSurface()`。
   */
  useEffect(() => {
    /* 左下档不关心官方右栏，把量到的矩形清掉 */
    if (position === 'left') { setSurf(null); return undefined }
    let stopped = false;
    let ro = null;
    let observed = null;
    let pending = 0;
    const measureNow = () => {
      pending = 0;
      if (stopped) return;
      const s = rightSurface();                       /* 一次查询，矩形直接用它带回来的 */
      const el = s ? s.el : null;
      const r = s ? s.rect : null;
      setSurf(function (prev) { return sameRect(prev, r) ? prev : r });
      if (el === observed) return;
      observed = el;
      if (ro) { try { ro.disconnect() } catch (e) { } ro = null }
      if (el && typeof ResizeObserver !== 'undefined') {
        try { ro = new ResizeObserver(measure); ro.observe(el) } catch (e) { ro = null }
      }
    };
    /*
     * 性能：**不许在 ResizeObserver 回调里同步量 DOM**。
     * RO 回调跑在排版过程中，那时调 getBoundingClientRect / getComputedStyle 会强制立刻重排；
     * 拖右栏宽度时每帧一次，就成了「排版→量→改样式→再排版」的恶性循环（拖右栏最卡的就是这里）。
     * 统一走 rAF 合并：一帧最多量一次，且推到排版之后。
     * 代价只有一帧（约 16ms），肉眼看不出来，但「右栏收起跟着收起」照样是瞬间的。
     */
    const measure = () => { if (!stopped && !pending) { try { pending = requestAnimationFrame(measureNow) } catch (e) { measureNow() } } };
    measureNow();
    /*
     * 展开 / 收起要**立刻**反应，不能等定时器。
     *
     * 官方把开关状态写在 `[data-sidebar-right-session]` 的 `data-sidebar-right-open` 属性上，
     * 所以用 MutationObserver 只盯这两个属性的变化：收起/展开那一瞬间就重算（0 延迟）。
     * 定时器仍然留着，只当「官方以后换了实现、属性名变了」的兜底。
     */
    let mo = null;
    try {
      if (typeof MutationObserver !== 'undefined') {
        mo = new MutationObserver(function (muts) {
          for (let i = 0; i < muts.length; i++) {
            const t = muts[i].target;
            if (t && t.hasAttribute && t.hasAttribute('data-sidebar-right-session')) { measure(); return }
          }
        });
        mo.observe(document.body, {
          attributes: true, subtree: true,
          attributeFilter: ['data-sidebar-right-open', 'data-sidebar-right-panel'],
        });
      }
    } catch (e) { mo = null }
    const iv = setInterval(() => { if (!document.hidden) measure() }, 3000);
    window.addEventListener('resize', measure);
    let stopSub = null;
    try {
      const sr = srService();
      if (sr && sr.openTabs && typeof sr.openTabs.subscribe === 'function') stopSub = sr.openTabs.subscribe(measure);
    } catch (e) { }
    return () => {
      stopped = true;
      clearInterval(iv);
      window.removeEventListener('resize', measure);
      if (pending) { try { cancelAnimationFrame(pending) } catch (e) { } pending = 0 }
      if (ro) { try { ro.disconnect() } catch (e) { } }
      if (mo) { try { mo.disconnect() } catch (e) { } }
      if (typeof stopSub === 'function') { try { stopSub() } catch (e) { } }
    };
  }, [position]);

  /*
   * 盯着官方卡片：开没开、是停靠还是浮着。真源是官方打开清单，不是本插件自己的布尔值。
   * `openTabs.subscribe` 已经会在「开/关标签页」时立刻喊本插件，
   * 所以定时器只当兜底（3 秒）。
   */
  useEffect(() => {
    if (position === 'left') return undefined;
    let stopped = false;
    let previous = null;
    const check = () => {
      if (stopped) return;
      const service = srService();
      const row = ourTabRow(service);
      const open = !!row;
      if (!open && previous && getPos() === position) {
        try {
          const mounted = service.mounted?.getSnapshot?.();
          if (qnClosedFloat(position, previous, mounted, service.openTabs.getSnapshot())) {
            previous = null;
            setPos('left');
            return;
          }
        } catch (err) { /* 服务切换中不猜测关闭 */ }
      }
      previous = row;
      setTabOn(function (prev) { return prev === open ? prev : open });
      const id = open ? ourTabId() : null;
      const h2 = id ? tabHostOf(id) : null;
      setHost(function (prev) { return prev === h2 ? prev : h2 });
    };
    check();
    const iv = setInterval(() => { if (!document.hidden) check() }, 3000);
    let stopSub = null;
    try {
      const sr = srService();
      if (sr && sr.openTabs && typeof sr.openTabs.subscribe === 'function') stopSub = sr.openTabs.subscribe(check);
    } catch (e) { }
    return () => {
      stopped = true;
      clearInterval(iv);
      if (typeof stopSub === 'function') { try { stopSub() } catch (e) { } }
    };
  }, [position]);

  /*
   * 离开上一档时的收尾：先把浮着的小窗送回停靠，再关掉本插件的官方卡片。
   * 这个 effect 必须排在「进入新档」那个之前，React 按声明顺序跑，先收尾再开新的。
   * 只在「位置真的换了」时动手：插件热更新导致的卸载不算用户切档，不动官方卡片。
   */
  const prevPosRef = useRef(position);
  useEffect(() => {
    const prev = prevPosRef.current;
    prevPosRef.current = position;
    if (prev === position) return;
    const ctx = ENV.ctx;
    try {
      const id = ourTabId();
      if (id && tabHostOf(id) === 'float') dockOurTab(ctx);   /* 浮着的小窗先送回停靠 */
    } catch (e) { }
    /*
     * 新档不需要官方卡片（左下、右下）才把它关掉；
     * 右栏整栏 / 小窗两档都要用同一张卡片，留着别关了又开，免得闪一下。
     */
    if (position === 'left' || position === 'right-bottom') closeRightTab(ctx);
  }, [position]);

  /*
   * 进入当前档：只在「刚切过来」的那一次尝试把官方那边开起来，
   * 之后一律尊重用户 —— 用户把右栏收起或把卡片关掉，本插件只回落显示 + 提示一句，
   * 不反复抢开、也绝不把位置改掉。
   */
  useEffect(() => {
    const ctx = ENV.ctx;
    let stopped = false;
    let timer = null;
    let tries = 0;
    if (getPos() !== position) return undefined;
    /* 宽限期：官方右栏从「展开」到真的撑出宽度有一两秒，这期间别急着回落 */
    const graceTimer = setTimeout(function () { setGrace(false) }, 3000);

    if (position === 'left') return () => { clearTimeout(graceTimer) };
    if (position === 'right-bottom') {
      /* 右下要的是「官方右栏那一列」显示出来，好让本插件贴在它下半部分 */
      diag('right-open', 'right-bottom ' + ensureRightOpen(ctx));
      return () => { clearTimeout(graceTimer) };
    }
    if (position === 'right-full') {
      diag('right-open', 'right-full ' + ensureRightOpen(ctx));
      const attempt = () => {
        if (stopped) return;
        if (openRightTab(ctx)) { setPhase('tab'); setTabOn(true); return }
        tries++;
        if (tries < 6) timer = setTimeout(attempt, 400);
        else diag('tab-open', tr('diag.tabOpen.gaveUp', { count: tries }));
      };
      attempt();
      return () => {
        stopped = true;
        clearTimeout(graceTimer);
        if (timer) { try { clearTimeout(timer) } catch (e) { } }
      };
    }
    /* float：先让官方卡片存在，再等它出现在打开清单里，然后拎成小窗 */
    diag('right-open', 'float ' + ensureRightOpen(ctx));
    const attempt = () => {
      if (stopped) return;
      if (openRightTab(ctx) && floatRightTab(ctx, floatRectFromSurface())) {
        setPhase('floating');
        setHost('float');      /* 刚拎起来的，直接认；官方那边真变了，1 秒内的巡检会改回来 */
        return;
      }
      tries++;
      if (tries < 8) timer = setTimeout(attempt, 350);
      else { setPhase('failed'); diag('float', tr('diag.float.gaveUp', { count: tries })); }
    };
    attempt();
    return () => {
      stopped = true;
      clearTimeout(graceTimer);
      if (timer) { try { clearTimeout(timer) } catch (e) { } }
    };
  }, [position]);

  /*
   * ⚠️ 位置设置只许从「用户拖拽落点」和「菜单里点选」两条路进来。
   *
   * 官方侧边栏展开/收起、面板被关、状态抖动、窗口 resize —— 一律只影响「临时怎么显示」。
   * `host` 是**量 DOM** 得到的（`.qn-doc` 的祖先里有没有 `[data-dockkit-float]`），
   * 官方重渲染、切换会话、面板收起/展开的那一瞬间它都会抖 —— 抖一下就误判成「用户点了停靠」，
   * 位置就会自己从左边跳到右边、从右边跳到左边。
   * 用户真点了官方「停靠」→ 官方面板自己会变成停靠标签页，本插件照样显示（见下面的 hidden 分支），
   * 但**位置设置一个字都不改**。
   */

  /* 位置落地后的诊断脚印 */
  const variant = (position === 'right-bottom' && !!surf) ? 'float' : 'left';
  let hint = '';
  let hidden = false;
  /*
   * ⚠️⚠️ **右栏两档：官方右栏不在 = 跟着收起（hidden），绝不回落到左栏**。
   *
   * 各档怎么落地：
   *   - right-full   ：`hidden` **恒为 true**。
   *        · 官方右栏开着 → 由**官方标签页**显示正文（`RightTabPanel` 看到 `G.inline=false` 就挂载）；
   *        · 右栏被收起 → 那个官方标签页本身跟着藏起来，所以本插件什么都不用做，面板**自然跟着收起**；
   *        · 标签页被关 / 宽限期 / 全屏 → 同样 hidden。
   *        右栏一展开，它又自然回来。**位置设置全程一个字都不动。**
   *   - right-bottom ：`hidden = !surf`。它是自绘浮层，得有「右栏那一列」才能贴；
   *        量不到右栏（收起 / 还没撑出来）→ 跟着收起。
   *   - float（小窗）：照旧，不受此条影响。
   *
   * `hint` 只进诊断脚印（`pos-apply`）—— 这两档 hidden 之后面板不挂载，状态条不会显示它。
   * 文案里**不许再提「显示在左栏」**。
   */
  if (position === 'right-bottom') {
    if (!surf) {
      hidden = true;                     /* 右栏不在 → 跟着收起，不回落到左栏 */
      hint = grace ? tr("hint.openingRight") : tr("hint.rightCollapsed");
    }
  } else if (position === 'right-full') {
    hidden = true;                       /* 官方标签页自己会显示；右栏收起就跟着一起藏 */
    if (!surf && !rightFullscreen()) {
      hint = grace
        ? tr("hint.openingRight")
        : (tabOn ? tr("hint.rightCollapsed")
          : tr("hint.tabClosed"));
    }
  } else if (position === 'float') {
    /*
     * 正文在官方小窗里（host='float'），或者用户自己点了官方面板上的「停靠」把它变成
     * 停靠标签页（host='dock'）—— 两种都由**官方那边自己显示**，本插件不抢、也不改位置设置。
     */
    if (host === 'float' || host === 'dock') hidden = true;
    else if (phase === 'opening' || grace) hint = tr("hint.openingFloat");
    else hint = tr("hint.floatClosed");
  }

  useEffect(() => {
    /* 脚印。标签用「 | …」分隔；右栏两档写的是「跟着收起」，不再出现「回落」。左栏档没有 hint。 */
    diag('pos-apply', position + ' → ' + (hidden ? tr("diag.pos.official") : variant) + (hint ? ' | ' + hint : ''));
  }, [position, variant, hidden, hint]);

  /*
   * 左栏收起成一个窄条时，槽位只能放一个图标按钮，塞整个面板会把左栏撑坏。
   * 这种情况不算「左栏里有一份编辑器」，所以不算 inline。
   */
  const narrow = !!(props && props.wide === false && variant === 'left' && !hidden);

  /*
   * 「现在左栏里是不是有一份编辑器」—— 官方卡片那份 RightTabPanel 看到 true 就真的卸载自己，
   * 同一时刻只留一份编辑器，才不会出现「藏着旧内容的那份把新内容盖回去」。
   *
   * 这个判定在**渲染期就同步写下去**（只是给模块级对象赋个值，不 setState、不通知，
   * 所以不会造成「渲染中改状态」那种死循环）：这样同一次提交里排在后面渲染的那份，
   * 一读就是新值，直接不挂载。
   *
   * 万一官方卡片那份排在前头、已经按旧值渲染了，下面这个 layout effect 会在
   * **浏览器画出来之前**喊一声让所有人重渲染收敛掉 —— 用户既看不到、也点不到
   * 那两份并存的瞬间。
   */
  const inlinePanel = !hidden && !narrow;
  G.inline = inlinePanel;
  const inlineSeenRef = useRef(inlinePanel);
  useLayoutEffect(() => {
    if (inlineSeenRef.current === inlinePanel) return;
    inlineSeenRef.current = inlinePanel;
    bump();
  }, [inlinePanel]);

  /* 常驻的隐形锚点：不管当前是哪一档都挂在官方左栏槽位里，专门用来量「官方左栏那一列」 */
  const anchor = h('div', {
    key: 'leftanchor', className: 'qn-leftanchor',
    ref: (el) => { G.leftAnchor = el || null },
  });

  if (narrow) {
    /*
     * 左栏被收成窄条（放不下整个面板）时只显示一个图标。
     *
     * ⚠️ **点它只展开左栏，绝不改位置设置**：调官方接口 `ctx.layout.toggleSidebar()` 把左栏展开。
     *
     * 官方接口出处：`@deepseek-ai/dsh-client-ui-layout/lib/types/client/service.d.ts:39`（`ILayout.toggleSidebar`）。
     * 拿不到服务时**什么都不做**（不抛错、更不改位置）。
     */
    return h(Fragment, null, anchor, h('div', { className: 'qn-rail-row' }, h('button', {
      type: 'button', className: 'qn-narrow', title: tr("narrow.title"), 'aria-label': tr('narrow.title'),
      onClick: () => {
        try {
          const ctx = ENV.ctx;
          const layout = ctx && typeof ctx.get === 'function' ? ctx.get('layout') : null;
          if (layout && typeof layout.toggleSidebar === 'function') layout.toggleSidebar();
          else diag('narrow', tr("diag.narrow.noApi"));
        } catch (e) { diag('narrow', tr('diag.narrow.threw', { detail: (e && e.message) || e })) }
      },
    }, railEditIcon())));
  }
  if (hidden && !ourTabOpen() && !grace) {
    const collapsed = props?.wide === false;
    const findButton = h('button', {
      type: 'button', className: 'qn-narrow', title: tr("narrow.find"), 'aria-label': tr("narrow.find"),
      onClick: () => {
        if (ourTabOpen()) return;
        setPos('left');
        if (props?.wide === false) ENV.ctx?.get?.('layout')?.toggleSidebar?.();
      },
    }, railEditIcon());
    return h(Fragment, null, anchor, collapsed ? h('div', { className: 'qn-rail-row' }, findButton) : findButton);
  }
  if (hidden) return h(Fragment, null, anchor);
  return h(Fragment, null, anchor, h(NotePanel, {
    variant: variant,
    wide: props && props.wide,
    rightRect: variant === 'float' ? surf : null,
    hint: hint,
  }));
}

/**
 * 官方右栏那一格卡片里的正文。整栏档和小窗档的正文都长在这里。
 *
 * 回落显示（官方右栏被收起、卡片被关掉）时，左栏那份内联面板会顶上来，
 * 这时这里必须**真的卸载**：官方卡片设了 keepMounted，光隐藏的话那份编辑器
 * 会一直挂着收起前的旧内容，重新可见后一敲字就把新内容覆盖回文件。
 *
 * `G.inline` 是 LeftSlot 在**渲染期**同步写下的（不是等 effect），
 * 所以同一次提交里只有一份编辑器；万一排在前头读到旧值，也会在画出来之前收敛掉。
 */
function RightTabPanel() {
  const position = usePos();
  if (position !== 'right-full' && position !== 'float') return null;
  if (G.inline) return null;
  return h(NotePanel, { variant: 'tab' });
}

/* ------------------------------------------------------------------ */
/* 样式：横线只画 UI 的布局分隔，不画每一行                              */
/* ------------------------------------------------------------------ */

/* 外观一律走官方主题 token，不写死任何深浅色：亮色/暗色两套自动都对 */
const L = 'var(--dsw-alias-border-l2)';            /* 常规边框 */
const L4 = 'var(--dsw-alias-border-l4)';           /* 分割线 */
const HOVER = 'var(--dsw-alias-interactive-bg-hover)';
const ACTIVE = 'var(--dsw-alias-interactive-bg-active)';
const TXT2 = 'var(--dsw-alias-label-secondary)';
const TXT3 = 'var(--dsw-alias-label-tertiary)';
const BRAND = 'var(--dsw-alias-brand-primary)';
const OK = 'var(--dsw-alias-state-success-primary)';
const ON_BRAND = 'var(--dsw-alias-bg-base)';       /* 压在品牌色上的字，明暗两套都是对的那个 */
const R_SM = 'var(--dsw-radius-sm)';
const R_MD = 'var(--dsw-radius-md)';
const R_LG = 'var(--dsw-radius-lg)';
const FS2 = 'var(--dsh-content-font-size-secondary,13px)';
const FS1 = 'var(--dsh-content-font-size,14px)';
const DUR = 'var(--ds-transition-duration-fast,.1s)';
const EASE = 'var(--ds-ease-in-out,cubic-bezier(.4,0,.2,1))';
const FADE = 'transition:background ' + DUR + ' ' + EASE + ',border-color ' + DUR + ' ' + EASE + ',color ' + DUR + ' ' + EASE + ';';

const css = [
  /* 底座：字体、字号、字色都跟着官方主题走；正文那一档的字号由设置里的 cfg.fontSize 从行内盖上去 */
  '.qn-wrap{display:flex;flex-direction:column;min-height:0;box-sizing:border-box;position:relative;',
  'font-family:var(--dsw-font-family);font-size:' + FS1 + ';',
  'color:var(--dsw-alias-label-primary);overflow:hidden;}',
  /* 焦点环照官方那套写法：宽度 + 颜色两个 token */
  '.qn-wrap :focus-visible{outline-color:var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));',
  'outline-width:var(--dsw-focus-ring-width);}',
  /* 左栏档：不要外框、不要阴影，只有上下两条布局横线，上边那条同时是改高度的把手 */
  '.qn-left{width:100%;flex:none;margin:0;border-bottom:1px solid ' + L4 + ';}',
  '.qn-topgrip{flex:none;height:5px;cursor:ns-resize;position:relative;}',
  '.qn-topgrip:before{content:"";position:absolute;left:0;right:0;top:2px;height:1px;background:' + L4 + ';}',
  '.qn-topgrip:hover:before{background:' + BRAND + ';}',
  '[data-sidebar-right-session][data-qn-reserve]{box-sizing:border-box!important;padding-bottom:var(--qn-reserved)!important;}',
  '[data-sidebar-right-session][data-qn-reserve]>[class*="panelBody"]{min-height:0!important;max-height:100%!important;overflow:auto;}',
  '.qn-fixed{position:fixed;z-index:2147482000;visibility:hidden;border:0;box-shadow:none;}',
  '.qn-fixed,.qn-tab{isolation:isolate;background-color:Canvas;background-image:linear-gradient(var(--dsw-alias-bg-layer-2),var(--dsw-alias-bg-layer-2));}',
  /* 左栏槽位里那个常驻的隐形锚点：只用来量「官方左栏那一列」的矩形，不占地方、不吃鼠标 */
  '.qn-leftanchor{position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;}',
  /* 右栏原生卡片与小窗：填满官方给的那一格，不画自己的边框和底色 */
  '.qn-tab{width:100%;height:100%;flex:1 1 auto;min-height:0;}',
  '.qn-loading{font-size:' + FS2 + ';color:' + TXT3 + ';padding:6px 2px;}',
  /* 左栏收成窄条时，槽位只放得下一个图标按钮 */
  '.qn-narrow{display:flex;align-items:center;justify-content:center;width:24px;height:24px;padding:0;',
  'border:0;border-radius:' + R_SM + ';background:transparent;color:' + TXT2 + ';cursor:pointer;' + FADE + '}',
  '.qn-narrow:hover{background:' + HOVER + ';color:var(--dsw-alias-label-primary);}',
  /* Only wrap the shared footer while our collapsed entry is present. Other actions keep their own row. */
  'div:has(>[data-slot="sidebar.footer.action"] .qn-rail-row){flex-wrap:wrap;width:56px;justify-content:center;}',
  '.qn-rail-row{display:flex;order:-1;flex:0 0 100%;justify-content:center;align-items:center;height:48px;}',
  '.qn-rail-row>.qn-narrow{width:36px;height:36px;border-radius:10px;color:var(--dsw-alias-label-primary);}',

  /* 顶栏：三列，中间那列真正居中；下面一条横线是布局分隔（官方标签条也是 28px 高） */
  '.qn-bar{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:2px;flex:none;height:30px;touch-action:none;',
  'padding:0 .25em;border-bottom:1px solid ' + L4 + ';cursor:grab;user-select:none;}',
  '.qn-bar:active{cursor:grabbing;}',
  '.qn-bar-left{justify-self:start;display:flex;align-items:center;gap:1px;}',
  '.qn-bar-mid{justify-self:center;display:flex;align-items:center;gap:1px;min-width:0;}',
  '.qn-bar-right{justify-self:end;display:flex;align-items:center;}',
  '.qn-icobtn{display:flex;align-items:center;justify-content:center;width:22px;height:22px;padding:0;',
  'border:0;border-radius:' + R_SM + ';background:transparent;color:' + TXT2 + ';cursor:pointer;' + FADE + '}',
  '.qn-icobtn svg{display:block;}.qn-bar .qn-icobtn{flex:none;box-sizing:border-box;min-width:0;min-height:0;}.qn-bar .qn-ico{flex:none;width:16px;height:16px;}',
  '.qn-icobtn:hover{background:' + HOVER + ';color:var(--dsw-alias-label-primary);}',
  '.qn-icobtn.qn-on{background:' + ACTIVE + ';color:var(--dsw-alias-label-primary);}',
  '.qn-icobtn.qn-danger:hover{background:color-mix(in srgb,' + 'var(--dsw-alias-state-error-primary) 18%,transparent);',
  'color:var(--dsw-alias-state-error-primary);}',
  '.qn-daylabel{display:flex;align-items:center;justify-content:center;height:22px;padding:0 4px;',
  'border:0;border-radius:' + R_SM + ';background:transparent;color:inherit;',
  'font-size:' + FS2 + ';font-variant-numeric:tabular-nums;cursor:pointer;white-space:nowrap;' + FADE + '}',
  '.qn-daylabel:hover{background:' + HOVER + ';}',
  '.qn-sesslabel{font-size:' + FS2 + ';color:' + TXT2 + ';max-width:11em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;}',

  /* 正文：行与行之间不画线；左右各留半个字符，不顶到边界线上 */
  '.qn-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden;padding:2px .5em 8px;scrollbar-width:thin;}',
  '.qn-scroll::-webkit-scrollbar{width:7px;}',
  '.qn-scroll::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2);border-radius:4px;}',
  '.qn-scroll::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-scrollbar-hover-l2);}',

  /* ================= 单编辑框（整篇一个 contenteditable） ================= */
  /*
   * 为什么勾选框放**行尾**、并且**绝对定位到左侧留白区**：
   *   放行首的话，光标可以落在它**前面**（DOM 偏移 0 就在它之前）——
   *   一打字文字就跑到勾选框前面去了；按退格还可能把勾选框本身删掉。
   *   放最后 + 脱离文档流之后，正文从 padding-left 开始，光标偏移 0 天然就是
   *   「正文最前面」，**不存在「在勾选框前面」这个位置**；而且它不参与原生选区，
   *   不会出现「选中一片文字、勾选框被涂成蓝色」。
   */
  '.qn-scroll-single{padding:0;position:relative;}',
  '.qn-doc{outline:none;white-space:pre-wrap;word-break:break-word;line-height:1.5;',
  'padding:2px .5em 8px 18px;min-height:100%;box-sizing:border-box;cursor:text;}',
  '.qn-doc:not(.qn-ro)>.qn-line::before{content:"";position:absolute;left:-18px;top:0;width:18px;height:1.5em;cursor:grab;opacity:0;color:'+TXT3+';background:radial-gradient(circle,currentColor 1.25px,transparent 1.5px) left 4px center/5px 5px repeat;background-clip:content-box;box-sizing:border-box;padding:max(0px, .75em - 7.5px) 4px;}',
  '.qn-doc:not(.qn-ro)>.qn-line:hover::before{opacity:1}.qn-doc:not(.qn-ro)>.qn-line:active::before{cursor:grabbing;color:'+BRAND+';}',
  '.qn-doc.qn-ro{cursor:default;}',
  /* 行：块级、无内外边距；空行也有高度（配合行内 <br> 占位，两条一起上最稳） */
  '.qn-line{position:relative;margin:0;padding:0;min-height:1.5em;}',
  /* 待办行：左边留出 22px 给勾选框 */
  '.qn-line[data-kind="todo"]{padding-left:22px;}',
  /* 已勾选的行：整行划线 + 变淡 */
  '.qn-line[data-done="1"]{text-decoration:line-through;color:' + TXT3 + ';opacity:.65;}',
  /*
   * 勾选框：12×12 的可见方框 + 22×22 的命中区（用 ::after 撑开，视觉不变）。
   *
   * ⚠️ **锚「行框底」而不是行框顶**（`bottom: calc(0.75em - 尺寸/2)`），这是对齐的关键：
   *
   *   - 纯文字行：行高 1.5em，文字在这一行里是**垂直居中**的 → 文字中心离行框底正好 0.75em。
   *     所以「框中心 = 行框底往上 0.75em」就与文字中心重合。
   *   - 有图的行：图片 `vertical-align:text-bottom`（见下面 .qn-imgobj），
   *     于是**文字的底边 = 图片的底边 = 行框底**，文字中心离行框底是「半个文字高」，
   *     与 0.75em 只差约 1px，落在验收要求的 ±1px 内。
   *
   * **为什么用 em 而不是写死像素**：换字号（设置里能调）时行高按 em 缩放，
   * `0.75em` 跟着走，勾选框与文字的相对位置不变。写死 `top:2px` 那种做法换字号就会偏。
   * 方框尺寸抽成 `--qn-box-size`，位置全用它算，以后改大小不用改两处。
   */
  '.qn-box{--qn-box-size:12px;position:absolute;left:0;top:auto;',
  'bottom:calc(0.75em - var(--qn-box-size) / 2);',
  'width:var(--qn-box-size);height:var(--qn-box-size);box-sizing:border-box;',
  'border:1px solid ' + TXT3 + ';border-radius:3px;background:transparent;cursor:pointer;' + FADE + '}',
  '.qn-box:after{content:"";position:absolute;left:-5px;top:-5px;right:-5px;bottom:-5px;}',
  '.qn-box:hover{border-color:' + TXT2 + ';}',
  '.qn-box.qn-on{border-color:' + OK + ';background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 16%,transparent);}',
  '.qn-box.qn-on:before{content:"";position:absolute;left:3px;top:0.5px;width:4px;height:7px;',
  'border-right:1.5px solid ' + OK + ';border-bottom:1.5px solid ' + OK + ';transform:rotate(42deg);}',
  /*
   * 行内图片：`vertical-align:text-bottom` —— **文字底边与图片底边齐平**。
   *
   * 为什么是 text-bottom 而不是 top/bottom：
   *   - `top`：图片顶贴行框顶，文字在行框**顶**，图片往下伸出几十像素 → 文字底 − 图片底为负。
   *   - `bottom`：图片底贴行框底，但文字仍被撑在行框**顶**（行内文字永远贴着基线走）→ 还是差一个「图片高 − 文字高」。
   *   - `text-bottom`：图片底对齐**父元素字体内容区的底**，也就是文字的**底边**。
   *     两条基线一致 → 差值 0。这是唯一能纯 CSS 做到「文字底 = 图片底」的取值。
   *
   * 约束：图片仍是行内 `contenteditable=false` 原子元素，四角拖拽改宽度照旧；
   * 它不会被裁切、也不会溢出到别的行（行框会跟着长高）。
   */
  '.qn-doc .qn-imgobj{vertical-align:text-bottom;}',
  /* 整篇完全为空时的占位；单独一层浮层，免得跟 React 管的 className 打架 */
  '.qn-doc-ph{position:absolute;left:18px;top:2px;font-size:' + FS1 + ';color:' + TXT3 + ';pointer-events:none;}',
  /* 单编辑框下浏览器原生选区就该是官方那套颜色（与跨行高亮同一组 token） */
  '.qn-doc ::selection{background:var(--dsw-alias-bg-document-selection);color:var(--dsw-alias-label-primary-inverted);}',

  '.qn-row{display:flex;align-items:flex-start;gap:2px;min-height:22px;}',
  /*
   * ⚠️ **整行不许铺底**：
   * 选中的表现**只落在被选到的那些字符上**（下面的 ::highlight / 浮层矩形），
   * 整行既不能有背景色、也不能有左边那条竖线。
   * `.qn-row-sel` 这个类与 Row 的 selected prop 保留着，但**不带任何视觉产出**。
   */
  '.qn-row-sel{}',
  /*
   * 字符级选中高亮，**首选 CSS Custom Highlight API**：它不改 DOM，最适合跨独立编辑框。
   * 名字 `qn-sel` 与代码里的 `HL_NAME` 一致。
   *
   * 颜色用**官方文档选中色 + 官方反色文字**，亮暗两套自动跟随，一个字都不写死：
   *   --dsw-alias-bg-document-selection  官方文档选中底色（浅色为 color-mix(in srgb,#3b82f6 40%,transparent)，官方蓝）
   *   --dsw-alias-label-primary-inverted 压在选中底上的文字色（浅色为 #fff，即「选中字变白」）
   * 这两条与下面浮层兜底那条**必须保持一致**（两条渲染路径颜色一致）。
   */
  '::highlight(' + HL_NAME + '){background-color:var(--dsw-alias-bg-document-selection);',
  'color:var(--dsw-alias-label-primary-inverted);}',
  /* 浮层矩形兜底：浏览器没有 Highlight API 时用，position:fixed + 不吃鼠标事件 */
  '.qn-hllayer{position:fixed;inset:0;z-index:2147482000;pointer-events:none;}',
  '.qn-hlrect{position:fixed;pointer-events:none;border-radius:2px;',
  'background:var(--dsw-alias-bg-document-selection);}',
  /* 拖动框选期间禁掉原生选字：否则浏览器的蓝底会和本插件的高亮叠在一起、看着很脏 */
  '.qn-seldrag .qn-edit{user-select:none;}',
  '.qn-seldrag{cursor:default;}',
  /* 选择提示带：只留一行次要色文字，**不要灰块** */
  '.qn-selbar{flex:none;padding:3px 8px;font-size:' + FS2 + ';line-height:1.5;',
  'color:' + TXT2 + ';background:transparent;border-bottom:1px solid ' + L4 + ';}',
  /*
   * 勾选框：命中区 22×22，看得见的方框还是 12×12。
   *
   * **锚「行框底」而不是行框顶**（`bottom:2px`）—— 这是关键。
   *    - 纯文字行：行框高度就是 1.5em，上下都离行框边 2px，锚顶和锚底结果一样，都对得上文字。
   *    - **有图有字**：图片是 `vertical-align:bottom`（见下面 .qn-imgobj），图片底对齐行框底，
   *      图片高 H 就把行框向上撑到 H，**基线被压到离行框顶约 H 的位置，坐在基线上的文字
   *      跟着落到行框底部**。这时锚顶（≈行顶 + 12px）离文字差了整整一个图片高，
   *      而锚底（≈行框底 − 2px − 半行高）正好落在文字那条带子上。
   *    - 纯图片行：没有文字，单独用下面 `.qn-imground` 那条整行居中。
   *
   * align-self:stretch 是必须的：勾选框是绝对定位，.qn-gutter 里没有在流里的内容，
   * 不撑开的话它的高度是 0，「纯图片行整行居中」那条规则（top:0;bottom:0）就会失效。
   */
  '.qn-gutter{flex:none;width:22px;position:relative;align-self:stretch;}',
  '.qn-check{position:absolute;left:0;top:auto;bottom:2px;width:22px;height:1.5em;padding:0;border:0;background:transparent;',
  'font-size:inherit;color:' + OK + ';cursor:pointer;display:flex;align-items:center;justify-content:center;' + FADE + '}',
  '.qn-check:before{content:"";position:absolute;left:5px;top:50%;margin-top:-6px;width:12px;height:12px;box-sizing:border-box;',
  'border:1px solid ' + TXT3 + ';border-radius:3px;background:transparent;}',
  '.qn-check:hover:before{border-color:' + TXT2 + ';}',
  '.qn-check.qn-on:before{border-color:' + OK + ';background:color-mix(in srgb,var(--dsw-alias-state-success-primary) 16%,transparent);}',
  '.qn-check .qn-ico{position:relative;z-index:1;}',
  /* 一行只有图片、没有文字：没有文字基线可对，勾选框就整行居中 */
  '.qn-row.qn-imground .qn-check{top:0;bottom:0;height:auto;}',
  '.qn-content{flex:1;min-width:0;}',
  '.qn-edit{outline:none;white-space:pre-wrap;word-break:break-word;line-height:1.5;padding:2px 0;min-height:1.5em;}',
  '.qn-edit.qn-empty:not(:focus-within):before{content:attr(data-ph);color:' + TXT3 + ';pointer-events:none;}',
  '.qn-doc:focus-within ~ .qn-doc-ph{display:none!important;}',
  '.qn-edit.qn-done{text-decoration:line-through;color:' + TXT3 + ';opacity:.65;}',
  '.qn-edit.qn-ro{cursor:default;}',
  /* 会话模式没有会话时的提示条：显眼但不刺眼（沿用状态条那套配色） */
  '.qn-ro{margin:2px 4px 6px;padding:6px 8px;border-radius:' + R_SM + ';font-size:' + FS2 + ';line-height:1.5;',
  'color:var(--dsw-alias-state-warn-label);background:var(--dsw-alias-bg-layer-3);border:1px solid ' + L + ';}',

  /* 行内图片对象 */
  '.qn-imgobj{position:relative;display:inline-block;vertical-align:bottom;max-width:100%;margin:1px .3em;line-height:0;}',
  '.qn-imgobj-img{display:block;max-width:100%;height:auto;cursor:zoom-in;}',
  '.qn-wrap{container-type:inline-size;}.qn-wrap .qn-pop{max-height:calc(100% - 32px);overflow:auto;box-sizing:border-box;}',
  '.qn-wrap .qn-now{color:'+BRAND+';}.qn-week{margin-left:.4em;}.qn-wrap button:disabled{opacity:.45;cursor:default;}',
  '@container (max-width:355px){.qn-year{display:none}.qn-wrap .qn-bar{grid-template-columns:auto minmax(0,1fr) auto}}',
  '@container (max-width:268px){.qn-week{display:none}.qn-bar .qn-icobtn{width:20px;height:20px}.qn-wrap .qn-daylabel{padding:0}}',
  '@container (max-width:207px){.qn-bar-mid>button.qn-navprev,.qn-bar-mid>button.qn-navnext{display:none}}',
  '.qn-filtered .qn-line[data-done="1"],.qn-filtered .qn-imgobj-h,.qn-filtered .qn-doc-ph{display:none!important}.qn-filtered .qn-box{pointer-events:none}',
  '.qn-line[data-kind="todo"]:hover{background:'+HOVER+';}.qn-box{touch-action:none;}.qn-line[data-drop=before]{box-shadow:inset 0 2px '+BRAND+'}.qn-line[data-drop=after]{box-shadow:inset 0 -2px '+BRAND+'}',
  '.qn-find{display:flex;align-items:center;gap:3px;padding:3px 5px;border-bottom:1px solid '+L4+';color:'+TXT2+';font-size:'+FS2+';}',
  '.qn-find input{flex:1;min-width:0;padding:3px 5px;color:inherit;font:inherit;border:1px solid '+L+';border-radius:'+R_SM+';background:transparent}',
  '.qn-doc ::highlight(qn-hit){background-color:color-mix(in srgb,'+BRAND+' 35%, transparent)}.qn-line.qn-hit{background:'+ACTIVE+';}',
  '.qn-imgobj-h{position:absolute;width:14px;height:14px;z-index:2;}',
  '.qn-imgobj-h-tl{left:-2px;top:-2px;}',
  '.qn-imgobj-h-tr{right:-2px;top:-2px;}',
  '.qn-imgobj-h-bl{left:-2px;bottom:-2px;}',
  '.qn-imgobj-h-br{right:-2px;bottom:-2px;}',

  /* 浮层外壳：只是给「点外部关闭」的监听一个认得出的容器，
     本身不定位、不占高度（里面的 .qn-pop 仍是相对 .qn-wrap 绝对定位，位置一点不变） */
  '.qn-popbox{position:static;height:0;overflow:visible;}',
  /* 气泡面板（设置 / 月历 / 菜单）：官方卡片圆角 + 官方浮层阴影 */
  '.qn-pop{position:absolute;z-index:30;left:2px;right:2px;top:30px;border-radius:' + R_LG + ';padding:10px;',
  'max-height:calc(100% - 34px);overflow-y:auto;scrollbar-width:thin;',
  'background:var(--dsw-alias-bg-layer-3);border:1px solid ' + L + ';box-shadow:var(--dsw-elevation-panel);}',
  '.qn-pop-title{font-size:' + FS2 + ';font-weight:600;margin-bottom:7px;}',
  '.qn-menu{padding:4px;}',
  '.qn-menu-item{display:block;width:100%;text-align:left;padding:6px 8px;border:0;border-radius:' + R_MD + ';',
  'background:transparent;color:inherit;font-size:' + FS2 + ';cursor:pointer;' + FADE + '}',
  '.qn-menu-item:hover{background:' + HOVER + ';}',
  '.qn-menu-item.qn-menu-on{background:' + ACTIVE + ';}',

  '.qn-calhead{display:flex;align-items:center;gap:2px;margin-bottom:6px;}',
  '.qn-caltitle{flex:1;text-align:center;font-size:' + FS2 + ';}',
  '.qn-calgrid{display:grid;grid-template-columns:repeat(7,1fr);gap:2px;}',
  '.qn-calwd{text-align:center;font-size:' + FS2 + ';color:' + TXT3 + ';padding:2px 0;}',
  '.qn-calday{height:23px;border:0;border-radius:' + R_SM + ';background:transparent;color:inherit;font-size:' + FS2 + ';cursor:pointer;' + FADE + '}',
  '.qn-calday:hover{background:' + HOVER + ';}',
  '.qn-calday.qn-out{color:' + TXT3 + ';}',
  '.qn-calday.qn-today{box-shadow:inset 0 0 0 1px ' + BRAND + ';}',
  '.qn-calday.qn-sel{background:' + BRAND + ';color:' + ON_BRAND + ';}',
  '.qn-calfoot{display:flex;justify-content:flex-end;margin-top:6px;}',

  '.qn-setrow{display:flex;align-items:center;gap:6px;margin-bottom:6px;}',
  '.qn-setrow.qn-setcol{flex-direction:column;align-items:stretch;gap:3px;}',
  '.qn-setlab{flex:none;font-size:' + FS2 + ';color:' + TXT2 + ';white-space:nowrap;}',
  /* 路径框 + 后面那个「打开文件夹」图标：框占满剩余宽度，图标固定在右边 */
  '.qn-setline{display:flex;align-items:center;gap:4px;}',
  '.qn-setline .qn-input{flex:1 1 0;width:auto;min-width:0;}',
  '.qn-setline .qn-icobtn{flex:none;}',
  '.qn-range{flex:1;min-width:0;accent-color:' + BRAND + ';}',
  '.qn-setval{flex:none;min-width:3.2em;text-align:right;font-size:' + FS2 + ';color:' + TXT3 + ';font-variant-numeric:tabular-nums;}',
  '.qn-input,.qn-select{width:100%;box-sizing:border-box;height:25px;padding:0 6px;border-radius:' + R_SM + ';font-size:' + FS2 + ';',
  'background:var(--dsw-alias-bg-layer-2);border:1px solid ' + L + ';color:inherit;outline:none;' + FADE + '}',
  '.qn-input:focus,.qn-select:focus{border-color:' + BRAND + ';}',
  '.qn-select-sm{width:auto;flex:1 1 0;min-width:4.2em;padding:0 4px;text-align:center;text-align-last:center;}',
  '.qn-select option{text-align:center;}',
  '.qn-keyinput{flex:1 1 0;width:auto;min-width:4.2em;text-align:center;font-variant-numeric:tabular-nums;cursor:text;}',
  '.qn-pop-foot{display:flex;align-items:center;gap:6px;margin-top:8px;}',
  '.qn-pop::-webkit-scrollbar{width:8px;}',
  '.qn-pop::-webkit-scrollbar-track{background:transparent;}',
  '.qn-pop::-webkit-scrollbar-thumb{background:var(--dsw-alias-scrollbar-bg-l2);border-radius:4px;}',
  '.qn-pop::-webkit-scrollbar-thumb:hover{background:var(--dsw-alias-scrollbar-hover-l2);}',
  '.qn-setmsg{font-size:' + FS2 + ';color:' + TXT2 + ';}',
  '.qn-tbtn{height:24px;padding:0 10px;border:0;border-radius:' + R_SM + ';background:' + HOVER + ';color:inherit;font-size:' + FS2 + ';cursor:pointer;' + FADE + '}',
  '.qn-tbtn:hover{background:' + ACTIVE + ';}',
  '.qn-tbtn.qn-ghost{background:transparent;color:' + TXT2 + ';}',
  '.qn-tbtn:disabled{opacity:.5;cursor:default;}',
  /* 状态条：用官方卡片底色 + 警示色文字，亮暗两套都读得清 */
  '.qn-status{position:absolute;left:2px;right:2px;bottom:2px;font-size:' + FS2 + ';padding:4px 8px;border-radius:' + R_SM + ';',
  'background:var(--dsw-alias-bg-layer-3);border:1px solid ' + L + ';box-shadow:var(--dsw-elevation-panel);',
  'color:var(--dsw-alias-state-warn-label);pointer-events:none;}',

  '.qn-divider{flex:none;height:9px;cursor:ns-resize;touch-action:none;position:relative;}',
  '.qn-divider:before{content:"";position:absolute;left:0;right:0;top:4px;height:1px;background:' + L4 + ';}',
  '.qn-divider:after{content:"";position:absolute;left:50%;transform:translateX(-50%);top:3px;width:30px;height:3px;border-radius:2px;background:' + TXT3 + ';}',
  '.qn-divider:hover:before,.qn-divider:active:before,.qn-divider:hover:after,.qn-divider:active:after{background:' + BRAND + ';}',

  '.qn-draglayer{position:fixed;inset:0;z-index:2147483000;pointer-events:none;}',
  /* 卡片形态下盖在顶栏空白处的隐形拖拽条：它在 body 上，官方那棵树碰不到 */
  '.qn-dragstrip{position:fixed;z-index:2147482400;cursor:grab;touch-action:none;background:transparent;}',
  /*
   * 拖动落点框的虚线：用**官方文档选中蓝**（`--dsw-alias-bg-document-selection`），亮暗两套都看得清。
   * 激活态（.qn-zone-on）把虚线加粗、底色再压一层同色，比普通态明显。
   */
  /*
   * ⚠️ **落点框必须是方角（border-radius:0）** —— 「它不要带圆角，它就是个矩形框」。
   * 另外框的宽度/位置**全部由 dockRectOf 现场量出来的矩形决定**，
   * CSS 里不许再写任何尺寸（宽度贴合左右侧边栏实际宽度）。
   *
   * ⚠️ **`box-sizing:border-box` 是必须的**：`left/top/width/height` 定的是
   * **边框盒**的位置与尺寸，而默认的 `content-box` 会把 2px 虚线边框**往外撑** ——
   * 框比目标区域**每边多 2px**（宽高各多 4px），看起来就是「框跟真实位置差一点」。
   * 改成 border-box 之后，框的**外沿**与目标区域外沿重合，虚线照样看得见。
   */
  '.qn-zone{position:fixed;box-sizing:border-box;border:2px dashed var(--dsw-alias-bg-document-selection);',
  'border-radius:0;background:transparent;display:flex;align-items:center;justify-content:center;' + FADE + '}',
  '.qn-zone.qn-zone-on{border-width:3px;border-color:var(--dsw-alias-bg-document-selection);',
  'background:var(--dsw-alias-bg-document-selection);}',
  '.qn-zone-label{font-size:' + FS2 + ';color:var(--dsw-alias-label-primary);background:var(--dsw-alias-bg-layer-3);',
  'border:1px solid ' + L + ';padding:3px 10px;border-radius:0;box-shadow:var(--dsw-elevation-panel);}',

  '.qn-mask{position:fixed;inset:0;z-index:2147483001;display:flex;align-items:center;justify-content:center;',
  'background:var(--dsw-alias-bg-mask-1);}',
  '.qn-modal{width:340px;max-width:86vw;border-radius:' + R_LG + ';padding:16px 16px 12px;',
  'background:var(--dsw-alias-bg-layer-3);border:1px solid ' + L + ';box-shadow:var(--dsw-elevation-prominent);',
  'color:var(--dsw-alias-label-primary);font-size:' + FS1 + ';}',
  '.qn-modal-title{font-size:' + FS1 + ';font-weight:600;margin-bottom:8px;}',
  '.qn-modal-msg{font-size:' + FS1 + ';line-height:1.6;color:' + TXT2 + ';}',
  '.qn-modal-err{margin-top:8px;font-size:' + FS1 + ';line-height:1.5;color:var(--dsw-alias-state-error-primary);}',
  '.qn-modal-hint{margin-top:6px;font-size:' + FS2 + ';line-height:1.5;color:' + TXT3 + ';}',
  '.qn-modal-foot{display:flex;justify-content:flex-end;gap:8px;margin-top:16px;}',
  '.qn-mbtn{height:30px;padding:0 14px;border:0;border-radius:' + R_SM + ';font-size:' + FS2 + ';cursor:pointer;',
  'background:' + HOVER + ';color:inherit;' + FADE + '}',
  '.qn-mbtn:hover{background:' + ACTIVE + ';}',
  '.qn-mbtn-primary{background:' + BRAND + ';color:' + ON_BRAND + ';}',
  '.qn-mbtn-danger{background:var(--dsw-alias-state-error-primary);color:' + ON_BRAND + ';}',
].join('');

const teardown = function () {
  releaseSqueeze();
  if (typeof G.tabReg === 'function') { try { G.tabReg() } catch (e) { } }
};

return {
  version: VERSION + (createPortal ? '+portal' : ''),
  Body: LeftSlot,
  css,
  teardown,
  _test: {
    parseDoc, serializeDoc, shiftKey, buildWeeks, matchTodoPrefix, docIsEmpty, parseLine, serializeParts,
    matchShortcut, comboFromEvent,
    normalizeFloatRect, floatRectFromSurface, sameRect, POSITIONS, POS_LABEL,
    /* 编辑逻辑用到的纯函数（供测试） */
    splitPartsAt, insertPartsAt, dropImgAt, concatParts, isPureImage, isEmptyParts, partsTextLen,
    localizeParts, blockFromLine, htmlToText,
    enterPlan, backspacePlan, deletePlan, pasteLines, planPaste, caretAtVisualEdge,
    docUntouched, mergeKind,
    /* 光标那一套（要在假 DOM 里跑） */
    caretInfo, placeCaret, placeCaretAfterImg, flatUnits, domMatchesParts, fitImageWidth,
    hasSelIn, rangeIsCollapsed, hasCrossRowSel, nativeSelRowIds, rowElOfNode, blockIdOfRowEl, clearNativeSel,
    /* 四档真实落位的唯一算法、以及居中确认框（要在假 DOM 里跑） */
    dockRectOf, showConfirm, DRAG_THRESHOLD, pastDragThreshold, selDragDecision,
    /* 「虚线框 = 侧边栏整宽」与「面板 = 左右各内缩」的分离点 */
    panelRectOf, panelInsetPad,
    /* 侧边栏尺寸的「现场量」层 + 三个落点框 */
    contentAreaRect, rightRectForZones, fallbackRightRectOf, officialRightbarDefaultWidth,
    OFFICIAL_RIGHTBAR_DEFAULT_RATIO, OFFICIAL_RIGHTBAR_MIN, OFFICIAL_SIDEBAR_MIN,
    leftInlinePadding, leftFootAreaMetrics, officialCenterColumnRect, rememberRightRect,
    /* 左栏那一列的定位（要在假 DOM 里跑祖先链） */
    findLeftColumn, leftColumnRect, isOfficialLeftRoot, definesOwnVar, contentAreaRect,
    fallbackRightRectOf,
    /* 右栏「压内容体」那一套（结构断言用：只认可见 pane / 只认可见 body / 绝不压祖先） */
    rightDividerEl, rightContentBodyOf, qnClearStaleSqueeze, qnClearStaleSqueezeChain,
    squeezeForBottom, releaseSqueeze,
    /* 行区间选择（连续多行选择 + 统一操作）的纯函数 */
    selRangeOf, deleteRange, toggleTodoRange, toggleDoneRange, rangeMarkdown, rangeAllTodo,
    /* 字符级跨行选择 */
    imgCount, rowUnits, offsetToInfo, sliceParts, clampOff,
    normSel, selWholeDoc, fullRowIds, selUnitsCount, flatUnitsOfParts, wordRangeAt,
    deleteSelRange, splitRowAtOffset, replaceSelRange, selMarkdown,
    /* 字符级选择的 DOM 换算（要在假 DOM 里跑） */
    flatOffsetOfDom, boundaryAtOffset, rowRangeOf, rowTextRangesOf, placeCaretAtOffset, highlightApiOk, editElOfBlock, editElOfRowEl,
    selSegmentsOf, rectsOfRanges, HL_NAME,
    /* 单编辑框（整篇一个 contenteditable）的纯函数 */
    USE_SINGLE_EDITOR, serializeDocDom, buildDocDom, qnReadLineInline, qnSerializeLineEl,
    qnIsLineEl, qnIsBoxEl, qnIsImg, qnLines, qnLineKind, qnLineDone, qnHasInline,
    qnNormalizeDoc, qnOffsetIn, qnImgTagOf, qnImgBeforeCaret,
    /* 按选区切片（复制 / 剪切）：纯函数 + DOM 版 */
    qnInlineItems, qnRangeAtOffset, qnPlaceCaretInLine, qnFinishLine, qnNewLine,
    qnItemsUnits, qnTodoPrefixOf, qnSliceItemsMarkdown, qnSliceLineMarkdown,
    qnDeleteUnitsInLine, qnDeleteSelectionUnits, qnSelectedLines,
    /* 待办手柄命中、小窗关闭判断、位置对账、查找偏移、待办标记 */
    qnGripHit, qnGripKind, qnClosedTab: qnClosedFloat, qnClosedFloat, reconcileG, matchOffsets, rememberOffset, recordPending,
    /* 另存为的纯函数：目标文件名规整、重名时的对话框状态（不改原笔记状态） */
    saveAsRel, saveAsNameInput, saveAsConflictState, saveAsErrorState, saveAsDefaultName,
    /* 删除的纯函数：目标锁、流程、删除后清空现场 */
    deleteLock, deleteTargetMatches, deleteNoteFlow, resetDocAfterDelete,
    /* 国际化：词典与取值函数 */
    i18n: I18N, detectLang, tr, errText,
  },
};
