// 获取数据库中的倒数5条数据
fetch('http://localhost:3000/result')
  .then(res => res.json())
  .then(data => {
    console.log(data);
    // 显示结果
    document.getElementById('count').innerText = data.count;
    document.querySelectorAll('#resultScore').forEach(item => {
        item.innerText = data.count/5*100;
    })
  })


// 点击再测一次按钮
document.getElementById('retestBtn').addEventListener('click', () => {
    window.location.href = '/frontend/question.html';
})

// 点击返回首页按钮
document.getElementById('homeBtn').addEventListener('click', () => {
    window.location.href = '/frontend/index.html';
})
