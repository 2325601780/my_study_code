import type { ZodError, ZodTypeAny } from "zod";
import { DomainError } from "@/domain/errors";

/** Zod 解析失败转为带字段名的 DomainError，供表单在对应字段下展示。 */
export function toDomainError(error: ZodError, label: string): DomainError {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "form";
    fieldErrors[key] ??= issue.message;
  }
  return new DomainError(`${label}校验失败`, fieldErrors);
}

/** 用 schema 解析输入，失败抛 DomainError。 */
export function parseEntity<T>(schema: ZodTypeAny, input: unknown, label: string): T {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw toDomainError(result.error, label);
  }
  return result.data as T;
}
