export type NotificationChannel = "whatsapp" | "email";

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

export interface EmailSendResult {
  sent: boolean;
  externalId: string | null;
  mode: "resend" | "dev_noop";
}

export interface EmailSender {
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export interface WhatsAppTemplateMessage {
  toPhoneE164: string;
  templateName: string;
  languageCode?: string;
  bodyParameters: string[];
}

export interface WhatsAppSendResult {
  sent: boolean;
  externalMessageId: string | null;
  mode: "meta_cloud_api" | "dev_noop";
}

export interface WhatsAppSender {
  sendUtilityTemplate(message: WhatsAppTemplateMessage): Promise<WhatsAppSendResult>;
}
