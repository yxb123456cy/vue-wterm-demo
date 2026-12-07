<script setup lang="ts">
import { Terminal } from '@wterm/vue'
import '@wterm/vue/css'
import { onBeforeUnmount, useTemplateRef } from 'vue'

const term = useTemplateRef<InstanceType<typeof Terminal>>('term')

// 与 server/pty-server.ts 约定的控制字节
const CTRL_INIT = 0x01
const CTRL_INPUT = 0x02

let ws: WebSocket | null = null

function write(msg: string) {
  term.value?.write(msg)
}

function sendFrame(ctrl: number, payload: string) {
  if (!ws || ws.readyState !== WebSocket.OPEN) return
  const data = new TextEncoder().encode(payload)
  const frame = new Uint8Array(1 + data.length)
  frame[0] = ctrl
  frame.set(data, 1)
  ws.send(frame)
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss' : 'ws'
  ws = new WebSocket(`${proto}://${location.host}/pty`)
  ws.binaryType = 'arraybuffer'

  ws.addEventListener('open', () => {
    write('\x1b[32m[已连接本机 PTY 桥]\x1b[0m\r\n')
    sendFrame(
      CTRL_INIT,
      JSON.stringify({
        cols: term.value?.instance?.cols ?? 80,
        rows: term.value?.instance?.rows ?? 24,
      }),
    )
  })
  ws.addEventListener('message', (ev) => {
    if (typeof ev.data === 'string') write(ev.data)
    else write(new Uint8Array(ev.data))
  })
  ws.addEventListener('close', () => write('\r\n\x1b[31m[PTY 桥已断开]\x1b[0m\r\n'))
}

function onData(chunk: string) {
  sendFrame(CTRL_INPUT, chunk)
}

function onResize(cols: number, rows: number) {
  sendFrame(CTRL_INIT, JSON.stringify({ action: 'resize', cols, rows }))
}

function onReady() {
  connect()
}

onBeforeUnmount(() => ws?.close())
</script>

<template>
  <main>
    <Terminal
      ref="term"
      class="term"
      auto-resize
      @ready="onReady"
      @data="onData"
      @resize="onResize"
    />
  </main>
</template>

<style scoped>
.term {
  width: 100%;
  height: 70vh;
}
</style>
