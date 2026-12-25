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


## 总结
  1. 模型调用：streamText + model 
  2. 消息管理：messages 数组
  3. 交互循环：ask 递归  readline -> streamText -> push ->readline 的循环

# 从能聊天到能干活
 - 差一个循环：模型不止跑一次，而是跑一个循环 --- 想、做、看
 - think -> act -> observer

 ## 工具组成
 1. description
 2. inputSchema
 3. execute

 ## streamText + whenstop
 - 导致了AI SDK会自动创建一个循环，直到stopWhen条件不满足循环结束。但是这个循环是隐藏起来的，我们无法直接控制。

 - 生产级别的Agent，都需要自己能控制循环，每次循环中间做一些其他的操作，比如：token追踪、超时处理、错误处理等。

 ## 自己手动开发AgentLoop
  1. 定义了工具（description, inputSchema, execute）
  2. streamText 加了 tools 参数
  3. 用 fullStream 替换了 textStream，处理tool调用和结果返回
  4. 加了一个while 循环，每次循环处理一个消息


# 给Agent套保险丝
 1. 死循环检测
 2. Token 预算
 3. API容错


