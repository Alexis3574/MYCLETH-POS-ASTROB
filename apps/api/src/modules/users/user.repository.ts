import { protectLastAdministrator } from "./user-account.policy.js";
import { prisma } from "../../lib/prisma.js";

const publicUserSelect = {
  id: true,
  empresa_id: true,
  username: true,
  nombre: true,
  apellido: true,
  email: true,
  telefono: true,
  activo: true,
  bloqueado: true,
  intentos_fallidos: true,
  ultimo_acceso: true,
  creado_en: true,
  actualizado_en: true,
} as const;

interface FindUsersParams {
  empresaId: bigint;
  skip: number;
  take: number;
}

interface CreateUserData {
  empresa_id: bigint;
  username: string;
  password_hash: string;
  nombre: string;
  apellido?: string | null;
  email?: string | null;
  telefono?: string | null;
  activo?: boolean;
}

interface UpdateUserData {
  username?: string;
  nombre?: string;
  apellido?: string | null;
  email?: string | null;
  telefono?: string | null;
  activo?: boolean;
}

export const userRepository = {
  async count(empresaId: bigint): Promise<number> {
    return prisma.usuario.count({ where: { empresa_id: empresaId } });
  },

  async findMany({ skip, take, empresaId }: FindUsersParams) {
    return prisma.usuario.findMany({
      where: { empresa_id: empresaId },
      skip,
      take,
      select: publicUserSelect,
      orderBy: {
        id: "asc",
      },
    });
  },

  async findById(id: bigint, empresaId: bigint) {
    return prisma.usuario.findUnique({
      where: { id, empresa_id: empresaId },
      select: publicUserSelect,
    });
  },

  async findByUsername(
    empresaId: bigint,
    username: string
  ) {
    return prisma.usuario.findFirst({
      where: {
        empresa_id: empresaId,
        username,
      },
      select: {
        id: true,
        empresa_id: true,
        username: true,
      },
    });
  },

  async findByEmail(
    empresaId: bigint,
    email: string
  ) {
    return prisma.usuario.findFirst({
      where: {
        empresa_id: empresaId,
        email,
      },
      select: {
        id: true,
        empresa_id: true,
        email: true,
      },
    });
  },

  async companyExists(empresaId: bigint) {
    return prisma.empresa.findUnique({
      where: {
        id: empresaId,
      },
      select: {
        id: true,
      },
    });
  },

  async create(data: CreateUserData) {
    return prisma.usuario.create({
      data,
      select: publicUserSelect,
    });
  },

  async update(id: bigint, data: UpdateUserData, empresaId: bigint) {
    return prisma.$transaction(async tx => {
      if (data.activo === false) await protectLastAdministrator(tx,empresaId,id);
      return tx.usuario.update({where:{id,empresa_id:empresaId},data,select:publicUserSelect});
    },{isolationLevel:"Serializable"});
  },

  async updatePassword(
    id: bigint,
    passwordHash: string,
    empresaId: bigint
  ) {
    return prisma.usuario.update({
      where: { id, empresa_id: empresaId },
      data: {
        password_hash: passwordHash,
      },
      select: {
        id: true,
      },
    });
  },
};