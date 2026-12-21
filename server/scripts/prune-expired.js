require('dotenv').config();
const crypto = require('node:crypto');
const { prisma } = require('../src/store');
const hash = (value) => crypto.createHash('sha256').update(value).digest('hex');
const token = () => crypto.randomBytes(32).toString('base64url');
(async () => {
  const now = new Date();
  const expiredReports = await prisma.report.deleteMany({ where: { retentionUntil: { lte: now } } });
  const expiredCandidates = await prisma.candidate.findMany({ where: { retentionUntil: { lte: now } }, select: { id: true, consentRequestId: true } });
  for (const candidate of expiredCandidates) {
    await prisma.$transaction(async (tx) => {
      await tx.candidate.delete({ where: { id: candidate.id } });
      await tx.consentRequest.update({ where: { id: candidate.consentRequestId }, data: { candidateName: null, candidateEmail: null, tokenHash: hash(token()) } });
    });
  }
  const oldExpired = new Date(now.getTime() - 30 * 86400000);
  const deletedUnusedRequests = await prisma.consentRequest.deleteMany({ where: { status: 'EXPIRED', expiresAt: { lte: oldExpired } } });
  const justExpired = await prisma.consentRequest.updateMany({ where: { status: 'OPEN', expiresAt: { lte: now } }, data: { status: 'EXPIRED', candidateName: null, candidateEmail: null, tokenHash: hash(token()) } });
  console.log(JSON.stringify({ deletedReports: expiredReports.count, deletedCandidates: expiredCandidates.length, deletedExpiredUnusedRequests: deletedUnusedRequests.count, expiredOpenRequests: justExpired.count, ranAt: now.toISOString() }));
})().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
