import { PrismaClient, Role } from "./generated";
import * as bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  console.log("Starting master seed...");

  // 0. Create SUPERADMIN (SaaS Control Room Admin) — no schoolId, global scope
  const superAdminPassword = await bcrypt.hash("controladmin123", 10);
  await prisma.user.upsert({
    where: { email: "samuelbusayo86@gmail.com" },
    update: {},
    create: {
      name: "Samuel Busayo",
      email: "samuelbusayo86@gmail.com",
      hashedPassword: superAdminPassword,
      role: Role.SUPERADMIN,
      mustChangePassword: true,
      schoolId: null,
    },
  });
  console.log("SuperAdmin created: samuelbusayo86@gmail.com");

  // 1. Create Default School
  const school = await prisma.school.upsert({
    where: { subdomain: "demo" },
    update: {},
    create: {
      name: "Demo International School",
      subdomain: "demo",
      logoUrl: "https://placehold.co/400x400/0f172a/ffffff?text=DIS",
    },
  });

  console.log(`School created: ${school.name} (${school.id})`);

  // 2. Clear Existing Demo Users (excluding our target 4) to ensure a clean tenant state
  await prisma.user.deleteMany({
    where: { 
      schoolId: school.id,
      email: {
        notIn: ["admin@demo.com", "teacher@demo.com", "classteacher@demo.com", "student@demo.com"]
      }
    }
  });

  // 2. Create Admin User
  const hashedPassword = await bcrypt.hash("password123", 10);
  const admin = await prisma.user.upsert({
    where: { email: "admin@demo.com" },
    update: {},
    create: {
      name: "School Administrator",
      email: "admin@demo.com",
      hashedPassword,
      role: Role.ADMIN,
      schoolId: school.id,
    },
  });

  console.log(`Admin created: ${admin.email}`);

  // 3. Create Basic Academic Structure
  const session = await prisma.academicSession.upsert({
    where: { name_schoolId: { name: "2023/2024", schoolId: school.id } },
    update: {},
    create: {
      name: "2023/2024",
      schoolId: school.id,
      isActive: true,
      startDate: new Date("2023-09-01"),
      endDate: new Date("2024-07-31"),
      terms: {
        create: [
          { name: "First Term", schoolId: school.id, isActive: true, startDate: new Date("2023-09-01"), endDate: new Date("2023-12-15") },
          { name: "Second Term", schoolId: school.id, isActive: false, startDate: new Date("2024-01-08"), endDate: new Date("2024-04-12") },
          { name: "Third Term", schoolId: school.id, isActive: false, startDate: new Date("2024-05-06"), endDate: new Date("2024-07-26") },
        ],
      },
    },
  });

  console.log(`Session & Terms created.`);

  // 4. Create Classes
  const classNames = ["JSS 1", "JSS 2", "JSS 3", "SSS 1", "SSS 2", "SSS 3"];
  for (const name of classNames) {
    await prisma.class.upsert({
      where: { name_schoolId: { name, schoolId: school.id } },
      update: {},
      create: {
        name,
        schoolId: school.id,
        status: "ACTIVE",
      },
    });
  }

  console.log(`Classes created.`);
  const firstClass = await prisma.class.findFirst({ where: { schoolId: school.id, name: "JSS 1" } });

  // 4a. Create Subjects
  const subjects = ["Mathematics", "English Language", "Basic Science", "Social Studies", "Economics"];
  if (firstClass) {
    for (const name of subjects) {
      await prisma.subject.upsert({
        where: { id: `subj-${name.toLowerCase().replace(" ", "-")}` },
        update: {},
        create: {
          id: `subj-${name.toLowerCase().replace(" ", "-")}`,
          name,
          classId: firstClass.id,
          schoolId: school.id,
          status: "ACTIVE",
        },
      });
    }
  }
  console.log(`Subjects created.`);

  // 4b. Create Subject Teacher
  const teacherUser = await prisma.user.upsert({
    where: { email: "teacher@demo.com" },
    update: {},
    create: {
      name: "Subject Teacher",
      email: "teacher@demo.com",
      hashedPassword: await bcrypt.hash("password123", 10),
      role: Role.TEACHER,
      schoolId: school.id,
    },
  });
  const teacherProfile = await prisma.teacherProfile.upsert({
    where: { userId: teacherUser.id },
    update: {},
    create: {
      userId: teacherUser.id,
      schoolId: school.id,
      firstName: "Subject",
      lastName: "Teacher",
    },
  });

  // Assign subjects to teacher (Math)
  if (firstClass) {
    const mathSubj = await prisma.subject.findFirst({ where: { name: "Mathematics", classId: firstClass.id } });
    if (mathSubj) {
      // Clean existing assignments for this specific link to avoid unique constraint issues
      await prisma.teacherSubject.deleteMany({
          where: { teacherId: teacherProfile.id, subjectId: mathSubj.id, classId: firstClass.id }
      });
      
      await prisma.teacherSubject.create({
        data: {
          teacherId: teacherProfile.id,
          subjectId: mathSubj.id,
          classId: firstClass.id,
          schoolId: school.id,
        }
      });
    }
  }

  // 4c. Create Class Teacher
  const classTeacherUser = await prisma.user.upsert({
    where: { email: "classteacher@demo.com" },
    update: {},
    create: {
      name: "Class Teacher",
      email: "classteacher@demo.com",
      hashedPassword: await bcrypt.hash("password123", 10),
      role: Role.TEACHER,
      schoolId: school.id,
    },
  });
  const classTeacherProfile = await prisma.teacherProfile.upsert({
    where: { userId: classTeacherUser.id },
    update: {},
    create: {
      userId: classTeacherUser.id,
      schoolId: school.id,
      firstName: "Class",
      lastName: "Teacher",
    },
  });

  // Link as Class Teacher for first class
  if (firstClass) {
    await prisma.classTeacher.create({
        data: {
            teacherId: classTeacherProfile.id,
            classId: firstClass.id,
            schoolId: school.id,
        }
    }).catch(() => {/* already exists or ignored */});
  }

  console.log(`Teachers created.`);

  // 4d. Create a Student
  const studentUser = await prisma.user.upsert({
    where: { email: "student@demo.com" },
    update: {},
    create: {
      name: "Jane Smith",
      email: "student@demo.com",
      hashedPassword: await bcrypt.hash("password123", 10),
      role: Role.STUDENT,
      schoolId: school.id,
    },
  });

  if (firstClass) {
    const studentProfile = await prisma.studentProfile.upsert({
      where: { userId: studentUser.id },
      update: {},
      create: {
        userId: studentUser.id,
        schoolId: school.id,
        admissionNumber: "STUD001",
        classId: firstClass.id,
        status: "ACTIVE",
        firstName: "Jane",
        lastName: "Smith",
        gender: "FEMALE",
        parentName: "Mr. Smith",
        parentPhone: "08087654321",
      },
    });
    console.log(`Student created: STUD001`);
  }
  // 5. Create Grading Systems
  // WAEC Standard
  await prisma.gradingSystem.upsert({
    where: { name_schoolId: { name: "WAEC Standard", schoolId: school.id } },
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

  // Nigerian Standard
  await prisma.gradingSystem.upsert({
    where: { name_schoolId: { name: "Nigerian Standard", schoolId: school.id } },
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

  console.log(`Grading systems created.`);

  // 6. Report Settings
  const gradingS = await prisma.gradingSystem.findFirst({ where: { schoolId: school.id, name: "WAEC Standard" } });
  await prisma.reportSettings.upsert({
    where: { schoolId: school.id },
    update: {},
    create: {
      schoolId: school.id,
      showRanking: true,
      autoPublish: false,
      principalComments: true,
      gradingSystemId: gradingS?.id,
    },
  });

  console.log("Master seeding completed successfully.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
