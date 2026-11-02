/**
 * MT Print Template Generator
 * Generates human-readable printable templates for MT messages (MT103, MT202, MT940, etc.)
 * Similar to MX template but for SWIFT MT format
 */

import fs from 'fs/promises';
import path from 'path';

/**
 * Extract MT field value from SWIFT text format
 * SWIFT MT uses :TAG: format, e.g., :20: for Reference
 */
const extractSWIFTField = (content, fieldTag) => {
  const regex = new RegExp(`:${fieldTag}:([^:]*?)(?=:[0-9A-Z]+:|$)`, "s");
  const match = content.match(regex);
  return match ? match[1].trim() : null;
};

/**
 * Parse MT message content and extract key details
 */
export function parseMtMessageForPrint(mtContent) {
  if (!mtContent) {
    return null;
  }

  try {
    // Detect message type
    let messageType = "MT000";
    if (mtContent.includes("{2:O103") || mtContent.includes("{2:I103")) {
      messageType = "MT103";
    } else if (mtContent.includes("{2:O202") || mtContent.includes("{2:I202")) {
      messageType = "MT202";
    } else if (mtContent.includes("{2:O940") || mtContent.includes("{2:I940")) {
      messageType = "MT940";
    } else if (mtContent.includes("{2:O950") || mtContent.includes("{2:I950")) {
      messageType = "MT950";
    }

    // Common fields for all MT messages
    const transactionReference = extractSWIFTField(mtContent, "20") || "N/A";
    const relatedReference = extractSWIFTField(mtContent, "21") || "N/A";
    
    // Extract amount and currency (:32A: format: YYMMDDCCYAMOUNT)
    const amountStr = extractSWIFTField(mtContent, "32A") || "";
    let valueDate = "N/A";
    let currency = "N/A";
    let amount = "N/A";
    
    if (amountStr.length >= 9) {
      valueDate = amountStr.substring(0, 6); // YYMMDD
      currency = amountStr.substring(6, 9); // CCC
      amount = amountStr.substring(9); // Amount
    }

    // Ordering customer (:50: or :50A: or :50F:)
    let orderingCustomer = extractSWIFTField(mtContent, "50");
    if (!orderingCustomer) orderingCustomer = extractSWIFTField(mtContent, "50A");
    if (!orderingCustomer) orderingCustomer = extractSWIFTField(mtContent, "50F");
    orderingCustomer = orderingCustomer || "N/A";

    // Ordering institution (:52A:)
    const orderingInstitution = extractSWIFTField(mtContent, "52") || 
                                extractSWIFTField(mtContent, "52A") || "N/A";

    // Beneficiary (:59: or :59A: or :59F:)
    let beneficiaryCustomer = extractSWIFTField(mtContent, "59");
    if (!beneficiaryCustomer) beneficiaryCustomer = extractSWIFTField(mtContent, "59A");
    if (!beneficiaryCustomer) beneficiaryCustomer = extractSWIFTField(mtContent, "59F");
    beneficiaryCustomer = beneficiaryCustomer || "N/A";

    // Beneficiary institution (:57: or :57A:)
    const beneficiaryInstitution = extractSWIFTField(mtContent, "57") || 
                                   extractSWIFTField(mtContent, "57A") || "N/A";

    // Intermediary (:56: or :56A:)
    const intermediaryBic = extractSWIFTField(mtContent, "56") || 
                           extractSWIFTField(mtContent, "56A") || "N/A";

    // Remittance information (:70:)
    const remittanceInfo = extractSWIFTField(mtContent, "70") || "N/A";

    // Charges (:71A:)
    const chargesInfo = extractSWIFTField(mtContent, "71") || 
                        extractSWIFTField(mtContent, "71A") || "N/A";

    // For MT940/MT950 - Statement specifics
    let accountInfo = "N/A";
    let statementNumber = "N/A";
    
    if (messageType === "MT940" || messageType === "MT950") {
      accountInfo = extractSWIFTField(mtContent, "25") || "N/A";
      statementNumber = extractSWIFTField(mtContent, "28C") || "N/A";
    }

    return {
      messageType,
      transactionReference,
      relatedReference,
      valueDate,
      currency,
      amount,
      orderingCustomer,
      orderingInstitution,
      beneficiaryCustomer,
      beneficiaryInstitution,
      intermediaryBic,
      remittanceInfo,
      chargesInfo,
      accountInfo,
      statementNumber,
    };
  } catch (error) {
    console.error("Error parsing MT message for print:", error);
    return null;
  }
}

/**
 * Build human-readable text template from parsed MT details
 */
