const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({
    datasources: {
        db: {
            url: 'postgresql://postgres:passwordmay27@127.0.0.1:5432/myEduportal?schema=public'
        }
    }
});
async function main() {
    const schools = await prisma.school.findMany();
    console.log(JSON.stringify(schools, null, 2));
}
main().catch(console.error).finally(() => prisma.$disconnect());
