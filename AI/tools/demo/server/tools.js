import { exec } from 'child_process'
import axios from 'axios'

export function DirFiles(res, messages) {
    return new Promise((resolve, reject) => {
        exec('dir', (error, stdout, stderr) => {
            if (error) {        // 执行失败
                res.json({
                    code: 0,
                    error: error.message
                })
                return
            }
            if (stderr) {         // 执行成功，但是有错误信息
                console.log(`命令出错：${stderr}`);
            }

            // 执行成功，没有错误信息
            messages.push({ role: 'tool', content: `列出当前目录下的文件列表：\n\`\`\n${stdout}\`\`\n` })
            resolve(messages)
        })
    })

}


// 查询指定城市的当前天气（Open-Meteo 免费接口，无需 API Key）
export async function Weather(city) {
    // 第一步：城市名 → 经纬度（地理编码）
    const geo = await axios.get('https://geocoding-api.open-meteo.com/v1/search', {
        params: { name: city, count: 1, language: 'zh', format: 'json' }
    })
    if (!geo.data.results) {
        return `没有查询到城市「${city}」的位置信息`
    }
    const { latitude, longitude, name } = geo.data.results[0]

    // 第二步：经纬度 → 当前天气
    const weather = await axios.get('https://api.open-meteo.com/v1/forecast', {
        params: {
            latitude,
            longitude,
            current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m',
            timezone: 'auto'
        }
    })

    const c = weather.data.current
    return `城市：${name}\n气温：${c.temperature_2m}°C（体感 ${c.apparent_temperature}°C）\n相对湿度：${c.relative_humidity_2m}%\n风速：${c.wind_speed_10m} km/h`
}
