// 向前端发送请求，获取首页需要的数据
function getQuestion() {
    fetch('http://localhost:3000/question')
    .then(res => res.json())
    .then(data => {
        console.log(data);
        // 将data中的title展示到questionText中
        document.getElementById('questionText').textContent = data.question.title;

        // 将data中的options展示到options中
        const optionsBox = document.getElementById('options');
        optionsBox.innerHTML = '';
        data.options.forEach(option => {
            // 用 label 包裹，点击整行即可选中
            const optionElement = document.createElement('label');
            optionElement.className = 'option';

            // 隐藏的原生 radio，驱动 :has(input:checked) 选中样式
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'option';
            radio.value = option.id;
            radio.className = 'sr-only';

            // 左侧字母标记 A/B/C/D
            const badge = document.createElement('span');
            badge.className = 'option__badge';
            badge.textContent = option.label;

            // 选项文字
            const text = document.createElement('span');
            text.className = 'option__text';
            text.textContent = option.content;

            // 右侧圆形选中指示
            const mark = document.createElement('span');
            mark.className = 'option__radio';
            mark.setAttribute('aria-hidden', 'true');

            optionElement.append(radio, badge, text, mark);
            optionsBox.appendChild(optionElement);
        });
    });
}

getQuestion();

// 当前题目选中一个选项后，下一题按钮要可以点击
const nextBtn = document.getElementById('nextBtn');
// 监听options中的radio选中事件
const optionsEl = document.getElementById('options');
optionsEl.addEventListener('change', (e) => {
    if (e.target.tagName === 'INPUT' && e.target.name === 'option') {
        nextBtn.disabled = false;
    }
});

// 点击下一题按钮，将当前选中的选项提交到后端
// 跳转到下一道题目
let currentQuestion = 1;
nextBtn.addEventListener('click', () => {
    // 提交当前选中的选项到后端
    const selectedOption = optionsEl.querySelector('input[name="option"]:checked');
    console.log(selectedOption.value);
    // 将当前的用户选中的选项提交到后端
    fetch(`http://localhost:3000/answer?answer=${selectedOption.value}`)
        .then(res => res.json())
        .then(data => {
            console.log(data);
            // 跳转到下一道题目
            getQuestion();
        });
    
    // 更新当前页面的第 x / 5
    currentQuestion++;
    document.getElementById('currentQuestion').textContent = currentQuestion;
    // 更新答题进度条的长度
    document.getElementById('progressPercent').textContent = `${currentQuestion * 20}%`;
    document.getElementById('progressFill').style.width = `${currentQuestion * 100}%`;
    
    if(currentQuestion === 5){
        // 下一题的按钮展示成提交
        nextBtn.textContent = '提交';
        nextBtn.setAttribute('type', 'submit');
        nextBtn.classList.remove('next');
        nextBtn.classList.add('submit');

    }else if(currentQuestion > 5){
        // 跳转到结果页面
        window.location.href = '/frontend/result.html';
    }


});
