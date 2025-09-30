<template>
  <div class="chat-interface">
    <!-- 侧边栏 -->
    <div class="sidebar" :class="{ 'sidebar-open': sidebarOpen }">
      <div class="sidebar-header">
        <van-button 
          type="primary" 
          size="small" 
          @click="createNewChat"
          icon="plus"
          block
        >
          新对话
        </van-button>
      </div>
      
      <div class="conversation-list">
        <div 
          v-for="conversation in conversations" 
          :key="conversation.id"
          class="conversation-item"
          :class="{ active: conversation.id === currentConversationId }"
          @click="selectConversation(conversation.id)"
        >
          <div class="conversation-title">{{ conversation.title }}</div>
          <div class="conversation-time">
            {{ formatTime(conversation.updatedAt) }}
          </div>
          <van-icon 
            name="delete-o" 
            class="delete-icon"
            @click.stop="deleteConversation(conversation.id)"
          />
        </div>
      </div>
    </div>

    <!-- 主聊天区域 -->
    <div class="main-chat">
      <!-- 顶部栏 -->
      <div class="chat-header">
        <van-icon 
          name="wap-nav" 
          class="menu-icon"
          @click="toggleSidebar"
        />
        <div class="model-info">
          <span class="model-name">DeepSeek-R1</span>
          <span class="model-desc">1.5B 参数模型</span>
        </div>
      </div>

      <!-- 消息列表 -->
      <div class="message-container" ref="messageContainer">
        <div v-if="currentMessages.length === 0" class="welcome-message">
          <div class="welcome-icon">🤖</div>
          <h3>欢迎使用 DeepSeek-R1</h3>
          <p>我是基于深度学习的AI助手，可以帮助您解答各种问题。</p>
        </div>

        <div 
          v-for="message in currentMessages" 
          :key="message.id"
          class="message-wrapper"
          :class="message.role"
        >
          <div class="message-avatar">
            <van-icon 
              :name="message.role === 'user' ? 'user-o' : 'service-o'" 
              :color="message.role === 'user' ? '#1989fa' : '#07c160'"
            />
          </div>
          
          <div class="message-content">
            <!-- 思考过程 -->
            <div v-if="shouldShowThinking(message)" class="thinking-process">
              <van-collapse v-model="thinkingExpanded[message.id]">
                <van-collapse-item name="thinking" :title="getThinkingTitle(message)">
                  <div class="thinking-content">
                    <div v-if="message.isThinking" class="thinking-indicator">
                      <van-loading size="14" />
                      <span style="margin-left: 8px;">AI正在思考中...</span>
                    </div>
                    <div v-if="message.thinking && message.thinking.trim()" class="thinking-text">
                      <div class="thinking-stream">{{ message.thinking }}</div>
                      <div v-if="message.isThinking" class="thinking-cursor">|</div>
                    </div>
                  </div>
                </van-collapse-item>
              </van-collapse>
            </div>
            
            <!-- 消息内容 -->
            <div v-if="message.role === 'user' || message.content || message.isStreaming" class="message-text">
              <div v-if="message.isStreaming && !message.content && !shouldShowThinking(message)" class="typing-indicator">
                <van-loading size="16" />
                <span>准备回答...</span>
              </div>
              <div v-else-if="message.content && message.content.trim()" class="content-stream">
                <div v-html="formatMessage(message.content)"></div>
                <div v-if="message.isStreaming" class="content-cursor">|</div>
              </div>
              <div v-else-if="!message.isStreaming && !message.content && message.role === 'assistant'" class="no-content">
                <span style="color: #969799; font-style: italic;">暂无回复内容</span>
              </div>
            </div>
            
            <div class="message-time">
              {{ formatTime(message.timestamp) }}
            </div>
          </div>
        </div>
      </div>

      <!-- 输入区域 -->
      <div class="input-area">
        <van-field
          v-model="inputMessage"
          type="textarea"
          placeholder="输入您的问题..."
          autosize
          :disabled="isLoading"
          @keydown.enter.prevent="handleSend"
          class="message-input"
        />
        <van-button 
          type="primary" 
          :loading="isLoading"
          @click="handleSend"
          class="send-button"
          icon="arrow"
        >
          发送
        </van-button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, watch, reactive } from 'vue'
