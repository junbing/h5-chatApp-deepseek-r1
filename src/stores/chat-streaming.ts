import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { apiService, type Message } from '@/services/api'

export interface ChatMessage extends Message {
  id: string
  timestamp: number
  thinking?: string
  isStreaming?: boolean
  isThinking?: boolean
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

  // 保存聊天到后端数据库
  async function saveChatToDB(payload: {
    userContent: string
    aiContent: string
    conversationId?: string
    model?: string
  }) {
    try {
      const apiUrl = `${window.location.protocol}//${window.location.hostname}:3002/api/chat/save`
      const res = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      if (!res.ok) {
        const text = await res.text()
        console.error('保存聊天失败:', res.status, text)
      }
    } catch (e) {
      console.error('保存聊天异常:', e)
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
      isStreaming: true,
      thinking: '',
      isThinking: false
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

      // 构建请求体，启用流式输出
      const requestBody = {
        model: 'deepseek-r1',
        input: {
          messages: messages
        },
        parameters: {
          result_format: 'message',
          incremental_output: true
        }
      }

      console.log('请求体:', requestBody)

      // 使用fetch进行流式请求
      const apiUrl = `${window.location.protocol}//${window.location.hostname}:3002/api/chat`
      console.log('API URL:', apiUrl)
      
      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(requestBody)
      })

      console.log('响应状态:', response.status, response.statusText)

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      const reader = response.body!.getReader()
      const decoder = new TextDecoder()

      let fullContent = ''
      let thinkingContent = ''
      let isInThinking = false
      let buffer = ''

      console.log('开始读取流式响应...')

