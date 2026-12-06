const Router = require('@koa/router')

const router = new Router()

router.get('/login',(ctx)=>{
    ctx.body = 'login'
})

router.post('/register',(ctx)=>{
    ctx.body = {
        code:200,
        msg:'注册成功'
    }
})






module.exports = router