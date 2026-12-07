import Koa from 'koa';

const app = new Koa();

import cors from '@koa/cors';
app.use(cors());


// 引入首页路由
import homeRouter from './routes/home.js';
app.use(homeRouter.routes());

// 引入答题页面路由
import questionRouter from './routes/question.js';
app.use(questionRouter.routes());

// 引入结果页面路由
import resultRouter from './routes/result.js';
app.use(resultRouter.routes());


// app.use(async (ctx) => {
//   ctx.body = 'hello world';
// })


app.listen(3000);
