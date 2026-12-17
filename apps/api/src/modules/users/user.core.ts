
import type {
  ChangePasswordInput,
  CreateUserInput,
  UpdateUserInput,
} from "./user.schema.js";

type UserRepository = typeof import("./user.repository.js").userRepository;
export interface UserActor { empresaId: bigint; userId: bigint }
export class UserScopeError extends Error { constructor(public status: number, message: string) { super(message); } }

function serializeValue(
  value: unknown,
): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }

  if (value instanceof Date) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map(serializeValue);
  }

  if (
    value !== null &&
    typeof value === "object"
  ) {
    return Object.fromEntries(
      Object.entries(value).map(
        ([key, nestedValue]) => [
          key,
          serializeValue(nestedValue),
        ],
      ),
    );
  }

  return value;
}

function serializeUser(
  user: object,
): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(user).map(
      ([key, value]) => [
        key,
        serializeValue(value),
      ],
    ),
  );
}

export function createUserService(userRepository: UserRepository, hash: (password: string, rounds: number) => Promise<string>, canModifyAccount: (actor: UserActor, target: bigint) => boolean) { return {
  async countUsers(actor: UserActor): Promise<number> {
    return userRepository.count(actor.empresaId);
  },

  async listUsers(
    actor: UserActor,
    page: number,
    limit: number,
  ) {
    const safePage = Math.max(1, Math.min(1000000, page));

    const safeLimit =
      Math.min(
        Math.max(limit, 1),
        100,
      );

    const skip =
      (safePage - 1) * safeLimit;

    const [users, total] =
      await Promise.all([
        userRepository.findMany({
          empresaId: actor.empresaId,
          skip,
          take: safeLimit,
        }),

        userRepository.count(actor.empresaId),
      ]);

    return {
      users: users.map((user) =>
        serializeUser(user),
      ),

      pagination: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages:
          Math.ceil(
            total / safeLimit,
          ),
      },
    };
  },

  async getUserById(actor: UserActor, id: bigint) {
    const user =
      await userRepository.findById(
        id, actor.empresaId,
      );

    if (!user) {
      return null;
    }

    return serializeUser(user);
  },

  async createUser(
    actor: UserActor,
    input: CreateUserInput,
  ) {
    const empresaId = actor.empresaId;
    if (input.empresa_id !== empresaId.toString()) throw new UserScopeError(403, "Solo puedes crear usuarios en tu empresa.");

    const company =
      await userRepository.companyExists(
        empresaId,
      );

    if (!company) {
      return {
        status:
          "COMPANY_NOT_FOUND" as const,
      };
    }

    const normalizedUsername =
      input.username.trim();

    const existingUsername =
      await userRepository
        .findByUsername(
          empresaId,
          normalizedUsername,
        );

    if (existingUsername) {
      return {
        status:
          "USERNAME_EXISTS" as const,
      };
    }

    const normalizedEmail =
      input.email
        ? input.email
            .trim()
            .toLowerCase()
        : null;

    if (normalizedEmail) {
      const existingEmail =
        await userRepository.findByEmail(
          empresaId,
          normalizedEmail,
        );

      if (existingEmail) {
        return {
          status:
            "EMAIL_EXISTS" as const,
        };
      }
    }

    const passwordHash =
      await hash(
        input.password,
        12,
      );

    const user =
      await userRepository.create({
        empresa_id: empresaId,
        username:
          normalizedUsername,
        password_hash:
          passwordHash,
        nombre:
          input.nombre.trim(),
        apellido:
          input.apellido?.trim() ||
          null,
        email:
          normalizedEmail,
        telefono:
          input.telefono?.trim() ||
          null,
        activo:
          input.activo ?? true,
      });

    return {
      status: "CREATED" as const,
      user: serializeUser(user),
    };
  },

  async updateUser(
    actor: UserActor,
    id: bigint,
    input: UpdateUserInput,
  ) {
    const currentUser =
      await userRepository.findById(
        id, actor.empresaId,
      );

    if (!currentUser) {
      return {
        status:
          "NOT_FOUND" as const,
      };
    }

    if (!canModifyAccount(actor, id)) throw new UserScopeError(403, "La cuenta de desarrollo solo puede ser administrada por su titular.");
    if (id === actor.userId && input.activo === false) throw new UserScopeError(409, "No puedes desactivar tu propia cuenta.");

    const data: {
      username?: string;
      nombre?: string;
      apellido?: string | null;
      email?: string | null;
      telefono?: string | null;
      activo?: boolean;
    } = {};

    if (
      input.username !== undefined
    ) {
      const normalizedUsername =
        input.username.trim();

      if (
        normalizedUsername !==
        currentUser.username
      ) {
        const existingUsername =
          await userRepository
            .findByUsername(
              currentUser.empresa_id,
              normalizedUsername,
            );

        if (
          existingUsername &&
          existingUsername.id !== id
        ) {
          return {
            status:
              "USERNAME_EXISTS" as const,
          };
        }
      }

      data.username =
        normalizedUsername;
    }

    if (
      input.nombre !== undefined
    ) {
      data.nombre =
        input.nombre.trim();
    }

    if (
      input.apellido !== undefined
    ) {
      data.apellido =
        input.apellido?.trim() ||
        null;
    }

    if (
      input.email !== undefined
    ) {
      const normalizedEmail =
        input.email === null
          ? null
          : input.email
              .trim()
              .toLowerCase();

      if (
        normalizedEmail &&
        normalizedEmail !==
          currentUser.email
            ?.toLowerCase()
      ) {
        const existingEmail =
          await userRepository
            .findByEmail(
              currentUser.empresa_id,
              normalizedEmail,
            );

        if (
          existingEmail &&
          existingEmail.id !== id
        ) {
          return {
            status:
              "EMAIL_EXISTS" as const,
          };
        }
      }

      data.email =
        normalizedEmail;
    }

    if (
      input.telefono !== undefined
    ) {
      data.telefono =
        input.telefono?.trim() ||
        null;
    }

    if (
      input.activo !== undefined
    ) {
      data.activo =
        input.activo;
    }

    const updatedUser =
      await userRepository.update(
        id,
        data, actor.empresaId,
      );

    return {
      status: "UPDATED" as const,
      user:
        serializeUser(updatedUser),
    };
  },

  async changePassword(
    actor: UserActor,
    id: bigint,
    input: ChangePasswordInput,
  ) {
    const user =
      await userRepository.findById(
        id, actor.empresaId,
      );

    if (!user) {
      return {
        status:
          "NOT_FOUND" as const,
      };
    }

    if (!canModifyAccount(actor, id)) throw new UserScopeError(403, "La cuenta de desarrollo solo puede ser administrada por su titular.");
    const passwordHash =
      await hash(
        input.password,
        12,
      );

    await userRepository
      .updatePassword(
        id,
        passwordHash, actor.empresaId,
      );

    return {
      status: "UPDATED" as const,
    };
  },
};
}
