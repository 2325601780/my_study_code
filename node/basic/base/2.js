// 用户输入
const playerAction = process.argv[process.argv.length - 1]
// 电脑的输入
arr = ['rock', 'paper', 'scissors']
const computerAction = arr[Math.floor(Math.random() * 3)]

if (playerAction == computerAction) {
    console.log('平局')
}else if (playerAction == 'rock' && computerAction == 'scissors' || 
    playerAction == 'paper' && computerAction == 'rock' ||
    playerAction == 'scissors' && computerAction == 'paper'
){
    console.log('你赢了')
}else{
    console.log('你输了')
}




