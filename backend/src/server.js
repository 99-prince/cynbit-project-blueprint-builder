import app, { prisma } from "./app.js";

const port = Number(process.env.PORT) || 4000;

async function start() {
  try {
    await prisma.$connect();
    const server = app.listen(port, () => {
      console.log(`Cynbit API listening on port ${port}`);
    });
    const shutdown = async () => {
      await prisma.$disconnect();
      server.close(() => process.exit(0));
    };
    process.on("SIGTERM", shutdown);
    process.on("SIGINT", shutdown);
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

start();
