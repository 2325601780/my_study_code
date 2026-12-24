// 数组
// let arr: number[] = []
// arr = [1,2,3]


let arr: (number | string)[] = [1, '2', '3']

let arr2: Array<number | string> = [1,'2','3']


//let arr3 = []
//arr3.push(1)

const arr4: readonly number[] = [1,2,3]
console.log(arr4[2]);
//arr4.push(4)
//arr4[1] = 2


const arr5: number[][] = [[1,2,3],[4,5,6]]
