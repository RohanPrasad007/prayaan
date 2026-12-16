export type NotificationContext = 'INBOUND_PROCUREMENT' | 'OUTBOUND_SALE';

export type NotificationCategory =
  | 'order_update'
  | 'price_rule'
  | 'negotiation_offer'
  | 'rfq_bid'
  | 'subscription'
  | 'system';

export interface NotificationItem {
  id: string; // e.g. notif-01
  vendorId: string;
  category: NotificationCategory;
  eventKind?: string;
  context?: NotificationContext; // INBOUND_PROCUREMENT or OUTBOUND_SALE
  badgeLabel?: string; // e.g. '[Inbound Freight]' or '[Order Received]'
  title: string;
  message: string;
  deepLink?: string; // e.g. /dashboard/buyer or /dashboard/seller
  isRead: boolean;
  timestamp: string;
}

export interface SupportTicket {
  id: string; // e.g. supp-701
  vendorId: string;
  vendorEmail: string;
  subject: string;
  category:
    | 'order_help'
    | 'freight_inquiry'
    | 'subscription_billing'
    | 'technical_issue';
  message: string;
  status: 'open' | 'assigned' | 'resolved';
  responseTargetHours: 24;
  createdAt: string;
}

export interface UserPreferences {
  vendorId: string;
  emailNotifications: boolean;
  smsNotifications: boolean;
  orderUpdatesEnabled: boolean;
  negotiationAlertsEnabled: boolean;
  preferredMandiMktLocations: string[];
}
