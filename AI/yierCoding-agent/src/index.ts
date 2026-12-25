import 'dotenv/config'
import { generateText, streamText, type ModelMessage, stepCountIs } from 'ai'
import { createOpenAI } from '@ai-sdk/openai'
import { createMockModel } from './mock-model.ts'
import { createInterface } from 'readline'
import { weatherTool } from './tools/utility-tools.ts'
import { agentLoop } from './agent/loop.ts'

const qwen = createOpenAI({
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    apiKey: process.env.DASHSCOPE_API_KEY,

})
const model = process.env.DASHSCOPE_API_KEY ? qwen.chat('qwen4-max') : createMockModel()

const messages: ModelMessage[] = []

const tools = { getWeather: weatherTool }

const SYSTEM = `你是一个super agent, 一个专注于软件开发的ai助手,需要查询信息的时候主动使用工具，不要编造数据。回答要简洁直接。`

const rl = createInterface({
    input: process.stdin,   // 从标准输入读取用户输入
    output: process.stdout, // 输出到标准输出
})

function ask() {
    rl.question('\nYou:', async (input) => {
        const trimmed = input.trim()
        if (!trimmed || trimmed === 'exit') {
            rl.close()
            return
        }
        messages.push({ role: 'user', content: trimmed })

        await agentLoop(model, tools, messages, SYSTEM)         // 自己定义的agent循环


        console.log();

        ask()
    })
}

ask()