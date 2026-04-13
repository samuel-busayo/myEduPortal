import { PrismaClient, Role } from "../prisma/generated_new";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const password = "Password123!";
  const hashedPassword = await bcrypt.hash(password, 10);

  console.log("Restoring tenants...");

  // 1. Create Rose College
  const roseCollege = await prisma.school.upsert({
    where: { subdomain: "rosecollege" },
    update: {},
    create: {
      name: "Rose College",
      subdomain: "rosecollege",
    },
  });
  console.log(`Created School: ${roseCollege.name} (${roseCollege.id})`);

  // 2. Create Rose College Admin
  await prisma.user.upsert({
    where: { email: "admin@rosecollege.edu" },
    update: { hashedPassword, role: Role.ADMIN, schoolId: roseCollege.id },
    create: {
      name: "Rose College Admin",
      email: "admin@rosecollege.edu",
      hashedPassword,
      role: Role.ADMIN,
      schoolId: roseCollege.id,
      mustChangePassword: true,
    },
  });
  console.log("Created Admin for Rose College: admin@rosecollege.edu");

  // 3. Create Patriotic School
  const patrioticSchool = await prisma.school.upsert({
    where: { subdomain: "patriotic" },
    update: {},
    create: {
      name: "Patriotic School",
      subdomain: "patriotic",
    },
  });
  console.log(`Created School: ${patrioticSchool.name} (${patrioticSchool.id})`);

  // 4. Create Patriotic School Admin
  await prisma.user.upsert({
    where: { email: "admin@patriotic.edu" },
    update: { hashedPassword, role: Role.ADMIN, schoolId: patrioticSchool.id },
    create: {
      name: "Patriotic School Admin",
      email: "admin@patriotic.edu",
      hashedPassword,
      role: Role.ADMIN,
      schoolId: patrioticSchool.id,
      mustChangePassword: true,
    },
  });
  console.log("Created Admin for Patriotic School: admin@patriotic.edu");

  console.log("\nRestoration complete!");
  console.log(`Email: admin@rosecollege.edu | Password: ${password}`);
  console.log(`Email: admin@patriotic.edu | Password: ${password}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
