import { NotificationRepository } from '../repositories/notification-repository.js';

export interface NotificationRequest {
  workflowInstanceId?: string;
  approvalTaskId?: string;
  channels: Array<'email' | 'webhook' | 'push'>;
  recipients: string[];
  template: string;
  payload: Record<string, unknown>;
}

export class NotificationService {
  constructor(private readonly notificationRepository = new NotificationRepository()) {}

  async dispatch(request: NotificationRequest) {
    const records = [];

    for (const channel of request.channels) {
      for (const recipient of request.recipients) {
        const notification = await this.notificationRepository.create({
          workflowInstanceId: request.workflowInstanceId,
          approvalTaskId: request.approvalTaskId,
          channel,
          recipient,
          payload: {
            template: request.template,
            ...request.payload
          },
          status: 'SENT'
        });
        records.push(notification);
        await this.notificationRepository.markSent(notification.id);
      }
    }

    return records;
  }
}
