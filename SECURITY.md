# Airasoft ERP - Security Hardening

Production-level security measures implemented.

## 1. Password Security
- **bcrypt** hashing (cost factor 10) for all passwords
- Passwords never stored in plain text
- Staff creation and seed use `bcrypt.hash(password, 10)`

## 2. JWT Authentication
- Token expiry: **24 hours**
- Every API request verifies token via middleware
- Invalid/expired token → 401 Unauthorized
- HttpOnly cookies, secure in production

## 3. Role-Based Access Control
| Role | Access |
|------|--------|
| Admin (SUPER_ADMIN) | Full control, /admin routes |
| Owner | Shop control, settings, zakat, reports |
| Manager | Reports, inventory, staff management |
| Staff | POS only (configurable) |

- `/admin` routes protected: SUPER_ADMIN only
- Owner-only: zakat settings, zakat payment, sensitive actions

## 4. API Rate Limiting
- **100 requests per minute** per IP
- Applied to all `/api/*` routes
- 429 Too Many Requests when exceeded
- In-memory store (use Redis for multi-instance)

## 5. Input Validation
- **Email**: RFC 5322 format (`lib/validation.ts`)
- **Phone**: 10–15 digits
- **IMEI**: Exactly 15 digits
- Staff creation validates email/phone

## 6. SQL Injection Protection
- **Prisma ORM only** – no raw SQL from user input
- All queries parameterized via Prisma

## 7. XSS Protection
- `escapeHtml()` and `sanitizeForAttribute()` in `lib/validation.ts`
- React default escaping for `{variable}` rendering
- Avoid `dangerouslySetInnerHTML` with user input

## 8. IMEI Duplicate Protection
- Before saving: check `IMEI` table and `UsedPhone.imei1`
- Error: "Duplicate IMEI detected."
- Purchases, used-phones intake validated

## 9. Shop Data Isolation
- `requireShopId(request)` on all shop-scoped APIs
- Queries include `where: { shopId }`
- Shop switcher only for Owner/Admin

## 10. Activity Logging
- `ActivityLog` model: userId, shopId, action, module, details, timestamp
- Actions: CREATE_INVOICE, DELETE_INVOICE, EDIT_STOCK, PRICE_CHANGED, LOGIN, etc.
- Login events logged

## 11. Admin Security
- 2FA option in Settings → Security (`enableTwoFactorAuth`)
- Optional IP whitelist: `adminIpWhitelist` in security settings
- Admin routes require SUPER_ADMIN

## 12. Backup Security
- **Manual backup**: Settings → Backup & Restore
- **Cron backup**: `POST /api/cron/backup` with `Authorization: Bearer <CRON_SECRET>`
- Set `CRON_SECRET` in env; call daily via cron/cron-job.org

## 13. Session Security
- Auto logout after inactivity (default 30 min)
- Configurable in Settings → Security (`autoLogoutMinutes`)
- Resets on mouse, keyboard, scroll, touch

## 14. Error Handling
- Generic messages to users: "An error occurred. Please try again."
- Technical errors logged with `console.error`
- `handleApiError()` in `lib/api-error.ts` for consistent handling
