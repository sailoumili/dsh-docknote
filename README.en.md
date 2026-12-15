# DockNote

A quick-note plugin for DSH for writing text, to-dos and images, docked in the sidebars or used as a floating window.

> Target version: DSH 0.3.0-rc.2 (web and desktop). Not yet installed and verified on either edition.

## What it does

- **Text and to-dos**: one note can mix plain text with checkboxes and to-dos whose checked state is saved with the body.
- **Daily or session notes**: daily notes are named by date, and session notes follow the current conversation; with no current session the editor is read-only.
- **Paragraph handling**: a six-dot handle to the left of a paragraph toggles it as a to-do on click, or reorders paragraphs by drag with images moving along.
- **Find and filter**: search the current note literally, or view it read-only with completed to-dos hidden.
- **Images**: paste images into the body to save them as local files, resize them by dragging a corner, and click to preview and zoom.
- **Autosave**: changes are written automatically after typing stops, and every note stays plain Markdown that other editors can open.
- **Bilingual interface**: the interface follows the DSH page language in Chinese or English, with no separate in-plugin language option.
- **Several positions**: keep the note at the lower left, lower right, full right sidebar or as a floating window.

## Installation

The plugin is not yet published to npm and has no public repository. The commands below work only after a release; the existing `dsh-quicknote` package on npm is a different project and unrelated to this plugin.

```
dsh plugin --profile web add dsh-docknote
```

On desktop, enter the package name `dsh-docknote` in Plugin Manager.

**Do not enable this plugin together with the old local version.** The old local version (formerly named `dsh-quicknote`) is an internal build on this machine and was never published to npm; it shares routes, configuration and note directories with this plugin, so enabling both may overwrite each other's data. Disable and remove the old version before enabling this plugin.

## Usage

- Drag the top bar and release over the lower left, the full right sidebar or the lower right to dock there; release outside all three targets to turn it into a floating window.
- The "Settings and position" menu at the top left also offers the positions, settings, and deletion.
- When the left sidebar is collapsed to an icon strip, clicking the DockNote icon only expands the left sidebar and does not change the dock position.
- When the official floating window is closed, DockNote returns to the lower left and saves that position; the full-right and lower-right positions only hide when the right sidebar collapses and keep their position unchanged.
- With the caret on a line, click the to-do button or press `Alt+T` (configurable in settings) to switch between to-do and plain text.
- Press `Ctrl+F` to find, `Enter` / `Shift+Enter` to step through matches, and `Esc` to exit.
- Press `Ctrl+Z` to undo edits and `Ctrl+Shift+Z` or `Ctrl+Y` to redo.
- A confirmation dialog appears before deletion, with focus on "Cancel"; the "Trash" mode moves the body into the trash directory for manual retrieval, and "Delete permanently" keeps no copy and cannot be recovered.
- If the current note is changed by another editor, choose to reload it, overwrite it with the current content, or save as a new file.
- Click a body image to preview it, use the mouse wheel to zoom, and press `Esc` to close.

## Data and locations

- Daily notes default to `<workspace>/notes/`, falling back to `~/.dsh/quicknote/` when no workspace is recognised; session notes live under `sessions/` within that directory, trash under `.trash/`, and images in the `images/` subdirectory of each directory.
- All three directories must be inside the current workspace or under `~/.dsh`.
- Settings live in `~/.dsh/quicknote.json` and contain configuration only, never note content.
- This plugin and the old local version share these paths; existing notes are not migrated or rewritten.

## Known limitations

- Designed only for DSH 0.3.0-rc.2 and not yet installed and verified on the web or desktop edition; other versions are unverified.
- The lower-right position is an overlay attached to the official right sidebar, so positioning may need adjustment after an official redesign.
- The floating window's position is fixed when it becomes floating, and later window resizes do not move it automatically.
- At very narrow window widths the floating window's available width shrinks and it may appear only as a sliver against the edge.
- Images linked from web pages are not saved as local images.

## License

MIT, see [LICENSE](LICENSE).
