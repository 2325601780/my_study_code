/** 领域校验失败：携带字段名，供表单在对应字段下展示错误。 */
export class DomainError extends Error {
  readonly fieldErrors: Record<string, string>;

  constructor(message: string, fieldErrors: Record<string, string> = {}) {
    super(message);
    this.name = "DomainError";
    this.fieldErrors = fieldErrors;
  }
}

/** 判断未知错误是否为 DomainError。 */
export function isDomainError(error: unknown): error is DomainError {
  return error instanceof DomainError;
}
