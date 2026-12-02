import { z } from "zod";

/** 通用基础 schema */
export const uuidSchema = z.uuid();
export const isoDateSchema = z.iso.datetime();
export const schemaVersionSchema = z.literal(1);
export const privacyRiskSchema = z.enum(["none", "low", "high"]);

/** 项目与指标 */

export const projectSchema = z
  .object({
    id: uuidSchema,
    schemaVersion: schemaVersionSchema,
    name: z.string().min(1).max(80),
    organizationName: z.string().min(1).max(80),
    problem: z.string().min(1).max(1000),
    goal: z.string().min(1).max(1000),
    changeHypothesis: z.string().min(1).max(500),
    beneficiaryGroup: z.string().min(1).max(200),
    startDate: isoDateSchema,
    endDate: isoDateSchema,
    status: z.enum(["active", "archived"]),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema
  })
  .strict();

export const indicatorSchema = z
  .object({
    id: uuidSchema,
    projectId: uuidSchema,
    name: z.string().min(1).max(80),
    level: z.enum(["output", "outcome", "impact"]),
    aggregation: z.enum(["cumulative", "latest", "ratio"]),
    unit: z.string().min(1).max(20),
    targetValue: z.number().finite().nonnegative(),
    baselineValue: z.number().finite().optional(),
    required: z.boolean(),
    methodNote: z.string().max(500),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema
  })
  .strict();

/** 活动与证据 */

export const activitySchema = z
  .object({
    id: uuidSchema,
    projectId: uuidSchema,
    title: z.string().min(1).max(80),
    date: isoDateSchema,
    description: z.string().max(2000),
    place: z.string().max(120).optional(),
    participantCount: z.number().int().nonnegative(),
    volunteerCount: z.number().int().nonnegative(),
    volunteerHours: z.number().finite().nonnegative(),
    beneficiaryCount: z.number().int().nonnegative(),
    // 草稿态暂存的原始记录与授权勾选；活动完成时物化为证据版本与同意记录并清空。
    // 非索引字段，旧行缺失可通过（zod 可选）。
    draftNote: z.string().max(1500).optional(),
    draftConsentAi: z.boolean().optional(),
    draftConsentInternal: z.boolean().optional(),
    draftConsentPublic: z.boolean().optional(),
    draftConsentPhoto: z.boolean().optional(),
    status: z.enum(["draft", "complete", "deleted"]),
    createdAt: isoDateSchema,
    updatedAt: isoDateSchema
  })
  .strict();

export const evidenceSourceTypeSchema = z.enum([
  "beneficiary",
  "volunteer",
  "organizer",
  "official_document",
  "external_source"
]);

export const evidenceItemSchema = z
  .object({
    id: uuidSchema,
    activityId: uuidSchema,
    sourceType: evidenceSourceTypeSchema,
    label: z.string().min(1).max(80),
    currentVersionId: uuidSchema,
    createdAt: isoDateSchema
  })
  .strict();

export const evidenceVersionSchema = z
  .object({
    id: uuidSchema,
    evidenceId: uuidSchema,
    version: z.number().int().min(1),
    textContent: z.string().max(1500).optional(),
    mediaAssetId: uuidSchema.optional(),
    externalUrl: z.url().optional(),
    accessDate: isoDateSchema.optional(),
    privacyRisk: privacyRiskSchema,
    contentHash: z.string().regex(/^[a-f0-9]{64}$/, "内容哈希必须是 64 位小写十六进制"),
    capturedAt: isoDateSchema,
    supersedesVersionId: uuidSchema.optional()
  })
  .strict()
  .refine((value) => Boolean(value.textContent || value.mediaAssetId || value.externalUrl), {
    message: "证据版本必须包含文本、媒体或外链"
  });

/** 测量与授权 */

export const measurementSchema = z
  .object({
    id: uuidSchema,
    indicatorId: uuidSchema,
    activityId: uuidSchema,
    revision: z.number().int().min(1),
    status: z.enum(["current", "superseded"]),
    supersedesMeasurementId: uuidSchema.optional(),
    value: z.number().finite(),
    numerator: z.number().finite().nonnegative().optional(),
    denominator: z.number().finite().nonnegative().optional(),
    sampleSize: z.number().int().nonnegative().optional(),
    methodNote: z.string().max(500),
    evidenceVersionIds: z.array(uuidSchema).max(50),
    createdAt: isoDateSchema
  })
  .strict();

