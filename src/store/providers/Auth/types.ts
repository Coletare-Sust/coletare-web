"use client";

import { Dispatch, SetStateAction } from "react";
import { UserEntity } from "@/common/entities/user";

export interface AuthContextType {
  logoutUser: () => void;
  setUserUid: Dispatch<SetStateAction<string>>;
  userUid: string;
  loading: Record<string, boolean>;
  loginWithInternalService: (
    email: string,
    password: string
  ) => Promise<{ error: null | string }>;
  waitForUserSync: () => Promise<void>;
  /** Relê o perfil no backend; `null` se não foi possível. */
  refreshProfile: () => Promise<UserEntity | null>;
  /** Lança em erro HTTP. */
  deleteUserAuth: (userUid: string) => Promise<void>;
  redefinePassword: (email: string) => Promise<void>;
}
