// 工具函数(辅助函数)
import ollama from 'ollama'

// 对文本进行切割
function splitText(text, chunkSize = 300, overlap = 50) {
    let i = 0
    const chunks = []
    while (i < text.length) {
        chunks.push(text.slice(i, i + chunkSize))
        i = i + chunkSize - overlap
    }
    return chunks
}


// 获取文本的向量表示, 嵌入一段文本
function getEmbedding(text) {
    return ollama.embeddings({
        model: 'nomic-embed-text',
        prompt: text
    })
}

// 获取文本的向量表示, 嵌入一长段文本
export async function getEmbeddings(text) {
    // 对文本进行切割
    const chunks = splitText(text)
    const embeddings = await Promise.all(chunks.map(chunk => getEmbedding(chunk)))
    return embeddings.map( (embedding, index) => ({
        vector: embedding.embedding,
        metadata: { text: chunks[index] }
    }) )
}

export async function getVector(text){
    return (await getEmbedding(text)).embedding
}
