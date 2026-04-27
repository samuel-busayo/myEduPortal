import { PrismaClient } from "@repo/db";
import dotenv from "dotenv";
import path from "path";

async function main() {
    dotenv.config({ path: path.resolve("packages/db/.env") });
    const prisma = new PrismaClient();
    for (const school of ["rosecollege", "demo"]) {
        const logo = school === "rosecollege" 
            ? "/uploads/logos/cmo1e1po00000tokkbc44t519-logo-kap-logo-gold.png"
            : "/uploads/logos/cmntbp3oa0000tovwkaerwbt8-logo-myeduportal-logo.png";
        
        await prisma.school.update({
            where: { subdomain: school },
            data: { logoUrl: logo }
        });
        console.log(`Updated logo for ${school}`);
    }
}

main().catch(console.error);
