export interface LineItem {
  sku?: string | null;
  description?: string;
  qty: number;
  unitPrice: number;
}

export interface Invoice {
  invoiceId: string;
  vendor: string;
  fields: {
    invoiceNumber: string;
    invoiceDate: string;
    serviceDate?: string | null;
    currency?: string | null;
    poNumber?: string | null;
    netTotal: number;
    taxRate: number;
    taxTotal: number;
    grossTotal: number;
    lineItems: LineItem[];
  };
  confidence: number;
  rawText: string;
}

export interface PurchaseOrder {
  poNumber: string;
  vendor: string;
  date: string;
  lineItems: { sku: string; qty: number; unitPrice: number }[];
}

export interface DeliveryNote {
  dnNumber: string;
  vendor: string;
  poNumber: string;
  date: string;
  lineItems: { sku: string; qtyDelivered: number }[];
}

export interface Correction {
  field: string;
  from: any;
  to: any;
  reason: string;
}

export interface HumanCorrection {
  invoiceId: string;
  vendor: string;
  corrections: Correction[];
  finalDecision: "approved" | "rejected";
}

export interface ProposedCorrection {
  field: string;
  suggestedValue: any;
  reason: string;
  confidence: number;
  source: "vendor_memory" | "correction_memory" | "resolution_memory";
}

export interface AuditTrailEntry {
  step: "recall" | "apply" | "decide" | "learn";
  timestamp: string;
  details: string;
  memoryUsed?: string[];
}

export interface ProcessedInvoice {
  invoiceId: string;
  vendor: string;
  normalizedInvoice: Invoice;
  proposedCorrections: ProposedCorrection[];
  requiresHumanReview: boolean;
  reasoning: string;
  confidenceScore: number;
  memoryUpdates: string[];
  auditTrail: AuditTrailEntry[];
}

export interface VendorMemory {
  vendorName: string;
  fieldMappings: Map<string, { mappedTo: string; confidence: number }>;
  taxTreatment: "inclusive" | "exclusive" | undefined;
  currency: string | undefined;
  commonPatterns: string[];
  lastUpdated: string;
}

export interface CorrectionMemory {
  pattern: string;
  description: string;
  solution: string;
  frequency: number;
  confidence: number;
  lastUsed: string;
}

export interface ResolutionMemory {
  suggestionPattern: string;
  approved: number;
  rejected: number;
  confidence: number;
  lastUpdated: string;
}