export function buildPrintableMtText(details, fileName = null) {
  if (!details) {
    return "NO DETAILS AVAILABLE\n";
  }

  const safe = (v) =>
    v === undefined || v === null || v === "" ? "N/A" : String(v);

  const lines = [];

  lines.push("=================================================================");
  lines.push("                      SWIFT MESSAGE");
  lines.push("                    TRANSACTION DETAILS");
  lines.push("=================================================================");
  lines.push("");

  // Section 1: Message Information
  lines.push("1. MESSAGE INFORMATION");
  lines.push("-----------------------------------------------------------------");
  lines.push(`   Message Type          : ${safe(details.messageType)}`);
  lines.push(`   Transaction Reference : ${safe(details.transactionReference)}`);
  lines.push(`   Related Reference     : ${safe(details.relatedReference)}`);
  lines.push("");

  // Section 2: Value Date & Amount
  lines.push("2. VALUE DATE & AMOUNT");
  lines.push("-----------------------------------------------------------------");
  lines.push(`   Value Date            : ${safe(details.valueDate)}`);
  lines.push(`   Currency              : ${safe(details.currency)}`);
  lines.push(`   Amount                : ${safe(details.amount)}`);
  lines.push("");

  // Section 3: Ordering Party
  lines.push("3. ORDERING PARTY (DEBTOR)");
  lines.push("-----------------------------------------------------------------");
  lines.push(`   Customer              : ${safe(details.orderingCustomer)}`);
  lines.push(`   Institution           : ${safe(details.orderingInstitution)}`);
  lines.push("");

  // Section 4: Beneficiary Party
  lines.push("4. BENEFICIARY PARTY (CREDITOR)");
  lines.push("-----------------------------------------------------------------");
  lines.push(`   Customer              : ${safe(details.beneficiaryCustomer)}`);
  lines.push(`   Institution           : ${safe(details.beneficiaryInstitution)}`);
  lines.push("");

  // Section 5: Intermediaries
  lines.push("5. INTERMEDIARY INSTITUTIONS");
  lines.push("-----------------------------------------------------------------");
  lines.push(`   Intermediary BIC      : ${safe(details.intermediaryBic)}`);
  lines.push("");

  // Section 6: Payment Details
  lines.push("6. PAYMENT DETAILS");
  lines.push("-----------------------------------------------------------------");
  lines.push(`   Remittance Info       : ${safe(details.remittanceInfo)}`);
  lines.push(`   Charges               : ${safe(details.chargesInfo)}`);
  lines.push("");

  // Section 7: Statement Info (for MT940/MT950)
  if (details.messageType === "MT940" || details.messageType === "MT950") {
    lines.push("7. STATEMENT INFORMATION");
    lines.push("-----------------------------------------------------------------");
    lines.push(`   Account               : ${safe(details.accountInfo)}`);
    lines.push(`   Statement Number      : ${safe(details.statementNumber)}`);
    lines.push("");
  }

  lines.push("=================================================================");
  lines.push(`   FILE NAME             : ${safe(fileName)}`);
  lines.push(`   PRINT TIMESTAMP       : ${new Date().toISOString()}`);
  lines.push("=================================================================");
  lines.push("");

  return lines.join("\n");
}

/**
 * Generate a printable .txt file from MT message content
 * Similar to generateMxPrintFile but for MT messages
 */
export async function generateMtPrintFile(mtContent, options = {}) {
  const {
    outputDir = path.join(process.cwd(), "tmp_printouts"),
    fileNamePrefix = "swift_advice_",
  } = options;

  try {
    // 1) Parse MT details
    const details = parseMtMessageForPrint(mtContent);

    if (!details) {
      throw new Error("Could not parse MT message");
    }

    // 2) Build file name (prefer transaction reference, else timestamp)
    const safeRef = details.transactionReference && details.transactionReference !== "N/A"
      ? String(details.transactionReference).replace(/[^A-Za-z0-9_\-]/g, "_")
      : `noRef_${Date.now()}`;

    const fileName = `${fileNamePrefix}${safeRef}.txt`;
    const filePath = path.join(outputDir, fileName);

    // 3) Build printable text content
    const textContent = buildPrintableMtText(details, fileName);

    // 4) Ensure output directory exists
    await fs.mkdir(outputDir, { recursive: true });

    // 5) Write to disk
    await fs.writeFile(filePath, textContent, "utf8");

    return {
      filePath,
      fileName,
      textContent,
      details,
    };
  } catch (error) {
    console.error("Error generating MT print file:", error);
    throw error;
  }
}
