<script setup lang="ts">
import { Terminal, type WTerm } from '@wterm/vue'
import '@wterm/vue/css'

function onReady(wt: WTerm) {
  console.log('Terminal准备完成')
  wt.write('Hello wterm!\r\n随便敲点什么,默认会自动回显:\r\n')
}
</script>

<template>
  <main>
    <Terminal @ready="onReady" />
  </main>
</template>
