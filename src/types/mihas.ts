export type Language = 'en' | 'bn';

export type ProductCategory =
  | 'Panjabi'
  | 'Shirts'
  | 'Denim Pants'
  | 'Gabardine Pants'
  | 'Trousers'
  | 'T-Shirts';

export type CollectionTag = 'New Arrivals' | 'Best Sellers' | 'Special Offers';

export type ProductStatus = 'active' | 'draft' | 'archived';

export type OrderStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Processing'
  | 'Ready to Ship'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled'
  | 'Return Requested'
  | 'Returned'
  | 'Refunded';

export type PaymentMethod = 'Cash on Delivery' | 'bKash' | 'Nagad' | 'SSLCommerz';

export type PaymentStatus =
  | 'Unpaid'
  | 'Pending Verification'
  | 'Paid'
  | 'COD Collected'
  | 'Refunded';

export type CourierProvider =
  | 'Pathao Courier'
  | 'Steadfast Courier'
  | 'Manual Courier'
  | 'RedX'
  | 'Sundarban';

export type EmployeeRole =
  | 'Super Admin'
  | 'Admin'
  | 'Manager'
  | 'Sales Officer'
  | 'Inventory Officer'
  | 'Accountant'
  | 'Customer Support'
  | 'Warehouse Staff';

export interface PublicProduct {
  id: string;
  name: string;
  nameBn: string;
  sku: string;
  slug: string;
  images: string[];
  videoUrl?: string;
  description: string;
  descriptionBn: string;
  category: ProductCategory;
  collections: CollectionTag[];
  sellingPrice: number;
  discountPrice?: number;
  sizes: string[];
  colors: string[];
  variantStock: Record<string, number>; // `${size}__${color}`
  totalStock: number;
  status: ProductStatus;
  fabric: string;
  care: string;
  lowStockThreshold: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminProduct extends PublicProduct {
  purchasePrice: number;
  supplierId: string;
  supplierName: string;
  warehouseStock: Record<string, number>;
}

export interface CartItem {
  productId: string;
  sku: string;
  name: string;
  nameBn: string;
  image: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderItem {
  productId: string;
  sku: string;
  name: string;
  image: string;
  size: string;
  color: string;
  quantity: number;
  unitPrice: number;
  unitCost?: number; // Stripped for public/customer responses
}

export interface OrderAuditEntry {
  id: string;
  action: string;
  previousStatus?: OrderStatus;
  newStatus?: OrderStatus;
  note: string;
  actor: string;
  timestamp: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  idempotencyKey?: string;
  customerId: string;
  customerName: string;
  mobile: string;
  email?: string;
  district: string;
  thana: string;
  address: string;
  instructions?: string;
  items: OrderItem[];
  subtotal: number;
  discountAmount: number;
  couponCode?: string;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  deliveryMethod: 'Inside Dhaka' | 'Outside Dhaka' | 'Express Courier';
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  transactionId?: string;
  courierProvider?: CourierProvider;
  consignmentId?: string;
  courierCharge: number;
  trackingStatus?: string;
  courierBookingMode?: 'api' | 'manual';
  status: OrderStatus;
  stockDeducted: boolean;
  stockRestored: boolean;
  auditHistory: OrderAuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface Warehouse {
  id: string;
  name: string;
  location: string;
  manager: string;
  isPrimary: boolean;
}

export interface Supplier {
  id: string;
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  specialty: string;
  address: string;
}

export type InventoryMovementType =
  | 'Stock In'
  | 'Stock Out'
  | 'Stock Adjustment'
  | 'Stock Transfer'
  | 'Product Return'
  | 'Damaged';

export interface InventoryMovement {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  size: string;
  color: string;
  warehouseId: string;
  warehouseName: string;
  targetWarehouseId?: string;
  type: InventoryMovementType;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  notes: string;
  performedBy: string;
  createdAt: string;
}

export type ExpenseCategory =
  | 'Packaging'
  | 'Courier'
  | 'Advertising'
  | 'Employee Salaries'
  | 'Office'
  | 'Return Losses'
  | 'Other';

export interface ExpenseRecord {
  id: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  date: string;
  reference?: string;
  notes?: string;
  recordedBy: string;
  createdAt: string;
}

export interface CustomerNote {
  id: string;
  text: string;
  author: string;
  createdAt: string;
}

export interface CustomerComplaint {
  id: string;
  orderNumber?: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  resolution?: string;
  createdAt: string;
}

export interface CustomerRecord {
  id: string;
  name: string;
  mobile: string;
  email?: string;
  district?: string;
  thana?: string;
  address?: string;
  hasAccount: boolean;
  wishlist: string[];
  totalOrders: number;
  totalSpending: number;
  segment: 'New' | 'Repeat' | 'VIP' | 'At-Risk';
  notes: CustomerNote[];
  complaints: CustomerComplaint[];
  followUpDate?: string;
  lastOrderAt?: string;
  lastLoginAt?: string;
  loginCount?: number;
  signInMethod?: 'name_mobile' | 'account' | 'guest_order';
  referralSource?: string;
  createdAt: string;
}

export interface EmployeeAccount {
  id: string;
  name: string;
  email: string;
  role: EmployeeRole;
  phone: string;
  active: boolean;
  permissions: string[];
  createdAt: string;
  lastLoginAt?: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  module: string;
  action: string;
  details: string;
  timestamp: string;
}

export interface Coupon {
  id: string;
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSpend: number;
  maxDiscount?: number;
  expiresAt: string;
  active: boolean;
  usageCount: number;
  description: string;
}

export interface Campaign {
  id: string;
  name: string;
  type: 'Festival Offer' | 'Flash Sale' | 'Promotional' | 'Referral';
  discountText: string;
  startDate: string;
  endDate: string;
  active: boolean;
  clicks: number;
  conversions: number;
}

export interface AbandonedCartRecord {
  id: string;
  customerName?: string;
  mobile?: string;
  itemsCount: number;
  cartValue: number;
  recovered: boolean;
  updatedAt: string;
}

export interface NotificationLog {
  id: string;
  channel: 'SMS' | 'WhatsApp' | 'Email';
  recipient: string;
  template: string;
  message: string;
  status: 'Sent' | 'Awaiting Credentials' | 'Logged';
  createdAt: string;
}

export interface CmsCategoryCard {
  name: string;
  slug: string;
  subtitle: string;
  visible: boolean;
}

export interface CmsPillar {
  title: string;
  desc: string;
}

export interface CmsReview {
  quote: string;
  author: string;
  role: string;
}

export interface CmsLookbookTile {
  image: string;
  label: string;
  link: string;
}

export interface CmsFaqItem {
  q: string;
  a: string;
}

export interface CmsStatItem {
  metric: string;
  label: string;
}

export interface SiteContentCms {
  // Brand Theme
  primaryColor: string;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  showAnnouncementBar: boolean;
  announcementTextBn: string;

