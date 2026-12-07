// 文件调查首页需要的接口
import Router from '@koa/router';
const router = new Router();

import db from '../config/db.js';

router.get('/test', async (ctx) => {
    const [rows] = await db.query('SELECT * FROM questions limit 1');
    console.log(rows);
    ctx.body = rows[0];
})

router.get('/home', async (ctx) => {    // 首页接口
    const [rows] = await db.query('SELECT count(*)as total FROM questions');

    ctx.body = {
        total: rows[0].total,
        questionListCount: 5,
    };
})

export default router;
