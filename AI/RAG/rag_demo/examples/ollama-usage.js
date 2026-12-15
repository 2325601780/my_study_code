import ollama from 'ollama'

async function main() {
    const res = await ollama.embeddings({
        model: 'nomic-embed-text',
        prompt: '你好,我是张三'
    })
    console.log(res.embedding)
}



main()