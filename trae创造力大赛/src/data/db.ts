import Dexie, { type Table } from "dexie";
import type {
  Activity,
  AuditEvent,
  Claim,
  ConsentRecord,
  EvidenceItem,
  EvidenceVersion,
  Indicator,
  Measurement,
  MediaAsset,
  Project,
  ReportSnapshot
} from "@/domain/schemas";
import { v1Stores } from "./migrations/v1";

/**
 * 益迹的 IndexedDB 访问类。真实库与演示库使用同一 schema、独立实例。
 * UI 只能通过 Repository 写库，不得直接调用 table.put()。
 */
export class ImpactDb extends Dexie {
  projects!: Table<Project>;
  indicators!: Table<Indicator>;
  activities!: Table<Activity>;
  evidenceItems!: Table<EvidenceItem>;
  evidenceVersions!: Table<EvidenceVersion>;
  measurements!: Table<Measurement>;
  consentRecords!: Table<ConsentRecord>;
  claims!: Table<Claim>;
  reports!: Table<ReportSnapshot>;
  auditEvents!: Table<AuditEvent>;
  mediaAssets!: Table<MediaAsset>;

  constructor(name: string) {
    super(name);
    this.version(1).stores(v1Stores);
  }
}

export function createImpactDb(name: string): ImpactDb {
  return new ImpactDb(name);
}

/** 真实工作区数据库（用户本机数据）。 */
export const localDb: ImpactDb = createImpactDb("impacttrace-local-v1");
