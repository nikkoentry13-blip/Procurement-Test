// Indonesian number formatting helpers + invoice calculations
import dayjs from "dayjs";

export const formatID = (n) => {
  if (n === null || n === undefined || n === "" || isNaN(Number(n))) return "";
  return Number(n).toLocaleString("id-ID");
};

export const parseNumeric = (s) => {
  const cleaned = String(s ?? "").replace(/[^\d]/g, "");
  return cleaned ? parseInt(cleaned, 10) : 0;
};

const CURRENCY_PREFIX = {
  IDR: "Rp",
  USD: "$",
  SGD: "S$",
  EUR: "\u20AC",
};

export const currencyPrefix = (currency) => {
  const code = (currency || "").split(" ")[0];
  return CURRENCY_PREFIX[code] || "Rp";
};

// Mirrors backend compute_invoice logic
// Subtotal  = sum of (Qty x Unit price)
// Total VAT = sum of (Qty x Unit price x VAT%)
// Total WHT = sum of (Qty x Unit price x WHT%)
// Total     = Subtotal + Total VAT - Total WHT
export const computeTotals = (lines) => {
  let subtotal = 0;
  let vatTotal = 0;
  let whtTotal = 0;

  lines.forEach((li) => {
    const qty = Number(li.qty) || 0;
    const unitPrice = Number(li.unitPrice) || 0;
    const vatP = li.includeVat ? Number(li.vat) || 0 : 0;
    const whtP = li.includeWht ? Number(li.wht) || 0 : 0;
    const base = qty * unitPrice;

    const vatAmount = (base * vatP) / 100;
    const whtAmount = (base * whtP) / 100;

    subtotal += base;
    vatTotal += vatAmount;
    whtTotal += whtAmount;
  });

  const total = subtotal + vatTotal - whtTotal;
  return {
    subtotal: Math.round(subtotal * 100) / 100,
    vatTotal: Math.round(vatTotal * 100) / 100,
    whtTotal: Math.round(whtTotal * 100) / 100,
    total: Math.round(total * 100) / 100,
  };
};

// Per-line Amount:
//   base = Qty x Unit price
//   + (base x VAT%) if VAT is checked for the item
//   - (base x WHT%) if WHT is checked for the item
export const lineAmount = (line) => {
  const qty = Number(line.qty) || 0;
  const unitPrice = Number(line.unitPrice) || 0;
  const base = qty * unitPrice;
  const vatP = line.includeVat ? Number(line.vat) || 0 : 0;
  const whtP = line.includeWht ? Number(line.wht) || 0 : 0;
  return base + (base * vatP) / 100 - (base * whtP) / 100;
};

// Level of Urgency otomatis dari selisih hari ini -> Due Date:
// 0-7 hari = Critical, 8-14 = High, 15-21 = Medium, >=22 = Low
export const urgencyFromDueDate = (dueDate) => {
  if (!dueDate) return "";
  const due = dayjs(dueDate).startOf("day");
  if (!due.isValid()) return "";
  const today = dayjs().startOf("day");
  const days = due.diff(today, "day");
  if (days <= 7) return "Critical";
  if (days <= 14) return "High";
  if (days <= 21) return "Medium";
  return "Low";
};
