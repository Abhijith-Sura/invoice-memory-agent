"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MemoryManager = void 0;
const database_1 = require("./database");
class MemoryManager {
    constructor(dbPath) {
        this.confidenceThresholds = {
            autoAccept: 0.9,
            autoCorrect: 0.75,
            escalate: 0.5,
        };
        this.db = new database_1.MemoryDatabase(dbPath);
    }
    recallMemory(invoice) {
        console.log(`\n🔍 RECALL: Looking for memory for vendor "${invoice.vendor}"`);
        const vendorMemory = this.db.getVendorMemory(invoice.vendor);
        if (vendorMemory) {
            console.log(`   ✅ Found vendor memory with ${vendorMemory.fieldMappings.size} field mappings`);
        }
        const allCorrections = this.db.getAllCorrectionMemories();
        const relevantCorrections = allCorrections.filter((correction) => {
            const invoiceText = JSON.stringify(invoice).toLowerCase();
            return (invoiceText.includes(correction.pattern.toLowerCase()) ||
                (correction.pattern.includes("vat") && invoiceText.includes("mwst")));
        });
        console.log(`   ✅ Found ${relevantCorrections.length} relevant correction patterns`);
        this.db.logAudit(invoice.invoiceId, "recall", `Retrieved vendor memory and ${relevantCorrections.length} correction patterns`);
        return { vendorMemory, relevantCorrections };
    }
    applyMemory(invoice, vendorMemory, relevantCorrections, purchaseOrders, deliveryNotes) {
        console.log(`\n🔧 APPLY: Using memory to suggest corrections`);
        const corrections = [];
        // 1. Field Mapping from Vendor Memory
        if (vendorMemory && vendorMemory.fieldMappings.size > 0) {
            console.log(`   📋 Checking field mappings...`);
            for (const [sourceField, mapping] of vendorMemory.fieldMappings) {
                if (invoice.rawText.includes(sourceField)) {
                    const extractedValue = this.extractValueFromRawText(invoice.rawText, sourceField);
                    if (extractedValue) {
                        corrections.push({
                            field: mapping.mappedTo,
                            suggestedValue: extractedValue,
                            reason: `Field mapping memory: "${sourceField}" → "${mapping.mappedTo}" (confidence: ${(mapping.confidence * 100).toFixed(0)}%)`,
                            confidence: mapping.confidence,
                            source: "vendor_memory",
                        });
                        console.log(`      ✅ Suggested mapping: ${sourceField} → ${mapping.mappedTo}`);
                    }
                }
            }
        }
        // 2. VAT Treatment Detection
        if (vendorMemory?.taxTreatment === "inclusive" ||
            invoice.rawText.toLowerCase().includes("mwst") ||
            invoice.rawText.toLowerCase().includes("incl")) {
            const grossTotal = invoice.fields.grossTotal;
            const taxRate = invoice.fields.taxRate;
            const expectedNet = grossTotal / (1 + taxRate);
            const expectedTax = grossTotal - expectedNet;
            if (Math.abs(invoice.fields.netTotal - expectedNet) > 1) {
                corrections.push({
                    field: "netTotal",
                    suggestedValue: Math.round(expectedNet * 100) / 100,
                    reason: `VAT-inclusive pricing detected. Recalculated net amount from gross total.`,
                    confidence: vendorMemory?.taxTreatment === "inclusive" ? 0.9 : 0.7,
                    source: "vendor_memory",
                });
                corrections.push({
                    field: "taxTotal",
                    suggestedValue: Math.round(expectedTax * 100) / 100,
                    reason: `VAT-inclusive pricing detected. Recalculated tax amount from gross total.`,
                    confidence: vendorMemory?.taxTreatment === "inclusive" ? 0.9 : 0.7,
                    source: "vendor_memory",
                });
                console.log(`      ✅ Suggested VAT recalculation`);
            }
        }
        // 3. PO Matching when poNumber is null
        if (!invoice.fields.poNumber) {
            const matchingPOs = purchaseOrders.filter((po) => po.vendor === invoice.vendor &&
                this.isDateWithinRange(po.date, invoice.fields.invoiceDate, 30));
            if (matchingPOs.length === 1) {
                const po = matchingPOs[0];
                const hasMatchingItems = po.lineItems.some((poItem) => invoice.fields.lineItems.some((invItem) => invItem.sku === poItem.sku));
                if (hasMatchingItems) {
                    corrections.push({
                        field: "poNumber",
                        suggestedValue: po.poNumber,
                        reason: `Only matching PO for vendor within 30 days with matching items`,
                        confidence: 0.85,
                        source: "correction_memory",
                    });
                    console.log(`      ✅ Suggested PO matching: ${po.poNumber}`);
                }
            }
        }
        // 4. SKU Mapping for Freight & Co
        if (invoice.vendor === "Freight & Co" &&
            invoice.fields.lineItems[0]?.sku === null) {
            if (invoice.rawText.toLowerCase().includes("seefracht") ||
                invoice.rawText.toLowerCase().includes("shipping")) {
                corrections.push({
                    field: "lineItems[0].sku",
                    suggestedValue: "FREIGHT",
                    reason: `Vendor uses descriptions (Seefracht/Shipping) that map to FREIGHT SKU`,
                    confidence: 0.8,
                    source: "vendor_memory",
                });
                console.log(`      ✅ Suggested SKU mapping: FREIGHT`);
            }
        }
        // 5. Currency Detection
        if (!invoice.fields.currency && invoice.rawText.includes("EUR")) {
            corrections.push({
                field: "currency",
                suggestedValue: "EUR",
                reason: `Currency found in rawText`,
                confidence: 0.85,
                source: "correction_memory",
            });
            console.log(`      ✅ Suggested currency: EUR`);
        }
        this.db.logAudit(invoice.invoiceId, "apply", `Generated ${corrections.length} proposed corrections`, corrections.map((c) => c.field));
        return corrections;
    }
    makeDecision(invoice, proposedCorrections) {
        console.log(`\n⚖️  DECIDE: Analyzing confidence and making decision`);
        const avgConfidence = proposedCorrections.length > 0
            ? proposedCorrections.reduce((sum, c) => sum + c.confidence, 0) /
                proposedCorrections.length
            : 1.0;
        let decision;
        let requiresReview = false;
        if (proposedCorrections.length === 0) {
            decision = "✅ No issues detected - auto-accept";
            requiresReview = false;
        }
        else if (avgConfidence >= this.confidenceThresholds.autoCorrect) {
            decision = `🔧 High confidence (${(avgConfidence * 100).toFixed(0)}%) - apply corrections automatically`;
            requiresReview = false;
        }
        else if (avgConfidence >= this.confidenceThresholds.escalate) {
            decision = `⚠️  Medium confidence (${(avgConfidence * 100).toFixed(0)}%) - escalate for human review`;
            requiresReview = true;
        }
        else {
            decision = `❌ Low confidence (${(avgConfidence * 100).toFixed(0)}%) - requires human review`;
            requiresReview = true;
        }
        console.log(`   ${decision}`);
        this.db.logAudit(invoice.invoiceId, "decide", decision);
        return {
            requiresReview,
            reasoning: decision,
            confidenceScore: avgConfidence,
        };
    }
    learnFromCorrection(invoice, correction) {
        console.log(`\n📚 LEARN: Storing new knowledge from human correction`);
        for (const corr of correction.corrections) {
            if (corr.field && corr.to) {
                const vendorMemory = this.db.getVendorMemory(invoice.vendor) || {
                    vendorName: invoice.vendor,
                    fieldMappings: new Map(),
                    taxTreatment: undefined,
                    currency: undefined,
                    commonPatterns: [],
                    lastUpdated: new Date().toISOString(),
                };
                const fieldMappings = new Map(vendorMemory.fieldMappings);
                const sourceField = corr.reason.match(/"([^"]+)"/)?.[1] || corr.field;
                const existingMapping = fieldMappings.get(sourceField);
                const newConfidence = existingMapping
                    ? Math.min(existingMapping.confidence + 0.1, 0.99)
                    : 0.75;
                fieldMappings.set(sourceField, {
                    mappedTo: corr.field,
                    confidence: newConfidence,
                });
                const commonPatterns = vendorMemory.commonPatterns || [];
                if (!commonPatterns.includes(sourceField)) {
                    commonPatterns.push(sourceField);
                }
                this.db.saveVendorMemory(invoice.vendor, {
                    vendorName: invoice.vendor,
                    fieldMappings,
                    taxTreatment: vendorMemory.taxTreatment,
                    currency: vendorMemory.currency,
                    commonPatterns,
                    lastUpdated: new Date().toISOString(),
                });
                console.log(`   ✅ Learned: ${sourceField} → ${corr.field}`);
                if (correction.finalDecision === "approved") {
                    this.db.saveResolutionMemory(corr.field, true);
                }
            }
        }
        this.db.logAudit(invoice.invoiceId, "learn", `Stored knowledge from human correction`);
    }
    checkForDuplicate(invoice) {
        const invoiceNumber = invoice.fields.invoiceNumber;
        const invoiceDate = invoice.fields.invoiceDate;
        const isDup = this.db.isDuplicate(invoice.vendor, invoiceNumber, invoiceDate);
        if (isDup) {
            console.log(`   ⚠️  DUPLICATE DETECTED: Already processed this invoice`);
            this.db.logAudit(invoice.invoiceId, "recall", "Duplicate invoice detected");
        }
        return isDup;
    }
    recordProcessing(invoice) {
        const invoiceNumber = invoice.fields.invoiceNumber;
        const invoiceDate = invoice.fields.invoiceDate;
        this.db.markAsProcessed(invoice.invoiceId, invoice.vendor, invoiceNumber, invoiceDate);
    }
    getAuditTrail(invoiceId) {
        return this.db.getAuditTrail(invoiceId);
    }
    close() {
        this.db.close();
    }
    extractValueFromRawText(rawText, fieldName) {
        const patterns = {
            Leistungsdatum: /Leistungsdatum:\s*(\d{2}\.\d{2}\.\d{4})/i,
            serviceDate: /Leistungsdatum:\s*(\d{2}\.\d{2}\.\d{4})/i,
            currency: /Currency:\s*([A-Z]{3})/i,
            Skonto: /(\d+)%\s*Skonto\s*(\d+)\s*days?/i,
        };
        const pattern = patterns[fieldName];
        if (pattern) {
            const match = rawText.match(pattern);
            return match ? match[1] : null;
        }
        return null;
    }
    isDateWithinRange(dateStr, referenceStr, days) {
        const parseDate = (str) => {
            const parts = str.split("-");
            if (parts.length === 3) {
                return new Date(`${parts[0]}-${parts[1]}-${parts[2]}`);
            }
            const parts2 = str.split(".");
            if (parts2.length === 3) {
                return new Date(`${parts2[2]}-${parts2[1]}-${parts2[0]}`);
            }
            return new Date(str);
        };
        const date1 = parseDate(dateStr);
        const date2 = parseDate(referenceStr);
        const diffMs = Math.abs(date1.getTime() - date2.getTime());
        const diffDays = diffMs / (1000 * 60 * 60 * 24);
        return diffDays <= days;
    }
}
exports.MemoryManager = MemoryManager;
