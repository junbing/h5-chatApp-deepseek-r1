// 动态获取代理服务器地址
const getBaseUrl = () => {
  const hostname = window.location.hostname
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'http://localhost:3002/api/chat'
  } else {
    return `http://${hostname}:3002/api/chat`
  }
}

const BASE_URL = getBaseUrl()

export interface Message {
  role: 'user' | 'assistant' | 'system'
  content: string
}

export interface ChatResponse {
  output?: {
    text?: string
    choices?: Array<{
      message: {
        role: string
        content: string
        reasoning_content?: string
      }
    }>
  }
  choices?: Array<{
    message?: {
      role: string
      content: string
      reasoning_content?: string
    }
    delta?: {
      content: string
      reasoning_content?: string
    }
  }>
  message?: {
    content: string
    reasoning_content?: string
  }
  content?: string
  usage?: {
    input_tokens: number
    output_tokens: number
    total_tokens: number
  }
  request_id?: string
}

class ApiService {
  async sendMessage(messages: Message[]): Promise<ReadableStream> {
    const response = await fetch(BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'DeepSeek-V3.1',
        input: {
          messages: messages
        },
        parameters: {
          result_format: 'message',
          incremental_output: true,
          max_tokens: 2000,
          temperature: 0.7
        }
      })
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return response.body!
  }

  async sendMessageSync(messages: Message[]): Promise<ChatResponse> {
    const response = await fetch(BASE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'DeepSeek-V3.1',
        input: {
          messages: messages
        },
        parameters: {
          result_format: 'message'
        }
      })
    })

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`)
    }

    return await response.json()
  }
}

export const apiService = new ApiService()