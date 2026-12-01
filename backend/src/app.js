import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import cookieParser from "cookie-parser";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import rateLimit from "express-rate-limit";
import { PrismaClient } from "@prisma/client";

const app = express();
export const prisma = globalThis.__cynbitPrisma || new PrismaClient();
if (process.env.NODE_ENV !== "production") globalThis.__cynbitPrisma = prisma;

const allowedOrigins = (process.env.CORS_ORIGIN || "")
  .split(",")
  .map((value) => value.trim())
  .filter(Boolean);

app.disable("x-powered-by");
app.use(helmet());
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowedOrigins.length === 0) return callback(null, process.env.NODE_ENV !== "production");
      callback(allowedOrigins.includes(origin) ? null : new Error("Origin not allowed"), allowedOrigins.includes(origin));
    },
  }),
);

app.get("/api/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health database check failed:", error);
    res.status(503).json({ status: "degraded", database: "disconnected" });
  }
});

const inquiryLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const statuses = ["NEW", "REVIEWING", "CONTACTED", "CLOSED"];
const categories = ["WEB", "MOBILE", "AI", "SAAS", "CLOUD", "CUSTOM"];

function cleanText(value, maxLength) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLength);
}

function validateInquiry(body) {
  const data = {
    name: cleanText(body.name, 200),
    email: cleanText(body.email, 254).toLowerCase(),
    company: cleanText(body.company, 200) || null,
    phone: cleanText(body.phone, 18) || null,
    category: cleanText(body.category, 40),
    title: cleanText(body.title, 200),
    industry: cleanText(body.industry, 200),
    description: cleanText(body.description, 1000),
    audience: cleanText(body.audience, 1000),
    problem: cleanText(body.problem, 1000),
    features: Array.isArray(body.features) ? body.features.map((item) => cleanText(item, 100)).filter(Boolean).slice(0, 30) : [],
    customFunction: cleanText(body.customFunction, 1000) || null,
    integrations: cleanText(body.integrations, 1000) || null,
    technology: cleanText(body.technology, 200) || null,
    budget: cleanText(body.budget, 100),
    timeline: cleanText(body.timeline, 100),
    message: cleanText(body.message, 1000) || null,
  };

  const errors = {};
  if (data.name.length < 2) errors.name = "Name must contain at least 2 characters.";
  if (!emailPattern.test(data.email)) errors.email = "A valid email address is required.";
  if (!data.category) errors.category = "Project category is required.";
  if (!categories.includes(data.category)) errors.category = "Project category is invalid.";
  if (data.title.length < 3) errors.title = "Project title must contain at least 3 characters.";
  if (!data.industry) errors.industry = "Industry is required.";
  if (data.description.length < 20) errors.description = "Project description must contain at least 20 characters.";
  if (!data.audience) errors.audience = "Audience is required.";
  if (data.problem.length < 10) errors.problem = "Problem description must contain at least 10 characters.";
  if (!data.budget) errors.budget = "Budget preference is required.";
  if (!data.timeline) errors.timeline = "Timeline preference is required.";
  if (data.category === "CUSTOM" && data.customFunction && data.customFunction.length < 10) {
    errors.customFunction = "Custom functionality must contain at least 10 characters.";
  }
  if (data.category !== "CUSTOM" && data.features.length === 0) errors.features = "Select at least one requirement.";
  if (data.category === "CUSTOM" && data.customFunction.length < 10) errors.customFunction = "Custom functionality must contain at least 10 characters.";
  return { data, errors };
}

function createReference() {
  const now = new Date();
  const date = [
    now.getUTCFullYear(),
    String(now.getUTCMonth() + 1).padStart(2, "0"),
    String(now.getUTCDate()).padStart(2, "0"),
  ].join("");
  const random = crypto.randomBytes(6).toString("base64url").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return `CYN-${date}-${random || crypto.randomUUID().slice(0, 6).toUpperCase()}`;
}

