import { prisma } from "../../lib/prisma.js";
import { createUserRoleService } from "./user-role.core.js";
import { isGlobalAccessAdministrator,canModifyAccount } from "../roles/access-security.js";
export const userRoleService=createUserRoleService({transaction:operation=>prisma.$transaction(operation,{isolationLevel:"Serializable"}),isDeveloper:isGlobalAccessAdministrator,canModifyAccount});
