import { React, useRef, useState } from 'react'
import './App.css'

export default function App() {
    let question = '帮我列出当前目录下的所有文件和文件夹'
    const inputRef = useRef(null)
    const [thinking, setThinking] = useState('正在思考中')
    const [result, setResult] = useState('')

    const update = async () => {
        const res = await fetch('http://localhost:3000/chat', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                question
            })
        })
        const data = await res.json()
        console.log(data)
        setThinking(data.reply)
        setResult(data.msg)

    }

    return (
        <div className="App">
            <div>
                <input type="text" defaultValue={question} onChange={(e) => {
                    question = e.target.value
                }} />
                <button onClick={update}>提交</button>
            </div>

            <div className="output">
                <div className="think">{thinking}</div>
                <div className="result">{result}</div>
            </div>
        </div>
    )
}
