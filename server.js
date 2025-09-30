const express = require('express')
const cors = require('cors')
const axios = require('axios')

const app = express()
const PORT = 3002

// 启用CORS
app.use(cors())
app.use(express.json())

// 测试端点
app.get('/api/test', (req, res) => {
  res.json({ message: '代理服务器运行正常', timestamp: new Date().toISOString() })
})

// DeepSeek API代理
app.post('/api/chat', async (req, res) => {
  try {
    const API_KEY = 'your-dashscope-api-key-here'  // https://bailian.console.aliyun.com/?tab=model#/api-key 在该地址下申请替换成自己的api_key
    const BASE_URL = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation'
    
    console.log('收到请求:', JSON.stringify(req.body, null, 2))
    
    // 如果是流式响应
    if (req.body.parameters?.incremental_output) {
      console.log('处理流式请求...')
      res.setHeader('Content-Type', 'text/event-stream')
      res.setHeader('Cache-Control', 'no-cache')
      res.setHeader('Connection', 'keep-alive')
      res.setHeader('Access-Control-Allow-Origin', '*')
      
      const response = await axios({
        method: 'POST',
        url: BASE_URL,
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
          'X-DashScope-SSE': 'enable'
        },
        data: req.body,
        responseType: 'stream'
      })
      
      console.log('开始转发流式响应...')
      response.data.on('data', (chunk) => {
        console.log('收到流式数据块:', chunk.toString())
      })
      
      response.data.pipe(res)
    } else {
      console.log('处理同步请求...')
      const response = await axios({
        method: 'POST',
        url: BASE_URL,
        headers: {
          'Authorization': `Bearer ${API_KEY}`,
          'Content-Type': 'application/json'
        },
        data: req.body
      })
      
      res.json(response.data)
    }
  } catch (error) {
    console.error('API Error:', error.message)
    if (error.response) {
      console.error('Response status:', error.response.status)
      console.error('Response data:', error.response.data)
      res.status(error.response.status).json(error.response.data)
    } else {
      res.status(500).json({ error: 'Internal server error', message: error.message })
    }
  }
})

app.listen(PORT, '0.0.0.0', () => {
  console.log(`代理服务器运行在:`)
  console.log(`  本地访问: http://localhost:${PORT}`)
  console.log(`  局域网访问: http://192.168.0.109:${PORT}`)
  console.log(`  局域网访问: http://172.16.26.48:${PORT}`)
})
