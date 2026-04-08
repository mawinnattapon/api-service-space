/**
 * Abstract class ให้ type safety เท่านั้น — ไม่มี TypeORM decorators
 * ใช้คู่กับ @WithAudit() decorator ซึ่งจะ register columns ลำดับท้ายสุดให้อัตโนมัติ
 */
export abstract class AuditEntity {
  createdAt: Date;
  createdBy: string | null;
  updatedAt: Date;
  updatedBy: string | null;
  deletedAt: Date | null;
}