import { useChatStore } from '@/stores/chat-streaming'

const chatStore = useChatStore()
const sidebarOpen = ref(false)
const inputMessage = ref('')
const messageContainer = ref<HTMLElement>()
const thinkingExpanded = reactive<Record<string, string[]>>({})

const conversations = computed(() => chatStore.conversations)
const currentMessages = computed(() => chatStore.currentMessages)
const currentConversationId = computed(() => chatStore.currentConversationId)
const isLoading = computed(() => chatStore.isLoading)

function toggleSidebar() {
  sidebarOpen.value = !sidebarOpen.value
}

function createNewChat() {
  chatStore.createNewConversation()
  sidebarOpen.value = false
}

function selectConversation(id: string) {
  chatStore.selectConversation(id)
  sidebarOpen.value = false
}

function deleteConversation(id: string) {
  chatStore.deleteConversation(id)
}

async function handleSend() {
  if (!inputMessage.value.trim() || isLoading.value) return
  
  const message = inputMessage.value.trim()
  inputMessage.value = ''
  
  await chatStore.sendMessage(message)
  scrollToBottom()
}

function scrollToBottom() {
  nextTick(() => {
    if (messageContainer.value) {
      messageContainer.value.scrollTop = messageContainer.value.scrollHeight
    }
  })
}

