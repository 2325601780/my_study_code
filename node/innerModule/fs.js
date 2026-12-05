const http = require('node:http')
const fs = require('node:fs')

// 创建一个 HTTP 服务
const server = http.createServer((req, res) => {    // req: 请求对象, res: 响应对象
    if (req.url == '/avatar') {
        const data = fs.readFileSync('./avatar.jpg')
        res.end(data)
    }else if (req.url == '/info'){
        res.writeHead(200, { 'Content-Type': 'text/plain;charset=utf-8' })
        const data = fs.readFileSync('./info.txt')
        res.end(data)
    }else{
        res.end('404 Not Found')
    }
})


server.listen(3000, () => {
    console.log('server is running at http://localhost:3000')
})