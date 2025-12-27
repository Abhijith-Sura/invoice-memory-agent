"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvoiceProcessor = void 0;
const manager_1 = require("../memory/manager");
class InvoiceProcessor {
    constructor(dbPath) {
        this.memoryManager = new manager_1.MemoryManager(dbPath);
    }
    async processInvoice(invoice, purchaseOrders, deliveryNotes) {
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
        const { vendorMemory, relevantCorrections } = this.memoryManager.recallMemory(invoice);
        // Step 2: APPLY
        const proposedCorrections = this.memoryManager.applyMemory(invoice, vendorMemory, relevantCorrections, purchaseOrders, deliveryNotes);
        // Step 3: DECIDE
        const { requiresReview, reasoning, confidenceScore } = this.memoryManager.makeDecision(invoice, proposedCorrections);
        // Step 4: Record processing
        this.memoryManager.recordProcessing(invoice);
        // Get audit trail
        const auditTrail = this.memoryManager.getAuditTrail(invoice.invoiceId);
        const result = {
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
    applyHumanCorrection(invoice, correction) {
        console.log(`\n📚 Applying human correction for ${invoice.invoiceId}`);
        this.memoryManager.learnFromCorrection(invoice, correction);
    }
    close() {
        this.memoryManager.close();
    }
}
exports.InvoiceProcessor = InvoiceProcessor;
