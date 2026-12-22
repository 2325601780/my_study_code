import express from 'express'
import cors from 'cors'
import axios from 'axios'
import { DirFiles, Weather } from './tools.js'

const app = express()


// 允许跨域请求
app.use(cors())

app.use(express.json())   // 解析post请求体为 JSON 格式

app.post('/chat', async (req, res) => {
    // 从请求体中获取 question 字段
    const { question } = req.body
    console.log(question);
    // 将任务传给模型
    const messages = [
        { role: 'system', content: '你是一个ai助手' },
        { role: 'user', content: question },
    ]

    const response = await axios.post('http://localhost:11434/api/chat', {
        headers: {
            'Content-Type': 'application/json'
        },
        model: 'qwen3.5:0.8b',
        messages,
        stream: false,
        tools: [
            {
                type: 'function',
                function: {
                    name: 'DirFiles',
                    description: '列出当前目录下的文件和文件夹',
                    parameters: {}         // 描述这个工具函数的参数长什么样，干什么用的
                }
            },
            {
                type: 'function',
                function: {
                    name: 'Weather',
                    description: '查询指定城市的当前天气',
                    parameters: {
                        type: 'object',
                        properties: {
                            city: {
                                type: 'string',
                                description: '城市名称，例如：北京、上海、南昌'
                            }
                        },
                        required: ['city']
                    }
                }
            }
        ]

    })
    console.log(response.data.message);
    console.log(response.data.message.tool_calls[0].function);
    const reply = response.data.message.thinking

    if (response.data.message.tool_calls && response.data.message.tool_calls.length > 0) {     // 判断模型有没有说它要调用工具
        const toolCall = response.data.message.tool_calls[0].function.name
        if (toolCall === 'DirFiles') {
            await DirFiles(res, messages)
            console.log(messages);
            const result = await axios.post('http://localhost:11434/api/chat', {
                headers: {
                    'Content-Type': 'application/json'
                },
                model: 'qwen3.5:0.8b',
                messages,
                stream: false,
            })
            console.log(result.data.message.content);
            res.json({
                reply: reply,
                msg: result.data.message.content
            })
        }
        else if (toolCall === 'Weather') {
            const args = response.data.message.tool_calls[0].function.arguments
            const weatherResult = await Weather(args.city)
            messages.push({ role: 'tool', content: `天气情况如下：\n${weatherResult}` })
            const result = await axios.post('http://localhost:11434/api/chat', {
                model: 'qwen3.5:0.8b',
                messages,
                stream: false,
            })
            console.log(result.data.message.content);
            res.json({
                reply: reply,
                msg: result.data.message.content
            })

        }

        return
    }

    // 模型没有调用工具，直接返回结果
    res.json({
        reply: reply,  // 模型第一次思考的内容
        msg: response.data.message.content  // 模型第一次返回的内容
    })

})


app.listen(3000, () => {
    console.log('server is running on port 3000')
})
