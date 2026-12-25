import { streamText, type ModelMessage } from 'ai'

const MAX_STEPS = 10      // 最大循环次数


export async function agentLoop(
    model: any,
    tools: any,
    messages: ModelMessage[],
    system: string,
){
    let step = 0     // 当前循环次数
    while (step < MAX_STEPS){

        step++
        console.log(`\n ----step${step}------`);

        const result = streamText({
            model:model as any,
            system: `你是一个super agent, 一个专注于软件开发的ai助手,你说话简洁直接，喜欢用代码示例来解决问题。如果用户的问题不够清晰，你会反问而不是瞎猜`,
            messages,
            tools,
        })

        let hasToolCall = false
        let fullText = ''

        for await (const part of result.fullStream){
            switch (part.type){
                case 'text-delta':   // 模型没有要调用工具
                    process.stdout.write(part.text)
                    fullText += part.text
                    break
                case 'tool-call':    // 模型要调用工具
                    hasToolCall = true
                    console.log(`\n[调用工具：${part.toolName}(${JSON.stringify(part.input)})]`)
                    break
                case 'tool-result':
                    console.log(`\n[结果：${JSON.stringify(part.output)}]`)
                    break
            }
        }
        // 拿到这一步的完整结果追加到消息历史
        const stepMessage = await result.response
        messages.push(...stepMessage.messages)

        // 退出条件：模型没有要调用工具了
        if (!hasToolCall){
            if(fullText){
                console.log('fullText:',fullText);
            }
            break
        }
        // 如果还有工具调用，继续循环
        console.log(' >模型还在工作，继续下一步...');
        
    }

    if(step >= MAX_STEPS){
        console.log('\n>[最大循环次数已到，强制退出循环]');
    }
}

