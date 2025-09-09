// Tipos base
export interface BaseEntity {
  id: string;
  createdAt: Date;
  updatedAt: Date;
}

// Usuario
export interface User extends BaseEntity {
  email: string;
  firstName: string;
  lastName: string;
  avatar?: string;
  phone?: string;
  isEmailVerified: boolean;
  isPhoneVerified: boolean;
  role: UserRole;
  lastLoginAt?: Date;
  isActive: boolean;
}

// Evento
export interface Event extends BaseEntity {
  name: string;
  description?: string;
  category: EventCategory;
  startDate: Date;
  endDate: Date;
  duration: number;
  isPublic: boolean;
  allowGuestView: boolean;
  allowComments: boolean;
  maxGuests: number;
  maxStorageGB: number;
  customDomain?: string;
  backgroundImage?: string;
  buttonText: string;
  buttonColor: string;
  buttonTextColor: string;
  pageTextColor: string;
  qrCode: string;
  publicUrl: string;
  status: EventStatus;
  totalStorageUsed: number;
  totalUploads: number;
  totalViews: number;
  totalDownloads: number;
  userId: string;
  expiresAt: Date;
}

// Medio (foto/video)
export interface Media extends BaseEntity {
  fileName: string;
  originalName: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  width?: number;
  height?: number;
  duration?: number;
  thumbnail?: string;
  wasabiKey: string;
  wasabiUrl: string;
  cloudinaryUrl?: string;
  isProcessed: boolean;
  isModerated: boolean;
  moderationStatus: ModerationStatus;
  eventId: string;
  uploadedBy?: string;
  uploadedByPhone?: string;
  uploadedByEmail?: string;
  userId?: string;
  views: number;
  downloads: number;
  expiresAt: Date;
}

// Comentario
export interface Comment extends BaseEntity {
  content: string;
  authorName: string;
  authorEmail?: string;
  authorPhone?: string;
  isModerated: boolean;
  moderationStatus: ModerationStatus;
  mediaId: string;
  eventId: string;
  userId?: string;
}

// Invitado
export interface Guest extends BaseEntity {
  name?: string;
  email?: string;
  phone?: string;
  eventId: string;
  uploadCount: number;
  lastUploadAt?: Date;
  isBlocked: boolean;
}

// Suscripción
export interface Subscription extends BaseEntity {
  userId: string;
  plan: SubscriptionPlan;
  status: SubscriptionStatus;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  cancelAtPeriodEnd: boolean;
  canceledAt?: Date;
  endedAt?: Date;
  trialStart?: Date;
  trialEnd?: Date;
}

// Cola de procesamiento
export interface ProcessingQueue extends BaseEntity {
  mediaId: string;
  status: ProcessingStatus;
  priority: number;
  attempts: number;
  maxAttempts: number;
  errorMessage?: string;
  startedAt?: Date;
  completedAt?: Date;
}

// Enums
export enum UserRole {
  USER = 'USER',
  ADMIN = 'ADMIN',
  MODERATOR = 'MODERATOR'
}

export enum EventCategory {
  WEDDING = 'WEDDING',
  BIRTHDAY = 'BIRTHDAY',
  CORPORATE = 'CORPORATE',
  FAMILY_REUNION = 'FAMILY_REUNION',
  SCHOOL_EVENT = 'SCHOOL_EVENT',
  GROUP_TRAVEL = 'GROUP_TRAVEL',
  OTHER = 'OTHER'
}

export enum EventStatus {
  ACTIVE = 'ACTIVE',
  PAUSED = 'PAUSED',
  EXPIRED = 'EXPIRED',
  DELETED = 'DELETED'
}

export enum ModerationStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  FLAGGED = 'FLAGGED'
}

export enum SubscriptionPlan {
  FREE = 'FREE',
  STARDUST = 'STARDUST',
  RED_GIANT = 'RED_GIANT',
  SUPERNOVA = 'SUPERNOVA',
  UNLIMITED = 'UNLIMITED'
}

export enum SubscriptionStatus {
  ACTIVE = 'ACTIVE',
  CANCELED = 'CANCELED',
  PAST_DUE = 'PAST_DUE',
  UNPAID = 'UNPAID',
  TRIALING = 'TRIALING'
}

export enum ProcessingStatus {
  PENDING = 'PENDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  RETRY = 'RETRY'
}

// Tipos para requests
export interface CreateEventRequest {
  name: string;
  description?: string;
  category: EventCategory;
  startDate: string;
  endDate: string;
  duration: number;
  isPublic?: boolean;
  allowGuestView?: boolean;
  allowComments?: boolean;
  maxGuests?: number;
  maxStorageGB?: number;
  customDomain?: string;
  backgroundImage?: string;
  buttonText?: string;
  buttonColor?: string;
  buttonTextColor?: string;
  pageTextColor?: string;
}

export interface UpdateEventRequest {
  name?: string;
  description?: string;
  category?: EventCategory;
  startDate?: string;
  endDate?: string;
  duration?: number;
  isPublic?: boolean;
  allowGuestView?: boolean;
  allowComments?: boolean;
  maxGuests?: number;
  maxStorageGB?: number;
  customDomain?: string;
  backgroundImage?: string;
  buttonText?: string;
  buttonColor?: string;
  buttonTextColor?: string;
  pageTextColor?: string;
}

export interface UploadMediaRequest {
  eventId: string;
  uploadedBy?: string;
  uploadedByPhone?: string;
  uploadedByEmail?: string;
  comments?: string;
}

