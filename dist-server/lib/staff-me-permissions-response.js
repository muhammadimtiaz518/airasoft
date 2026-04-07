"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.staffPosPermissionsToMeResponse = staffPosPermissionsToMeResponse;
exports.parseStaffPermissionsFromApiJson = parseStaffPermissionsFromApiJson;
function staffPosPermissionsToMeResponse(p) {
    return {
        userId: p.userId,
        canSell: p.canSell,
        canViewHistory: p.canViewHistory,
        canGiveDiscount: p.canGiveDiscount,
        canViewPrice: p.canViewCostPrice,
        canViewCostPrice: p.canViewCostPrice,
        maxDiscountPercent: p.maxDiscountPercent,
    };
}
/** Normalize API or socket JSON into StaffPosPermissions (supports legacy responses without canViewPrice). */
function parseStaffPermissionsFromApiJson(data) {
    if (!data || typeof data !== "object" || Array.isArray(data))
        return null;
    const o = data;
    if (typeof o.userId !== "number" || !Number.isFinite(o.userId))
        return null;
    const cost = typeof o.canViewCostPrice === "boolean"
        ? o.canViewCostPrice
        : typeof o.canViewPrice === "boolean"
            ? o.canViewPrice
            : false;
    const maxPct = typeof o.maxDiscountPercent === "number" && Number.isFinite(o.maxDiscountPercent)
        ? Math.min(100, Math.max(0, o.maxDiscountPercent))
        : 100;
    return {
        userId: o.userId,
        canSell: typeof o.canSell === "boolean" ? o.canSell : false,
        canViewHistory: typeof o.canViewHistory === "boolean" ? o.canViewHistory : false,
        canGiveDiscount: typeof o.canGiveDiscount === "boolean" ? o.canGiveDiscount : false,
        canViewCostPrice: cost === true,
        maxDiscountPercent: maxPct,
    };
}
