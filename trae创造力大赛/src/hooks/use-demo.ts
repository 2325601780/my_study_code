import { useEffect, useMemo } from "react";
import { useLiveQuery } from "dexie-react-hooks";
import { demoDb, ensureDemoSeeded } from "@/data/demo-db";
import { demoGaps } from "@/data/demo/demo-data";
import {
  buildDemoViewModel,
  type DemoRawData,
  type DemoViewModel
} from "@/data/demo/demo-view-model";

/**
 * 响应式读取演示库并推导展示模型。首次挂载触发 seed（幂等）。
 * 返回 undefined 表示尚未就绪，页面应显示加载态，禁止用占位数据兜底。
 */
export function useDemoProject(): DemoViewModel | undefined {
  useEffect(() => {
    ensureDemoSeeded().catch(() => {
      /* seed 失败时不抛出到渲染层；liveQuery 仍可能读到部分数据，由空态兜底 */
    });
  }, []);

  const raw = useLiveQuery<DemoRawData | undefined>(async () => {
    const [project, indicators, activities, evidenceItems, evidenceVersions, measurements, consents, claims] =
      await Promise.all([
        demoDb.projects.toCollection().first(),
        demoDb.indicators.toArray(),
        demoDb.activities.toArray(),
        demoDb.evidenceItems.toArray(),
        demoDb.evidenceVersions.toArray(),
        demoDb.measurements.toArray(),
        demoDb.consentRecords.toArray(),
        demoDb.claims.toArray()
      ]);
    if (!project) {
      return undefined;
    }
    return {
      project,
      indicators,
      activities,
      evidenceItems,
      evidenceVersions,
      measurements,
      consents,
      claims
    };
  }, []);

  return useMemo(() => {
    if (!raw) {
      return undefined;
    }
    return buildDemoViewModel(raw, demoGaps);
  }, [raw]);
}
