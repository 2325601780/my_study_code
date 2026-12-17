import React, { useRef, useState } from 'react'

export default function App() {
  const inputRef = useRef(null)
  const [output, setOutput] = useState('思考中...')

  const send = async () => {
    const message = inputRef.current.value
    if (message) {
      setOutput('')
      // 因为后端提供的接口要跟前端建立持久连接，且返回的是事件流，所以这里不能用fetch,只能用EventSource创建事件源
      const eventSource = new EventSource('http://localhost:3000/chat?msg=' + message)
      eventSource.addEventListener('message', (event) => {     // 监听后端返回的事件流
        console.log(event.data);
        setOutput(prev => prev + event.data)
      })
      eventSource.addEventListener('end', (event) => {
        console.log(event);
        eventSource.close()
      })
    }
  }


  return (
    <div>
      <div>
        <input type="text" placeholder="请输入" ref={inputRef} />
        <button onClick={send}>发送</button>
      </div>

      <div className="output">{output}</div>
    </div>
  )
}
