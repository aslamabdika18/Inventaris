const { PrismaClient, Role } = require("@prisma/client");
const bcrypt = require("bcrypt");

const prisma = new PrismaClient();

async function main() {
  console.log("🌱 Seeding database...");

  // Create Divisions
  const itDiv = await prisma.division.create({
    data: {
      name: "IT & Technology",
      code: "IT",
      description: "Divisi Teknologi Informasi",
    },
  });

  const hrDiv = await prisma.division.create({
    data: {
      name: "Human Resources",
      code: "HR",
      description: "Divisi Sumber Daya Manusia",
    },
  });

  console.log("✅ Divisions created");

  // Create Admin User
  const hashedPassword = await bcrypt.hash("admin123", 10);

  await prisma.user.create({
    data: {
      name: "Administrator",
      email: "admin@company.com",
      password: hashedPassword,
      role: Role.ADMIN,
      divisionId: itDiv.id,
    },
  });

  console.log(
    "✅ Admin user created (email: admin@company.com, password: admin123)"
  );

  // Create Categories
  const elektronik = await prisma.category.create({
    data: {
      name: "Elektronik",
      code: "ELK",
      description: "Peralatan Elektronik",
    },
  });

  const furniture = await prisma.category.create({
    data: {
      name: "Furniture",
      code: "FRN",
      description: "Perabotan Kantor",
    },
  });

  console.log("✅ Categories created");

  // Create Items
  await prisma.item.createMany({
    data: [
      {
        code: "ELK001",
        name: "Laptop Dell Latitude",
        categoryId: elektronik.id,
        unit: "pcs",
        description: "Laptop untuk staff",
        minStock: 5,
      },
      {
        code: "ELK002",
        name: "Monitor LG 24 inch",
        categoryId: elektronik.id,
        unit: "pcs",
        description: "Monitor LED",
        minStock: 10,
      },
      {
        code: "FRN001",
        name: "Meja Kerja",
        categoryId: furniture.id,
        unit: "pcs",
        description: "Meja kerja kayu",
        minStock: 3,
      },
    ],
  });

  console.log("✅ Items created");
  console.log("🎉 Seeding completed!");
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
