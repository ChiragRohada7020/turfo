const { PrismaClient } = require('/home/ubuntu/turf_2.0/node_modules/@prisma/client');
const p = new PrismaClient();
(async () => {
  await p.sponsor.update({ where: { name: "Chirag sponsor" }, data: { isApproved: true, isActive: true, budget: 10000 } });
  await p.user.update({ where: { name: "Chirag sponsor" }, data: { isVerified: true } }).catch(()=>{});
  // find sponsor user
  const s = await p.sponsor.findFirst({ where: { name: "Chirag sponsor" } });
  await p.user.update({ where: { id: s.userId }, data: { isVerified: true } });
  console.log("approved");
  await p.$disconnect();
})();
