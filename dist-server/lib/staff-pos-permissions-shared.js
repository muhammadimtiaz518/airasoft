"use strict";
/**
 * Client-safe types for per-user POS permissions (no Prisma).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultStaffPosPermissions = defaultStaffPosPermissions;
exports.sanitizeStaffPosPermissionsInput = sanitizeStaffPosPermissionsInput;
exports.maxDiscountAmountForSubtotal = maxDiscountAmountForSubtotal;
function defaultStaffPosPermissions() {
    return {
        canSell: true,
        canViewHistory: true,
        canGiveDiscount: true,
        canViewCostPrice: false,
        maxDiscountPercent: 100,
    };
}
function sanitizeStaffPosPermissionsInput(body) {
    if (body === null)
        return null;
    if (!body || typeof body !== "object" || Array.isArray(body))
        return undefined;
    const o = body;
    const out = {};
    if (typeof o.canSell === "boolean")
        out.canSell = o.canSell;
    if (typeof o.canViewHistory === "boolean")
        out.canViewHistory = o.canViewHistory;
    if (typeof o.canGiveDiscount === "boolean")
        out.canGiveDiscount = o.canGiveDiscount;
    if (typeof o.canViewCostPrice === "boolean")
        out.canViewCostPrice = o.canViewCostPrice;
    if (typeof o.maxDiscountPercent === "number" && Number.isFinite(o.maxDiscountPercent)) {
        out.maxDiscountPercent = Math.min(100, Math.max(0, o.maxDiscountPercent));
    }
    return Object.keys(out).length ? out : undefined;
}
/** Max discount amount allowed on a pre-discount subtotal (client + server). */
function maxDiscountAmountForSubtotal(subtotalBeforeDiscount, maxDiscountPercent) {
    const s = Math.max(0, subtotalBeforeDiscount);
    const p = Math.min(100, Math.max(0, maxDiscountPercent));
    return Math.round(s * (p / 100) * 100) / 100;
}
