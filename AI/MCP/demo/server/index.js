import express from 'express'
const app = express()
import cors from 'cors'
import { LLM } from '../lib/llm.js'
const llm = new LLM('qwen3.5:0.8b', 'http://localhost:11434', '123456')


app.use(cors())
app.use(express.json())



app.post('/chat', async (req, res)=>{
    const {msg} = req.body

    const messages = [
        { role: 'system', content: '你是一个ai助手，如果有需要，你可以调用ListFiles工具来查找制定目录下的文件和文件夹' },
        { role: 'user', content: msg },
    ]

    
    const reply = await llm.chat(messages)

    res.json({
        reply,
    })
    
})






app.listen(3000, () => {
    console.log('server is running on port 3000')
})
