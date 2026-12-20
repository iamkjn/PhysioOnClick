"use client";

import { onAuthStateChanged, type User } from "firebase/auth";
import { useEffect, useState } from "react";

import { auth } from "@/lib/firebase";
import { accountUserOrNull } from "@/lib/guest-booking";

/** The signed-in account; `null` when signed out or a guest, `undefined` while loading. */
export function useAccountUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => {
    if (!auth) {
      setUser(null);
      return;
    }
    return onAuthStateChanged(auth, (next) => setUser(accountUserOrNull(next)));
  }, []);
  return user;
}
