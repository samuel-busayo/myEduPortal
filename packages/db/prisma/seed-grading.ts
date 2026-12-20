import { PrismaClient } from "./generated";

const prisma = new PrismaClient();

async function main() {
  const schools = await prisma.school.findMany();
  
  if (schools.length === 0) {
    console.log("No schools found. Please create a school first.");
    return;
  }

  for (const school of schools) {
    console.log(`Seeding grading systems for school: ${school.name} (${school.id})`);

    // 1. WAEC Grading System
    await prisma.gradingSystem.upsert({
      where: {
        name_schoolId: {
          name: "WAEC Standard",
          schoolId: school.id,
        },
      },
      update: {},
      create: {
        name: "WAEC Standard",
        schoolId: school.id,
        isDefault: true,
        rules: {
          create: [
            { schoolId: school.id, minScore: 75, maxScore: 100, grade: "A1", remark: "Excellent" },
            { schoolId: school.id, minScore: 70, maxScore: 74.9, grade: "B2", remark: "Very Good" },
            { schoolId: school.id, minScore: 65, maxScore: 69.9, grade: "B3", remark: "Good" },
            { schoolId: school.id, minScore: 60, maxScore: 64.9, grade: "C4", remark: "Credit" },
            { schoolId: school.id, minScore: 55, maxScore: 59.9, grade: "C5", remark: "Credit" },
            { schoolId: school.id, minScore: 50, maxScore: 54.9, grade: "C6", remark: "Credit" },
            { schoolId: school.id, minScore: 45, maxScore: 49.9, grade: "D7", remark: "Pass" },
            { schoolId: school.id, minScore: 40, maxScore: 44.9, grade: "E8", remark: "Pass" },
            { schoolId: school.id, minScore: 0, maxScore: 39.9, grade: "F9", remark: "Fail" },
          ],
        },
      },
    });

    // 2. Typical Nigerian Secondary School Grading
    await prisma.gradingSystem.upsert({
      where: {
        name_schoolId: {
          name: "Nigerian Standard",
          schoolId: school.id,
        },
      },
      update: {},
      create: {
        name: "Nigerian Standard",
        schoolId: school.id,
        isDefault: false,
        rules: {
          create: [
            { schoolId: school.id, minScore: 70, maxScore: 100, grade: "A", remark: "Excellent" },
            { schoolId: school.id, minScore: 60, maxScore: 69.9, grade: "B", remark: "Very Good" },
            { schoolId: school.id, minScore: 50, maxScore: 59.9, grade: "C", remark: "Good" },
            { schoolId: school.id, minScore: 45, maxScore: 49.9, grade: "D", remark: "Pass" },
            { schoolId: school.id, minScore: 40, maxScore: 44.9, grade: "E", remark: "Fair" },
            { schoolId: school.id, minScore: 0, maxScore: 39.9, grade: "F", remark: "Fail" },
          ],
        },
      },
    });

    // 3. Mock Secondary School Grading
    await prisma.gradingSystem.upsert({
      where: {
        name_schoolId: {
          name: "Mock Secondary",
          schoolId: school.id,
        },
      },
      update: {},
      create: {
        name: "Mock Secondary",
        schoolId: school.id,
        isDefault: false,
        rules: {
          create: [
            { schoolId: school.id, minScore: 80, maxScore: 100, grade: "A+", remark: "Distinction" },
            { schoolId: school.id, minScore: 70, maxScore: 79.9, grade: "A", remark: "Excellent" },
            { schoolId: school.id, minScore: 60, maxScore: 69.9, grade: "B", remark: "Very Good" },
            { schoolId: school.id, minScore: 50, maxScore: 59.9, grade: "C", remark: "Good" },
            { schoolId: school.id, minScore: 40, maxScore: 49.9, grade: "P", remark: "Pass" },
            { schoolId: school.id, minScore: 0, maxScore: 39.9, grade: "F", remark: "Fail" },
          ],
        },
      },
    });
  }

  console.log("Seeding completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