      while (true) {
        const { done, value } = await reader.read()
        if (done) {
          console.log('流式响应读取完成')
          break
        }

        const chunk = decoder.decode(value, { stream: true })
        console.log('收到数据块:', chunk)
        buffer += chunk
        const lines = buffer.split('\n')
        
        // 保留最后一行（可能不完整）
        buffer = lines.pop() || ''

        for (const line of lines) {
          console.log('处理行:', line)
          
          // 尝试直接解析JSON（不依赖SSE格式）
          if (line.trim() && !line.startsWith(':')) {
            try {
              const data = JSON.parse(line.trim())
              console.log('直接解析的数据:', data)
              
              let deltaContent = ''
              let deltaReasoning = ''
              
              // 尝试多种响应格式（内容）
              if (data.output?.choices?.[0]?.message?.content) {
                deltaContent = data.output.choices[0].message.content
              } else if (data.output?.text) {
                deltaContent = data.output.text
              } else if (data.choices?.[0]?.delta?.content) {
                deltaContent = data.choices[0].delta.content
              } else if (data.choices?.[0]?.message?.content) {
                deltaContent = data.choices[0].message.content
              }

              // 尝试多种响应格式（思考/推理）
              if (data.output?.choices?.[0]?.message?.reasoning_content) {
                deltaReasoning = data.output.choices[0].message.reasoning_content
              } else if (data.choices?.[0]?.delta?.reasoning_content) {
                deltaReasoning = data.choices[0].delta.reasoning_content
              }

              console.log('提取的内容:', { deltaContent, deltaReasoning })

              // 处理推理内容
              if (deltaReasoning) {
                if (!isInThinking) {
                  isInThinking = true
                  updateMessage(assistantMessage.id, {
                    isThinking: true,
                    thinking: ''
                  })
                }
                thinkingContent += deltaReasoning
                updateMessage(assistantMessage.id, {
                  thinking: thinkingContent,
                  isThinking: true
                })
                console.log('更新思考内容:', thinkingContent)
              }

              // 处理回答内容
              if (deltaContent) {
                // 如果有内容且之前在思考，先结束思考状态
                if (isInThinking && deltaContent.trim()) {
                  console.log('思考结束，开始回答')
                  updateMessage(assistantMessage.id, {
                    isThinking: false
                  })
                  isInThinking = false
                }

                // 检测思考过程开始
                if (deltaContent.includes('<think>') && !isInThinking) {
                  isInThinking = true
                  updateMessage(assistantMessage.id, {
                    isThinking: true,
                    thinking: ''
                  })
                  
                  const thinkStartIndex = deltaContent.indexOf('<think>')
                  if (thinkStartIndex !== -1) {
                    const beforeThink = deltaContent.substring(0, thinkStartIndex)
                    const afterThink = deltaContent.substring(thinkStartIndex + 7)
                    
                    if (beforeThink) {
                      fullContent += beforeThink
                      updateMessage(assistantMessage.id, {
                        content: fullContent,
                        isStreaming: true
                      })
                    }
                    
                    if (afterThink) {
                      thinkingContent += afterThink
                      updateMessage(assistantMessage.id, {
                        thinking: thinkingContent,
                        isThinking: true
                      })
                    }
                  }
                }
                // 检测思考过程结束
                else if (deltaContent.includes('</think>') && isInThinking) {
                  const thinkEndIndex = deltaContent.indexOf('</think>')
                  const beforeEnd = deltaContent.substring(0, thinkEndIndex)
                  const afterEnd = deltaContent.substring(thinkEndIndex + 8)
                  
                  if (beforeEnd) {
                    thinkingContent += beforeEnd
                    updateMessage(assistantMessage.id, {
                      thinking: thinkingContent,
                      isThinking: false
                    })
                  }
                  
                  isInThinking = false
                  
                  if (afterEnd) {
                    fullContent += afterEnd
                    updateMessage(assistantMessage.id, {
                      content: fullContent,
                      isStreaming: true
                    })
                  }
                }
                // 在思考过程中
                else if (isInThinking) {
                  thinkingContent += deltaContent
                  updateMessage(assistantMessage.id, {
                    thinking: thinkingContent,
                    isThinking: true
                  })
                }
                // 正常回答内容
                else {
                  fullContent += deltaContent
                  updateMessage(assistantMessage.id, {
                    content: fullContent,
                    isStreaming: true
                  })
                  console.log('更新回答内容:', fullContent)
                }
              }
              
              continue
            } catch (e) {
              // 如果不是JSON，继续尝试SSE格式
              console.log('不是JSON格式，尝试SSE格式')
            }
          }
          
          // 尝试SSE格式
          if (line.startsWith('data:')) {
            try {
              const jsonStr = line.slice(5).trim()
              if (jsonStr === '[DONE]') {
                console.log('收到结束标记')
                continue
              }
              if (!jsonStr) continue
              
              const data = JSON.parse(jsonStr)
              console.log('SSE格式解析的数据:', data)
              
              let deltaContent = ''
              let deltaReasoning = ''
              
              // 尝试多种响应格式（内容）
              if (data.output?.choices?.[0]?.message?.content) {
                deltaContent = data.output.choices[0].message.content
              } else if (data.output?.text) {
                deltaContent = data.output.text
              } else if (data.choices?.[0]?.delta?.content) {
                deltaContent = data.choices[0].delta.content
              } else if (data.choices?.[0]?.message?.content) {
                deltaContent = data.choices[0].message.content
              }

              // 尝试多种响应格式（思考/推理）
              if (data.output?.choices?.[0]?.message?.reasoning_content) {
                deltaReasoning = data.output.choices[0].message.reasoning_content
              } else if (data.choices?.[0]?.delta?.reasoning_content) {
                deltaReasoning = data.choices[0].delta.reasoning_content
              }

              console.log('SSE提取的内容:', { deltaContent, deltaReasoning })

              // 处理推理内容
              if (deltaReasoning) {
                if (!isInThinking) {
                  isInThinking = true
                  updateMessage(assistantMessage.id, {
                    isThinking: true,
                    thinking: ''
                  })
                }
                thinkingContent += deltaReasoning
                updateMessage(assistantMessage.id, {
                  thinking: thinkingContent,
                  isThinking: true
                })
                console.log('SSE更新思考内容:', thinkingContent)
              }

              // 处理回答内容
              if (deltaContent) {
                // 如果有内容且之前在思考，先结束思考状态
                if (isInThinking && deltaContent.trim()) {
                  console.log('思考结束，开始回答')
                  updateMessage(assistantMessage.id, {
                    isThinking: false
                  })
                  isInThinking = false
                }

                // 检测思考过程开始
                if (deltaContent.includes('<think>') && !isInThinking) {
                  isInThinking = true
                  updateMessage(assistantMessage.id, {
                    isThinking: true,
                    thinking: ''
                  })
                  
                  const thinkStartIndex = deltaContent.indexOf('<think>')
                  if (thinkStartIndex !== -1) {
                    const beforeThink = deltaContent.substring(0, thinkStartIndex)
                    const afterThink = deltaContent.substring(thinkStartIndex + 7)
                    
                    if (beforeThink) {
                      fullContent += beforeThink
                      updateMessage(assistantMessage.id, {
                        content: fullContent,
                        isStreaming: true
                      })
                    }
                    
                    if (afterThink) {
                      thinkingContent += afterThink
                      updateMessage(assistantMessage.id, {
                        thinking: thinkingContent,
                        isThinking: true
                      })
                    }
                  }
                }
                // 检测思考过程结束
                else if (deltaContent.includes('</think>') && isInThinking) {
                  const thinkEndIndex = deltaContent.indexOf('</think>')
                  const beforeEnd = deltaContent.substring(0, thinkEndIndex)
                  const afterEnd = deltaContent.substring(thinkEndIndex + 8)
                  
                  if (beforeEnd) {
                    thinkingContent += beforeEnd
                    updateMessage(assistantMessage.id, {
                      thinking: thinkingContent,
                      isThinking: false
                    })
                  }
                  
                  isInThinking = false
                  
                  if (afterEnd) {
                    fullContent += afterEnd
                    updateMessage(assistantMessage.id, {
                      content: fullContent,
                      isStreaming: true
                    })
                  }
                }
                // 在思考过程中
                else if (isInThinking) {
                  thinkingContent += deltaContent
                  updateMessage(assistantMessage.id, {
                    thinking: thinkingContent,
                    isThinking: true
                  })
                }
                // 正常回答内容
                else {
                  fullContent += deltaContent
                  updateMessage(assistantMessage.id, {
                    content: fullContent,
                    isStreaming: true
                  })
                  console.log('SSE更新回答内容:', fullContent)
                }
              }
              
            } catch (e) {
              console.error('解析SSE数据失败:', e, '原始数据:', line)
            }
          }
        }
      }

