# vue-wterm-demo

[wterm](https://wterm.dev)(vercel-labs 出品的浏览器终端模拟器,Ghostty 核心编译为 WASM)的 Vue 3 集成示例,基于 create-vue 脚手架(Vite + TypeScript + Pinia + vue-router)。

两个页面演示两种形态:

| 路由 | 文件 | 说明 |
|---|---|---|
| `/` | `src/views/HomeView.vue` | 纯前端假 shell:`@data` 宿主控制输入,自回显、退格、Ctrl+C、↑/↓ 命令历史、`theme` 响应式换肤、`clear` 清屏 |
| `/pty` | `src/views/PtyView.vue` | **真·本机 shell**:浏览器 → WebSocket → `node-pty`(PowerShell),字节流双向转发 |

## 环境要求

- Node `^22.18.0 || >=24.12.0`,包管理器用 pnpm
- `node-pty` 是原生模块,pnpm 默认拦截构建脚本——本仓库已在 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies` 白名单放行,首次 `pnpm install` 即可编译/下载二进制

## 命令

```sh
pnpm install     # 安装依赖
pnpm dev         # 前端开发服务器(单开时 /pty 会显示 [PTY 桥已断开])
pnpm pty         # PTY 桥,监听 ws://127.0.0.1:3001/pty
pnpm dev:all     # 一条命令同时起上面两个(run-p dev pty)
pnpm build       # 类型检查 + 生产构建
pnpm type-check  # vue-tsc --build
pnpm lint        # oxlint --fix,再 eslint --fix --cache
pnpm format      # oxfmt src/
```

## PTY 桥架构(`server/pty-server.ts`)

- **协议**(ttyd 风格的控制字节前缀):
  - 客户端 → 服务端:`0x01 + JSON`(`{cols, rows}` 初始化 / `{action:'resize', cols, rows}` 改尺寸)、`0x02 + 文本`(键盘输入)
  - 服务端 → 客户端:PTY 输出,UTF-8 文本帧
- **shell 候选顺序**:`PTY_SHELL` 环境变量 > `pwsh.exe` > `powershell.exe`(Windows)> `$SHELL` > `bash`;端口用 `PTY_PORT` 覆盖(默认 3001)
- **尺寸同步**:前端 `@resize` 事件把 wterm 的 cols/rows 实时推给 PTY,终端随窗口回流
- **安全边界**:服务只绑 `127.0.0.1` 且校验 Origin 为 localhost;每个 WS 连接对应独立 PTY,断开即销毁(无持久会话)。**不要改成 `0.0.0.0` 直接暴露**——那等于把本机 shell 交给整个局域网;跨设备访问请走带认证的反代或 Tailscale 类隧道

## Type Support for `.vue` Imports in TS

TypeScript 默认无法处理 `.vue` 导入的类型,因此用 `vue-tsc` 代替 `tsc` 做类型检查;编辑器需安装 [Volar](https://marketplace.visualstudio.com/items?itemName=Vue.volar)(并禁用 Vetur)。

## wterm 使用要点

- `import { Terminal } from '@wterm/vue'` 后必须单独引入样式:`import '@wterm/vue/css'`
- 挂了 `@data` 监听后输入不再自动回显,回显/转发完全由宿主控制
- 命令式 API 走 template ref(`write` / `resize` / `focus` / `instance`)或 `@ready` 事件
- `@wterm/dom` 是 `@wterm/vue` 的精确版本 peer 依赖,升级时两者同步改
- 完整文档见 `node_modules/@wterm/vue/README.md`
