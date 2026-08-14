import { Router } from "express";
import { z } from "zod";
import { authenticate, requireSuperAdmin } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";
import * as controller from "../controllers/admin.controller.js";

const router = Router();

const createDepartmentSchema = z.object({
  code: z.string().min(2, "Code must be at least 2 characters").max(10),
  name: z.string().min(2, "Name is required").max(150),
  description: z.string().max(1000).nullable().optional(),
  managerId: z.string().uuid().nullable().optional(),
});

const updateDepartmentSchema = createDepartmentSchema.partial();

const createUserSchema = z.object({
  firstName: z.string().min(1, "First name is required").max(100),
  lastName: z.string().min(1, "Last name is required").max(100),
  email: z.string().email("A valid email is required"),
  phone: z.string().max(50).nullable().optional(),
  employeeId: z.string().max(50).nullable().optional(),
  username: z
    .string()
    .min(3, "Username must be at least 3 characters")
    .max(50)
    .regex(/^[a-zA-Z0-9._-]+$/, "Username can only contain letters, numbers, dots, dashes and underscores"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
  role: z.enum(["SUPER_ADMIN", "DEPARTMENT_MANAGER", "DEPARTMENT_USER"]),
  departmentId: z.string().uuid().nullable().optional(),
});

const updateUserSchema = createUserSchema.partial().omit({ password: true });

const resetPasswordSchema = z.object({
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

// Departments
router.get("/departments/all", authenticate, controller.listAllDepartments);
router.get("/departments", authenticate, requireSuperAdmin, controller.listDepartments);
router.get("/departments/:id", authenticate, requireSuperAdmin, controller.getDepartment);
router.post("/departments", authenticate, requireSuperAdmin, validateBody(createDepartmentSchema), controller.createDepartment);
router.put("/departments/:id", authenticate, requireSuperAdmin, validateBody(updateDepartmentSchema), controller.updateDepartment);
router.patch("/departments/:id/:active(active|inactive)", authenticate, requireSuperAdmin, controller.setDepartmentStatus);

// Users
router.get("/users", authenticate, requireSuperAdmin, controller.listUsers);
router.get("/users/:id", authenticate, requireSuperAdmin, controller.getUser);
router.post("/users", authenticate, requireSuperAdmin, validateBody(createUserSchema), controller.createUser);
router.put("/users/:id", authenticate, requireSuperAdmin, validateBody(updateUserSchema), controller.updateUser);
router.patch("/users/:id/:active(active|inactive)", authenticate, requireSuperAdmin, controller.setUserStatus);
router.post("/users/:id/reset-password", authenticate, requireSuperAdmin, validateBody(resetPasswordSchema), controller.resetUserPassword);
router.get("/manager-candidates", authenticate, controller.getManagerCandidates);

// Dashboard
router.get("/dashboard/stats", authenticate, controller.getDashboardStats);

export default router;