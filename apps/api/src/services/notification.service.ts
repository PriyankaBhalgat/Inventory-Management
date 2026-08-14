import { prisma } from "../lib/prisma.js";
import { NotificationType } from "@prisma/client";

export interface NotificationParams {
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  link?: string;
}

export async function notifyUser(params: NotificationParams): Promise<void> {
  try {
    await prisma.notification.create({
      data: {
        userId: params.userId,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link ?? null,
      },
    });
  } catch (err) {
    console.error("[NOTIFY] failed:", err);
  }
}

/** Notify all ACTIVE users in a department (e.g. low stock alerts). */
export async function notifyDepartment(
  departmentId: string,
  params: Omit<NotificationParams, "userId">
): Promise<void> {
  try {
    const users = await prisma.user.findMany({
      where: { departmentId, status: "ACTIVE" },
      select: { id: true },
    });
    await prisma.notification.createMany({
      data: users.map((u) => ({
        userId: u.id,
        type: params.type,
        title: params.title,
        message: params.message,
        link: params.link ?? null,
      })),
    });
  } catch (err) {
    console.error("[NOTIFY] failed:", err);
  }
}

/** Notify the manager(s) of a department. */
export async function notifyDepartmentManagers(
  departmentId: string,
  params: Omit<NotificationParams, "userId">
): Promise<void> {
  try {
    const managers = await prisma.user.findMany({
      where: {
        departmentId,
        role: "DEPARTMENT_MANAGER",
        status: "ACTIVE",
      },
      select: { id: true },
    });
    if (managers.length > 0) {
      await prisma.notification.createMany({
        data: managers.map((m) => ({
          userId: m.id,
          type: params.type,
          title: params.title,
          message: params.message,
          link: params.link ?? null,
        })),
      });
    }
  } catch (err) {
    console.error("[NOTIFY] failed:", err);
  }
}

export async function notifyAllSuperAdmins(
  params: Omit<NotificationParams, "userId">
): Promise<void> {
  try {
    const admins = await prisma.user.findMany({
      where: { role: "SUPER_ADMIN", status: "ACTIVE" },
      select: { id: true },
    });
    if (admins.length > 0) {
      await prisma.notification.createMany({
        data: admins.map((a) => ({
          userId: a.id,
          type: params.type,
          title: params.title,
          message: params.message,
          link: params.link ?? null,
        })),
      });
    }
  } catch (err) {
    console.error("[NOTIFY] failed:", err);
  }
}