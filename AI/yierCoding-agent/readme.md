# 开发一个智能体

## 初始化
1. pnpm add ai @ai-sdk/openai dotenv
 - ai：是一个vercel 的AI SDK，没有它就用fetch 发送请求，有了它就不需要自己处理SSE流式解析，错误重试，请求格式的基本工作
 - @ai-sdk/openai：是openAI兼容协议适配器，用于将ai发送的流式数据转换为openAI的格式
 - dotenv：用于加载环境变量

 2. 配置tsconfig.json


## 进程持久化
 1. readline：用于从命令行读取用户输入
 2. 消息历史：把之前的对话记录保存起来

 