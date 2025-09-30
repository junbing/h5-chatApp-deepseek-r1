import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { apiService, type Message } from '@/services/api'

export interface ChatMessage extends Message {
  id: string
  timestamp: number
  thinking?: string
  isStreaming?: boolean
}

export interface Conversation {
  id: string
  title: string
  messages: ChatMessage[]
  createdAt: number
  updatedAt: number
}

export const useChatStore = defineStore('chat', () => {
  const conversations = ref<Conversation[]>([])
  const currentConversationId = ref<string | null>(null)
  const isLoading = ref(false)

  const currentConversation = computed(() => {
    if (!currentConversationId.value) return null
    return conversations.value.find(c => c.id === currentConversationId.value) || null
  })

  const currentMessages = computed(() => {
    return currentConversation.value?.messages || []
  })

  function generateId(): string {
    return Date.now().toString(36) + Math.random().toString(36).substr(2)
  }

  function createNewConversation(): string {
    const id = generateId()
    const conversation: Conversation = {
      id,
      title: '新对话',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
    conversations.value.unshift(conversation)
    currentConversationId.value = id
    return id
  }

  function selectConversation(id: string) {
    currentConversationId.value = id
  }

  function deleteConversation(id: string) {
    const index = conversations.value.findIndex(c => c.id === id)
    if (index > -1) {
      conversations.value.splice(index, 1)
      if (currentConversationId.value === id) {
        currentConversationId.value = conversations.value.length > 0 ? conversations.value[0].id : null
      }
    }
  }

  function addMessage(message: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage {
    if (!currentConversationId.value) {
      createNewConversation()
    }

    const chatMessage: ChatMessage = {
      ...message,
      id: generateId(),
      timestamp: Date.now()
    }

    const conversation = conversations.value.find(c => c.id === currentConversationId.value)
    if (conversation) {
      conversation.messages.push(chatMessage)
      conversation.updatedAt = Date.now()
      
      // 更新对话标题
      if (conversation.messages.length === 2 && message.role === 'assistant') {
        const firstUserMessage = conversation.messages.find(m => m.role === 'user')
        if (firstUserMessage) {
          conversation.title = firstUserMessage.content.slice(0, 30) + (firstUserMessage.content.length > 30 ? '...' : '')
        }
      }
    }

    return chatMessage
  }

  function updateMessage(messageId: string, updates: Partial<ChatMessage>) {
    const conversation = conversations.value.find(c => c.id === currentConversationId.value)
    if (conversation) {
      const messageIndex = conversation.messages.findIndex(m => m.id === messageId)
      if (messageIndex > -1) {
        Object.assign(conversation.messages[messageIndex], updates)
        conversation.updatedAt = Date.now()
      }
    }
  }

  async function sendMessage(content: string) {
    if (!content.trim() || isLoading.value) return

    if (!currentConversationId.value) {
      createNewConversation()
    }

    // 添加用户消息
    addMessage({
      role: 'user',
      content: content.trim()
    })

    // 添加助手消息占位符
    const assistantMessage = addMessage({
      role: 'assistant',
      content: '',
      isStreaming: true
    })

    isLoading.value = true

    try {
      const messages: Message[] = currentMessages.value
        .filter(m => m.id !== assistantMessage.id)
        .map(m => ({
          role: m.role,
          content: m.content
        }))

      console.log('发送消息到API:', messages)

      // 使用同步API调用
      const response = await apiService.sendMessageSync(messages)
      console.log('API响应:', response)
      
      let responseContent = ''
      let thinkingContent = ''
      
      // 尝试多种可能的响应格式
      if (response.output?.choices?.[0]?.message?.content) {
        responseContent = response.output.choices[0].message.content
      } else if (response.output?.text) {
        responseContent = response.output.text
      } else if (response.choices?.[0]?.message?.content) {
        responseContent = response.choices[0].message.content
      } else if (response.message?.content) {
        responseContent = response.message.content
      } else if (response.content) {
        responseContent = response.content
      } else {
        responseContent = `调试信息：\n${JSON.stringify(response, null, 2)}`
      }

      // 从响应中提取思考过程
      const thinkMatch = responseContent.match(/<think>(.*?)<\/think>/s)
      if (thinkMatch) {
        thinkingContent = thinkMatch[1].trim()
        responseContent = responseContent.replace(/<think>.*?<\/think>/s, '').trim()
      }

      console.log('提取的响应内容:', responseContent)
      console.log('提取的思考内容:', thinkingContent)

      updateMessage(assistantMessage.id, {
        content: responseContent,
        thinking: thinkingContent || undefined,
        isStreaming: false
      })

    } catch (error: any) {
      console.error('发送消息失败:', error)
      updateMessage(assistantMessage.id, {
        content: `错误：${error?.message || '未知错误'}\n\n请检查控制台获取详细信息。`,
        isStreaming: false
      })
    } finally {
      isLoading.value = false
    }
  }

  return {
    conversations,
    currentConversation,
    currentMessages,
    currentConversationId,
    isLoading,
    createNewConversation,
    selectConversation,
    deleteConversation,
    sendMessage
  }
})