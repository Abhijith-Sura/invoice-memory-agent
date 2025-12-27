"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const invoiceProcessor_1 = require("../agent/invoiceProcessor");
async function main() {
    console.log("\n╔════════════════════════════════════════════════════════════╗");
    console.log("║   AI AGENT: LEARNED MEMORY INVOICE PROCESSING SYSTEM      ║");
    console.log("╚════════════════════════════════════════════════════════════╝\n");
    // Load data files
    const invoicesPath = path.join(__dirname, "../../data/invoices_extracted.json");
    const posPath = path.join(__dirname, "../../data/purchase_orders.json");
    const dnsPath = path.join(__dirname, "../../data/delivery_notes.json");
    const correctionsPath = path.join(__dirname, "../../data/human_corrections.json");
    const invoices = JSON.parse(fs.readFileSync(invoicesPath, "utf-8"));
    const purchaseOrders = JSON.parse(fs.readFileSync(posPath, "utf-8"));
    const deliveryNotes = JSON.parse(fs.readFileSync(dnsPath, "utf-8"));
    const humanCorrections = JSON.parse(fs.readFileSync(correctionsPath, "utf-8"));
    console.log(`📊 Loaded ${invoices.length} invoices`);
    console.log(`📋 Loaded ${purchaseOrders.length} purchase orders`);
    console.log(`📦 Loaded ${deliveryNotes.length} delivery notes`);
    console.log(`✏️  Loaded ${humanCorrections.length} human corrections\n`);
    // Initialize processor
    const processor = new invoiceProcessor_1.InvoiceProcessor("data/memory.db");
    // Process invoices and collect results
    const results = [];
    // DEMO: Process first batch (learning phase)
    console.log("\n▶️  PHASE 1: INITIAL PROCESSING (Learning from corrections)");
    console.log("─".repeat(60));
    const batch1Invoices = ["INV-A-001", "INV-B-001", "INV-C-001"];
    for (const invoiceId of batch1Invoices) {
        const invoice = invoices.find((inv) => inv.invoiceId === invoiceId);
        if (invoice) {
            const result = await processor.processInvoice(invoice, purchaseOrders, deliveryNotes);
            results.push(result);
            // Apply human correction if available
            const correction = humanCorrections.find((c) => c.invoiceId === invoiceId);
            if (correction) {
                console.log(`\n✅ Human approved correction for ${invoiceId}`);
                processor.applyHumanCorrection(invoice, correction);
                console.log(`💾 Memory updated with new knowledge`);
            }
        }
    }
    // DEMO: Process second batch (should use learned memory)
    console.log("\n\n▶️  PHASE 2: FOLLOW-UP PROCESSING (Using learned memory)");
    console.log("─".repeat(60));
    const batch2Invoices = ["INV-A-002", "INV-A-003", "INV-B-002", "INV-C-002"];
    for (const invoiceId of batch2Invoices) {
        const invoice = invoices.find((inv) => inv.invoiceId === invoiceId);
        if (invoice) {
            const result = await processor.processInvoice(invoice, purchaseOrders, deliveryNotes);
            results.push(result);
            // Apply additional correction if available
            const correction = humanCorrections.find((c) => c.invoiceId === invoiceId);
            if (correction) {
                console.log(`\n✅ Human approved correction for ${invoiceId}`);
                processor.applyHumanCorrection(invoice, correction);
            }
        }
    }
    // DEMO: Process remaining invoices
    console.log("\n\n▶️  PHASE 3: FINAL BATCH PROCESSING");
    console.log("─".repeat(60));
    const processedIds = new Set([...batch1Invoices, ...batch2Invoices]);
    const remainingInvoices = invoices.filter((inv) => !processedIds.has(inv.invoiceId));
    for (const invoice of remainingInvoices) {
        const result = await processor.processInvoice(invoice, purchaseOrders, deliveryNotes);
        results.push(result);
    }
    // Generate output report
    console.log("\n\n╔════════════════════════════════════════════════════════════╗");
    console.log("║                    PROCESSING SUMMARY                      ║");
    console.log("╚════════════════════════════════════════════════════════════╝\n");
    const autoAccepted = results.filter((r) => !r.requiresHumanReview).length;
    const escalated = results.filter((r) => r.requiresHumanReview).length;
    const avgConfidence = results.reduce((sum, r) => sum + r.confidenceScore, 0) / results.length;
    console.log(`✅ Auto-Accepted: ${autoAccepted}/${results.length}`);
    console.log(`⚠️  Escalated for Review: ${escalated}/${results.length}`);
    console.log(`📊 Average Confidence: ${(avgConfidence * 100).toFixed(2)}%\n`);
    // Save results to file
    const outputPath = path.join(__dirname, "../../output/results.json");
    fs.mkdirSync(path.dirname(outputPath), { recursive: true });
    fs.writeFileSync(outputPath, JSON.stringify(results, null, 2));
    console.log(`📁 Results saved to: output/results.json`);
    // Generate summary report
    const summaryPath = path.join(__dirname, "../../output/summary.txt");
    let summary = `INVOICE MEMORY AGENT - PROCESSING SUMMARY\n`;
    summary += `${"=".repeat(60)}\n\n`;
    summary += `Total Invoices Processed: ${results.length}\n`;
    summary += `Auto-Accepted: ${autoAccepted} (${((autoAccepted / results.length) * 100).toFixed(1)}%)\n`;
    summary += `Escalated for Review: ${escalated} (${((escalated / results.length) * 100).toFixed(1)}%)\n`;
    summary += `Average Confidence Score: ${(avgConfidence * 100).toFixed(2)}%\n\n`;
    summary += `DETAILED RESULTS:\n`;
    summary += `${"─".repeat(60)}\n\n`;
    for (const result of results) {
        summary += `Invoice: ${result.invoiceId} (${result.vendor})\n`;
        summary += `  Status: ${result.requiresHumanReview ? "ESCALATED" : "AUTO-ACCEPTED"}\n`;
        summary += `  Confidence: ${(result.confidenceScore * 100).toFixed(1)}%\n`;
        summary += `  Corrections Suggested: ${result.proposedCorrections.length}\n`;
        if (result.proposedCorrections.length > 0) {
            for (const correction of result.proposedCorrections) {
                summary += `    - ${correction.field}: ${correction.reason}\n`;
            }
        }
        summary += `\n`;
    }
    fs.writeFileSync(summaryPath, summary);
    console.log(`📄 Summary report saved to: output/summary.txt\n`);
    // Demonstrate learning
    console.log(`\n╔════════════════════════════════════════════════════════════╗`);
    console.log(`║              MEMORY LEARNING DEMONSTRATION                 ║`);
    console.log(`╚════════════════════════════════════════════════════════════╝\n`);
    const supplierA001 = results.find((r) => r.invoiceId === "INV-A-001");
    const supplierA002 = results.find((r) => r.invoiceId === "INV-A-002");
    if (supplierA001 && supplierA002) {
        console.log(`📌 Example: Supplier GmbH Learning\n`);
        console.log(`INV-A-001 (First invoice):`);
        console.log(`  - Corrections needed: ${supplierA001.proposedCorrections.length}`);
        console.log(`  - Confidence: ${(supplierA001.confidenceScore * 100).toFixed(1)}%`);
        console.log(`  - Status: ${supplierA001.requiresHumanReview ? "ESCALATED" : "AUTO"}\n`);
        console.log(`INV-A-002 (After learning):`);
        console.log(`  - Corrections needed: ${supplierA002.proposedCorrections.length}`);
        console.log(`  - Confidence: ${(supplierA002.confidenceScore * 100).toFixed(1)}%`);
        console.log(`  - Status: ${supplierA002.requiresHumanReview ? "ESCALATED" : "AUTO"}\n`);
        if (supplierA001.proposedCorrections.length >
            supplierA002.proposedCorrections.length) {
            console.log(`✅ MEMORY LEARNING SUCCESSFUL: System made fewer corrections on second invoice!\n`);
        }
    }
    console.log(`\n✨ Processing complete!\n`);
    processor.close();
}
main().catch((err) => {
    console.error("❌ Error:", err);
    process.exit(1);
});
