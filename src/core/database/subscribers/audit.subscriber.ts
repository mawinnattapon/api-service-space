import {
  EventSubscriber,
  EntitySubscriberInterface,
  InsertEvent,
  UpdateEvent,
} from 'typeorm';
import { RequestContext } from '../../../core/context/request-context';
import { AuditEntity } from '../../../common/entities/audit.entity';

@EventSubscriber()
export class AuditSubscriber implements EntitySubscriberInterface {
  /**
   * ดัก beforeInsert — set createdBy + updatedBy จาก RequestContext
   */
  beforeInsert(event: InsertEvent<any>): void {
    if (!this.isAuditEntity(event.entity)) return;

    const userId = RequestContext.getUserId();
    if (userId) {
      event.entity.createdBy = event.entity.createdBy ?? userId;
      event.entity.updatedBy = event.entity.updatedBy ?? userId;
    }
  }

  /**
   * ดัก beforeUpdate — set updatedBy จาก RequestContext
   */
  beforeUpdate(event: UpdateEvent<any>): void {
    if (!event.entity || !this.isAuditEntity(event.entity)) return;

    const userId = RequestContext.getUserId();
    if (userId) {
      event.entity.updatedBy = userId;
    }
  }

  private isAuditEntity(entity: any): entity is AuditEntity {
    return entity && 'createdBy' in entity && 'updatedBy' in entity;
  }
}
