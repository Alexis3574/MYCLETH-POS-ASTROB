import { hash } from "bcryptjs";
import { userRepository } from "./user.repository.js";
import { createUserService } from "./user.core.js";
import { canModifyAccount } from "../roles/access-security.js";
export const userService = createUserService(userRepository, hash, canModifyAccount);
