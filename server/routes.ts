import type { Express, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupEmailPasswordAuth, isAuthenticated, isAdmin, isSuperAdmin, isReviewer, isAdminOrReviewer, hashPassword, verifyPassword, validatePassword, generateInvitationLink } from "./passwordAuth";
import { ObjectStorageService } from "./objectStorage";
import { insertOrganisationSchema, insertUserSchema, insertAuditeurSchema, InsertAuditeur, insertOperateurSchema, insertSiteAuditSchema, insertAuditSchema, createAuditWithAuditeursSchema, insertPhotoAuditSchema, updateAuditStatusSchema, createAuditeurWithAccountSchema, insertReviewSchema, updateReviewAuditeurSchema, updateReviewReviewerSchema, insertProgrammeCertificationSchema, insertTypeNonConformiteSchema, insertLaboratoireSchema, insertActiviteSchema, programmesCertification, typesNonConformite, laboratoires, activites } from "@shared/schema";
import distance from "@turf/distance";
import { point } from "@turf/helpers";
import { z } from "zod";
import { db } from "./db";
import { users } from "@shared/schema";
import { eq, and, ne } from "drizzle-orm";
import bcrypt from "bcrypt";

// Helper to get organisation ID for multi-tenant isolation
// All users (including super_admin) are limited to their own organisation
function getOrganisationId(user: any): string {
  const orgId = user.idOrganisation;
  if (!orgId || typeof orgId !== 'string' || orgId.trim() === '') {
    throw new Error("User missing valid organisation ID");
  }
  return orgId;
}

