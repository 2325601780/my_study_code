import { createClient } from './client.js'

const client = await createClient()



console.log('server提供的 tools:');
console.log(JSON.stringify(await client.listTools(), null, 2))   // 查看server提供的工具函数

const result = await client.callTool({   // 客户端指明调用某个工具函数
    name: 'ListFiles',
    arguments: {
        path: '.',
    },
})

console.log('调用ListFiles工具函数的结果:');
console.log(result)