export const consentRecordSchema = z
  .object({
    id: uuidSchema,
    subjectRefType: z.enum(["evidence_version", "project"]),
    subjectRefId: uuidSchema,
    subjectType: z.enum(["self", "adult_beneficiary", "minor_guardian", "organization"]),
    scope: z.enum(["ai_processing", "internal_report", "public_report", "photo_publication"]),
    status: z.enum(["granted", "declined", "revoked"]),
    recordedAt: isoDateSchema,
    note: z.string().max(200).optional()
  })
  .strict();

/** 结论 */

export const claimCitationSchema = z
  .object({
    evidenceVersionId: uuidSchema,
    quote: z.string().min(1).max(300)
  })
  .strict();

export const claimSchema = z
  .object({
    id: uuidSchema,
    activityId: uuidSchema,
    revision: z.number().int().min(1),
    kind: z.enum(["observation", "feedback", "measured_outcome"]),
    statement: z.string().min(1).max(240),
    citations: z.array(claimCitationSchema).min(1).max(20),
    measurementIds: z.array(uuidSchema).max(20),
    evidenceStrength: z.enum(["record", "testimony", "measured", "verified"]),
    privacyRisk: privacyRiskSchema,
    reviewState: z.enum(["pending", "approved", "rejected", "stale"]),
    source: z.enum(["ai", "manual"]),
    createdAt: isoDateSchema,
    reviewedAt: isoDateSchema.optional()
  })
  .strict();

/** 报告、审计与媒体 */

export const reportSnapshotSchema = z
  .object({
    id: uuidSchema,
    projectId: uuidSchema,
    audience: z.enum(["public", "funder"]),
    version: z.number().int().min(1),
    claimIds: z.array(uuidSchema),
    measurementIds: z.array(uuidSchema),
    evidenceVersionIds: z.array(uuidSchema),
    projectSnapshot: projectSchema,
    indicatorSnapshot: z.array(indicatorSchema),
    claimSnapshot: z.array(claimSchema),
    measurementSnapshot: z.array(measurementSchema),
    evidenceVersionSnapshot: z.array(evidenceVersionSchema),
    consentSnapshot: z.array(consentRecordSchema),
    methodologyVersion: z.literal("impacttrace-evidence-v1"),
    generatedAt: isoDateSchema,
    html: z.string().min(1),
    contentHash: z.string().regex(/^[a-f0-9]{64}$/, "内容哈希必须是 64 位小写十六进制")
  })
  .strict();

export const auditEventSchema = z
  .object({
    id: uuidSchema,
    entityType: z.enum(["project", "activity", "evidence", "measurement", "claim", "report", "backup"]),
    entityId: uuidSchema,
    action: z.string().min(1).max(80),
    timestamp: isoDateSchema,
    actor: z.literal("local-user"),
    metadata: z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))
  })
  .strict();

const blobSchema = z.custom<Blob>(
  (value) => typeof Blob !== "undefined" && value instanceof Blob,
  { message: "媒体内容必须是 Blob" }
);

export const mediaAssetSchema = z
  .object({
    id: uuidSchema,
    sha256: z.string().regex(/^[a-f0-9]{64}$/, "SHA-256 必须是 64 位小写十六进制"),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    fileName: z.string().min(1).max(255),
    size: z.number().int().positive().max(10 * 1024 * 1024),
    blob: blobSchema,
    createdAt: isoDateSchema
  })
  .strict();

/** 由 schema 推导的实体类型 */
export type Project = z.infer<typeof projectSchema>;
export type Indicator = z.infer<typeof indicatorSchema>;
export type Activity = z.infer<typeof activitySchema>;
export type EvidenceItem = z.infer<typeof evidenceItemSchema>;
export type EvidenceVersion = z.infer<typeof evidenceVersionSchema>;
export type Measurement = z.infer<typeof measurementSchema>;
export type ConsentRecord = z.infer<typeof consentRecordSchema>;
export type Claim = z.infer<typeof claimSchema>;
export type ReportSnapshot = z.infer<typeof reportSnapshotSchema>;
export type AuditEvent = z.infer<typeof auditEventSchema>;
export type MediaAsset = z.infer<typeof mediaAssetSchema>;
