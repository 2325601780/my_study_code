import type { ImpactDb } from "../db";
import {
  activitySchema,
  claimSchema,
  consentRecordSchema,
  evidenceItemSchema,
  evidenceVersionSchema,
  indicatorSchema,
  measurementSchema,
  projectSchema
} from "@/domain/schemas";
import { demoSeedEntities } from "./demo-data";

/**
 * 把「银龄数字课堂」合成示例写入演示库。幂等：库非空则跳过。
 * 每个实体先经 Zod 校验，再在单个事务内写入，失败回滚不污染演示库。
 * 演示库只读，不写真实库。
 */
export async function seedDemo(db: ImpactDb): Promise<void> {
  const existing = await db.projects.count();
  if (existing > 0) {
    return;
  }

  const e = demoSeedEntities;
  projectSchema.parse(e.project);
  e.indicators.forEach((indicator) => indicatorSchema.parse(indicator));
  e.activities.forEach((activity) => activitySchema.parse(activity));
  e.evidenceItems.forEach((item) => evidenceItemSchema.parse(item));
  e.evidenceVersions.forEach((version) => evidenceVersionSchema.parse(version));
  e.measurements.forEach((measurement) => measurementSchema.parse(measurement));
  e.consentRecords.forEach((consent) => consentRecordSchema.parse(consent));
  e.claims.forEach((claim) => claimSchema.parse(claim));

  await db.transaction(
    "rw",
    [
      db.projects,
      db.indicators,
      db.activities,
      db.evidenceItems,
      db.evidenceVersions,
      db.measurements,
      db.consentRecords,
      db.claims
    ],
    async () => {
      await db.projects.add(e.project);
      await db.indicators.bulkAdd(e.indicators);
      await db.activities.bulkAdd(e.activities);
      await db.evidenceItems.bulkAdd(e.evidenceItems);
      await db.evidenceVersions.bulkAdd(e.evidenceVersions);
      await db.measurements.bulkAdd(e.measurements);
      await db.consentRecords.bulkAdd(e.consentRecords);
      await db.claims.bulkAdd(e.claims);
    }
  );
}
