/**
 * WebSocket <-> node-pty 桥:浏览器里的 wterm <-> 本机真实 shell。
 *
 * 安全:只绑 127.0.0.1,且校验 Origin 必须是 localhost;
 * 每个 WS 连接对应一个独立 PTY,断开即销毁(无持久会话)。
 *
 * 协议(ttyd 风格的控制字节前缀):
 *   client -> server: 0x01 + JSON { action:'init'|'resize', cols, rows }  控制帧
 *                     0x02 + 原始文本                                     键盘输入
 *   server -> client: UTF-8 文本帧(PTY 输出)
 *
 * 运行:`pnpm pty`(开发时配合 `pnpm dev`,Vite 会把 /pty 代理过来)
 */
import { WebSocketServer } from 'ws'
import type { RawData } from 'ws'
import * as pty from 'node-pty'
import type { IPty } from 'node-pty'

const PORT = Number(process.env.PTY_PORT ?? 3001)
const CTRL_INIT = 0x01
const CTRL_INPUT = 0x02

interface ShellSpec {
  file: string
  args: string[]
}

// 按顺序尝试:PTY_SHELL 覆盖 > PowerShell 7 > Windows PowerShell > $SHELL > bash
function shellCandidates(): ShellSpec[] {
  if (process.env.PTY_SHELL) {
    const [file = 'bash', ...args] = process.env.PTY_SHELL.split(' ')
    return [{ file, args }]
  }
  if (process.platform === 'win32') {
    return [
      { file: 'pwsh.exe', args: ['-NoLogo'] },
      { file: 'powershell.exe', args: ['-NoLogo'] },
    ]
  }
  return [{ file: process.env.SHELL || '/bin/bash', args: [] }]
}

function spawnShell(cols: number, rows: number): IPty {
  let lastErr: unknown
  for (const { file, args } of shellCandidates()) {
    try {
      return pty.spawn(file, args, {
        name: 'xterm-256color',
        cols,
        rows,
        cwd: process.cwd(),
        env: { ...process.env, TERM: 'xterm-256color' } as Record<string, string>,
      })
    } catch (err) {
      lastErr = err
    }
  }
  throw new Error(`无法启动 shell: ${String(lastErr)}`)
}

function toBuffer(raw: RawData): Buffer {
  if (Array.isArray(raw)) return Buffer.concat(raw)
  if (raw instanceof ArrayBuffer) return Buffer.from(new Uint8Array(raw))
  return Buffer.isBuffer(raw) ? raw : Buffer.from(raw)
}

const wss = new WebSocketServer({
  host: '127.0.0.1', // 只监听回环;跨设备访问请走反代/隧道,不要改成 0.0.0.0
  port: PORT,
  path: '/pty',
  verifyClient: (info, next) => {
    const host = new URL(info.origin).hostname
    next(host === 'localhost' || host === '127.0.0.1')
  },
})

wss.on('connection', (ws) => {
  let shell: IPty | null = null

  ws.on('message', (raw) => {
    const buf = toBuffer(raw)
    const ctrl = buf[0]
    if (ctrl === CTRL_INIT) {
      try {
        const msg = JSON.parse(buf.subarray(1).toString('utf8')) as {
          action?: string
          cols?: number
          rows?: number
        }
        if (msg.action === 'resize') {
          shell?.resize(msg.cols ?? 80, msg.rows ?? 24)
          return
        }
        shell = spawnShell(msg.cols ?? 80, msg.rows ?? 24)
        shell.onData((data) => {
          if (ws.readyState === ws.OPEN) ws.send(data)
        })
        shell.onExit(({ exitCode }) => {
          if (ws.readyState === ws.OPEN) {
            ws.send(`\r\n[shell 已退出, exit code ${exitCode}]\r\n`)
            ws.close()
          }
        })
      } catch (err) {
        ws.send(`\r\n[pty-server 错误: ${String(err)}]\r\n`)
      }
    } else if (ctrl === CTRL_INPUT && buf.length > 1) {
      shell?.write(buf.subarray(1).toString('utf8'))
    }
  })

  const cleanup = () => {
    shell?.kill('SIGTERM')
    shell = null
  }
  ws.on('close', cleanup)
  ws.on('error', cleanup)
})

console.log(`PTY 桥已启动: ws://127.0.0.1:${PORT}/pty (shell 候选: ${shellCandidates()
  .map((s) => s.file)
  .join(' > ')})`)
