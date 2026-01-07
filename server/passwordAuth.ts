import bcrypt from "bcrypt";
import session from "express-session";
import connectPg from "connect-pg-simple";
import type { Express, RequestHandler } from "express";
import { storage } from "./storage";

const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return await bcrypt.hash(password, SALT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return await bcrypt.compare(password, hash);
}

export function generateInvitationLink(token: string, baseUrl: string): string {
  return `${baseUrl}/accept-invitation?token=${token}`;
}

export function validatePassword(password: string): {
  valid: boolean;
  errors: string[];
} {
  const errors: string[] = [];

  if (password.length < 8) {
    errors.push("Le mot de passe doit contenir au moins 8 caractères");
  }

  if (!/[A-Z]/.test(password)) {
    errors.push("Le mot de passe doit contenir au moins une lettre majuscule");
  }

  if (!/[a-z]/.test(password)) {
    errors.push("Le mot de passe doit contenir au moins une lettre minuscule");
  }

  if (!/[0-9]/.test(password)) {
    errors.push("Le mot de passe doit contenir au moins un chiffre");
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function setupEmailPasswordAuth(app: Express) {
  app.set("trust proxy", 1);
  
  const sessionTtl = 7 * 24 * 60 * 60 * 1000;
  const pgStore = connectPg(session);
  const sessionStore = new pgStore({
    conString: process.env.DATABASE_URL,
    createTableIfMissing: false,
    ttl: sessionTtl,
    tableName: "sessions",
  });

  const isProduction = process.env.NODE_ENV === "production";

  app.use(session({
    secret: process.env.SESSION_SECRET!,
    store: sessionStore,
    resave: false,
    saveUninitialized: false,
    cookie: {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? "strict" : "lax",
      maxAge: sessionTtl,
    },
  }));
}

export const isAuthenticated: RequestHandler = async (req: any, res, next) => {
  if (!req.session?.userId) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  try {
    const user = await storage.getUser(req.session.userId);
    if (!user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (user.statut !== "actif") {
      return res.status(403).json({ message: "Compte inactif" });
    }

    req.currentUser = user;
    next();
  } catch (error) {
    console.error("Auth error:", error);
    res.status(401).json({ message: "Unauthorized" });
  }
};

export const isAdmin: RequestHandler = (req: any, res, next) => {
  if (req.currentUser?.role !== "admin" && req.currentUser?.role !== "super_admin") {
    return res.status(403).json({ message: "Forbidden: Admin access required" });
  }
  next();
};

export const isSuperAdmin: RequestHandler = (req: any, res, next) => {
  if (req.currentUser?.role !== "super_admin") {
    return res.status(403).json({ message: "Forbidden: Super Admin access required" });
  }
  next();
};

export const isReviewer: RequestHandler = (req: any, res, next) => {
  if (req.currentUser?.role !== "reviewer") {
    return res.status(403).json({ message: "Forbidden: Reviewer access required" });
  }
  next();
};

export const isAdminOrReviewer: RequestHandler = (req: any, res, next) => {
  const role = req.currentUser?.role;
  if (role !== "admin" && role !== "super_admin" && role !== "reviewer") {
    return res.status(403).json({ message: "Forbidden: Admin or Reviewer access required" });
  }
  next();
};