export interface CreateCommentRequest {
  content: string;
  authorName: string;
  authorEmail?: string;
  authorPhone?: string;
  mediaId: string;
  eventId: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  phone?: string;
}

export interface UpdateUserRequest {
  firstName?: string;
  lastName?: string;
  phone?: string;
  avatar?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

// Tipos para responses
export interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  pagination?: PaginationInfo;
}

export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
}

export interface EventStats {
  totalUploads: number;
  totalViews: number;
  totalDownloads: number;
  totalStorageUsed: number;
  recentUploads: Media[];
  topMedia: Media[];
}

export interface UploadProgress {
  mediaId: string;
  progress: number;
  status: 'uploading' | 'processing' | 'completed' | 'failed';
  message?: string;
}

// Tipos para WebSocket
export interface SocketEvents {
  'media:uploaded': (data: { eventId: string; media: Media }) => void;
  'media:processed': (data: { mediaId: string; status: string }) => void;
  'event:updated': (data: { eventId: string; updates: Partial<Event> }) => void;
  'comment:added': (data: { eventId: string; comment: Comment }) => void;
}

// Tipos para servicios externos
export interface WasabiConfig {
  accessKeyId: string;
  secretAccessKey: string;
  region: string;
  bucketName: string;
  endpoint: string;
}

export interface EmailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

export interface RedisConfig {
  url: string;
  password?: string;
}

// Tipos para validación
export interface ValidationError {
  field: string;
  message: string;
  value?: any;
}

export interface ValidationResult {
  isValid: boolean;
  errors: ValidationError[];
}

// Tipos para suscripciones y pagos
export interface CreateSubscriptionRequest {
  planId: string;
  paymentMethod: 'STRIPE' | 'MERCADOPAGO';
  trialDays?: number;
}

export interface UpdateSubscriptionRequest {
  status?: SubscriptionStatus;
  cancelAtPeriodEnd?: boolean;
}

export interface SubscriptionStats {
  totalSubscriptions: number;
  activeSubscriptions: number;
  trialSubscriptions: number;
  canceledSubscriptions: number;
  totalRevenue: number;
  monthlyRevenue: number;
  conversionRate: number;
}

export interface PaymentMethod {
  id: string;
  type: string;
  last4?: string;
  brand?: string;
  expMonth?: number;
  expYear?: number;
  isDefault?: boolean;
}

export interface StripePaymentMethod extends PaymentMethod {
  stripeId: string;
}

export interface MercadoPagoPaymentMethod extends PaymentMethod {
  mercadopagoId: string;
}

export interface Coupon {
  id: string;
  name: string;
  discount: number;
  type: 'percentage' | 'fixed';
  duration: 'once' | 'repeating' | 'forever';
  durationInMonths?: number;
  isActive: boolean;
  usageCount: number;
  maxUsage?: number;
  expiresAt?: Date;
}

export interface BillingInfo {
  customerId: string;
  paymentMethods: PaymentMethod[];
  defaultPaymentMethod?: PaymentMethod;
  billingAddress?: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
}

export interface Invoice {
  id: string;
  number: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  dueDate: Date;
  paidAt?: Date;
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  total: number;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface SubscriptionUsage {
  userId: string;
  planId: string;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  eventsUsed: number;
  eventsLimit: number;
  storageUsedGB: number;
  storageLimitGB: number;
  guestsUsed: number;
  guestsLimit: number;
}

export interface PlanComparison {
  planId: string;
  planName: string;
  price: number;
  currency: string;
  interval: BillingInterval;
  features: string[];
  isPopular: boolean;
  isCurrentPlan: boolean;
  upgradePath?: string;
  downgradePath?: string;
}

export interface PaymentIntent {
  id: string;
  amount: number;
  currency: string;
  status: PaymentStatus;
  paymentMethod: PaymentMethod;
  clientSecret?: string;
  confirmationMethod: 'automatic' | 'manual';
  captureMethod: 'automatic' | 'manual';
  setupFutureUsage?: 'off_session' | 'on_session';
  metadata: Record<string, string>;
}

export interface Refund {
  id: string;
  paymentId: string;
  amount: number;
  currency: string;
  reason: 'duplicate' | 'fraudulent' | 'requested_by_customer';
  status: 'succeeded' | 'pending' | 'failed';
  createdAt: Date;
}

export interface WebhookEvent {
  id: string;
  type: string;
  data: any;
  createdAt: Date;
  processed: boolean;
  processingAttempts: number;
  lastProcessingAttempt?: Date;
  errorMessage?: string;
}

export interface SubscriptionMetrics {
  mrr: number; // Monthly Recurring Revenue
  arr: number; // Annual Recurring Revenue
  churnRate: number;
  expansionRate: number;
  contractionRate: number;
  netRetentionRate: number;
  averageRevenuePerUser: number;
  lifetimeValue: number;
}

export interface PaymentAnalytics {
  totalPayments: number;
  successfulPayments: number;
  failedPayments: number;
  pendingPayments: number;
  totalRevenue: number;
  averagePaymentAmount: number;
  paymentSuccessRate: number;
  topPaymentMethods: Array<{
    method: PaymentMethod;
    count: number;
    totalAmount: number;
  }>;
}

export interface SubscriptionAnalytics {
  totalSubscriptions: number;
  activeSubscriptions: number;
  newSubscriptionsThisMonth: number;
  canceledSubscriptionsThisMonth: number;
  subscriptionGrowthRate: number;
  topPlans: Array<{
    plan: PricingPlan;
    subscriberCount: number;
    revenue: number;
  }>;
  geographicDistribution: Array<{
    country: string;
    subscriberCount: number;
    revenue: number;
  }>;
}
