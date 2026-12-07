<script setup lang="ts">
import { Terminal } from '@wterm/vue'
import '@wterm/vue/css'
import { ref, useTemplateRef } from 'vue'

const term = useTemplateRef<InstanceType<typeof Terminal>>('term')
const theme = ref('')

const PROMPT = 'wterm-demo $ '
const THEMES = ['solarized-dark', 'monokai', 'light']

let line = ''
const history: string[] = []
let histIdx = 0

function out(text: string) {
  term.value?.write(text.replace(/\n/g, '\r\n'))
}

function showPrompt() {
  out(PROMPT)
}

function onReady() {
  console.log('Terminal准备完成')
  out('wterm demo shell — 输入 help 查看命令\n')
  showPrompt()
}

// 挂了 @data 后不再自动回显,按键全部由这里处理
function onData(chunk: string) {
  for (let i = 0; i < chunk.length; i++) {
    const ch = chunk[i]!
    if (ch === '\x1b' && chunk[i + 1] === '[') {
      const key = chunk[i + 2]
      if (key === 'A') recall(-1)
      else if (key === 'B') recall(1)
      i += 2 // 跳过整个 CSI,方向键 C/D 等直接忽略
    } else if (ch === '\r' || ch === '\n') {
      out('\n')
      run(line.trim())
      line = ''
      histIdx = history.length
      showPrompt()
    } else if (ch === '\x7f') {
      if (line) {
        line = line.slice(0, -1)
        out('\b \b')
      }
    } else if (ch === '\x03') {
      out('^C\n')
      line = ''
      showPrompt()
    } else if (ch >= ' ') {
      line += ch
      out(ch)
    }
  }
}

function recall(dir: number) {
  const next = histIdx + dir
  if (next < 0 || next >= history.length) return
  histIdx = next
  line = history[next]!
  out('\r\x1b[K' + PROMPT + line)
}

function run(input: string) {
  if (!input) return
  history.push(input)
  const [cmd, ...args] = input.split(/\s+/)
  switch (cmd) {
    case 'help':
      out(
        '可用命令:\n' +
          '  help            显示本帮助\n' +
          '  echo <文本>     回显文本\n' +
          '  date            当前时间\n' +
          '  history         命令历史\n' +
          '  theme [名称]    查看/切换主题\n' +
          '  clear           清屏\n' +
          '主题可选: default | solarized-dark | monokai | light\n',
      )
      break
    case 'echo':
      out(args.join(' ') + '\n')
      break
    case 'date':
      out(new Date().toString() + '\n')
      break
    case 'history':
      out(history.map((h, i) => `  ${i + 1}  ${h}`).join('\n') + '\n')
      break
    case 'theme':
      setTheme(args[0])
      break
    case 'clear':
      term.value?.write('\x1b[3J\x1b[2J\x1b[H')
      break
    default:
      out(`command not found: ${cmd}\n试试 help\n`)
  }
}

function setTheme(name?: string) {
  if (name === undefined) {
    out(`当前主题: ${theme.value || 'default'}\n可选: default | ${THEMES.join(' | ')}\n`)
    return
  }
  if (name === 'default') {
    theme.value = ''
    out('theme -> default\n')
  } else if (THEMES.includes(name)) {
    theme.value = name
    out(`theme -> ${name}\n`)
  } else {
    out(`未知主题: ${name}\n`)
  }
}
</script>

<template>
  <main>
    <Terminal ref="term" class="term" auto-resize :theme="theme" @ready="onReady" @data="onData" />
  </main>
</template>

<style scoped>
.term {
  width: 100%;
  height: 70vh;
}
</style>
