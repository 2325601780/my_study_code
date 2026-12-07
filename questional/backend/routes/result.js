import Router from '@koa/router';
const router = new Router();

import db from '../config/db.js';


// 获取数据库中的倒数5条数据
router.get('/result', async (ctx) => {
  const [results] = await db.query('SELECT * FROM response_answers ORDER BY id DESC LIMIT 5');
  // 处理结果
  let count = 0
  results.forEach(result => {
    if(result.is_correct){
      count++;
    }
  })
  ctx.body = {
    count,
  };
});


export default router;