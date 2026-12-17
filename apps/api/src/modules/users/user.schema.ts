import { z } from "zod";

export const positiveUserId = z.string().regex(/^[1-9]\d{0,18}$/).refine(value => /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= 9223372036854775807n);
export const userListSchema = z.strictObject({ page: z.coerce.number().int().min(1).max(1000000).default(1), limit: z.coerce.number().int().min(1).max(100).default(20) });

export const createUserSchema = z.strictObject({
  empresa_id: positiveUserId,

  username: z
    .string()
    .trim()
    .min(3, "El username debe tener al menos 3 caracteres")
    .max(80, "El username no puede superar los 80 caracteres"),

  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .refine(password => Buffer.byteLength(password, "utf8") <= 72, "La contraseña no puede superar 72 bytes UTF-8"),

  nombre: z
    .string()
    .trim()
    .min(1, "El nombre es obligatorio")
    .max(100, "El nombre no puede superar los 100 caracteres"),

  apellido: z
    .string()
    .trim()
    .max(120, "El apellido no puede superar los 120 caracteres")
    .optional(),

  email: z
    .string()
    .trim()
    .email("El correo electrónico no es válido")
    .max(180, "El correo no puede superar los 180 caracteres")
    .optional(),

  telefono: z
    .string()
    .trim()
    .max(30, "El teléfono no puede superar los 30 caracteres")
    .optional(),

  activo: z.boolean().optional(),
});

export const updateUserSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, "El username debe tener al menos 3 caracteres")
      .max(80, "El username no puede superar los 80 caracteres")
      .optional(),

    nombre: z
      .string()
      .trim()
      .min(1, "El nombre no puede estar vacío")
      .max(100, "El nombre no puede superar los 100 caracteres")
      .optional(),

    apellido: z
      .string()
      .trim()
      .max(120, "El apellido no puede superar los 120 caracteres")
      .nullable()
      .optional(),

    email: z
      .string()
      .trim()
      .email("El correo electrónico no es válido")
      .max(180, "El correo no puede superar los 180 caracteres")
      .nullable()
      .optional(),

    telefono: z
      .string()
      .trim()
      .max(30, "El teléfono no puede superar los 30 caracteres")
      .nullable()
      .optional(),

    activo: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) => Object.keys(data).length > 0,
    {
      message: "Debes enviar al menos un campo para actualizar.",
    }
  );

export const changePasswordSchema = z.strictObject({
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .refine(
      (password) => Buffer.byteLength(password, "utf8") <= 72,
      "La contraseña es demasiado larga"
    ),
});

export type ChangePasswordInput = z.infer<
  typeof changePasswordSchema
>;

export type UpdateUserInput = z.infer<typeof updateUserSchema>;
export type CreateUserInput = z.infer<typeof createUserSchema>;