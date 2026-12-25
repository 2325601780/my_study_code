import { jsonSchema } from "ai"

export const weatherTool = {
    description: '用于查询指定城市的天气信息',
    inputSchema: jsonSchema({
        type: 'object',
        properties: {
            city: { type: 'string', description: '城市名称，如北京、上海等',},
        },
        required: ['city'],
        additionalProperties: false,
    }),
    execute: async ({city}: {city: string}) => {
        // 返回数据
        const mockWeather: Record<string, string> = {
            '北京': '晴，15到25摄氏度，东南风2级',
            '上海': '阴云，20到25摄氏度，东南风3级',
            '广州': '晴，5到15摄氏度，东南风4级',
            '深圳': '阴云，20到25摄氏度，东南风5级',
        }
        return mockWeather[city] || '未找到该城市的天气信息'
    },
}