import { useRef, useState } from 'react'
import './app.css'

export default function App() {
    const inputRef = useRef(null)
    const [output, setOutput] = useState('')        // ['', () => {}]

    async function send() {
        if(!inputRef.current.value) {
            return
        }
        setOutput('思考中...')

        const endPoint = 'https://api.deepseek.com/chat/completions'
        const headers = {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + process.env.REACT_APP_API_KEY,
        }
        const response = await fetch(endPoint, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                model: 'deepseek-flash',
                messages: [{role: 'user', content: inputRef.current.value}],
                stream: true,
            }),
        })
        // const data = await response.json()
        // setOutput(data.choices[0].message.content)
        // 处理流式响应
        const reader = response.body.getReader()
        const decoder = new TextDecoder()
        let done = false
        let buffer = ''
        setOutput('')
        while(!done) {
            const {done: doneFlag, value} = await reader.read()
            done = doneFlag
            const chunkValue = buffer + decoder.decode(value)
            console.log(chunkValue);

            const lines = chunkValue.split('\n').filter(line => line.startsWith('data:'))
            for(let i = 0; i < lines.length; i++) {
                const line = lines[i]
                const incoming = line.slice(6)
                if(incoming == '[DONE]') {
                    break
                }
                const data = JSON.parse(incoming)
                const delta = data.choices[0].delta.content || ''
                if(delta) {
                    setOutput(prev => prev + delta)
                }
            }


        }

    }


    return (
        <div>
            <div className="input">
                <input type="text" placeholder="请输入" ref={inputRef} />
                <button onClick={send}>发送</button>
            </div>
            <div className="output">{output}</div>
        </div>
    )
}

