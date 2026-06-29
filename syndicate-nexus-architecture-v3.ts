git add syndicate-nexus-acrchitecture-v3.ts
git commit -m "Add v3 acrchitecture file"
git oush origin MediaDeviceInfo// syndicate-nexus-architecture-v3.ts

// ---------------------------------------------------------
// 1. BRAND & UI SYSTEM
// ---------------------------------------------------------

export const BrandPalette = {
  candyAppleRed: "#CC0000",
  black: "#000000",
  gunmetalGrey: "#2A2A2A",
  steelGrey: "#6E6E6E",
  softGrey: "#F2F2F2",
} as const;

export type NavTab =
  | "ADVISOR"
  | "ENTITIES"
  | "ACCOUNTING"
  | "DOCUMENTS"
  | "SETTINGS";

export interface UiSettings {
  theme: "dark" | "light";
  primaryColor: string;
  navTabs: NavTab[];
}

// ---------------------------------------------------------
// 2. ENTITY & LEDGER MODEL
// ---------------------------------------------------------

export type JurisdictionCode = "US-FED" | "US-CO";

export type EntityType =
  | "SOLE_PROP"
  | "PARTNERSHIP"
  | "LLC"
  | "S_CORP"
  | "C_CORP";

export interface Entity {
  id: string;
  name: string;
  type: EntityType;
  jurisdiction: JurisdictionCode;
  industry: string;
  parentEntityId?: string;
}

export type AccountType =
  | "ASSET"
  | "EXPENSE"
  | "LIABILITY"
  | "EQUITY"
  | "REVENUE";

export type NormalBalance = "DEBIT" | "CREDIT";

export interface Account {
  id: string;
  entityId: string;
  name: string;
  type: AccountType;
  normalBalance: NormalBalance;
}

export type DebitCredit = "DEBIT" | "CREDIT";

export interface LedgerEntryLine {
  id: string;
  accountId: string;
  amount: number;
  side: DebitCredit;
}

export interface LedgerEntry {
  id: string;
  entityId: string;
  date: string;
  description: string;
  lines: LedgerEntryLine[];
  sourceDocumentId?: string;
  createdAt: string;
}

// ---------------------------------------------------------
// 3. DOCUMENT INGESTION & CLASSIFICATION
// ---------------------------------------------------------

export type DocumentSource =
  | "DIRECT_UPLOAD"
  | "MOBILE_SCAN"
  | "SCREENSHOT";

export type DocumentType =
  | "BANK_STATEMENT"
  | "RECEIPT"
  | "INVOICE"
  | "PAYROLL_REPORT"
  | "TAX_RETURN"
  | "OTHER";

export interface Document {
  id: string;
  entityId: string;
  source: DocumentSource;
  filename: string;
  mimeType: string;
  uploadedAt: string;
  rawText?: string;
  documentType: DocumentType;
  classificationConfidence: number;
}

export interface ClassificationResult {
  documentId: string;
  documentType: DocumentType;
  confidence: number;
}

// ---------------------------------------------------------
// 4. TRANSACTION EXTRACTION
// ---------------------------------------------------------

export interface ExtractedTransaction {
  id: string;
  documentId: string;
  entityId: string;
  date: string;
  description: string;
  amount: number;
  inferredAccountType?: AccountType;
  inferredSide?: DebitCredit;
}

export type ExtractionStatus =
  | "PENDING_REVIEW"
  | "APPROVED"
  | "REJECTED";

export interface ExtractionReviewItem {
  id: string;
  transactionId: string;
  status: ExtractionStatus;
  reviewerId?: string;
  reviewedAt?: string;
}

// ---------------------------------------------------------
// 5. TAX & PAYROLL MODELS
// ---------------------------------------------------------

export interface PayrollBreakdown {
  entityId: string;
  periodStart: string;
  periodEnd: string;
  grossWages: number;
  employerTaxes: number;
  employeeTaxes: number;
  benefits: number;
}

export interface TaxProjection {
  entityId: string;
  jurisdiction: JurisdictionCode;
  taxableIncome: number;
  projectedLiability: number;
}

// ---------------------------------------------------------
// 6. ADVISOR CONTEXT & ROUTING
// ---------------------------------------------------------

export type AdviceMode =
  | "CONSERVATIVE"
  | "BALANCED"
  | "AGGRESSIVE";

export type CommunicationStyle =
  | "DIRECT"
  | "EXPLANATORY"
  | "COACHING";

export interface AdvisorSettings {
  entityId: string;
  adviceMode: AdviceMode;
  communicationStyle: CommunicationStyle;
  jurisdiction: JurisdictionCode;
  industry: string;
}

export type IntentDomain =
  | "FINANCIAL"
  | "TAX_PAYROLL"
  | "COMPLIANCE"
  | "CONTRACT"
  | "UNKNOWN";

export interface AdvisorContext {
  activeEntity: Entity;
  entities: Entity[];
  accounts: Account[];
  ledgerEntries: LedgerEntry[];
  documents: Document[];
  advisorSettings: AdvisorSettings;
}

// ---------------------------------------------------------
// 7. SERVICE INTERFACES
// ---------------------------------------------------------

export interface DocumentClassifier {
  classify(doc: Document): Promise<ClassificationResult>;
}

export interface TransactionExtractor {
  extractTransactions(doc: Document): Promise<ExtractedTransaction[]>;
}

export interface LedgerService {
  postEntry(entry: LedgerEntry): Promise<void>;
  getEntityBalances(entityId: string): Promise<Record<string, number>>;
}

export interface TaxService {
  projectTax(entityId: string): Promise<TaxProjection>;
}

export interface PayrollService {
  getPayrollBreakdown(entityId: string): Promise<PayrollBreakdown>;
}

export interface IntentRouter {
  detectIntent(
    userMessage: string,
    context: AdvisorContext
  ): Promise<IntentDomain>;
}

export interface AdvisorEngine {
  respond(
    userMessage: string,
    context: AdvisorContext
  ): Promise<string>;
}

// ---------------------------------------------------------
// 8. INGESTION PIPELINE (DOCUMENT → LEDGER)
// ---------------------------------------------------------

export class IngestionPipeline {
  constructor(
    private classifier: DocumentClassifier,
    private extractor: TransactionExtractor,
    private ledger: LedgerService
  ) {}

  async handleNewDocument(doc: Document): Promise<void> {
    const classification = await this.classifier.classify(doc);

    if (classification.confidence < 0.6) {
      return;
    }

    doc.documentType = classification.documentType;
    doc.classificationConfidence = classification.confidence;

    if (
      classification.documentType === "BANK_STATEMENT" ||
      classification.documentType === "RECEIPT" ||
      classification.documentType === "INVOICE" ||
      classification.documentType === "PAYROLL_REPORT"
    ) {
      const transactions = await this.extractor.extractTransactions(doc);

      for (const tx of transactions) {
        const entry: LedgerEntry = {
          id: `le_${tx.id}`,
          entityId: tx.entityId,
          date: tx.date,
          description: tx.description,
          lines: [
            {
              id: `line_${tx.id}_1`,
              accountId: "AUTO_INFERRED",
              amount: tx.amount,
              side: tx.inferredSide ?? "DEBIT",
            },
            {
              id: `line_${tx.id}_2`,
              accountId: "AUTO_OFFSET",
              amount: tx.amount