const crypto = require('node:crypto');
const { plans } = require('./config');
const fingerprint = (value) => crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex');
const httpError = (status, message) => Object.assign(new Error(message), { status });
async function saveReport(db, { organizationId, userId, candidateId = null, requestKey, requestHash, source, sourceUrl, report, retentionUntil }) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await db.$transaction(async (tx) => {
        const existing = requestKey ? await tx.report.findUnique({ where: { organizationId_requestKey: { organizationId, requestKey } } }) : null;
        if (existing) {
          if (existing.retentionUntil && existing.retentionUntil <= new Date()) throw httpError(410, 'Saved analysis expired. Start a new request.');
          if (existing.requestHash !== requestHash) throw httpError(409, 'This request ID was already used for different analysis inputs.');
          return existing;
        }
        const now = new Date();
        const sub = await tx.subscription.findFirst({ where: { organizationId }, orderBy: { createdAt: 'desc' } });
        const plan = sub?.status === 'ACTIVE' && (!sub.currentEnd || sub.currentEnd > now) ? plans[sub.planKey] || plans.free : plans.free;
        const period = { organizationId, year: now.getUTCFullYear(), month: now.getUTCMonth() + 1 };
        const usage = await tx.usageCounter.upsert({ where: { organizationId_year_month: period }, create: { ...period, reportsUsed: 0 }, update: {} });
        const claimed = await tx.usageCounter.updateMany({ where: { id: usage.id, reportsUsed: { lt: plan.quota } }, data: { reportsUsed: { increment: 1 } } });
        if (claimed.count !== 1) throw httpError(402, `Monthly report limit reached for ${plan.name}.`);
        return tx.report.create({ data: { organizationId, createdByUserId: userId, candidateId, requestKey, requestHash, source, sourceUrl, reportData: report, retentionUntil } });
      }, { isolationLevel: 'Serializable' });
    } catch (error) {
      if (['P2034','P2002'].includes(error.code) && attempt < 3) continue;
      throw error;
    }
  }
}
module.exports = { saveReport, fingerprint, httpError };
