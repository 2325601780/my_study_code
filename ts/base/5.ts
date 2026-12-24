// interface
interface Person {
    name: string,
    age: number,
    readonly sex: '男' | '女',
    girlfriend?: boolean
}


const c: Person = {
    name: '张三',
    age: 12,
    sex: '男',
}

// c.sex = '女'


function formate(person: Person) {
    person.age = person.age + 1
    //person.height = 1.4
}

formate(c)
console.log(c);
