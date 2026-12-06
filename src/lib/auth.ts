import type { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { db } from "./db";
import { isLocked } from "./lockout";
import { writeAudit } from "./audit";
import { MAX_FAILED_ATTEMPTS, SESSION_IDLE_MINUTES } from "./constants";

export const authOptions: NextAuthOptions = {
  session: { strategy: "jwt", maxAge: SESSION_IDLE_MINUTES * 60 },
  pages: { signIn: "/login" },
  secret: process.env.NEXTAUTH_SECRET,
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: { username: {}, password: {}, role: {} },
      // Thrown messages (INVALID / LOCKED / INACTIVE) reach the login page as signIn().error
      async authorize(credentials) {
        const username = credentials?.username?.trim();
        const password = credentials?.password;
        if (!username || !password) throw new Error("INVALID");

        const user = await db.user.findUnique({ where: { username } });
        if (!user) throw new Error("INVALID");
        if (isLocked(user.lockedAt)) throw new Error("LOCKED");
        // An expired lock starts the count over
        if (user.lockedAt) {
          await db.user.update({ where: { id: user.id }, data: { lockedAt: null, failedAttempts: 0 } });
        }

        const ok = await bcrypt.compare(password, user.passwordHash);
        if (!ok) {
          // Counted in the database so parallel guesses cannot all read the same number
          const { failedAttempts } = await db.user.update({
            where: { id: user.id },
            data: { failedAttempts: { increment: 1 } },
            select: { failedAttempts: true },
          });
          if (failedAttempts >= MAX_FAILED_ATTEMPTS && user.isActive) {
            await db.user.update({ where: { id: user.id }, data: { lockedAt: new Date() } });
            await writeAudit(user.id, "ACCOUNT_LOCKED", "User", user.id, "Too many failed login attempts");
            throw new Error("LOCKED");
          }
          throw new Error("INVALID");
        }
        // Checked after the password so the message does not show which usernames exist
        if (!user.isActive) throw new Error("INACTIVE");
        // The role picked on the login page must match the account. This checks intent, not
        // security: it adds no protection to the password. The message stays generic, and a
        // mismatch is not a failed attempt, so picking the wrong role cannot lock an account.
        if (credentials?.role !== user.role) throw new Error("INVALID");

        await db.user.update({ where: { id: user.id }, data: { failedAttempts: 0 } });
        await writeAudit(user.id, "LOGIN", "User", user.id);
        return { id: user.id, name: user.fullName, username: user.username, role: user.role };
      },
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.username = user.username;
      }
      return token;
    },
    session({ session, token }) {
      session.user = {
        ...session.user,
        id: token.id as string,
        role: token.role as string,
        username: token.username as string,
      };
      return session;
    },
  },
};
