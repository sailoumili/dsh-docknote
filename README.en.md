# DockNote

[中文](README.md)

DockNote is a lightweight note-taking plugin for DeepSeek Harness. You can write notes, manage to-dos, and paste images in a sidebar or a floating window.

DockNote automatically saves your notes as local Markdown files, so you can view, edit, and organize them in any text editor.

## Features

- **Daily notes and conversation notes.** Choose between two modes. In daily notes, click a date on the calendar to view or edit that day’s note. In conversation notes, each conversation has its own note, and DockNote switches notes automatically when you change conversations.
- **Turn notes into tasks.** Click the six-dot handle beside a paragraph to turn it into a to-do. Drag the handle to reorder paragraphs along with their images. In read-only mode, hide completed tasks to focus on what’s left.
- **Paste screenshots.** Paste an image directly into a note and drag a corner to resize it. Click the image to preview it and use the mouse wheel to zoom.
- **Choose where to write.** Drag the top bar to dock the note at the bottom of either sidebar or fill the right sidebar. Release it outside those three areas to open a floating window. You can also choose a position from the settings menu.

## Compatibility

Supports DSH 0.3.0-rc.1 and later on desktop and web.

## Installation

**Web**

```bash
dsh plugin --profile web add dsh-docknote
```

**Desktop**

Enter `dsh-docknote` in the plugin manager to install it.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| Switch between plain text and a to-do | `Alt+T` (customizable in settings) |
| Find text in the current note | `Ctrl+F` |
| Go to the next or previous match | `Enter` / `Shift+Enter` |
| Undo or redo an edit | `Ctrl+Z` / `Ctrl+Shift+Z` or `Ctrl+Y` |
| Exit search or close an image preview | `Esc` |

## Where are my notes stored?

Daily notes go in `notes/` in your workspace. DockNote recognizes workspaces registered in DSH. If it can’t find the workspace, it uses `~/.dsh/quicknote/` instead. Within that folder, `sessions/` holds conversation notes and `.trash/` holds deleted notes. Pasted images go in an `images/` subfolder alongside the note they belong to.

If you edit the same note in another editor and run into a save conflict, you can reload the file from disk, overwrite it with your current edits, or save a copy. Choose **Save as** to keep both versions.

**Check the deletion mode before deleting a note.** You can retrieve notes manually from `.trash/`. Permanent deletion leaves no copy and can’t be undone.

## Tips

- Closing the floating window returns DockNote to the bottom of the left sidebar and saves that position. Collapsing the right sidebar simply hides a note docked there until you reopen it.
- To save an image from a web page locally, copy and paste the image itself. Pasting a link won’t download the image.

## License

[MIT](LICENSE)