      // 完成流式响应
      updateMessage(assistantMessage.id, {
        isStreaming: false,
        isThinking: false
      })

      // 入库：流式完整回复
      try {
        await saveChatToDB({
          userContent: content.trim(),
          aiContent: fullContent,
          conversationId: currentConversationId.value || undefined,
          model: 'deepseek-r1'
        })
      } catch (e) {
        console.error('保存流式聊天失败:', e)
      }

      console.log('流式响应处理完成')

    } catch (error: any) {
      console.error('发送消息失败:', error)
      
      // 如果流式失败，尝试同步调用
      try {
        console.log('流式调用失败，尝试同步调用')
        const messages: Message[] = currentMessages.value
          .filter(m => m.id !== assistantMessage.id)
          .map(m => ({
            role: m.role,
            content: m.content
          }))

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
        // 同步响应中的 reasoning_content 字段
        if (!thinkingContent) {
          if (response.output?.choices?.[0]?.message?.reasoning_content) {
            thinkingContent = response.output.choices[0].message.reasoning_content
          } else if (response.choices?.[0]?.message?.reasoning_content) {
            thinkingContent = response.choices[0].message.reasoning_content
          }
        }
        
        updateMessage(assistantMessage.id, {
          content: responseContent,
          thinking: thinkingContent || undefined,
          isStreaming: false,
          isThinking: false
        })

        // 入库：同步完整回复
        try {
          await saveChatToDB({
            userContent: content.trim(),
            aiContent: responseContent,
            conversationId: currentConversationId.value || undefined,
            model: 'deepseek-r1'
          })
        } catch (e) {
          console.error('保存同步聊天失败:', e)
        }

      } catch (syncError: any) {
        console.error('同步调用也失败:', syncError)
        updateMessage(assistantMessage.id, {
          content: `错误：${error?.message || '未知错误'}\n\n请检查控制台获取详细信息。`,
          isStreaming: false,
          isThinking: false
        })
      }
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