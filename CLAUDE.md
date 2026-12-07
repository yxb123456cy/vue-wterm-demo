# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目定位

wterm(vercel-labs 的 Web 终端模拟器,https://wterm.dev)的 Vue 集成 demo,基于 create-vue 脚手架(Vue 3 + Vite + TypeScript + Pinia + vue-router)。两条集成链路:

- `/`(HomeView):纯前端假 shell,演示 `@data` 宿主控制、行编辑、历史、响应式换肤
- `/pty`(PtyView)+ `server/pty-server.ts`:真·本机 shell——浏览器 → Vite 代理 `/pty` → ws://127.0.0.1:3001 → node-pty(PowerShell)。控制字节前缀协议(0x01 JSON 控制帧 / 0x02 输入),详见 README

## 常用命令

包管理器用 **pnpm**(Node 要求 `^22.18.0 || >=24.12.0`)。

- `pnpm dev` — 开发服务器(HMR)
- `pnpm pty` — PTY 桥(Node 24 原生跑 TS:`node server/pty-server.ts`),`pnpm dev:all` 两者一起起
- `pnpm build` — 并行执行类型检查 + vite build(`run-p type-check build-only`)
- `pnpm type-check` — 仅类型检查(`vue-tsc --build`,增量)
- `pnpm lint` — 依次执行 `oxlint . --fix` 和 `eslint . --fix --cache`(两者都会自动修复)
- `pnpm format` — oxfmt 格式化 `src/`
- `pnpm preview` — 预览构建产物

未配置测试框架(没有 vitest / test script)。

## 工具链要点

- **Lint 双层结构**:`.oxlintrc.json` 是规则源头(correctness 类别 = error);`eslint.config.ts` 通过 `eslint-plugin-oxlint` 的 `buildFromOxlintConfigFile('.oxlintrc.json')` 自动关闭与 oxlint 重叠的规则。调整 lint 规则应改 `.oxlintrc.json`,不要在 eslint 配置里加重复规则。
- **格式化用 oxfmt**(`.oxfmtrc.json`:无分号、单引号),eslint 侧由 `eslint-config-prettier` 关闭格式类规则。不要引入 Prettier。
- **TS 项目引用**:`tsconfig.app.json` 管 `src/`(开启 `noUncheckedIndexedAccess`,数组/对象索引访问结果带 `undefined`,需判空);`tsconfig.node.json` 管 vite.config 等 Node 侧文件。
- **路径别名**:`@` → `src/`,在 vite.config.ts 与 tsconfig.app.json 两处都已配置。
- Vite 插件:`vue`、`vue-jsx`、`vue-devtools`;`server.proxy['/pty']`(ws:true)把 WebSocket 转给 pty-server。
- **原生依赖构建脚本**:`node-pty` 的 postinstall 需在 `pnpm-workspace.yaml` 的 `onlyBuiltDependencies` 白名单里放行(pnpm 12 已不读 package.json 的 `pnpm` 字段),以后新增原生包同理。

## wterm 集成备忘

- 组件用法:`import { Terminal } from '@wterm/vue'`,并**必须**单独引入样式 `import '@wterm/vue/css'`(默认主题与内置主题走独立 export)。
- `@wterm/dom` 是 `@wterm/vue` 的**精确版本 peer 依赖**(当前 0.6.1),升级时两者必须同步改。
- WASM 二进制内嵌在包里,Vite 无需额外配置;如需外置可传 `wasmUrl` prop。
- 不挂 `@data` 监听时,键入内容自动回显;挂上监听后输入转发/回显由宿主控制(用 ref 的 `write()` 写回)。
- 命令式 API 走 template ref(`write` / `resize` / `focus` / `instance`)或 `@ready` 事件拿到 `WTerm` 实例。
- 完整 props / events 文档见 `node_modules/@wterm/vue/README.md`。