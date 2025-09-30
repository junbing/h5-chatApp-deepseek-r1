<template>
  <div id="app">
    <ChatInterface />
  </div>
</template>

<script setup lang="ts">
import ChatInterface from '@/components/ChatInterface.vue'
</script>

<style>
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

html, body {
  height: 100%;
  font-family: -apple-system, BlinkMacSystemFont, 'Helvetica Neue', Helvetica, Segoe UI, Arial, Roboto, 'PingFang SC', 'miui', 'Hiragino Sans GB', 'Microsoft Yahei', sans-serif;
}

#app {
  height: 100vh;
  overflow: hidden;
}

code {
  background: #f2f3f5;
  padding: 2px 6px;
  border-radius: 4px;
  font-family: 'SF Mono', Monaco, Inconsolata, 'Roboto Mono', 'Source Code Pro', monospace;
  font-size: 0.9em;
}

strong {
  font-weight: 600;
}

em {
  font-style: italic;
}
</style>