// Helper to validate that request body doesn't try to set a different organisation
// All users (including super_admin) can only work within their own organisation
function validateOrganisationInBody(user: any, bodyOrganisationId?: string): boolean {
  if (bodyOrganisationId && bodyOrganisationId !== user.idOrganisation) {
    return false;
  }
  return true;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  setupEmailPasswordAuth(app);

  // ============================================================
  // AUTH ROUTES
  // ============================================================

  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const { passwordHash, invitationToken, ...user } = req.currentUser;
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Email/Password authentication endpoints
  const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);

      const user = await storage.getUserByEmail(email);
      if (!user || !user.passwordHash) {
        return res.status(401).json({ message: "Email ou mot de passe incorrect" });
      }

      if (user.statut !== "actif") {
        return res.status(403).json({ message: "Compte inactif ou en attente d'activation" });
      }

      const isValidPassword = await verifyPassword(password, user.passwordHash);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Email ou mot de passe incorrect" });
      }

      (req as any).session.userId = user.id;
      (req as any).session.role = user.role;
      (req as any).session.organisationId = user.idOrganisation;

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          idOrganisation: user.idOrganisation,
        },
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Erreur lors de la connexion" });
    }
  });

  app.post("/api/auth/logout", (req, res) => {
    (req as any).session.destroy((err: any) => {
      if (err) {
        console.error("Logout error:", err);
        return res.status(500).json({ message: "Erreur lors de la déconnexion" });
      }
      res.json({ message: "Déconnecté avec succès" });
    });
  });

  app.get("/api/auth/organisation", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const organisation = await storage.getOrganisation(organisationId);
      
      if (!organisation) {
        return res.status(404).json({ message: "Organisation non trouvée" });
      }
      
      res.json(organisation);
    } catch (error) {
      console.error("Error fetching organisation:", error);
      res.status(500).json({ message: "Erreur lors de la récupération de l'organisation" });
    }
  });

  // ============================================================
  // NOTE: La création de comptes super_admin est réservée au développeur
  // Les super_admin doivent être créés manuellement via SQL ou outils de développement
  // ============================================================

  // ============================================================
  // ORGANISATION MANAGEMENT
  // ============================================================
  // Les organisations sont créées uniquement par le développeur
  // Les super_admin opèrent uniquement dans leur propre organisation
  // Il n'y a pas de routes publiques pour gérer les organisations
  // ============================================================

  // ============================================================
  // USER MANAGEMENT ROUTES (Admin only)
  // ============================================================

  app.get("/api/users", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const users = await storage.getAllUsers(organisationId);
      const sanitizedUsers = users.map(({ passwordHash, invitationToken, ...user }) => user);
      res.json(sanitizedUsers);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/users/invite", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertUserSchema.parse(req.body);

      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation ?? undefined)) {
        return res.status(403).json({ error: "Vous ne pouvez pas créer des utilisateurs pour une autre organisation" });
      }

      const organisationId = getOrganisationId(req.currentUser);

      const userDataWithOrg = {
        ...validated,
        idOrganisation: organisationId,
        role: "auditeur" as const,
      };

      const existingUser = await storage.getUserByEmail(userDataWithOrg.email);
      if (existingUser) {
        return res.status(400).json({ error: "Un utilisateur avec cet email existe déjà" });
      }

      const { user, invitationToken } = await storage.createUserWithInvitation(userDataWithOrg);

      const baseUrl = `${req.protocol}://${req.get('host')}`;
      const invitationLink = generateInvitationLink(invitationToken, baseUrl);

      res.json({
        user: {
          id: user.id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          role: user.role,
          statut: user.statut,
        },
        invitationLink,
      });
    } catch (error) {
      console.error("Error inviting user:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/users/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      
      const existingUser = await storage.getUser(req.params.id);
      if (!existingUser) {
        return res.status(404).json({ error: "Utilisateur non trouvé" });
      }

      if (existingUser.idOrganisation !== organisationId) {
        return res.status(403).json({ error: "Accès refusé" });
      }

      const allowedFields = ['firstName', 'lastName', 'profileImageUrl', 'statut'];
      const safeUpdateData = Object.keys(req.body)
        .filter(key => allowedFields.includes(key))
        .reduce((obj: any, key) => {
          obj[key] = req.body[key];
          return obj;
        }, {});

      const user = await storage.updateUser(req.params.id, safeUpdateData);
      const { passwordHash, invitationToken, ...sanitized } = user;
      res.json(sanitized);
    } catch (error) {
      console.error("Error updating user:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/users/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      
      const existingUser = await storage.getUser(req.params.id);
      if (!existingUser) {
        return res.status(404).json({ error: "Utilisateur non trouvé" });
      }

      if (existingUser.idOrganisation !== organisationId) {
        return res.status(403).json({ error: "Accès refusé" });
      }

      await storage.deleteUser(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting user:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // INVITATION ACCEPTANCE ROUTES (Public)
  // ============================================================

  const acceptInvitationSchema = z.object({
    token: z.string(),
    password: z.string().min(8),
  });

  app.post("/api/auth/accept-invitation", async (req, res) => {
    try {
      const { token, password } = acceptInvitationSchema.parse(req.body);

      const validation = validatePassword(password);
      if (!validation.valid) {
        return res.status(400).json({ errors: validation.errors });
      }

      const user = await storage.getUserByInvitationToken(token);
      if (!user) {
        return res.status(404).json({ message: "Invitation invalide ou expirée" });
      }

      if (user.invitationExpires && user.invitationExpires < new Date()) {
        return res.status(410).json({ message: "Cette invitation a expiré" });
      }

      const passwordHash = await hashPassword(password);
      const activatedUser = await storage.activateUserAccount(token, passwordHash);

      (req as any).session.userId = activatedUser.id;
      (req as any).session.role = activatedUser.role;
      (req as any).session.organisationId = activatedUser.idOrganisation;

      res.json({
        user: {
          id: activatedUser.id,
          email: activatedUser.email,
          firstName: activatedUser.firstName,
          lastName: activatedUser.lastName,
          role: activatedUser.role,
          idOrganisation: activatedUser.idOrganisation,
        },
      });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ message: "Erreur lors de l'activation du compte" });
    }
  });

  app.get("/api/auth/validate-invitation/:token", async (req, res) => {
    try {
      const user = await storage.getUserByInvitationToken(req.params.token);
      if (!user) {
        return res.status(404).json({ valid: false, message: "Invitation invalide" });
      }

      if (user.invitationExpires && user.invitationExpires < new Date()) {
        return res.status(410).json({ valid: false, message: "Invitation expirée" });
      }

      res.json({
        valid: true,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      });
    } catch (error) {
      console.error("Error validating invitation:", error);
      res.status(500).json({ valid: false, message: "Erreur serveur" });
    }
  });

  // ============================================================
  // AUDITEURS ROUTES
  // ============================================================

  app.get("/api/auditeurs", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const auditeurs = await storage.getAuditeurs(organisationId);
      res.json(auditeurs);
    } catch (error) {
      console.error("Error fetching auditeurs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auditeurs", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = createAuditeurWithAccountSchema.parse(req.body);
      
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Vous ne pouvez pas créer des auditeurs pour une autre organisation" });
      }

      const organisationId = validated.idOrganisation || req.currentUser.idOrganisation;

      // Vérifier si le code existe déjà dans l'organisation
      const existingAuditeurByCode = await storage.getAuditeurByCode(validated.code, organisationId);
      if (existingAuditeurByCode) {
        return res.status(400).json({ error: "Un auditeur avec ce code existe déjà" });
      }

      const existingUser = await db
        .select()
        .from(users)
        .where(eq(users.email, validated.courriel))
        .limit(1);

      if (existingUser.length > 0) {
        return res.status(400).json({ error: "Un compte avec cet email existe déjà" });
      }

      const parts = validated.nomComplet.trim().split(/\s+/);
      const prenom = parts[0] || "";
      const nom = parts.slice(1).join(" ") || parts[0];

      const passwordHash = await bcrypt.hash(validated.password, 10);

      const [newUser] = await db
        .insert(users)
        .values({
          email: validated.courriel,
          passwordHash,
          firstName: prenom,
          lastName: nom,
          profileImageUrl: validated.imageUrl || null,
          role: "auditeur",
          statut: "actif",
          idOrganisation: organisationId,
        })
        .returning();

      const auditeurDataWithOrg: InsertAuditeur = {
        code: validated.code,
        nom: nom,
        prenom: prenom,
        adresse: validated.adresse,
        telephone: validated.telephone,
        courriel: validated.courriel,
        nomUtilisateur: validated.nomUtilisateur,
        imageUrl: validated.imageUrl || null,
        statut: validated.statut,
        idOrganisation: organisationId,
        userId: newUser.id,
      };

      const auditeur = await storage.createAuditeur(auditeurDataWithOrg);
      res.json({ auditeur, user: { id: newUser.id, email: newUser.email } });
    } catch (error) {
      console.error("Error creating auditeur:", error);
      if (error instanceof z.ZodError) {
        return res.status(400).json({ error: "Données invalides", details: error.errors });
      }
      res.status(400).json({ error: error instanceof Error ? error.message : "Erreur lors de la création" });
    }
  });

  app.patch("/api/auditeurs/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { idOrganisation, nomComplet, password, courriel, ...rest } = req.body;
      const organisationId = getOrganisationId(req.currentUser);
      
      let updateData: any = { ...rest };
      
      if (nomComplet) {
        const parts = nomComplet.trim().split(/\s+/);
        updateData.prenom = parts[0] || "";
        updateData.nom = parts.slice(1).join(" ") || parts[0];
      }

      // Récupérer l'auditeur existant pour obtenir le userId
      const existingAuditeur = await storage.getAuditeur(req.params.id, organisationId);
      if (!existingAuditeur) {
        return res.status(404).json({ error: "Auditeur non trouvé" });
      }

      // Vérifier si le code est modifié et s'il n'existe pas déjà
      if (updateData.code && updateData.code !== existingAuditeur.code) {
        const existingAuditeurByCode = await storage.getAuditeurByCode(updateData.code, organisationId);
        if (existingAuditeurByCode) {
          return res.status(400).json({ error: "Un auditeur avec ce code existe déjà" });
        }
      }

      // Mettre à jour l'email dans l'auditeur
      if (courriel) {
        updateData.courriel = courriel;
      }

      // Mettre à jour les identifiants de l'utilisateur lié si nécessaire
      if (existingAuditeur.userId && (courriel || (password && password.trim() !== ""))) {
        const userUpdateData: any = {};
        
        // Mise à jour de l'email
        if (courriel && courriel !== existingAuditeur.courriel) {
          // Vérifier si l'email n'est pas déjà utilisé par un autre utilisateur
          const existingUser = await db
            .select()
            .from(users)
            .where(and(
              eq(users.email, courriel),
              ne(users.id, existingAuditeur.userId)
            ))
            .limit(1);
          
          if (existingUser.length > 0) {
            return res.status(400).json({ error: "Cet email est déjà utilisé par un autre compte" });
          }
          userUpdateData.email = courriel;
        }
        
        // Mise à jour du mot de passe
        if (password && password.trim() !== "") {
          userUpdateData.passwordHash = await bcrypt.hash(password, 10);
        }
        
        // Appliquer les mises à jour à l'utilisateur
        if (Object.keys(userUpdateData).length > 0) {
          await db
            .update(users)
            .set(userUpdateData)
            .where(eq(users.id, existingAuditeur.userId));
        }
      }
      
      const auditeur = await storage.updateAuditeur(req.params.id, updateData, organisationId);
      res.json(auditeur);
    } catch (error) {
      console.error("Error updating auditeur:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Internal server error" });
    }
  });

  app.delete("/api/auditeurs/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await storage.deleteAuditeur(req.params.id, organisationId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting auditeur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // TYPES AUDIT ROUTES
  // ============================================================

  app.get("/api/types-audit", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const types = await storage.getTypesAudit(organisationId);
      res.json(types);
    } catch (error) {
      console.error("Error fetching types audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/types-audit", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      if (!validateOrganisationInBody(req.currentUser, req.body.idOrganisation)) {
        return res.status(403).json({ error: "Vous ne pouvez pas créer des types d'audit pour une autre organisation" });
      }

      const typeDataWithOrg = {
        ...req.body,
        idOrganisation: req.body.idOrganisation || req.currentUser.idOrganisation,
      };

      const type = await storage.createTypeAudit(typeDataWithOrg);
      res.json(type);
    } catch (error) {
      console.error("Error creating type audit:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  // Initialize default audit types
  app.post("/api/types-audit/seed", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      if (!req.currentUser?.idOrganisation) {
        return res.status(400).json({ message: "User must belong to an organisation" });
      }

      const defaultTypes = [
        {
          idOrganisation: req.currentUser.idOrganisation,
          typeAudit: "Phase initiale",
          description: "Audit de phase initiale pour nouveaux sites ou opérateurs"
        },
        {
          idOrganisation: req.currentUser.idOrganisation,
          typeAudit: "Surveillance",
          description: "Audit de surveillance régulière"
        },
        {
          idOrganisation: req.currentUser.idOrganisation,
          typeAudit: "Investigation",
          description: "Audit d'investigation suite à un incident ou une alerte"
        },
        {
          idOrganisation: req.currentUser.idOrganisation,
          typeAudit: "Additionnel",
          description: "Audit additionnel selon les besoins spécifiques"
        },
        {
          idOrganisation: req.currentUser.idOrganisation,
          typeAudit: "Compliance",
          description: "Audit de conformité réglementaire"
        },
        {
          idOrganisation: req.currentUser.idOrganisation,
          typeAudit: "Qualité",
          description: "Audit qualité des processus et services"
        }
      ];

      const organisationId = getOrganisationId(req.currentUser);
      const existingTypes = await storage.getTypesAudit(organisationId);
      const createdTypes = [];

      for (const type of defaultTypes) {
        const exists = existingTypes.some(
          t => t.typeAudit.toLowerCase() === type.typeAudit.toLowerCase() && t.idOrganisation === req.currentUser.idOrganisation
        );
        if (!exists) {
          const created = await storage.createTypeAudit(type);
          createdTypes.push(created);
        }
      }

      res.json({ 
        message: `Initialized ${createdTypes.length} audit types`,
        created: createdTypes,
        total: existingTypes.length + createdTypes.length
      });
    } catch (error) {
      console.error("Error seeding audit types:", error);
      res.status(500).json({ message: "Failed to seed audit types" });
    }
  });

  // ============================================================
  // REFERENCES ROUTES (Activités, Programmes, Types NC, Laboratoires)
  // ============================================================

  // Activités
  app.get("/api/activites", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const activitesList = await db
        .select()
        .from(activites)
        .where(eq(activites.idOrganisation, organisationId))
        .orderBy(activites.code);
      res.json(activitesList);
    } catch (error) {
      console.error("Error fetching activites:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/activites", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertActiviteSchema.parse(req.body);
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Accès non autorisé" });
      }
      const [created] = await db.insert(activites).values(validated).returning();
      res.status(201).json(created);
    } catch (error) {
      console.error("Error creating activite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/activites/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const organisationId = getOrganisationId(req.currentUser);
      const existing = await db.select().from(activites).where(and(eq(activites.id, id), eq(activites.idOrganisation, organisationId)));
      if (existing.length === 0) {
        return res.status(404).json({ error: "Activité non trouvée" });
      }
      const [updated] = await db.update(activites).set(req.body).where(eq(activites.id, id)).returning();
      res.json(updated);
    } catch (error) {
      console.error("Error updating activite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/activites/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const organisationId = getOrganisationId(req.currentUser);
      const existing = await db.select().from(activites).where(and(eq(activites.id, id), eq(activites.idOrganisation, organisationId)));
      if (existing.length === 0) {
        return res.status(404).json({ error: "Activité non trouvée" });
      }
      await db.delete(activites).where(eq(activites.id, id));
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting activite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Programmes de Certification
  app.get("/api/programmes-certification", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const programmes = await db
        .select()
        .from(programmesCertification)
        .where(eq(programmesCertification.idOrganisation, organisationId))
        .orderBy(programmesCertification.nom);
      res.json(programmes);
    } catch (error) {
      console.error("Error fetching programmes certification:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/programmes-certification", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertProgrammeCertificationSchema.parse(req.body);
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Accès non autorisé" });
      }
      const [programme] = await db.insert(programmesCertification).values(validated).returning();
      res.json(programme);
    } catch (error) {
      console.error("Error creating programme certification:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/programmes-certification/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const [programme] = await db
        .update(programmesCertification)
        .set({ ...req.body, idOrganisation: organisationId })
        .where(and(
          eq(programmesCertification.id, req.params.id),
          eq(programmesCertification.idOrganisation, organisationId)
        ))
        .returning();
      if (!programme) return res.status(404).json({ error: "Programme non trouvé" });
      res.json(programme);
    } catch (error) {
      console.error("Error updating programme certification:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.delete("/api/programmes-certification/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await db
        .delete(programmesCertification)
        .where(and(
          eq(programmesCertification.id, req.params.id),
          eq(programmesCertification.idOrganisation, organisationId)
        ));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting programme certification:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Types de Non-Conformité
  app.get("/api/types-non-conformite", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const types = await db
        .select()
        .from(typesNonConformite)
        .where(eq(typesNonConformite.idOrganisation, organisationId))
        .orderBy(typesNonConformite.nom);
      res.json(types);
    } catch (error) {
      console.error("Error fetching types non-conformite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/types-non-conformite", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertTypeNonConformiteSchema.parse(req.body);
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Accès non autorisé" });
      }
      const [type] = await db.insert(typesNonConformite).values(validated).returning();
      res.json(type);
    } catch (error) {
      console.error("Error creating type non-conformite:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/types-non-conformite/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const [type] = await db
        .update(typesNonConformite)
        .set({ ...req.body, idOrganisation: organisationId })
        .where(and(
          eq(typesNonConformite.id, req.params.id),
          eq(typesNonConformite.idOrganisation, organisationId)
        ))
        .returning();
      if (!type) return res.status(404).json({ error: "Type non trouvé" });
      res.json(type);
    } catch (error) {
      console.error("Error updating type non-conformite:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.delete("/api/types-non-conformite/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await db
        .delete(typesNonConformite)
        .where(and(
          eq(typesNonConformite.id, req.params.id),
          eq(typesNonConformite.idOrganisation, organisationId)
        ));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting type non-conformite:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Laboratoires
  app.get("/api/laboratoires", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const labs = await db
        .select()
        .from(laboratoires)
        .where(eq(laboratoires.idOrganisation, organisationId))
        .orderBy(laboratoires.nom);
      res.json(labs);
    } catch (error) {
      console.error("Error fetching laboratoires:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/laboratoires", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertLaboratoireSchema.parse(req.body);
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Accès non autorisé" });
      }
      const [lab] = await db.insert(laboratoires).values(validated).returning();
      res.json(lab);
    } catch (error) {
      console.error("Error creating laboratoire:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/laboratoires/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const [lab] = await db
        .update(laboratoires)
        .set({ ...req.body, idOrganisation: organisationId })
        .where(and(
          eq(laboratoires.id, req.params.id),
          eq(laboratoires.idOrganisation, organisationId)
        ))
        .returning();
      if (!lab) return res.status(404).json({ error: "Laboratoire non trouvé" });
      res.json(lab);
    } catch (error) {
      console.error("Error updating laboratoire:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.delete("/api/laboratoires/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await db
        .delete(laboratoires)
        .where(and(
          eq(laboratoires.id, req.params.id),
          eq(laboratoires.idOrganisation, organisationId)
        ));
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting laboratoire:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // OPERATEURS ROUTES
  // ============================================================

  app.get("/api/operateurs", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const operateurs = await storage.getOperateurs(organisationId);
      res.json(operateurs);
    } catch (error) {
      console.error("Error fetching operateurs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/operateurs", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertOperateurSchema.parse(req.body);
      
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Vous ne pouvez pas créer des opérateurs pour une autre organisation" });
      }

      const operateurDataWithOrg = {
        ...validated,
        idOrganisation: validated.idOrganisation || req.currentUser.idOrganisation,
      };

      const operateur = await storage.createOperateur(operateurDataWithOrg);
      res.json(operateur);
    } catch (error: any) {
      console.error("Error creating operateur:", error);
      
      // Handle custom code uniqueness error
      if (error.message === "Un opérateur avec ce code existe déjà") {
        return res.status(409).json({ error: error.message });
      }
      
      if (error.code === '23505') {
        return res.status(409).json({ 
          error: "Un opérateur avec ce code existe déjà" 
        });
      }
      
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/operateurs/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { idOrganisation, ...updateData } = req.body;
      
      // Convert date string to Date object if present
      if (updateData.dateSignatureContrat) {
        updateData.dateSignatureContrat = new Date(updateData.dateSignatureContrat);
      }
      
      const organisationId = getOrganisationId(req.currentUser);
      const operateur = await storage.updateOperateur(req.params.id, updateData, organisationId);
      res.json(operateur);
    } catch (error: any) {
      console.error("Error updating operateur:", error);
      
      // Handle custom code uniqueness error
      if (error.message === "Un opérateur avec ce code existe déjà") {
        return res.status(409).json({ error: error.message });
      }
      
      if (error.code === '23505') {
        return res.status(409).json({ 
          error: "Un opérateur avec ce code existe déjà" 
        });
      }
      
      res.status(500).json({ error: error instanceof Error ? error.message : "Internal server error" });
    }
  });

  app.delete("/api/operateurs/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await storage.deleteOperateur(req.params.id, organisationId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting operateur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // SITES ROUTES
  // ============================================================

  app.get("/api/sites", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const sites = await storage.getSites(organisationId);
      res.json(sites);
    } catch (error) {
      console.error("Error fetching sites:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/sites", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = insertSiteAuditSchema.parse(req.body);
      
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Vous ne pouvez pas créer des sites pour une autre organisation" });
      }

      const siteDataWithOrg = {
        ...validated,
        idOrganisation: validated.idOrganisation || req.currentUser.idOrganisation,
      };

      const site = await storage.createSite(siteDataWithOrg);
      res.json(site);
    } catch (error) {
      console.error("Error creating site:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/sites/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { idOrganisation, ...updateData } = req.body;
      const organisationId = getOrganisationId(req.currentUser);
      const site = await storage.updateSite(req.params.id, updateData, organisationId);
      res.json(site);
    } catch (error) {
      console.error("Error updating site:", error);
      res.status(500).json({ error: error instanceof Error ? error.message : "Internal server error" });
    }
  });

  app.delete("/api/sites/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await storage.deleteSite(req.params.id, organisationId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting site:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // AUDITS ROUTES
  // ============================================================

  app.get("/api/audits", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const audits = await storage.getAudits(organisationId);
      res.json(audits);
    } catch (error) {
      console.error("Error fetching audits:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/audits/:id", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const audit = await storage.getAudit(req.params.id, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }
      res.json(audit);
    } catch (error) {
      console.error("Error fetching audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/audits/:id/details", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const audit = await storage.getAudit(req.params.id, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }

      const fetchPromises: Promise<any>[] = [
        storage.getPhotosByAudit(req.params.id),
        storage.getAuditeursByAudit(req.params.id),
      ];

      if (audit.idSiteAudit) {
        fetchPromises.push(storage.getSite(audit.idSiteAudit, organisationId));
      } else {
        fetchPromises.push(Promise.resolve(null));
      }

      if (audit.idTypeAudit) {
        fetchPromises.push(storage.getTypeAudit(audit.idTypeAudit, organisationId));
      } else {
        fetchPromises.push(Promise.resolve(null));
      }

      if (audit.idOperateur) {
        fetchPromises.push(storage.getOperateur(audit.idOperateur, organisationId));
      } else {
        fetchPromises.push(Promise.resolve(null));
      }

      // Récupérer la review associée à l'audit
      fetchPromises.push(storage.getReviewByAudit(req.params.id, organisationId));

      const [photos, auditeurs, site, typeAudit, operateur, review] = await Promise.all(fetchPromises);

      res.json({
        ...audit,
        photos,
        auditeurs,
        site,
        typeAudit,
        operateur,
        review,
      });
    } catch (error) {
      console.error("Error fetching audit details:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/audits", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const validated = createAuditWithAuditeursSchema.parse(req.body);
      
      if (!validateOrganisationInBody(req.currentUser, validated.idOrganisation)) {
        return res.status(403).json({ error: "Vous ne pouvez pas créer des audits pour une autre organisation" });
      }

      const auditDataWithOrg = {
        ...validated,
        idOrganisation: validated.idOrganisation || req.currentUser.idOrganisation,
      };

      const audit = await storage.createAuditWithAuditeurs(auditDataWithOrg);
      res.json(audit);
    } catch (error) {
      console.error("Error creating audit:", error);
      res.status(400).json({ error: error instanceof Error ? error.message : "Invalid data" });
    }
  });

  app.patch("/api/audits/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      // Extract sampling fields to prevent admin from overwriting auditor-submitted data
      const { 
        idOrganisation, 
        idAuditeurs,
        reviewerUserIds,
        // Exclude sampling fields - these are filled by auditors only
        echantillonnage: _e,
        nombreEchantillons: _ne,
        produit: _p,
        laboratoire: _l,
        substanceRecherche: _sr,
        multiresidue: _m,
        dateEchantillonnage: _de,
        typeEchantillon: _te,
        ...updateData 
      } = req.body;
      const organisationId = getOrganisationId(req.currentUser);
      
      // Include reviewerUserIds in updateData if provided
      if (reviewerUserIds !== undefined) {
        updateData.reviewerUserIds = reviewerUserIds;
      }
      
      let audit;
      // If idAuditeurs is provided, use updateAuditWithAuditeurs
      if (idAuditeurs !== undefined) {
        audit = await storage.updateAuditWithAuditeurs(
          req.params.id,
          { ...updateData, idAuditeurs },
          organisationId
        );
      } else {
        audit = await storage.updateAudit(req.params.id, updateData, organisationId);
      }
      
      // Sync reviewer to existing review if reviewerUserIds changed
      if (reviewerUserIds !== undefined && reviewerUserIds.length > 0) {
        const existingReview = await storage.getReviewByAudit(req.params.id, organisationId);
        if (existingReview && !existingReview.reviewerUserId) {
          // Auto-assign the first reviewer to the review
          const reviewerUser = await storage.getUser(reviewerUserIds[0]);
          if (reviewerUser) {
            const reviewerName = `${reviewerUser.firstName || ''} ${reviewerUser.lastName || ''}`.trim() || reviewerUser.email;
            await storage.updateReview(existingReview.id, {
              reviewerUserId: reviewerUserIds[0],
              reviewerName
            }, organisationId);
            console.log(`Reviewer synchronisé: ${reviewerUserIds[0]} pour la review de l'audit ${req.params.id}`);
          }
        }
      }
      
      res.json(audit);
    } catch (error) {
      console.error("Error updating audit:", error);
      const message = error instanceof Error ? error.message : "Internal server error";
      
      // Return appropriate status codes for known errors
      if (message.includes("not found") || message.includes("access denied")) {
        res.status(404).json({ error: "Audit not found or access denied" });
      } else if (message.includes("do not belong to your organisation")) {
        res.status(403).json({ error: message });
      } else {
        res.status(500).json({ error: message });
      }
    }
  });

  // Note: Legacy routes removed - audit status is now managed through main PATCH route
  // Previous status values (planifie/en_cours/realise/valide) replaced with inspection types:
  // "new operator", "variation", "phase de surveillance", "investigation"

  // ============================================================
  // AUDITEUR-SPECIFIC ROUTES
  // ============================================================

  app.get("/api/auditeurs/me", isAuthenticated, async (req: any, res) => {
    try {
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      
      if (!auditeur) {
        return res.status(404).json({ error: "Auditeur profile not found" });
      }

      res.json(auditeur);
    } catch (error) {
      console.error("Error fetching auditeur profile:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auditeurs/me/audits", isAuthenticated, async (req: any, res) => {
    try {
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      
      if (!auditeur) {
        return res.json([]);
      }

      const organisationId = getOrganisationId(req.currentUser);
      const audits = await storage.getAuditsByAuditeur(auditeur.id, organisationId);
      
      // Enrichir les audits avec les informations de l'opérateur, du site, et du statut du rapport
      const auditsWithDetails = await Promise.all(audits.map(async (audit) => {
        const operateur = await storage.getOperateur(audit.idOperateur, organisationId);
        const site = audit.idSiteAudit ? await storage.getSite(audit.idSiteAudit, organisationId) : null;
        
        // Si l'audit a une dateExecution, récupérer la review pour savoir si le rapport est déclaré
        let rapportDeclare: "oui" | "non" | null = null;
        if (audit.dateExecution) {
          const review = await storage.getReviewByAudit(audit.id, organisationId);
          if (review) {
            rapportDeclare = review.rapportDeclare as "oui" | "non" | null;
          }
        }
        
        return {
          ...audit,
          rapportDeclare,
          operateur: operateur ? {
            raisonSociale: operateur.nomOperateur,
            codeOperateur: operateur.code,
          } : null,
          site: site ? {
            nomSite: site.nomSite,
            ville: site.province,
          } : null,
        };
      }));
      
      res.json(auditsWithDetails);
    } catch (error) {
      console.error("Error fetching auditeur audits:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Détails d'un audit pour un auditeur (avec opérateur mais sans infos paiement)
  app.get("/api/auditeurs/me/audits/:id", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      
      if (!auditeur) {
        return res.status(403).json({ error: "Profil auditeur non trouvé" });
      }

      const organisationId = getOrganisationId(req.currentUser);
      
      // Récupérer l'audit avec les détails
      const audit = await storage.getAudit(auditId, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit non trouvé" });
      }

      // Vérifier que l'auditeur est assigné à cet audit
      const assignedAuditeurs = await storage.getAuditeursByAudit(auditId);
      const isAssigned = assignedAuditeurs.some(a => a.id === auditeur.id);
      
      if (!isAssigned) {
        return res.status(403).json({ error: "Vous n'êtes pas assigné à cet audit" });
      }

      // Récupérer l'opérateur et le site
      const operateur = await storage.getOperateur(audit.idOperateur, organisationId);
      const site = audit.idSiteAudit ? await storage.getSite(audit.idSiteAudit, organisationId) : null;
      const typeAudit = audit.idTypeAudit ? await storage.getTypeAudit(audit.idTypeAudit, organisationId) : null;

      // Exclure les informations de paiement de l'opérateur
      let operateurSansPaiement = null;
      if (operateur) {
        const { statutPaiement, montantTotal, montantPaye, ...operateurData } = operateur;
        operateurSansPaiement = operateurData;
      }

      res.json({
        ...audit,
        operateur: operateurSansPaiement,
        site,
        typeAudit,
        auditeurs: assignedAuditeurs,
      });
    } catch (error) {
      console.error("Error fetching audit details for auditeur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/audits/:id/status", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      
      const validated = updateAuditStatusSchema.parse(req.body);
      const { statutAudit, latitude, longitude, observations, dateExecution } = validated;

      const user = req.currentUser;
      const auditeur = await storage.getAuditeurByUserId(user.id);
      
      const organisationId = getOrganisationId(user);
      const audit = await storage.getAudit(auditId, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }

      if (!auditeur && user.role !== "admin" && user.role !== "super_admin") {
        return res.status(403).json({ error: "Only auditeurs or admins can change audit status" });
      }

      // Note: Authorization check for auditor assignment removed temporarily
      // Will be re-implemented once junction table query is available

      const allowedTransitions: Record<string, string[]> = {
        planifie: ["en_cours", "annule", "replanifie"],
        en_cours: ["realise", "incomplet", "annule"],
        realise: ["valide", "incomplet"],
        valide: [],
        annule: ["replanifie"],
        replanifie: ["planifie", "annule"],
        incomplet: ["en_cours", "annule"],
      };

      const currentStatus = audit.statutAudit;
      const isAdmin = user.role === "admin" || user.role === "super_admin";
      
      if (!isAdmin && !allowedTransitions[currentStatus]?.includes(statutAudit)) {
        return res.status(400).json({ 
          error: `Cannot transition from ${currentStatus} to ${statutAudit}` 
        });
      }

      const updateData: any = { statutAudit };
      
      if (latitude && longitude) {
        updateData.latitude = latitude;
        updateData.longitude = longitude;
      }
      
      if (observations !== undefined) {
        updateData.observations = observations;
      }
      
      if (dateExecution !== undefined) {
        updateData.dateExecution = dateExecution;
      }

      const updatedAudit = await storage.updateAudit(auditId, updateData, organisationId);
      res.json(updatedAudit);
    } catch (error) {
      console.error("Error updating audit status:", error);
      if (error instanceof Error && error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid data format" });
      }
      res.status(500).json({ error: error instanceof Error ? error.message : "Internal server error" });
    }
  });

  // Route pour permettre aux auditeurs de mettre à jour leur audit (observations, terminer, imageUrl, échantillonnage)
  app.patch("/api/auditeurs/me/audits/:id", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      const { 
        observations, 
        dateExecution, 
        imageUrl,
        typeObservation,
        noteObservation,
        rapportDeclare,
        idProgrammeCertification,
        // Champs d'échantillonnage
        echantillonnage,
        nombreEchantillons,
        produit,
        laboratoire,
        substanceRecherche,
        multiresidue,
        dateEchantillonnage,
        typeEchantillon,
        // Nouveaux champs texte pour l'auditeur
        simple,
        numberOfSamples,
        product,
        laboratory: laboratoryText
      } = req.body;
      
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      if (!auditeur) {
        return res.status(403).json({ error: "Profil auditeur non trouvé" });
      }

      const organisationId = getOrganisationId(req.currentUser);
      
      // Vérifier que l'audit existe
      const audit = await storage.getAudit(auditId, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit non trouvé" });
      }

      // Vérifier que l'auditeur est assigné à cet audit
      const assignedAuditeurs = await storage.getAuditeursByAudit(auditId);
      const isAssigned = assignedAuditeurs.some(a => a.id === auditeur.id);
      
      if (!isAssigned) {
        return res.status(403).json({ error: "Vous n'êtes pas assigné à cet audit" });
      }

      // Construire les données de mise à jour - only include fields that are explicitly provided
      const updateData: any = {};
      if (observations !== undefined) {
        updateData.observations = observations;
      }
      if (dateExecution !== undefined) {
        updateData.dateExecution = new Date(dateExecution);
      }
      if (imageUrl !== undefined) {
        updateData.imageUrl = imageUrl;
      }
      
      // Champs d'échantillonnage - validate and only include non-empty values
      if (echantillonnage !== undefined && echantillonnage !== "") {
        updateData.echantillonnage = echantillonnage;
      }
      if (nombreEchantillons !== undefined && nombreEchantillons !== null && nombreEchantillons !== "") {
        const parsed = parseInt(nombreEchantillons.toString(), 10);
        if (!isNaN(parsed) && parsed >= 0) {
          updateData.nombreEchantillons = parsed;
        }
      }
      if (produit !== undefined && produit !== "") {
        updateData.produit = produit;
      }
      if (laboratoire !== undefined && laboratoire !== "") {
        // Validate laboratoire enum
        const validLabs = ["AGQ Maroc", "LC2A", "CLIC LAB", "AGQ Maroc - LC2A - CLIC LAB"];
        if (validLabs.includes(laboratoire)) {
          updateData.laboratoire = laboratoire;
        }
      }
      if (substanceRecherche !== undefined && substanceRecherche !== "") {
        updateData.substanceRecherche = substanceRecherche;
      }
      if (multiresidue !== undefined && multiresidue !== "") {
        // Validate multiresidue enum
        if (multiresidue === "oui" || multiresidue === "non") {
          updateData.multiresidue = multiresidue;
        }
      }
      if (dateEchantillonnage !== undefined && dateEchantillonnage !== "" && dateEchantillonnage !== null) {
        const parsedDate = new Date(dateEchantillonnage);
        if (!isNaN(parsedDate.getTime())) {
          updateData.dateEchantillonnage = parsedDate;
        }
      }
      if (typeEchantillon !== undefined && typeEchantillon !== "") {
        // Validate typeEchantillon enum
        if (typeEchantillon === "ppca" || typeEchantillon === "auditeur") {
          updateData.typeEchantillon = typeEchantillon;
        }
      }
      
      // Nouveaux champs texte pour l'auditeur
      if (simple !== undefined) {
        updateData.simple = simple;
      }
      if (numberOfSamples !== undefined) {
        updateData.numberOfSamples = numberOfSamples;
      }
      if (product !== undefined) {
        updateData.product = product;
      }
      if (laboratoryText !== undefined) {
        updateData.laboratory = laboratoryText;
      }

      // Mettre à jour l'audit
      const updatedAudit = await storage.updateAudit(auditId, updateData, organisationId);
      
      // Si l'audit est terminé (dateExecution définie), créer automatiquement une review
      if (dateExecution !== undefined && !audit.dateExecution) {
        // Valider que typeObservation est fourni quand on termine l'audit
        const validTypes = ["AucunNC", "InobservationNCMineure", "IrregulariteInfraction"];
        if (!typeObservation || !validTypes.includes(typeObservation)) {
          return res.status(400).json({ 
            error: "Le type d'observation est requis pour terminer l'audit (AucunNC, InobservationNCMineure, ou IrregulariteInfraction)" 
          });
        }
        
        // Valider que noteObservation est fourni quand typeObservation est sélectionné
        if (!noteObservation || typeof noteObservation !== 'string' || noteObservation.trim() === '') {
          return res.status(400).json({ 
            error: "Une note explicative est requise pour justifier le type d'observation choisi" 
          });
        }
        
        try {
          // Vérifier qu'une review n'existe pas déjà
          const existingReview = await storage.getReviewByAudit(auditId, organisationId);
          if (!existingReview) {
            const dateFinAudit = new Date(dateExecution);
            
            // Calcul du délai auditeur selon le type d'observation
            // AucunNC → 30 jours, InobservationNCMineure → 20 jours, IrregulariteInfraction → 4 jours
            let delaiAuditeurJours = 30; // Défaut si pas d'observation
            if (typeObservation === "AucunNC") {
              delaiAuditeurJours = 30;
            } else if (typeObservation === "InobservationNCMineure") {
              delaiAuditeurJours = 20;
            } else if (typeObservation === "IrregulariteInfraction") {
              delaiAuditeurJours = 4;
            }
            
            const dateLimiteDeclarationRapport = new Date(dateFinAudit);
            dateLimiteDeclarationRapport.setDate(dateLimiteDeclarationRapport.getDate() + delaiAuditeurJours);
            
            // Si l'auditeur a déclaré OUI immédiatement, calculer le statut et les délais reviewer
            const isRapportDeclareOui = rapportDeclare === "oui";
            const now = new Date();
            
            let reviewData: any = {
              idOrganisation: organisationId,
              idAudit: auditId,
              idAuditeur: auditeur.id,
              dateFinAudit,
              typeObservation: typeObservation || null,
              noteObservation: noteObservation?.trim() || null,
              idProgrammeCertification: idProgrammeCertification || null,
              delaiAuditeurJours,
              dateLimiteDeclarationRapport,
              rapportDeclare: isRapportDeclareOui ? "oui" : "non",
              statutDelaiAuditeur: "en_cours",
              statutDelaiReviewer: "en_attente",
            };
            
            // Auto-assign reviewer from audit's pre-selected reviewers if any
            if (audit.reviewerUserIds && audit.reviewerUserIds.length > 0) {
              // Assign the first pre-selected reviewer
              reviewData.reviewerUserId = audit.reviewerUserIds[0];
              console.log(`Reviewer auto-assigné: ${audit.reviewerUserIds[0]} pour l'audit ${auditId}`);
            }
            
            if (isRapportDeclareOui) {
              // Calculer le statut auditeur
              const statutDelaiAuditeur = now > dateLimiteDeclarationRapport ? "hors_delai" : "a_temps";
              
              // Calculer le délai reviewer selon le type d'observation
              // AucunNC → 30j, InobservationNCMineure → 20j, IrregulariteInfraction → 3j
              let delaiReviewerJours = 30; // Par défaut
              if (typeObservation === "AucunNC") {
                delaiReviewerJours = 30;
              } else if (typeObservation === "InobservationNCMineure") {
                delaiReviewerJours = 20;
              } else if (typeObservation === "IrregulariteInfraction") {
                delaiReviewerJours = 3;
              }
              
              const dateLimiteReview = new Date(now);
              dateLimiteReview.setDate(dateLimiteReview.getDate() + delaiReviewerJours);
              
              reviewData.dateDeclarationRapport = now;
              reviewData.statutDelaiAuditeur = statutDelaiAuditeur;
              reviewData.delaiReviewerJours = delaiReviewerJours;
              reviewData.dateLimiteReview = dateLimiteReview;
              reviewData.statutDelaiReviewer = "en_cours";
            }
            
            await storage.createReview(reviewData);
            console.log(`Review créée automatiquement pour l'audit ${auditId} avec délai ${delaiAuditeurJours}j, rapport déclaré: ${isRapportDeclareOui ? 'OUI' : 'NON'}`);
          }
        } catch (reviewError) {
          console.error("Erreur lors de la création de la review:", reviewError);
          // Ne pas bloquer la mise à jour de l'audit si la création de la review échoue
        }
      }
      
      res.json(updatedAudit);
    } catch (error) {
      console.error("Error updating audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Route pour récupérer les programmes de certification (pour auditeur)
  app.get("/api/auditeurs/me/programmes-certification", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      
      const programmes = await db
        .select()
        .from(programmesCertification)
        .where(eq(programmesCertification.idOrganisation, organisationId))
        .orderBy(programmesCertification.nom);
      
      res.json(programmes);
    } catch (error) {
      console.error("Error fetching programmes certification:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Route pour récupérer la review d'un audit spécifique (pour auditeur)
  app.get("/api/auditeurs/me/audits/:id/review", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      if (!auditeur) {
        return res.status(403).json({ error: "Profil auditeur non trouvé" });
      }

      const organisationId = getOrganisationId(req.currentUser);
      
      const review = await storage.getReviewByAudit(auditId, organisationId);
      if (!review) {
        return res.status(404).json({ error: "Review non trouvée" });
      }

      // Vérifier que l'auditeur est assigné à cette review
      if (review.idAuditeur !== auditeur.id) {
        return res.status(403).json({ error: "Accès non autorisé à cette review" });
      }

      res.json(review);
    } catch (error) {
      console.error("Error fetching review:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Route pour modifier la déclaration du rapport et type d'observation (pour auditeur)
  app.patch("/api/auditeurs/me/audits/:id/declare-report", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      const { rapportDeclare: newStatus, typeObservation: newTypeObservation, idProgrammeCertification } = req.body;
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      if (!auditeur) {
        return res.status(403).json({ error: "Profil auditeur non trouvé" });
      }

      const organisationId = getOrganisationId(req.currentUser);
      
      // Vérifier que l'audit existe et que l'auditeur y est assigné
      const audit = await storage.getAudit(auditId, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit non trouvé" });
      }

      // Vérifier que l'auditeur est assigné à cet audit
      const auditAssignment = await storage.getAuditeursByAudit(auditId);
      const isAssigned = auditAssignment?.some((a: any) => a.id === auditeur.id);
      if (!isAssigned) {
        return res.status(403).json({ error: "Accès non autorisé à cet audit" });
      }

      let review = await storage.getReviewByAudit(auditId, organisationId);
      
      // Si pas de review mais audit terminé, créer une review
      if (!review && audit.dateExecution) {
        const now = new Date();
        const dateExecution = new Date(audit.dateExecution);
        
        // Calculer le délai selon le type d'observation fourni ou par défaut
        let delaiAuditeurJours = 30;
        if (newTypeObservation) {
          if (newTypeObservation === "AucunNC") {
            delaiAuditeurJours = 30;
          } else if (newTypeObservation === "InobservationNCMineure") {
            delaiAuditeurJours = 20;
          } else if (newTypeObservation === "IrregulariteInfraction") {
            delaiAuditeurJours = 4;
          }
        }

        const dateLimiteDeclaration = new Date(dateExecution);
        dateLimiteDeclaration.setDate(dateLimiteDeclaration.getDate() + delaiAuditeurJours);

        // Créer la review
        review = await storage.createReview({
          idAudit: auditId,
          idAuditeur: auditeur.id,
          idOrganisation: organisationId,
          dateFinAudit: dateExecution,
          typeObservation: newTypeObservation || "AucunNC",
          rapportDeclare: "non",
          delaiAuditeurJours,
          dateLimiteDeclarationRapport: dateLimiteDeclaration,
          statutDelaiAuditeur: "en_cours",
          statutDelaiReviewer: "en_attente",
        });
      }

      if (!review) {
        return res.status(404).json({ error: "Review non trouvée et audit non terminé" });
      }

      // Vérifier que l'auditeur est assigné à cette review
      if (review.idAuditeur !== auditeur.id) {
        return res.status(403).json({ error: "Accès non autorisé à cette review" });
      }

      const now = new Date();
      
      // Déterminer le type d'observation à utiliser
      const effectiveTypeObservation = newTypeObservation || review.typeObservation;
      
      // Calculer les délais selon le type d'observation
      let delaiAuditeurJours = 30;
      if (effectiveTypeObservation) {
        if (effectiveTypeObservation === "AucunNC") {
          delaiAuditeurJours = 30;
        } else if (effectiveTypeObservation === "InobservationNCMineure") {
          delaiAuditeurJours = 20;
        } else if (effectiveTypeObservation === "IrregulariteInfraction") {
          delaiAuditeurJours = 4;
        }
      }

      // Si on modifie le type d'observation, recalculer la date limite
      const updateData: Record<string, any> = {};
      
      if (newTypeObservation && newTypeObservation !== review.typeObservation) {
        updateData.typeObservation = newTypeObservation;
        updateData.delaiAuditeurJours = delaiAuditeurJours;
        
        // Recalculer la date limite basée sur la date d'exécution de l'audit
        if (audit?.dateExecution) {
          const dateExecution = new Date(audit.dateExecution);
          const nouvelleDateLimite = new Date(dateExecution);
          nouvelleDateLimite.setDate(nouvelleDateLimite.getDate() + delaiAuditeurJours);
          updateData.dateLimiteDeclarationRapport = nouvelleDateLimite;
        }
      }
      
      // Si on déclare "oui" (soumettre le rapport)
      if (newStatus === "oui") {
        const dateLimite = updateData.dateLimiteDeclarationRapport 
          ? new Date(updateData.dateLimiteDeclarationRapport) 
          : (review.dateLimiteDeclarationRapport ? new Date(review.dateLimiteDeclarationRapport) : null);
        const statutDelaiAuditeur = dateLimite && now > dateLimite ? "hors_delai" : "a_temps";

        // Calculer le délai reviewer selon le type d'observation
        // AucunNC → 30j, InobservationNCMineure → 20j, IrregulariteInfraction → 3j
        let delaiReviewerJours = 30;
        const typeObs = newTypeObservation || review.typeObservation;
        if (typeObs) {
          if (typeObs === "AucunNC") {
            delaiReviewerJours = 30;
          } else if (typeObs === "InobservationNCMineure") {
            delaiReviewerJours = 20;
          } else if (typeObs === "IrregulariteInfraction") {
            delaiReviewerJours = 3;
          }
        }

        const dateLimiteReview = new Date(now);
        dateLimiteReview.setDate(dateLimiteReview.getDate() + delaiReviewerJours);

        Object.assign(updateData, {
          rapportDeclare: "oui",
          dateDeclarationRapport: now,
          statutDelaiAuditeur,
          delaiReviewerJours,
          dateLimiteReview,
          statutDelaiReviewer: "en_cours",
          ...(idProgrammeCertification && { idProgrammeCertification }),
        });
      } else if (newStatus === "non") {
        // Si on déclare "non" (retirer la soumission)
        Object.assign(updateData, {
          rapportDeclare: "non",
          dateDeclarationRapport: null,
          statutDelaiAuditeur: "en_cours",
          delaiReviewerJours: null,
          dateLimiteReview: null,
          statutDelaiReviewer: "en_attente",
        });
      }

      // Ne mettre à jour que si on a des changements
      if (Object.keys(updateData).length === 0) {
        return res.json(review);
      }

      const updatedReview = await storage.updateReview(review.id, updateData, organisationId);
      res.json(updatedReview);
    } catch (error) {
      console.error("Error declaring report:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // PHOTOS ROUTES
  // ============================================================

  app.post("/api/audits/:id/photos", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      const { lienPhoto, description, latitude, longitude } = req.body;

      const organisationId = getOrganisationId(req.currentUser);
      const audit = await storage.getAudit(auditId, organisationId);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }

      const objectStorageService = new ObjectStorageService();
      const normalizedPath = objectStorageService.normalizeObjectEntityPath(lienPhoto);

      const photo = await storage.createPhoto({
        idAudit: auditId,
        lienPhoto: normalizedPath,
        description: description || "",
        latitude,
        longitude,
      });

      res.json(photo);
    } catch (error) {
      console.error("Error creating photo:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // GPS TRACKING ROUTES
  // ============================================================

  app.post("/api/auditeur/position", isAuthenticated, async (req: any, res) => {
    try {
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);

      if (!auditeur) {
        return res.status(404).json({ error: "Auditeur not found" });
      }

      const { latitude, longitude } = req.body;
      const mouvement = await storage.createMouvement({
        idAuditeur: auditeur.id,
        latitude,
        longitude,
      });

      await calculateKilometrage(auditeur.id);

      res.json(mouvement);
    } catch (error) {
      console.error("Error saving position:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auditeurs/positions", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const mouvements = await storage.getLatestPositions(organisationId);
      const auditeursMap = new Map();

      for (const mouvement of mouvements) {
        if (!auditeursMap.has(mouvement.idAuditeur)) {
          const auditeur = await storage.getAuditeur(mouvement.idAuditeur, organisationId);
          if (auditeur) {
            auditeursMap.set(mouvement.idAuditeur, {
              auditeur,
              dernierMouvement: mouvement,
            });
          }
        }
      }

      res.json(Array.from(auditeursMap.values()));
    } catch (error) {
      console.error("Error fetching positions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auditeurs/:id/last-position", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { id } = req.params;
      const organisationId = getOrganisationId(req.currentUser);
      const lastPosition = await storage.getLastPositionForAuditeur(id, organisationId);
      
      if (!lastPosition) {
        return res.json(null);
      }
      
      res.json(lastPosition);
    } catch (error) {
      console.error("Error fetching last position:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auditeurs/all-last-positions", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const positionsMap = await storage.getLastPositionsForAllAuditeurs(organisationId);
      
      const positionsObject: Record<string, any> = {};
      positionsMap.forEach((value, key) => {
        positionsObject[key] = value;
      });
      
      res.json(positionsObject);
    } catch (error) {
      console.error("Error fetching all last positions:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // KILOMETRAGE ROUTES
  // ============================================================

  app.get("/api/kilometrages", isAuthenticated, async (req: any, res) => {
    try {
      const auditeurId = req.query.auditeurId as string;
      const period = req.query.period as string;
      const organisationId = getOrganisationId(req.currentUser);
      const kilometrages = await storage.getKilometrages(auditeurId, period, organisationId);
      res.json(kilometrages);
    } catch (error) {
      console.error("Error fetching kilometrages:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // ADMIN STATS ROUTES
  // ============================================================

  app.get("/api/admin/stats", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const allAudits = await storage.getAudits(organisationId);
      const allAuditeurs = await storage.getAuditeurs(organisationId);
      const allOperateurs = await storage.getOperateurs(organisationId);

      const now = new Date();
      const stats = {
        // Audit counts by inspection type
        newOperator: allAudits.filter(a => a.statutAudit === "new operator").length,
        variation: allAudits.filter(a => a.statutAudit === "variation").length,
        phaseDeSurveillance: allAudits.filter(a => a.statutAudit === "phase de surveillance").length,
        investigation: allAudits.filter(a => a.statutAudit === "investigation").length,
        // Audits scheduled in the past but not yet executed (truly late)
        enRetard: allAudits.filter(a => new Date(a.dateAudit) < now && !a.dateExecution).length,
        auditeursActifs: allAuditeurs.filter(a => a.statut === "actif").length,
        operateursTotal: allOperateurs.length,
      };

      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Complete KPI Dashboard endpoint
  app.get("/api/admin/kpi", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const allAudits = await storage.getAudits(organisationId);
      const allReviews = await storage.getReviews(organisationId);
      const allAuditeurs = await storage.getAuditeurs(organisationId);
      
      const now = new Date();
      const currentMonth = now.getMonth();
      const currentYear = now.getFullYear();
      
      // Helper to safely parse date
      const safeParseDate = (dateValue: any): Date | null => {
        if (!dateValue) return null;
        try {
          const date = new Date(dateValue);
          return isNaN(date.getTime()) ? null : date;
        } catch {
          return null;
        }
      };
      
      // Helper to get month key
      const getMonthKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      // ============ AUDITEUR KPIs ============
      
      // Audits terminés (avec dateExecution)
      const auditsTermines = allAudits.filter(a => a.dateExecution);
      
      // Audits par mois (12 derniers mois)
      const auditsParMois: Record<string, number> = {};
      for (let i = 11; i >= 0; i--) {
        const d = new Date(currentYear, currentMonth - i, 1);
        auditsParMois[getMonthKey(d)] = 0;
      }
      auditsTermines.forEach(audit => {
        const execDate = safeParseDate(audit.dateExecution);
        if (execDate) {
          const key = getMonthKey(execDate);
          if (auditsParMois.hasOwnProperty(key)) {
            auditsParMois[key]++;
          }
        }
      });
      
      // Reviews avec rapport déclaré pour calculer taux de respect délais auditeur
      const reviewsAvecRapport = allReviews.filter(r => r.rapportDeclare === "oui");
      const rapportsATemps = reviewsAvecRapport.filter(r => r.statutDelaiAuditeur === "a_temps").length;
      const rapportsHorsDelai = reviewsAvecRapport.filter(r => r.statutDelaiAuditeur === "hors_delai").length;
      const tauxRespectDelaisAuditeur = reviewsAvecRapport.length > 0 
        ? Math.round((rapportsATemps / reviewsAvecRapport.length) * 100)
        : 100;
      
      // Délai moyen de déclaration (jours entre dateFinAudit et dateDeclarationRapport)
      const delaisDeclaration: number[] = [];
      reviewsAvecRapport.forEach(r => {
        const fin = safeParseDate(r.dateFinAudit);
        const declaration = safeParseDate(r.dateDeclarationRapport);
        if (fin && declaration) {
          const delai = Math.floor((declaration.getTime() - fin.getTime()) / (1000 * 60 * 60 * 24));
          if (delai >= 0) delaisDeclaration.push(delai);
        }
      });
      const delaiMoyenDeclaration = delaisDeclaration.length > 0
        ? Math.round(delaisDeclaration.reduce((a, b) => a + b, 0) / delaisDeclaration.length)
        : 0;
      
      // Audits en retard (délai auditeur dépassé, rapport non déclaré)
      const auditsEnRetardAuditeur = allReviews.filter(r => {
        if (r.statutDelaiAuditeur === "hors_delai") return true;
        if (r.statutDelaiAuditeur === "en_cours" && r.rapportDeclare !== "oui") {
          const limite = safeParseDate(r.dateLimiteDeclarationRapport);
          return limite && limite < now;
        }
        return false;
      }).length;
      
      // ============ REVIEWER KPIs ============
      
      // Reviews terminés (avec dateRealisationReview)
      const reviewsTermines = allReviews.filter(r => r.dateRealisationReview);
      
      // Reviews par mois
      const reviewsParMois: Record<string, number> = {};
      for (let i = 11; i >= 0; i--) {
        const d = new Date(currentYear, currentMonth - i, 1);
        reviewsParMois[getMonthKey(d)] = 0;
      }
      reviewsTermines.forEach(review => {
        const realDate = safeParseDate(review.dateRealisationReview);
        if (realDate) {
          const key = getMonthKey(realDate);
          if (reviewsParMois.hasOwnProperty(key)) {
            reviewsParMois[key]++;
          }
        }
      });
      
      // Taux de respect délais reviewer
      const reviewsAvecDelai = allReviews.filter(r => r.statutDelaiReviewer && r.statutDelaiReviewer !== "en_attente");
      const reviewsReviewerATemps = reviewsAvecDelai.filter(r => r.statutDelaiReviewer === "a_temps").length;
      const tauxRespectDelaisReviewer = reviewsAvecDelai.length > 0
        ? Math.round((reviewsReviewerATemps / reviewsAvecDelai.length) * 100)
        : 100;
      
      // Délai moyen de traitement review
      const delaisReview: number[] = [];
      reviewsTermines.forEach(r => {
        const declaration = safeParseDate(r.dateDeclarationRapport);
        const realisation = safeParseDate(r.dateRealisationReview);
        if (declaration && realisation) {
          const delai = Math.floor((realisation.getTime() - declaration.getTime()) / (1000 * 60 * 60 * 24));
          if (delai >= 0) delaisReview.push(delai);
        }
      });
      const delaiMoyenReview = delaisReview.length > 0
        ? Math.round(delaisReview.reduce((a, b) => a + b, 0) / delaisReview.length)
        : 0;
      
      // Reviews en attente et en retard
      const reviewsEnAttente = allReviews.filter(r => 
        r.rapportDeclare === "oui" && 
        !r.dateRealisationReview
      ).length;
      
      const reviewsEnRetard = allReviews.filter(r => {
        if (r.statutDelaiReviewer === "hors_delai") return true;
        if (r.rapportDeclare === "oui" && !r.dateRealisationReview) {
          const limite = safeParseDate(r.dateLimiteReview);
          return limite && limite < now;
        }
        return false;
      }).length;
      
      // ============ GLOBAL KPIs ============
      
      // Taux de conformité global (combiné auditeur + reviewer)
      const totalDelais = reviewsAvecRapport.length + reviewsAvecDelai.length;
      const totalATemps = rapportsATemps + reviewsReviewerATemps;
      const tauxConformiteGlobal = totalDelais > 0 
        ? Math.round((totalATemps / totalDelais) * 100) 
        : 100;
      
      // Count audits without assigned auditeurs
      const auditsNonAssignesArray = allAudits.filter(a => !a.auditeurs || a.auditeurs.length === 0);
      const auditsNonAssignes = auditsNonAssignesArray.length;
      
      // Charge de travail par auditeur
      const chargeParAuditeur = allAuditeurs
        .filter(a => a.statut === "actif")
        .map(auditeur => {
          const auditsAuditeur = allAudits.filter(audit => 
            audit.auditeurs && audit.auditeurs.some((a: any) => a.id === auditeur.id)
          );
          const enCours = auditsAuditeur.filter(a => !a.dateExecution).length;
          const termines = auditsAuditeur.filter(a => a.dateExecution).length;
          return {
            id: auditeur.id,
            nom: `${auditeur.prenom} ${auditeur.nom}`,
            enCours,
            termines,
            total: enCours + termines
          };
        })
        .sort((a, b) => b.total - a.total);
      
      // Add "Non assigné" entry if there are unassigned audits
      if (auditsNonAssignes > 0) {
        const nonAssignesEnCours = auditsNonAssignesArray.filter(a => !a.dateExecution).length;
        const nonAssignesTermines = auditsNonAssignesArray.filter(a => a.dateExecution).length;
        chargeParAuditeur.push({
          id: "non-assigne",
          nom: "Non assigné",
          enCours: nonAssignesEnCours,
          termines: nonAssignesTermines,
          total: auditsNonAssignes
        });
      }
      
      // Tendance mensuelle (évolution des audits)
      const tendanceMensuelle = Object.entries(auditsParMois).map(([mois, count]) => ({
        mois,
        audits: count,
        reviews: reviewsParMois[mois] || 0
      }));
      
      // ============ KPIs INDIVIDUELS PAR AUDITEUR ============
      const kpisParAuditeur = allAuditeurs
        .filter(a => a.statut === "actif")
        .map(auditeur => {
          // Audits assignés à cet auditeur
          const auditsAuditeur = allAudits.filter(audit => 
            audit.auditeurs && audit.auditeurs.some((a: any) => a.id === auditeur.id)
          );
          const auditsTerminesAuditeur = auditsAuditeur.filter(a => a.dateExecution);
          const auditsEnCoursAuditeur = auditsAuditeur.filter(a => !a.dateExecution);
          
          // Reviews liés à cet auditeur
          const reviewsAuditeur = allReviews.filter(r => r.idAuditeur === auditeur.id);
          const reviewsAvecRapportAuditeur = reviewsAuditeur.filter(r => r.rapportDeclare === "oui");
          
          // Taux respect délais
          const rapportsATempsAuditeur = reviewsAvecRapportAuditeur.filter(r => r.statutDelaiAuditeur === "a_temps").length;
          const tauxRespectDelais = reviewsAvecRapportAuditeur.length > 0
            ? Math.round((rapportsATempsAuditeur / reviewsAvecRapportAuditeur.length) * 100)
            : 100;
          
          // Délai moyen déclaration
          const delaisDeclarationAuditeur: number[] = [];
          reviewsAvecRapportAuditeur.forEach(r => {
            const fin = safeParseDate(r.dateFinAudit);
            const declaration = safeParseDate(r.dateDeclarationRapport);
            if (fin && declaration) {
              const delai = Math.floor((declaration.getTime() - fin.getTime()) / (1000 * 60 * 60 * 24));
              if (delai >= 0) delaisDeclarationAuditeur.push(delai);
            }
          });
          const delaiMoyenDeclarationAuditeur = delaisDeclarationAuditeur.length > 0
            ? Math.round(delaisDeclarationAuditeur.reduce((a, b) => a + b, 0) / delaisDeclarationAuditeur.length)
            : 0;
          
          // Audits en retard
          const enRetard = reviewsAuditeur.filter(r => {
            if (r.statutDelaiAuditeur === "hors_delai") return true;
            if (r.statutDelaiAuditeur === "en_cours" && r.rapportDeclare !== "oui") {
              const limite = safeParseDate(r.dateLimiteDeclarationRapport);
              return limite && limite < now;
            }
            return false;
          }).length;
          
          return {
            id: auditeur.id,
            nom: `${auditeur.prenom} ${auditeur.nom}`,
            email: auditeur.courriel,
            auditsTermines: auditsTerminesAuditeur.length,
            auditsEnCours: auditsEnCoursAuditeur.length,
            tauxRespectDelais,
            delaiMoyenDeclaration: delaiMoyenDeclarationAuditeur,
            auditsEnRetard: enRetard
          };
        })
        .sort((a, b) => b.auditsTermines - a.auditsTermines);
      
      // ============ KPIs INDIVIDUELS PAR REVIEWER ============
      // Un reviewer est un super_admin ou admin qui peut traiter les reviews
      const reviewers = await storage.getUsersByOrganisation(organisationId);
      const adminReviewers = reviewers.filter(u => u.role === "super_admin" || u.role === "admin");
      
      const kpisParReviewer = adminReviewers.map(reviewer => {
        // Reviews traités par ce reviewer (filtré par reviewerUserId)
        const reviewsTraitesParReviewer = allReviews.filter(r => 
          r.reviewerUserId === reviewer.id && r.dateRealisationReview
        );
        
        // Taux de respect des délais pour ce reviewer
        const reviewsAvecDelaiReviewer = reviewsTraitesParReviewer.filter(r => 
          r.statutDelaiReviewer && r.statutDelaiReviewer !== "en_attente"
        );
        const reviewsATempsReviewer = reviewsAvecDelaiReviewer.filter(r => r.statutDelaiReviewer === "a_temps").length;
        const tauxRespectDelaisReviewerIndividuel = reviewsAvecDelaiReviewer.length > 0
          ? Math.round((reviewsATempsReviewer / reviewsAvecDelaiReviewer.length) * 100)
          : 100;
        
        // Délai moyen de traitement pour ce reviewer
        const delaisReviewReviewer: number[] = [];
        reviewsTraitesParReviewer.forEach(r => {
          const declaration = safeParseDate(r.dateDeclarationRapport);
          const realisation = safeParseDate(r.dateRealisationReview);
          if (declaration && realisation) {
            const delai = Math.floor((realisation.getTime() - declaration.getTime()) / (1000 * 60 * 60 * 24));
            if (delai >= 0) delaisReviewReviewer.push(delai);
          }
        });
        const delaiMoyenReviewerIndividuel = delaisReviewReviewer.length > 0
          ? Math.round(delaisReviewReviewer.reduce((a, b) => a + b, 0) / delaisReviewReviewer.length)
          : 0;
        
        return {
          id: reviewer.id,
          nom: `${reviewer.firstName || ""} ${reviewer.lastName || ""}`.trim() || reviewer.email,
          email: reviewer.email,
          reviewsTraites: reviewsTraitesParReviewer.length,
          tauxRespectDelais: tauxRespectDelaisReviewerIndividuel,
          delaiMoyenTraitement: delaiMoyenReviewerIndividuel
        };
      });
      
      // Reviews en attente (global - les reviews ne sont pas pré-assignés à un reviewer spécifique)
      const reviewsEnAttenteGlobal = allReviews.filter(r => 
        r.rapportDeclare === "oui" && !r.dateRealisationReview
      ).length;
      
      // Alertes délais (audits/reviews approchant de l'échéance - 5 jours)
      const seuilAlerte = 5 * 24 * 60 * 60 * 1000; // 5 jours en ms
      const alertesDelais = {
        auditeursProchesEcheance: allReviews.filter(r => {
          if (r.rapportDeclare === "oui") return false;
          const limite = safeParseDate(r.dateLimiteDeclarationRapport);
          if (!limite) return false;
          const diff = limite.getTime() - now.getTime();
          return diff > 0 && diff <= seuilAlerte;
        }).length,
        reviewersProchesEcheance: allReviews.filter(r => {
          if (r.dateRealisationReview) return false;
          const limite = safeParseDate(r.dateLimiteReview);
          if (!limite) return false;
          const diff = limite.getTime() - now.getTime();
          return diff > 0 && diff <= seuilAlerte;
        }).length,
        auditsNonAssignes
      };
      
      res.json({
        // Auditeur KPIs
        auditeur: {
          auditsTermines: auditsTermines.length,
          auditsTerminesCeMois: auditsParMois[getMonthKey(now)] || 0,
          tauxRespectDelais: tauxRespectDelaisAuditeur,
          delaiMoyenDeclaration,
          auditsEnRetard: auditsEnRetardAuditeur,
          auditsParMois
        },
        // Reviewer KPIs  
        reviewer: {
          reviewsTraites: reviewsTermines.length,
          reviewsTraitesCeMois: reviewsParMois[getMonthKey(now)] || 0,
          tauxRespectDelais: tauxRespectDelaisReviewer,
          delaiMoyenTraitement: delaiMoyenReview,
          reviewsEnAttente,
          reviewsEnRetard
        },
        // Global KPIs
        global: {
          tauxConformiteGlobal,
          chargeParAuditeur,
          tendanceMensuelle,
          alertesDelais
        },
        // KPIs individuels
        kpisParAuditeur,
        kpisParReviewer,
        reviewsEnAttenteGlobal
      });
    } catch (error) {
      console.error("Error fetching KPI:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // OBJECT STORAGE ROUTES
  // ============================================================

  app.post("/api/objects/upload", isAuthenticated, async (req, res) => {
    try {
      const objectStorageService = new ObjectStorageService();
      const uploadURL = await objectStorageService.getObjectEntityUploadURL();
      res.json({ uploadURL });
    } catch (error) {
      console.error("Error getting upload URL:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Download objects from storage - redirects to signed URL
  app.get("/objects/*", isAuthenticated, async (req, res) => {
    try {
      const objectPath = req.path; // e.g., /objects/uploads/uuid
      const privateObjectDir = process.env.PRIVATE_OBJECT_DIR || "";
      
      // Convert /objects/uploads/uuid to full path for signing
      const relativePath = objectPath.replace("/objects/", "");
      const fullPath = `${privateObjectDir}/${relativePath}`;
      
      // Parse the path to get bucket and object name
      const pathParts = fullPath.startsWith("/") ? fullPath.split("/") : `/${fullPath}`.split("/");
      if (pathParts.length < 3) {
        return res.status(400).json({ error: "Invalid object path" });
      }
      
      const bucketName = pathParts[1];
      const objectName = pathParts.slice(2).join("/");
      
      // Generate a signed GET URL
      const request = {
        bucket_name: bucketName,
        object_name: objectName,
        method: "GET",
        expires_at: new Date(Date.now() + 3600 * 1000).toISOString(), // 1 hour
      };
      
      const response = await fetch(
        "http://127.0.0.1:1106/object-storage/signed-object-url",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request),
        }
      );
      
      if (!response.ok) {
        console.error("Failed to sign URL:", await response.text());
        return res.status(500).json({ error: "Failed to generate download URL" });
      }
      
      const { signed_url: signedURL } = await response.json();
      res.redirect(signedURL);
    } catch (error) {
      console.error("Error serving object:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // REVIEW ROUTES (Admin Only)
  // ============================================================

  // Get all reviews for the organisation
  app.get("/api/reviews", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const allReviews = await storage.getReviews(organisationId);
      res.json(allReviews);
    } catch (error) {
      console.error("Error fetching reviews:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des reviews" });
    }
  });

  // Get review stats for admin dashboard (MUST be before /:id route)
  app.get("/api/reviews/stats", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const allReviews = await storage.getReviews(organisationId);
      
      const stats = {
        total: allReviews.length,
        rapportsEnCours: allReviews.filter(r => r.statutDelaiAuditeur === "en_cours").length,
        rapportsATemps: allReviews.filter(r => r.statutDelaiAuditeur === "a_temps").length,
        rapportsHorsDelai: allReviews.filter(r => r.statutDelaiAuditeur === "hors_delai").length,
        reviewsEnAttente: allReviews.filter(r => r.statutDelaiReviewer === "en_attente").length,
        reviewsEnCours: allReviews.filter(r => r.statutDelaiReviewer === "en_cours").length,
        reviewsATemps: allReviews.filter(r => r.statutDelaiReviewer === "a_temps").length,
        reviewsHorsDelai: allReviews.filter(r => r.statutDelaiReviewer === "hors_delai").length,
        tauxRapportsHorsDelai: allReviews.length > 0 
          ? Math.round((allReviews.filter(r => r.statutDelaiAuditeur === "hors_delai").length / allReviews.length) * 100)
          : 0,
        tauxReviewsHorsDelai: allReviews.filter(r => r.rapportDeclare === "oui").length > 0
          ? Math.round((allReviews.filter(r => r.statutDelaiReviewer === "hors_delai").length / allReviews.filter(r => r.rapportDeclare === "oui").length) * 100)
          : 0,
      };
      
      res.json(stats);
    } catch (error) {
      console.error("Error fetching review stats:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des statistiques" });
    }
  });

  // Get single review by ID
  app.get("/api/reviews/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const review = await storage.getReview(req.params.id, organisationId);
      if (!review) {
        return res.status(404).json({ message: "Review non trouvée" });
      }
      res.json(review);
    } catch (error) {
      console.error("Error fetching review:", error);
      res.status(500).json({ message: "Erreur lors de la récupération de la review" });
    }
  });

  // Get detailed review with all audit, sampling, and photos information
  app.get("/api/reviews/:id/details", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const review = await storage.getReview(req.params.id, organisationId);
      if (!review) {
        return res.status(404).json({ message: "Review non trouvée" });
      }

      // Get full audit details
      const audit = review.idAudit ? await storage.getAudit(review.idAudit, organisationId) : null;
      
      // Get auditeur details
      const auditeur = review.idAuditeur ? await storage.getAuditeur(review.idAuditeur, organisationId) : null;
      
      // Get operateur details
      const operateur = audit?.idOperateur ? await storage.getOperateur(audit.idOperateur, organisationId) : null;
      
      // Get type audit details
      const typeAudit = audit?.idTypeAudit ? await storage.getTypeAudit(audit.idTypeAudit, organisationId) : null;
      
      // Get site audit details
      const siteAudit = audit?.idSiteAudit ? await storage.getSite(audit.idSiteAudit, organisationId) : null;

      // Get photos for the audit - URLs are already stored in /objects/... format
      const photos = audit?.id ? await storage.getPhotosByAudit(audit.id) : [];
      
      // Get programme de certification directly
      let programmeCertification = null;
      if (review.idProgrammeCertification) {
        const [prog] = await db.select().from(programmesCertification).where(eq(programmesCertification.id, review.idProgrammeCertification));
        programmeCertification = prog || null;
      }

      // Get reviewer details if assigned
      let reviewer = null;
      if (review.reviewerUserId) {
        reviewer = await storage.getUser(review.reviewerUserId);
      }

      // Build comprehensive response
      const detailedReview = {
        ...review,
        audit: audit ? {
          ...audit,
          typeAudit,
          siteAudit,
          photos,
        } : null,
        auditeur,
        operateur,
        programmeCertification,
        reviewer: reviewer ? {
          id: reviewer.id,
          email: reviewer.email,
          firstName: reviewer.firstName,
          lastName: reviewer.lastName,
        } : null,
      };

      res.json(detailedReview);
    } catch (error) {
      console.error("Error fetching review details:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des détails de la review" });
    }
  });

  // Create review (triggered when audit is completed)
  app.post("/api/reviews", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const data = insertReviewSchema.parse({
        ...req.body,
        idOrganisation: organisationId,
      });
      
      // Check if review already exists for this audit
      const existingReview = await storage.getReviewByAudit(data.idAudit, organisationId);
      if (existingReview) {
        return res.status(400).json({ message: "Une review existe déjà pour cet audit" });
      }
      
      const review = await storage.createReview(data);
      res.status(201).json(review);
    } catch (error) {
      console.error("Error creating review:", error);
      res.status(500).json({ message: "Erreur lors de la création de la review" });
    }
  });

  // Auditeur declares report inserted
  app.patch("/api/reviews/:id/declare-report", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const data = updateReviewAuditeurSchema.parse(req.body);
      
      const existingReview = await storage.getReview(req.params.id, organisationId);
      if (!existingReview) {
        return res.status(404).json({ message: "Review non trouvée" });
      }
      
      const now = new Date();
      let delaiReviewerJours = 30; // Default
      
      // Calculate reviewer deadline based on observation type
      // AucunNC → 30j, InobservationNCMineure → 20j, IrregulariteInfraction → 3j
      if (data.typeObservation) {
        switch (data.typeObservation) {
          case "AucunNC":
            delaiReviewerJours = 30;
            break;
          case "InobservationNCMineure":
            delaiReviewerJours = 20;
            break;
          case "IrregulariteInfraction":
            delaiReviewerJours = 3;
            break;
          default:
            delaiReviewerJours = 30;
        }
      }
      
      // Calculate auditor status
      const isAuditeurLate = now > new Date(existingReview.dateLimiteDeclarationRapport);
      
      const updateData: any = {
        rapportDeclare: data.rapportDeclare,
        typeObservation: data.typeObservation,
        dateDeclarationRapport: now,
        statutDelaiAuditeur: data.rapportDeclare === "oui" 
          ? (isAuditeurLate ? "hors_delai" : "a_temps")
          : "en_cours",
      };
      
      // If report is declared, start reviewer timer
      if (data.rapportDeclare === "oui") {
        const dateLimiteReview = new Date(now);
        dateLimiteReview.setDate(dateLimiteReview.getDate() + delaiReviewerJours);
        
        updateData.delaiReviewerJours = delaiReviewerJours;
        updateData.dateDebutTimerReviewer = now;
        updateData.dateLimiteReview = dateLimiteReview;
        updateData.statutDelaiReviewer = "en_cours";
      }
      
      const review = await storage.updateReview(req.params.id, updateData, organisationId);
      res.json(review);
    } catch (error) {
      console.error("Error updating review:", error);
      res.status(500).json({ message: "Erreur lors de la mise à jour de la review" });
    }
  });

  // Reviewer submits review
  app.patch("/api/reviews/:id/submit-review", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const data = updateReviewReviewerSchema.parse(req.body);
      
      const existingReview = await storage.getReview(req.params.id, organisationId);
      if (!existingReview) {
        return res.status(404).json({ message: "Review non trouvée" });
      }
      
      if (existingReview.rapportDeclare !== "oui") {
        return res.status(400).json({ message: "Le rapport n'a pas encore été déclaré" });
      }
      
      const now = new Date();
      const isReviewerLate = existingReview.dateLimiteReview 
        ? now > new Date(existingReview.dateLimiteReview)
        : false;
      
      // Capture the reviewer identity
      const reviewerUserId = req.currentUser.id;
      const reviewerName = `${req.currentUser.prenom || ''} ${req.currentUser.nom || ''}`.trim() 
        || req.currentUser.email 
        || 'Admin';
      
      // Also try to find auditeur profile for backward compatibility
      let idReviewer: string | undefined;
      const reviewerAuditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      if (reviewerAuditeur) {
        idReviewer = reviewerAuditeur.id;
      }
      
      const updateData: any = {
        commentaireReviewer: data.commentaireReviewer,
        dateRealisationReview: now,
        statutDelaiReviewer: isReviewerLate ? "hors_delai" as const : "a_temps" as const,
        reviewerUserId,
        reviewerName,
        ...(data.rapportReviewerPath && { rapportReviewerPath: data.rapportReviewerPath }),
        ...(data.rapportReviewerName && { rapportReviewerName: data.rapportReviewerName }),
        ...(data.decisionFinalePath && { decisionFinalePath: data.decisionFinalePath }),
        ...(data.decisionFinaleName && { decisionFinaleName: data.decisionFinaleName }),
      };
      
      // Also set idReviewer if we found an auditeur profile
      if (idReviewer) {
        updateData.idReviewer = idReviewer;
      }
      
      const review = await storage.updateReview(req.params.id, updateData, organisationId);
      res.json(review);
    } catch (error) {
      console.error("Error submitting review:", error);
      res.status(500).json({ message: "Erreur lors de la soumission de la review" });
    }
  });

  // Assign reviewer to a review
  app.patch("/api/reviews/:id/assign-reviewer", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const { reviewerUserId } = req.body;
      
      if (!reviewerUserId) {
        return res.status(400).json({ message: "reviewerUserId est requis" });
      }

      // Verify the reviewer exists and is in the same organisation
      const reviewerUser = await storage.getUser(reviewerUserId);
      if (!reviewerUser || reviewerUser.idOrganisation !== organisationId) {
        return res.status(404).json({ message: "Reviewer non trouvé" });
      }

      if (reviewerUser.role !== "reviewer") {
        return res.status(400).json({ message: "L'utilisateur n'est pas un reviewer" });
      }

      const reviewerName = `${reviewerUser.firstName || ''} ${reviewerUser.lastName || ''}`.trim() || reviewerUser.email;
      
      const review = await storage.updateReview(req.params.id, { reviewerUserId, reviewerName }, organisationId);
      res.json(review);
    } catch (error) {
      console.error("Error assigning reviewer:", error);
      res.status(500).json({ message: "Erreur lors de l'assignation du reviewer" });
    }
  });

  // Assign reviewer to an audit (for pending audits without reviews yet)
  app.patch("/api/audits/:id/assign-reviewer", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const { reviewerUserId } = req.body;
      
      if (!reviewerUserId) {
        return res.status(400).json({ message: "reviewerUserId est requis" });
      }

      // Verify the reviewer exists and is in the same organisation
      const reviewerUser = await storage.getUser(reviewerUserId);
      if (!reviewerUser || reviewerUser.idOrganisation !== organisationId) {
        return res.status(404).json({ message: "Reviewer non trouvé" });
      }

      if (reviewerUser.role !== "reviewer") {
        return res.status(400).json({ message: "L'utilisateur n'est pas un reviewer" });
      }

      // Update the audit's reviewerUserIds
      const audit = await storage.updateAudit(req.params.id, { 
        reviewerUserIds: [reviewerUserId] 
      }, organisationId);
      
      res.json(audit);
    } catch (error) {
      console.error("Error assigning reviewer to audit:", error);
      res.status(500).json({ message: "Erreur lors de l'assignation du reviewer à l'audit" });
    }
  });

  // Delete review
  app.delete("/api/reviews/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      await storage.deleteReview(req.params.id, organisationId);
      res.json({ message: "Review supprimée avec succès" });
    } catch (error) {
      console.error("Error deleting review:", error);
      res.status(500).json({ message: "Erreur lors de la suppression de la review" });
    }
  });

  // Get reviews for auditor (their own reviews)
  app.get("/api/auditeur/reviews", isAuthenticated, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const auditeur = await storage.getAuditeurByUserId(req.currentUser.id);
      
      if (!auditeur) {
        return res.status(404).json({ message: "Auditeur non trouvé" });
      }
      
      const myReviews = await storage.getReviewsByAuditeur(auditeur.id, organisationId);
      res.json(myReviews);
    } catch (error) {
      console.error("Error fetching auditeur reviews:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des reviews" });
    }
  });

  // ============================================================
  // REVIEWER ROUTES
  // ============================================================

  // Get all reviewers (Admin only)
  app.get("/api/reviewers", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const allUsers = await storage.getAllUsers(organisationId);
      const reviewers = allUsers.filter(u => u.role === "reviewer");
      const sanitizedReviewers = reviewers.map(({ passwordHash, invitationToken, ...user }) => user);
      res.json(sanitizedReviewers);
    } catch (error) {
      console.error("Error fetching reviewers:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create a new reviewer account (Admin only)
  app.post("/api/reviewers", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const { email, password, firstName, lastName } = req.body;

      if (!email || !password) {
        return res.status(400).json({ error: "Email et mot de passe requis" });
      }

      const passwordValidation = validatePassword(password);
      if (!passwordValidation.valid) {
        return res.status(400).json({ 
          error: "Mot de passe invalide", 
          details: passwordValidation.errors 
        });
      }

      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        return res.status(400).json({ error: "Un utilisateur avec cet email existe déjà" });
      }

      const organisationId = getOrganisationId(req.currentUser);
      const passwordHash = await hashPassword(password);

      const newUser = await storage.upsertUser({
        email,
        passwordHash,
        firstName: firstName || null,
        lastName: lastName || null,
        role: "reviewer",
        statut: "actif",
        idOrganisation: organisationId,
      });

      const { passwordHash: _, invitationToken, ...sanitizedUser } = newUser;
      res.status(201).json(sanitizedUser);
    } catch (error) {
      console.error("Error creating reviewer:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Update a reviewer (Admin only)
  app.patch("/api/reviewers/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const existingUser = await storage.getUser(req.params.id);
      
      if (!existingUser) {
        return res.status(404).json({ error: "Reviewer non trouvé" });
      }

      if (existingUser.idOrganisation !== organisationId || existingUser.role !== "reviewer") {
        return res.status(403).json({ error: "Accès refusé" });
      }

      const allowedFields = ['firstName', 'lastName', 'statut'];
      const safeUpdateData: Record<string, any> = {};
      for (const key of allowedFields) {
        if (req.body[key] !== undefined) {
          safeUpdateData[key] = req.body[key];
        }
      }

      // Handle password update
      if (req.body.password) {
        const passwordValidation = validatePassword(req.body.password);
        if (!passwordValidation.valid) {
          return res.status(400).json({ 
            error: "Mot de passe invalide", 
            details: passwordValidation.errors 
          });
        }
        safeUpdateData.passwordHash = await hashPassword(req.body.password);
      }

      const updatedUser = await storage.updateUser(req.params.id, safeUpdateData);
      const { passwordHash, invitationToken, ...sanitized } = updatedUser;
      res.json(sanitized);
    } catch (error) {
      console.error("Error updating reviewer:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Delete a reviewer (Admin only)
  app.delete("/api/reviewers/:id", isAuthenticated, isAdmin, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const existingUser = await storage.getUser(req.params.id);
      
      if (!existingUser) {
        return res.status(404).json({ error: "Reviewer non trouvé" });
      }

      if (existingUser.idOrganisation !== organisationId || existingUser.role !== "reviewer") {
        return res.status(403).json({ error: "Accès refusé" });
      }

      await storage.deleteUser(req.params.id);
      res.status(204).send();
    } catch (error) {
      console.error("Error deleting reviewer:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Get audits assigned to the current reviewer (Reviewer only)
  app.get("/api/reviewer/me/audits", isAuthenticated, isReviewer, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const audits = await storage.getAuditsByReviewerUserId(req.currentUser.id, organisationId);
      res.json(audits);
    } catch (error) {
      console.error("Error fetching reviewer's audits:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des audits" });
    }
  });

  // Get reviews assigned to the current reviewer (Reviewer only)
  app.get("/api/reviewer/me/reviews", isAuthenticated, isReviewer, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const reviews = await storage.getReviewsByReviewerUserId(req.currentUser.id, organisationId);
      res.json(reviews);
    } catch (error) {
      console.error("Error fetching reviewer's reviews:", error);
      res.status(500).json({ message: "Erreur lors de la récupération des reviews" });
    }
  });

  // Reviewer submits their review comment
  app.patch("/api/reviewer/me/reviews/:id/submit", isAuthenticated, isReviewer, async (req: any, res) => {
    try {
      const organisationId = getOrganisationId(req.currentUser);
      const data = updateReviewReviewerSchema.parse(req.body);
      
      const existingReview = await storage.getReview(req.params.id, organisationId);
      if (!existingReview) {
        return res.status(404).json({ message: "Review non trouvée" });
      }

      // Verify this review is assigned to this reviewer
      if (existingReview.reviewerUserId !== req.currentUser.id) {
        return res.status(403).json({ message: "Cette review ne vous est pas assignée" });
      }
      
      const now = new Date();
      const isReviewerLate = existingReview.dateLimiteReview 
        ? now > new Date(existingReview.dateLimiteReview) 
        : false;
      
      const reviewerName = `${req.currentUser.firstName || ''} ${req.currentUser.lastName || ''}`.trim() || req.currentUser.email;
      
      const updateData: any = {
        commentaireReviewer: data.commentaireReviewer,
        dateRealisationReview: now,
        statutDelaiReviewer: isReviewerLate ? "hors_delai" as const : "a_temps" as const,
        reviewerName,
      };
      
      const review = await storage.updateReview(req.params.id, updateData, organisationId);
      res.json(review);
    } catch (error) {
      console.error("Error submitting reviewer's review:", error);
      res.status(500).json({ message: "Erreur lors de la soumission de la review" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

async function calculateKilometrage(auditeurId: string) {
  try {
    const now = new Date();
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - now.getDay());
    startOfWeek.setHours(0, 0, 0, 0);

    const mouvements = await storage.getMouvementsByAuditeur(
      auditeurId,
      startOfWeek,
      now
    );

    if (mouvements.length < 2) return;

    let totalDistance = 0;
    for (let i = 1; i < mouvements.length; i++) {
      const from = point([
        parseFloat(mouvements[i - 1].longitude),
        parseFloat(mouvements[i - 1].latitude),
      ]);
      const to = point([
        parseFloat(mouvements[i].longitude),
        parseFloat(mouvements[i].latitude),
      ]);
      totalDistance += distance(from, to);
    }

    const weekNumber = getWeekNumber(now);

    await storage.createOrUpdateKilometrage({
      idAuditeur: auditeurId,
      semaine: weekNumber,
      mois: now.getMonth() + 1,
      annee: now.getFullYear(),
      distanceTotale: totalDistance.toString(),
    });
  } catch (error) {
    console.error("Error calculating kilometrage:", error);
  }
}

function getWeekNumber(date: Date): number {
  const firstDayOfYear = new Date(date.getFullYear(), 0, 1);
  const pastDaysOfYear = (date.getTime() - firstDayOfYear.getTime()) / 86400000;
  return Math.ceil((pastDaysOfYear + firstDayOfYear.getDay() + 1) / 7);
}
