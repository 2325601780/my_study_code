import { createImpactDb } from "./db";
import { seedDemo } from "./demo/seed";

/** 演示库实例：固定「银龄数字课堂」合成示例，与真实库独立。 */
export const demoDb = createImpactDb("impacttrace-demo-v1");

let seedPromise: Promise<void> | null = null;

/**
 * 确保演示库已写入示例数据（幂等）。必须在客户端组件挂载后调用。
 * 并发调用共享同一个 Promise；失败后清空以便重试。
 */
export function ensureDemoSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = seedDemo(demoDb).catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}
