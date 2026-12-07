import Router from '@koa/router';
const router = new Router();

import db from '../config/db.js';
// 答题页面需要的接口
// 1. 先到数据库表 questions 随机获取一道题， 
// 同时拿着这道题的id到 options 表中获取跟这道题相关的选项，返回给前端
router.get('/question', async (ctx) => {
    const [question] = await db.query('SELECT * FROM questions ORDER BY RAND() LIMIT 1');
    const [options] = await db.query('SELECT * FROM options WHERE question_id = ?', [question[0].id]);

    ctx.body = {
        question: question[0],
        options: options,
    };
})


// 2. 当前端点击下一题时，
// 将当前前端回答的题的答案提交到数据库表 response_answers 中，并记录是否回答正确
// 需要到数据库表 questions 中随机获取下一道题，但是不能重复获取已经回答过的题
// 同时到 options 表中获取跟这道题相关的选项，返回给前端
router.get('/answer',async (ctx)=>{
    const {answer}  = ctx.query
    console.log(answer);
    // 判断用户回答的选项是否是正确答案
    const [rows] = await db.query('SELECT is_correct,question_id FROM options WHERE id = ?', [answer]);
    const is_correct = rows[0].is_correct;
    const question_id = rows[0].question_id;

    console.log(is_correct)
    // 将用户回答的选项提交到数据库表 response_answers 中，并记录是否回答正确
    // 获取当前回答的题的id
    console.log(question_id);
    
    const [result] = await db.query(
        'INSERT INTO response_answers (question_id, is_correct, option_id) VALUES (?, ?, ?)',
        [question_id, is_correct,  answer]
    );
    console.log(result);
    if (result.affectedRows > 0) {
        ctx.body = {
            code: 200,
            message: '回答成功',
        }
    } else {
        ctx.body = {
            code: 400,
            message: '回答失败',
        }
    }

    
})


// 3. 当前端提交完了所有题的答案时，根据 response_answers 表中的数据，计算出用户回答的得分
// 并将得分返回给前端

export default router;