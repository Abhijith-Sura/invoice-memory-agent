import { MemoryManager } from "../memory/manager";
import {
  Invoice,
  PurchaseOrder,
  DeliveryNote,
  HumanCorrection,
  ProcessedInvoice,
} from "../types";

export class InvoiceProcessor {
  private memoryManager: MemoryManager;

  constructor(dbPath?: string) {
    this.memoryManager = new MemoryManager(dbPath);
  }

  async processInvoice(
    invoice: Invoice,
    purchaseOrders: PurchaseOrder[],
    deliveryNotes: DeliveryNote[]
  ): Promise<ProcessedInvoice> {
    console.log(`\n${"=".repeat(60)}`);
    console.log(`📄 Processing Invoice: ${invoice.invoiceId} (${invoice.vendor})`);
    console.log(`${"=".repeat(60)}`);

    // Check for duplicates
    const isDuplicate = this.memoryManager.checkForDuplicate(invoice);
    if (isDuplicate) {
      return {
        invoiceId: invoice.invoiceId,
        vendor: invoice.vendor,
        normalizedInvoice: invoice,
        proposedCorrections: [],
        requiresHumanReview: true,
        reasoning: "⚠️ DUPLICATE INVOICE - Already processed",
        confidenceScore: 0,
        memoryUpdates: [],
        auditTrail: [],
      };
    }

    // Step 1: RECALL
    const { vendorMemory, relevantCorrections } =
      this.memoryManager.recallMemory(invoice);

    // Step 2: APPLY
    const proposedCorrections = this.memoryManager.applyMemory(
      invoice,
      vendorMemory,
      relevantCorrections,
      purchaseOrders,
      deliveryNotes
    );

    // Step 3: DECIDE
    const { requiresReview, reasoning, confidenceScore } =
      this.memoryManager.makeDecision(invoice, proposedCorrections);

    // Step 4: Record processing
    this.memoryManager.recordProcessing(invoice);

    // Get audit trail
    const auditTrail = this.memoryManager.getAuditTrail(invoice.invoiceId);

    const result: ProcessedInvoice = {
      invoiceId: invoice.invoiceId,
      vendor: invoice.vendor,
      normalizedInvoice: invoice,
      proposedCorrections,
      requiresHumanReview: requiresReview,
      reasoning,
      confidenceScore,
      memoryUpdates: proposedCorrections.map((c) => c.field),
      auditTrail: auditTrail.map((entry) => ({
        step: entry.step,
        timestamp: entry.timestamp,
        details: entry.details,
        memoryUsed: entry.memory_used ? JSON.parse(entry.memory_used) : [],
      })),
    };

    return result;
  }

  applyHumanCorrection(
    invoice: Invoice,
    correction: HumanCorrection
  ): void {
    console.log(`\n📚 Applying human correction for ${invoice.invoiceId}`);
    this.memoryManager.learnFromCorrection(invoice, correction);
  }

  close(): void {
    this.memoryManager.close();
  }
}
