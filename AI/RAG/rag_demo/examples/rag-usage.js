import { SimpleRag } from '../src/index.js'

async function main() {
    const rag = new SimpleRag()
    await rag.initialize()
    const inserted1 = await rag.add('土豆是一种常见的蔬菜，它的颜色是黄色的，它的形状是圆形的。发芽的土豆不能食用，因为发芽的土豆含有龙葵素。')
    const inserted2 = await rag.add('白菜是一种常见的蔬菜，它的颜色是绿色的，它的形状是椭圆形的。腐烂的白菜不能食用，因为腐烂的白菜含有亚硝酸盐。')
    const inserted3 = await rag.add('西红柿是一种常见的蔬菜，它的颜色是红色的，它的形状是圆形的。发霉的西红柿不能食用，因为发霉的西红柿含有霉菌毒素。')
    const inserted4 = await rag.add('黄瓜是一种常见的蔬菜，它的颜色是绿色的，它的形状是长条形的。变软的黄瓜不能食用，因为变软的黄瓜已经腐败变质。')
    const inserted5 = await rag.add('胡萝卜是一种常见的蔬菜，它的颜色是橙色的，它的形状是长条形的。发黑的胡萝卜不能食用，因为发黑的胡萝卜已经霉变。')
    const inserted6 = await rag.add('茄子是一种常见的蔬菜，它的颜色是紫色的，它的形状是长条形的。变质的茄子不能食用，因为变质的茄子含有有害细菌。')
    const inserted7 = await rag.add('南瓜是一种常见的蔬菜，它的颜色是橙黄色的，它的形状是圆形的。发霉的南瓜不能食用，因为发霉的南瓜含有霉菌毒素。')
    const inserted8 = await rag.add('萝卜是一种常见的蔬菜，它的颜色是白色的，它的形状是长条形的。糠心的萝卜不能食用，因为糠心的萝卜已经失去营养并可能变质。')
    const inserted9 = await rag.add('洋葱是一种常见的蔬菜，它的颜色是紫色的，它的形状是圆形的。发芽的洋葱不能食用，因为发芽的洋葱营养流失且可能产生有害物质。')
    const inserted10 = await rag.add('芹菜是一种常见的蔬菜，它的颜色是绿色的，它的形状是长条形的。发黄的芹菜不能食用，因为发黄的芹菜已经变质。')
    const inserted11 = await rag.add('青椒是一种常见的蔬菜，它的颜色是绿色的，它的形状是近似圆形的。腐烂的青椒不能食用，因为腐烂的青椒含有有害细菌。')

    const res = await rag.query('发芽的土豆能吃吗')
    console.log(res)    
}

main()