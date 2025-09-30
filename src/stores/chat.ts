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
    // const userMessage = addMessage({
    //   role: 'user',
    //   content: content.trim()
    // })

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

      try {
        // 尝试流式调用以获取思考过程
        const stream = await apiService.sendMessage(messages)
        const reader = stream.getReader()
        const decoder = new TextDecoder()

        let fullContent = ''
        // let thinkingContent = ''
        let isInThinking = false
        let rawThinkingContent = ''

        while (true) {
          const { done, value } = await reader.read()
          if (done) break

          const chunk = decoder.decode(value)
          const lines = chunk.split('\n')

          for (const line of lines) {
            if (line.startsWith('data: ')) {
              try {
                const jsonStr = line.slice(6).trim()
                if (jsonStr === '[DONE]') continue
                
                const data = JSON.parse(jsonStr)
                console.log('流式数据:', data)
                
                let content = ''
                
                // 尝试多种响应格式
                if (data.output?.choices?.[0]?.message?.content) {
                  content = data.output.choices[0].message.content
                } else if (data.output?.text) {
                  content = data.output.text
                } else if (data.choices?.[0]?.delta?.content) {
                  content = data.choices[0].delta.content
                } else if (data.choices?.[0]?.message?.content) {
                  content = data.choices[0].message.content
                }

                if (content) {
                  // 检测思考过程开始
                  if (content.includes('<think>')) {
                    isInThinking = true
                    rawThinkingContent += content
                    
                    // 显示思考状态
                    updateMessage(assistantMessage.id, {
                      thinking: '🤔 正在思考...'
                    })
                  } 
                  // 检测思考过程结束
                  else if (content.includes('</think>')) {
                    isInThinking = false
                    rawThinkingContent += content
                    
                    // 提取完整的思考内容
                    const thinkMatch = rawThinkingContent.match(/<think>(.*?)<\/think>/s)
                    if (thinkMatch) {
                      updateMessage(assistantMessage.id, {
                        thinking: thinkMatch[1].trim()
                      })
                    }
                    rawThinkingContent = ''
                  } 
                  // 在思考过程中
                  else if (isInThinking) {
                    rawThinkingContent += content
                    
                    // 实时更新思考过程（去掉标签）
                    const currentThinking = rawThinkingContent
                      .replace(/<think>/g, '')
                      .replace(/<\/think>/g, '')
                      .trim()
                    
                    if (currentThinking) {
                      updateMessage(assistantMessage.id, {
                        thinking: currentThinking
                      })
                    }
                  } 
                  // 正常回答内容
                  else {
                    fullContent += content
                    updateMessage(assistantMessage.id, {
                      content: fullContent
                    })
                  }
                }
              } catch (e) {
                console.error('解析SSE数据失败:', e, '原始数据:', line)
              }
            }
          }
        }

        updateMessage(assistantMessage.id, {
          isStreaming: false
        })

      } catch (streamError) {
        console.error('流式调用失败，尝试同步调用:', streamError)
        
        // 如果流式调用失败，回退到同步调用
        const response = await apiService.sendMessageSync(messages)
        console.log('同步API响应:', response)
        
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

        // 从同步响应中提取思考过程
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
      }

    } catch (error) {
      console.error('发送消息失败:', error)
      updateMessage(assistantMessage.id, {
        content: `错误：${(error as any)?.message || '未知错误'}\n\n请检查控制台获取详细信息。`,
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