function formatTime(timestamp: number): string {
  const date = new Date(timestamp)
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  
  if (diff < 60000) return '刚刚'
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`
  
  return date.toLocaleDateString()
}

function formatMessage(content: string): string {
  if (!content) return ''
  
  // 简单的markdown渲染
  return content
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br>')
}

function shouldShowThinking(message: any): boolean {
  return message.isThinking || (message.thinking && message.thinking.trim())
}

function getThinkingTitle(message: any): string {
  if (message.isThinking) {
    return '🤔 AI正在深度思考...'
  } else if (message.thinking && message.thinking.trim()) {
    return '💭 思考过程'
  }
  return '💭 思考过程'
}

// 监听消息变化，自动滚动到底部
watch(currentMessages, (msgs) => {
  // 自动展开正在思考/已有思考内容的面板
  for (const m of msgs) {
    const hasThinking = shouldShowThinking(m as any)
    if (hasThinking) {
      // 确保思考面板始终展开
      thinkingExpanded[m.id] = ['thinking']
    }
    
    // 如果正在思考或流式输出，确保面板展开并滚动到底部
    if ((m as any).isThinking || (m as any).isStreaming) {
      if ((m as any).isThinking) {
        thinkingExpanded[m.id] = ['thinking']
      }
      // 延迟滚动，确保DOM更新完成
      nextTick(() => {
        scrollToBottom()
      })
    }
  }
  scrollToBottom()
}, { deep: true, immediate: true })

// 初始化时创建第一个对话
if (conversations.value.length === 0) {
  chatStore.createNewConversation()
}
</script>

<style scoped>
.chat-interface {
  display: flex;
  height: 100vh;
  background: #f7f8fa;
}

.sidebar {
  width: 280px;
  background: white;
  border-right: 1px solid #ebedf0;
  display: flex;
  flex-direction: column;
  transition: transform 0.3s ease;
}

.sidebar-header {
  padding: 16px;
  border-bottom: 1px solid #ebedf0;
}

.conversation-list {
  flex: 1;
  overflow-y: auto;
}

.conversation-item {
  padding: 12px 16px;
  border-bottom: 1px solid #f2f3f5;
  cursor: pointer;
  position: relative;
  transition: background-color 0.2s;
}

.conversation-item:hover {
  background: #f2f3f5;
}

.conversation-item.active {
  background: #e8f4ff;
  border-right: 2px solid #1989fa;
}

.conversation-title {
  font-size: 14px;
  font-weight: 500;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.conversation-time {
  font-size: 12px;
  color: #969799;
}

.delete-icon {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #ee0a24;
  opacity: 0;
  transition: opacity 0.2s;
}

.conversation-item:hover .delete-icon {
  opacity: 1;
}

.main-chat {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.chat-header {
  display: flex;
  align-items: center;
  padding: 16px 20px;
  background: white;
  border-bottom: 1px solid #ebedf0;
}

.menu-icon {
  font-size: 20px;
  margin-right: 16px;
  cursor: pointer;
  color: #646566;
}

.model-info {
  display: flex;
  flex-direction: column;
}

.model-name {
  font-size: 16px;
  font-weight: 600;
  color: #323233;
}

.model-desc {
  font-size: 12px;
  color: #969799;
}

.message-container {
  flex: 1;
  overflow-y: auto;
  padding: 20px;
}

.welcome-message {
  text-align: center;
  padding: 60px 20px;
  color: #646566;
}

.welcome-icon {
  font-size: 48px;
  margin-bottom: 16px;
}

.welcome-message h3 {
  margin: 0 0 8px 0;
  font-size: 18px;
  color: #323233;
}

.welcome-message p {
  margin: 0;
  font-size: 14px;
}

.message-wrapper {
  display: flex;
  margin-bottom: 20px;
  align-items: flex-start;
}

.message-wrapper.user {
  flex-direction: row-reverse;
}

.message-avatar {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  background: #f2f3f5;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0 12px;
  flex-shrink: 0;
}

.message-content {
  max-width: 70%;
  min-width: 100px;
}

.user .message-content {
  text-align: right;
}

.thinking-process {
  margin-bottom: 8px;
}

.thinking-content {
  background: linear-gradient(135deg, #f7f8fa 0%, #eef1f4 100%);
  padding: 12px;
  border-radius: 8px;
  font-size: 13px;
  color: #646566;
  white-space: pre-wrap;
  max-height: 300px;
  overflow-y: auto;
  border-left: 3px solid #1989fa;
  transition: all 0.3s ease;
}

.thinking-indicator {
  display: flex;
  align-items: center;
  margin-bottom: 8px;
  color: #1989fa;
  font-size: 12px;
  font-weight: 500;
  padding: 6px 0;
  animation: pulse 2s infinite;
}

@keyframes pulse {
  0% { opacity: 0.8; }
  50% { opacity: 1; }
  100% { opacity: 0.8; }
}

.thinking-text {
  line-height: 1.5;
  word-wrap: break-word;
  position: relative;
}

.thinking-stream {
  display: inline;
}

.thinking-cursor {
  display: inline;
  animation: blink 1s infinite;
  color: #1989fa;
  font-weight: bold;
  margin-left: 2px;
}

.content-stream {
  position: relative;
  display: inline-block;
  width: 100%;
}

.content-cursor {
  display: inline;
  animation: blink 1s infinite;
  color: #1989fa;
  font-weight: bold;
  margin-left: 2px;
}

@keyframes blink {
  0%, 50% { opacity: 1; }
  51%, 100% { opacity: 0; }
}

.message-text {
  background: white;
  padding: 12px 16px;
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.1);
  font-size: 14px;
  line-height: 1.5;
  word-wrap: break-word;
}

.user .message-text {
  background: #1989fa;
  color: white;
}

.typing-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #969799;
}

.no-content {
  color: #969799;
  font-style: italic;
}

.message-time {
  font-size: 12px;
  color: #c8c9cc;
  margin-top: 4px;
}

.input-area {
  display: flex;
  padding: 16px 20px;
  background: white;
  border-top: 1px solid #ebedf0;
  gap: 12px;
  align-items: flex-end;
}

.message-input {
  flex: 1;
}

.send-button {
  flex-shrink: 0;
}

/* 移动端适配 */
@media (max-width: 768px) {
  .sidebar {
    position: fixed;
    left: 0;
    top: 0;
    height: 100vh;
    z-index: 1000;
    transform: translateX(-100%);
  }
  
  .sidebar-open {
    transform: translateX(0);
  }
  
  .main-chat {
    width: 100%;
  }
  
  .message-content {
    max-width: 85%;
  }
}
</style>