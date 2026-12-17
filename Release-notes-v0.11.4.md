[中文](#cn) | [English](#en)

<h3 id="cn">中文</h3>

**🔧 兼容性**

- 放宽 `engines.dsh` 版本声明：由精确的 `0.3.0-rc.2` 改为 `>=0.3.0-rc.1`。此前声明为精确版本，DSH 升级到 `0.3.0-rc.4` 及以上时会把本插件判为不兼容并跳过加载；现在只要不低于 `0.3.0-rc.2` 即可正常加载。
- 插件只依赖 DSH 的稳定接口（`webServer` 前缀路由、`sidebar.footer.action` 插槽、会话与插槽注入），不再随 DSH 补丁号变化逐个重新发版。

**说明**

- 本版无功能变更，仅修改版本声明与包版本号。
- DSH 的兼容性检查是静态读取 `package.json`，不做运行期探测；声明放宽后请以插件实际加载结果为准。

<h3 id="en">English</h3>

**🔧 Compatibility**

- Relaxed the `engines.dsh` declaration from the exact `0.3.0-rc.2` to `>=0.3.0-rc.1`. With an exact pin, DSH 0.3.0-rc.4 and later treated the plugin as incompatible and skipped loading it; any runtime at or above 0.3.0-rc.1 now loads it.
- The plugin only uses stable DSH interfaces (`webServer` prefix routes, the `sidebar.footer.action` slot, and slots/sessions injection), so it no longer needs a re-release for every DSH patch bump.

**Notes**

- No functional changes in this release; only the version declaration and package version were updated.
- DSH checks compatibility statically from `package.json` and does not probe at runtime; after widening the range, verify by actually loading the plugin.
