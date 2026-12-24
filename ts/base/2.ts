// 类型系统
// boolean/number/string/undefined/null/symbol/bigint/object/

let a = 'hello'                     // string字面量类型
let b = new String('hello')         // String包装对象类型
b = '123'
//a = b   


let obj: Object
obj = true
obj = 'hi'
obj = 1
obj = {}
obj = []
//obj = null

let obj2: {}
obj2 = {}
obj2 = []
obj2 = 1



let obj3: object
obj3 = {}
obj3 = []
obj3 = function () {}
//obj3 = 123


let s: "hello"
s = "hello"
//s = "world"



let f: number | string
f = 1
f = '123'


let gender: "male" | "female"
gender = "male"
gender = "female"


let h: string & number
let j: {name: string} & {age: number}
j = {
    name: '张三',
    age: 18,
}


type Age = number | string
let age: Age = 18

console.log(typeof age);

const k = {x: 0}
type T0 = typeof k  // {x: number}