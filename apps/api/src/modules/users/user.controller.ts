import { UserScopeError } from "./user.core.js";
import { userListSchema, positiveUserId } from "./user.schema.js";
import type {
  NextFunction,
  Request,
  Response,
} from "express";

import {
  changePasswordSchema,
  createUserSchema,
  updateUserSchema,
} from "./user.schema.js";

import { userService } from "./user.service.js";

export const userController = {
  async count(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const total =
        await userService.countUsers(req.auth!);

      res.status(200).json({
        ok: true,
        data: {
          total,
        },
      });
    } catch (error) {
      if (error instanceof UserScopeError) { res.status(error.status).json({ok:false,message:error.message}); return; }
      next(error);
    }
  },

  async list(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const parsed = userListSchema.safeParse(req.query);
      if (!parsed.success) { res.status(400).json({ok:false,message:"Paginación inválida."}); return; }
      const {page,limit} = parsed.data;

      const result =
        await userService.listUsers(
          req.auth!, page,
          limit,
        );

      res.status(200).json({
        ok: true,
        data: result.users,
        pagination: result.pagination,
      });
    } catch (error) {
      if (error instanceof UserScopeError) { res.status(error.status).json({ok:false,message:error.message}); return; }
      next(error);
    }
  },

  async getById(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idParam = String(
        req.params.id,
      );

      if (!positiveUserId.safeParse(idParam).success) {
        res.status(400).json({
          ok: false,
          message:
            "El ID del usuario no es válido.",
        });

        return;
      }

      const id = BigInt(idParam);

      const user =
        await userService.getUserById(req.auth!, id);

      if (!user) {
        res.status(404).json({
          ok: false,
          message:
            "Usuario no encontrado.",
        });

        return;
      }

      res.status(200).json({
        ok: true,
        data: user,
      });
    } catch (error) {
      if (error instanceof UserScopeError) { res.status(error.status).json({ok:false,message:error.message}); return; }
      next(error);
    }
  },

  async create(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const validation =
        createUserSchema.safeParse(
          req.body,
        );

      if (!validation.success) {
        res.status(400).json({
          ok: false,
          message:
            "Los datos enviados no son válidos.",
          errors:
            validation.error.issues.map(
              (issue) => ({
                field:
                  issue.path.join("."),
                message:
                  issue.message,
              }),
            ),
        });

        return;
      }

      const result =
        await userService.createUser(
          req.auth!, validation.data,
        );

      if (
        result.status ===
        "COMPANY_NOT_FOUND"
      ) {
        res.status(404).json({
          ok: false,
          message:
            "La empresa indicada no existe.",
        });

        return;
      }

      if (
        result.status ===
        "USERNAME_EXISTS"
      ) {
        res.status(409).json({
          ok: false,
          message:
            "El nombre de usuario ya está registrado en esta empresa.",
        });

        return;
      }

      if (
        result.status ===
        "EMAIL_EXISTS"
      ) {
        res.status(409).json({
          ok: false,
          message:
            "El correo electrónico ya está registrado en esta empresa.",
        });

        return;
      }

      res.status(201).json({
        ok: true,
        message:
          "Usuario creado correctamente.",
        data: result.user,
      });
    } catch (error) {
      if (error instanceof UserScopeError) { res.status(error.status).json({ok:false,message:error.message}); return; }
      next(error);
    }
  },

  async update(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idParam = String(
        req.params.id,
      );

      if (!positiveUserId.safeParse(idParam).success) {
        res.status(400).json({
          ok: false,
          message:
            "El ID del usuario no es válido.",
        });

        return;
      }

      const validation =
        updateUserSchema.safeParse(
          req.body,
        );

      if (!validation.success) {
        res.status(400).json({
          ok: false,
          message:
            "Los datos enviados no son válidos.",
          errors:
            validation.error.issues.map(
              (issue) => ({
                field:
                  issue.path.join("."),
                message:
                  issue.message,
              }),
            ),
        });

        return;
      }

      const id = BigInt(idParam);

      const result =
        await userService.updateUser(
          req.auth!, id,
          validation.data,
        );

      if (
        result.status === "NOT_FOUND"
      ) {
        res.status(404).json({
          ok: false,
          message:
            "Usuario no encontrado.",
        });

        return;
      }

      if (
        result.status ===
        "USERNAME_EXISTS"
      ) {
        res.status(409).json({
          ok: false,
          message:
            "El nombre de usuario ya está registrado en esta empresa.",
        });

        return;
      }

      if (
        result.status ===
        "EMAIL_EXISTS"
      ) {
        res.status(409).json({
          ok: false,
          message:
            "El correo electrónico ya está registrado en esta empresa.",
        });

        return;
      }

      res.status(200).json({
        ok: true,
        message:
          "Usuario actualizado correctamente.",
        data: result.user,
      });
    } catch (error) {
      if (error instanceof UserScopeError) { res.status(error.status).json({ok:false,message:error.message}); return; }
      next(error);
    }
  },

  async changePassword(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const idParam = String(
        req.params.id,
      );

      if (!positiveUserId.safeParse(idParam).success) {
        res.status(400).json({
          ok: false,
          message:
            "El ID del usuario no es válido.",
        });

        return;
      }

      const validation =
        changePasswordSchema.safeParse(
          req.body,
        );

      if (!validation.success) {
        res.status(400).json({
          ok: false,
          message:
            "Los datos enviados no son válidos.",
          errors:
            validation.error.issues.map(
              (issue) => ({
                field:
                  issue.path.join("."),
                message:
                  issue.message,
              }),
            ),
        });

        return;
      }

      const id = BigInt(idParam);

      const result =
        await userService.changePassword(
          req.auth!, id,
          validation.data,
        );

      if (
        result.status === "NOT_FOUND"
      ) {
        res.status(404).json({
          ok: false,
          message:
            "Usuario no encontrado.",
        });

        return;
      }

      res.status(200).json({
        ok: true,
        message:
          "Contraseña actualizada correctamente.",
      });
    } catch (error) {
      if (error instanceof UserScopeError) { res.status(error.status).json({ok:false,message:error.message}); return; }
      next(error);
    }
  },
};