import Database from "better-sqlite3";
import { VendorMemory, CorrectionMemory, ResolutionMemory } from "../types";

export class MemoryDatabase {
  private db: any;

  constructor(dbPath: string = "data/memory.db") {
    this.db = new Database(dbPath);
    this.initializeTables();
  }

  private initializeTables(): void {
    console.log("📦 Initializing database tables...");

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS vendor_memory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        vendor_name TEXT UNIQUE NOT NULL,
        field_mappings TEXT NOT NULL,
        tax_treatment TEXT,
        currency TEXT,
        common_patterns TEXT,
        last_updated TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS correction_memory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        pattern TEXT UNIQUE NOT NULL,
        description TEXT NOT NULL,
        solution TEXT NOT NULL,
        frequency INTEGER DEFAULT 0,
        confidence REAL DEFAULT 0.5,
        last_used TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS resolution_memory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        suggestion_pattern TEXT UNIQUE NOT NULL,
        approved_count INTEGER DEFAULT 0,
        rejected_count INTEGER DEFAULT 0,
        confidence REAL DEFAULT 0.5,
        last_updated TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS audit_log (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id TEXT NOT NULL,
        step TEXT NOT NULL,
        details TEXT NOT NULL,
        memory_used TEXT,
        timestamp TEXT NOT NULL
      );
    `);

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS processed_invoices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        invoice_id TEXT UNIQUE NOT NULL,
        vendor_name TEXT NOT NULL,
        invoice_number TEXT NOT NULL,
        invoice_date TEXT NOT NULL,
        processed_at TEXT NOT NULL
      );
    `);

    console.log("✅ Database tables initialized");
  }

  saveVendorMemory(vendor: string, memory: Partial<VendorMemory>): void {
    const fieldMappingsJson = JSON.stringify(
      Array.from(memory.fieldMappings?.entries() || [])
    );
    const patternsJson = JSON.stringify(memory.commonPatterns || []);
    const now = new Date().toISOString();

    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO vendor_memory 
      (vendor_name, field_mappings, tax_treatment, currency, common_patterns, last_updated, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      vendor,
      fieldMappingsJson,
      memory.taxTreatment || null,
      memory.currency || null,
      patternsJson,
      now,
      now
    );

    console.log(`💾 Saved vendor memory for: ${vendor}`);
  }

  getVendorMemory(vendor: string): VendorMemory | null {
    const stmt = this.db.prepare(
      `SELECT * FROM vendor_memory WHERE vendor_name = ?`
    );
    const row = stmt.get(vendor) as any;

    if (!row) return null;

    return {
      vendorName: row.vendor_name,
      fieldMappings: new Map(JSON.parse(row.field_mappings)),
      taxTreatment: row.tax_treatment,
      currency: row.currency,
      commonPatterns: JSON.parse(row.common_patterns),
      lastUpdated: row.last_updated,
    };
  }

  saveCorrectionMemory(correction: CorrectionMemory): void {
    const now = new Date().toISOString();

    const stmt = this.db.prepare(`
      INSERT OR REPLACE INTO correction_memory
      (pattern, description, solution, frequency, confidence, last_used, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    stmt.run(
      correction.pattern,
      correction.description,
      correction.solution,
      correction.frequency,
      correction.confidence,
      now,
      now
    );

    console.log(`💾 Saved correction memory: ${correction.pattern}`);
  }

  getAllCorrectionMemories(): CorrectionMemory[] {
    const stmt = this.db.prepare(`SELECT * FROM correction_memory`);
    const rows = stmt.all() as any[];

    return rows.map((row) => ({
      pattern: row.pattern,
      description: row.description,
      solution: row.solution,
      frequency: row.frequency,
      confidence: row.confidence,
      lastUsed: row.last_used,
    }));
  }

  saveResolutionMemory(pattern: string, approved: boolean): void {
    const stmt = this.db.prepare(`
      SELECT * FROM resolution_memory WHERE suggestion_pattern = ?
    `);
    const existing = stmt.get(pattern) as any;

    const approvedCount = existing ? existing.approved_count : 0;
    const rejectedCount = existing ? existing.rejected_count : 0;
    const now = new Date().toISOString();

    const insertStmt = this.db.prepare(`
      INSERT OR REPLACE INTO resolution_memory
      (suggestion_pattern, approved_count, rejected_count, confidence, last_updated, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const newApprovedCount = approvedCount + (approved ? 1 : 0);
    const newRejectedCount = rejectedCount + (approved ? 0 : 1);
    const total = newApprovedCount + newRejectedCount;
    const confidence = total > 0 ? newApprovedCount / total : 0.5;

    insertStmt.run(
      pattern,
      newApprovedCount,
      newRejectedCount,
      confidence,
      now,
      now
    );

    console.log(`💾 Updated resolution memory: ${pattern} (${approved ? "✅" : "❌"})`);
  }

  getResolutionMemory(pattern: string): ResolutionMemory | null {
    const stmt = this.db.prepare(
      `SELECT * FROM resolution_memory WHERE suggestion_pattern = ?`
    );
    const row = stmt.get(pattern) as any;

    if (!row) return null;

    return {
      suggestionPattern: row.suggestion_pattern,
      approved: row.approved_count,
      rejected: row.rejected_count,
      confidence: row.confidence,
      lastUpdated: row.last_updated,
    };
  }

  logAudit(
    invoiceId: string,
    step: string,
    details: string,
    memoryUsed?: string[]
  ): void {
    const stmt = this.db.prepare(`
      INSERT INTO audit_log (invoice_id, step, details, memory_used, timestamp)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(
      invoiceId,
      step,
      details,
      memoryUsed ? JSON.stringify(memoryUsed) : null,
      new Date().toISOString()
    );
  }

  isDuplicate(
    vendor: string,
    invoiceNumber: string,
    invoiceDate: string
  ): boolean {
    const stmt = this.db.prepare(
      `SELECT * FROM processed_invoices 
       WHERE vendor_name = ? AND invoice_number = ? AND invoice_date = ?`
    );

    const result = stmt.get(vendor, invoiceNumber, invoiceDate);
    return result !== undefined;
  }

  markAsProcessed(
    invoiceId: string,
    vendor: string,
    invoiceNumber: string,
    invoiceDate: string
  ): void {
    const stmt = this.db.prepare(`
      INSERT OR IGNORE INTO processed_invoices
      (invoice_id, vendor_name, invoice_number, invoice_date, processed_at)
      VALUES (?, ?, ?, ?, ?)
    `);

    stmt.run(invoiceId, vendor, invoiceNumber, invoiceDate, new Date().toISOString());
  }

  getAuditTrail(invoiceId: string): any[] {
    const stmt = this.db.prepare(
      `SELECT * FROM audit_log WHERE invoice_id = ? ORDER BY timestamp ASC`
    );
    return stmt.all(invoiceId) as any[];
  }

  close(): void {
    this.db.close();
    console.log("🔌 Database closed");
  }
}
