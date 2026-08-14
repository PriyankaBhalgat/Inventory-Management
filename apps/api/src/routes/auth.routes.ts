import { Router } from "express";
import { z } from "zod";
import * as controller from "../controllers/auth.controller.js";
import { authenticate, requireSuperAdmin } from "../middleware/auth.js";
import { validateBody } from "../middleware/validate.js";

const router = Router();

const loginSchema = z.object({
  usernameOrEmail: z.string().min(1, "Username or email is required"),
  password: z.string().min(1, "Password is required"),
});

const resetSchema = z.object({
  email: z.string().email("A valid email is required"),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

const adminResetSchema = z.object({
  newPassword: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[a-z]/, "Password must contain a lowercase letter")
    .regex(/[A-Z]/, "Password must contain an uppercase letter")
    .regex(/[0-9]/, "Password must contain a number"),
});

router.post("/login", validateBody(loginSchema), controller.login);
router.post("/logout", authenticate, controller.logout);
router.post("/forgot-password", validateBody(resetSchema), controller.requestPasswordReset);
router.get("/me", authenticate, controller.me);
router.post("/change-password", authenticate, validateBody(changePasswordSchema), controller.changePassword);
router.post(
  "/users/:id/reset-password",
  authenticate,
  requireSuperAdmin,
  validateBody(adminResetSchema),
  controller.adminResetPassword
);

export default router;