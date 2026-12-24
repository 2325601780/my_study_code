// 元组
let tuple: [number, string, boolean] = [1, '2', true]
let arr: number[] = [1,2,3]

let arr2: number[] = [4, ...arr]
console.log(...arr2);

type t = readonly [number, string]