app.post("/api/inquiries", inquiryLimiter, async (req, res) => {
  const { data, errors } = validateInquiry(req.body || {});
  if (Object.keys(errors).length) return res.status(400).json({ error: "Validation failed", fields: errors });

  const submissionHash = crypto
    .createHash("sha256")
    .update(JSON.stringify(data))
    .digest("hex");

  try {
    const existing = await prisma.inquiry.findUnique({ where: { submissionHash }, select: { id: true, reference: true } });
    if (existing) return res.status(409).json({ error: "Duplicate inquiry", reference: existing.reference });

    let inquiry;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        inquiry = await prisma.inquiry.create({
          data: { ...data, reference: createReference(), submissionHash },
        });
        break;
      } catch (error) {
        if (error?.code !== "P2002") throw error;
      }
    }
    if (!inquiry) return res.status(409).json({ error: "Unable to allocate a unique reference. Please retry." });
    res.status(201).json({ reference: inquiry.reference, id: inquiry.id });
  } catch (error) {
    console.error("Inquiry submission failed:", error);
    res.status(500).json({ error: "The inquiry could not be saved." });
  }
});

function adminJwtSecret() {
  if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is not configured");
  return process.env.JWT_SECRET;
}

function setAuthCookie(res, token) {
  res.cookie("admin_token", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    maxAge: 8 * 60 * 60 * 1000,
  });
}

app.post("/api/admin/login", loginLimiter, async (req, res) => {
  const email = cleanText(req.body?.email, 254).toLowerCase();
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!email || !password) return res.status(400).json({ error: "Email and password are required." });
  try {
    const admin = await prisma.adminUser.findUnique({ where: { email } });
    if (!admin || !(await bcrypt.compare(password, admin.passwordHash))) {
      return res.status(401).json({ error: "Invalid credentials." });
    }
    const token = jwt.sign({ sub: admin.id, email: admin.email }, adminJwtSecret(), { expiresIn: "8h", issuer: "cynbit-blueprint" });
    setAuthCookie(res, token);
    res.json({ id: admin.id, email: admin.email });
  } catch (error) {
    console.error("Admin login failed:", error);
    res.status(500).json({ error: "Login could not be completed." });
  }
});

app.post("/api/admin/logout", (_req, res) => {
  res.clearCookie("admin_token", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.NODE_ENV === "production" ? "none" : "lax" });
  res.json({ ok: true });
});

function requireAdmin(req, res, next) {
  const token = req.cookies?.admin_token;
  if (!token) return res.status(401).json({ error: "Authentication required." });
  try {
    const payload = jwt.verify(token, adminJwtSecret(), { issuer: "cynbit-blueprint" });
    req.admin = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired session." });
  }
}

app.get("/api/admin/me", requireAdmin, (req, res) => {
  res.json({ id: req.admin.sub, email: req.admin.email });
});

app.get("/api/admin/inquiries", requireAdmin, async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 20));
  const search = cleanText(req.query.search, 200);
  const status = cleanText(req.query.status, 20).toUpperCase();
  const where = {
    ...(statuses.includes(status) ? { status } : {}),
    ...(search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { reference: { contains: search, mode: "insensitive" } },
        { title: { contains: search, mode: "insensitive" } },
      ],
    } : {}),
  };
  try {
    const [items, total] = await Promise.all([
      prisma.inquiry.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
      prisma.inquiry.count({ where }),
    ]);
    res.json({ items, page, pageSize, total, totalPages: Math.ceil(total / pageSize) });
  } catch (error) {
    console.error("Inquiry listing failed:", error);
    res.status(500).json({ error: "Inquiries could not be loaded." });
  }
});

app.patch("/api/admin/inquiries/:id/status", requireAdmin, async (req, res) => {
  const status = cleanText(req.body?.status, 20).toUpperCase();
  if (!statuses.includes(status)) return res.status(400).json({ error: "Invalid inquiry status." });
  try {
    const inquiry = await prisma.inquiry.update({ where: { id: req.params.id }, data: { status } });
    res.json(inquiry);
  } catch (error) {
    if (error?.code === "P2025") return res.status(404).json({ error: "Inquiry not found." });
    console.error("Inquiry status update failed:", error);
    res.status(500).json({ error: "Inquiry status could not be updated." });
  }
});

app.use((error, _req, res, _next) => {
  if (error?.message === "Origin not allowed") return res.status(403).json({ error: "Origin not allowed." });
  console.error(error);
  res.status(500).json({ error: "Unexpected server error." });
});

export default app;
