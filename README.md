# docflow
Document approval workflow platform: NestJS, PostgreSQL, React, Docker

## Known issues

- **npm audit (11 advisories: 4 low, 1 moderate, 6 high).** The 4 high-severity ones in the production tree all come from one chain: `prisma@6.19.3` > `@prisma/config` > `deepmerge-ts` (< 8.0.0) and `effect` (<= 3.22.0). They are a stack-exhaustion issue and a ReDoS. The only fix `npm audit` offers is Prisma 7, which is a breaking change, so the upgrade is deferred. A runtime check with a CommonJS `require` hook found neither package loaded when the app starts, but that check does not cover ES module imports, so it is not conclusive.

## Next steps

- Log creation of approval templates in the audit log.
- Add an endpoint so admins can view the audit log.
- Add an automated test for audit logging.
- Upgrade to Prisma 7 and re-run `npm audit`.
- Re-enable the skipped refresh-token concurrency test once `@nestjs/authentication` reads `reason.message` in its contract test.