  // Hero Section
  heroKicker: string;
  heroKickerBn: string;
  heroTitle: string;
  heroTitleBn: string;
  heroSubtitle: string;
  heroSubtitleBn: string;
  heroPrimaryCta: string;
  heroPrimaryCtaBn: string;
  heroSecondaryCta: string;
  heroSecondaryCtaBn: string;

  // Categories Section
  categoriesKicker: string;
  categoriesTitle: string;
  categoriesTitleBn: string;
  categoryCards: CmsCategoryCard[];

  // Featured & Best Sellers Section Headings
  newArrivalsKicker: string;
  newArrivalsTitle: string;
  newArrivalsTitleBn: string;
  bestSellersKicker: string;
  bestSellersTitle: string;
  bestSellersTitleBn: string;

  // Promo Banner
  promoEnabled: boolean;
  promoKicker: string;
  promoTitle: string;
  promoDescription: string;
  promoPrimaryCta: string;
  promoPrimaryLink: string;
  promoSecondaryCta: string;
  promoSecondaryLink: string;
  promoImage1: string;
  promoImage2: string;

  // Brand Story & Pillars
  storyKicker: string;
  storyTitle: string;
  storyTitleBn: string;
  storyBody: string;
  storyBodyBn: string;
  pillars: CmsPillar[];

  // Reviews
  reviewsKicker: string;
  reviewsTitle: string;
  reviewsTitleBn: string;
  reviews: CmsReview[];

  // Lookbook
  lookbookTiles: CmsLookbookTile[];

  // Newsletter
  newsletterKicker: string;
  newsletterTitle: string;
  newsletterTitleBn: string;
  newsletterSubtitle: string;
  newsletterSubtitleBn: string;

  // Footer
  footerTagline: string;
  footerTaglineBn: string;
  copyrightText: string;

  // Editable Info & Policy Pages
  aboutHeadline: string;
  aboutParagraphs: string[];
  aboutStats: CmsStatItem[];
  faqs: CmsFaqItem[];
  privacyPolicyText: string;
  termsText: string;
}

export interface StoreSettings {
  websiteName: string;
  tagline: string;
  logoUrl: string;
  heroBannerUrl: string;
  announcementText: string;
  contactPhone: string;
  contactEmail: string;
  whatsappNumber: string;
  businessAddress: string;
  insideDhakaCharge: number;
  outsideDhakaCharge: number;
  freeDeliveryThreshold: number;
  taxRatePercent: number;
  currencySymbol: string;
  returnWindowDays: number;
  returnPolicySummary: string;
  stockDeductionTrigger: 'on_confirmed' | 'on_order_placed';
  enabledPaymentMethods: PaymentMethod[];
  facebookPixelId: string;
  googleAnalyticsId: string;
  cms: SiteContentCms;
}

export interface IntegrationStatus {
  bkashConfigured: boolean;
  nagadConfigured: boolean;
  sslcommerzConfigured: boolean;
  pathaoConfigured: boolean;
  steadfastConfigured: boolean;
  smsConfigured: boolean;
  whatsappConfigured: boolean;
  adminPasscodeEnvSet: boolean;
}
