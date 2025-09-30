# DeepSeek-R1 聊天应用

一个基于 Vue 3 + Vant 4 构建的现代化聊天界面，集成阿里云 DashScope API 调用 DeepSeek-R1 模型，支持实时思考过程显示和流式响应。

![Vue](https://img.shields.io/badge/Vue-3.4.0-4FC08D?style=flat-square&logo=vue.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3.0-3178C6?style=flat-square&logo=typescript)
![Vant](https://img.shields.io/badge/Vant-4.9.21-07C160?style=flat-square)
![Vite](https://img.shields.io/badge/Vite-5.0.10-646CFF?style=flat-square&logo=vite)

## ✨ 功能特性

### 🤖 AI 对话功能
- **DeepSeek-R1 集成**：通过 DashScope API 调用最新的 DeepSeek-R1 模型
- **实时思考过程**：显示 AI 的完整思考过程，支持实时更新
- **流式响应**：支持 SSE 流式输出，实时显示 AI 回复
- **智能内容解析**：自动识别和分离思考内容与最终回答

### 💬 聊天界面
- **多对话管理**：支持创建、切换和删除多个对话会话
- **现代化 UI**：基于 Vant 4 组件库，界面美观易用
- **响应式设计**：完美适配桌面端和移动端
- **侧边栏导航**：类似 Ollama 的界面布局，操作直观

### 🔧 技术特性
- **CORS 代理**：内置 Express 代理服务器解决跨域问题
- **局域网访问**：支持局域网内多设备访问
- **错误恢复**：流式调用失败时自动回退到同步调用
- **调试工具**：内置 API 调试页面，便于问题排查

## 🚀 快速开始

### 环境要求

- Node.js >= 20.19.2
- npm >= 10.8.2

### 安装依赖

```bash
npm install
```

### 配置 API Key

在 `server.js` 文件中配置您的 DashScope API Key：

```javascript
const API_KEY = 'your-dashscope-api-key-here'
```

### 启动应用

```bash
# 同时启动代理服务器和前端应用
npm start

# 或者分别启动
npm run server  # 启动代理服务器 (端口 3001)
npm run dev     # 启动前端应用 (端口 3000)
```

### 访问应用

- **本地访问**：http://localhost:3000
- **局域网访问**：http://[您的IP]:3000

## 📁 项目结构

```
deepseek-r1-1.5b/
├── src/
│   ├── components/
│   │   └── ChatInterface.vue      # 主聊天界面组件
│   ├── services/
│   │   └── api.ts                 # API 服务封装
│   ├── stores/
│   │   ├── chat-streaming.ts      # 流式聊天状态管理
│   │   ├── chat-simple.ts         # 简化版状态管理
│   │   └── chat.ts                # 基础状态管理
│   ├── router/
│   │   └── index.ts               # 路由配置
│   ├── App.vue                    # 根组件
│   └── main.ts                    # 应用入口
├── server.js                      # Express 代理服务器
├── debug-test.html               # API 调试工具
├── test-api.html                 # API 测试页面
├── vite.config.ts                # Vite 配置
├── package.json                  # 项目配置
└── README.md                     # 项目文档
```

## 🛠️ 技术栈

### 前端技术
- **Vue 3**：渐进式 JavaScript 框架
- **TypeScript**：类型安全的 JavaScript 超集
- **Vant 4**：轻量、可靠的移动端组件库
- **Pinia**：Vue 的状态管理库
- **Vue Router**：Vue.js 官方路由管理器
- **Vite**：下一代前端构建工具

### 后端技术
- **Express**：Node.js Web 应用框架
- **Axios**：Promise 基于的 HTTP 客户端
- **CORS**：跨域资源共享中间件

### 开发工具
- **Concurrently**：并行运行多个命令
- **Vue TSC**：Vue 的 TypeScript 编译器

## 🎯 核心功能说明

### 思考过程显示

应用支持显示 DeepSeek-R1 的完整思考过程：

1. **实时思考**：AI 开始思考时显示"🤔 正在思考..."
2. **过程展示**：思考内容实时更新显示
3. **内容分离**：自动分离思考过程和最终回答
4. **折叠展示**：思考过程以可折叠面板形式展示

### 流式响应处理

```javascript
// 支持多种 API 响应格式
if (data.output?.choices?.[0]?.message?.content) {
  content = data.output.choices[0].message.content
} else if (data.output?.text) {
  content = data.output.text
} else if (data.choices?.[0]?.delta?.content) {
  content = data.choices[0].delta.content
}
```

### 多对话管理

- 创建新对话
- 切换对话历史
- 删除不需要的对话
- 自动生成对话标题

## 🔧 配置说明

### Vite 配置

```typescript
// vite.config.ts
export default defineConfig({
  plugins: [
    vue(),
    Components({
      resolvers: [VantResolver()], // Vant 组件自动导入
    }),
  ],
  server: {
    port: 3000,
    host: true // 允许局域网访问
  }
})
```

### 代理服务器配置

```javascript
// server.js
app.listen(PORT, '0.0.0.0', () => {
  console.log(`代理服务器运行在:`)
  console.log(`  本地访问: http://localhost:${PORT}`)
  console.log(`  局域网访问: http://[您的IP]:${PORT}`)
})
```

## 🐛 调试工具

项目内置了调试工具，访问 `/debug-test.html` 可以：

1. **测试代理服务器**：验证代理服务器连接状态
2. **测试同步 API**：测试同步 API 调用
3. **测试流式 API**：测试流式响应功能
4. **测试思考提取**：验证思考过程提取逻辑

## 📱 移动端适配

应用完全支持移动端访问：

- 响应式布局设计
- 触摸友好的交互
- 移动端侧边栏抽屉式展示
- 适配不同屏幕尺寸

## 🔒 安全说明

- API Key 存储在服务器端，前端无法直接访问
- 通过代理服务器调用 API，避免 CORS 问题
- 支持局域网访问，便于团队协作

## 🚀 部署说明

### 开发环境
```bash
npm start
```

### 生产环境
```bash
# 构建前端应用
npm run build

# 启动代理服务器
npm run server

# 使用 PM2 等工具管理进程
pm2 start server.js --name deepseek-chat
```

## 🤝 贡献指南

1. Fork 本仓库
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 打开 Pull Request

## 📄 许可证

本项目采用 MIT 许可证 - 查看 [LICENSE](LICENSE) 文件了解详情

## 🙏 致谢

- [Vue.js](https://vuejs.org/) - 渐进式 JavaScript 框架
- [Vant](https://vant-contrib.gitee.io/vant/) - 移动端组件库
- [DeepSeek](https://www.deepseek.com/) - AI 模型提供商
- [阿里云 DashScope](https://dashscope.aliyun.com/) - AI 服务平台

## 📞 联系方式

如有问题或建议，请通过以下方式联系：

- 提交 Issue
- 发送邮件
- 创建 Pull Request

---

⭐ 如果这个项目对您有帮助，请给它一个星标！