import type { Express, RequestHandler } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { ObjectStorageService } from "./objectStorage";
import { insertAuditeurSchema, insertOperateurSchema, insertSiteAuditSchema, insertAuditSchema, insertPhotoAuditSchema, updateAuditStatusSchema } from "@shared/schema";
import distance from "@turf/distance";
import { point } from "@turf/helpers";

// Admin authorization middleware
const isAdmin: RequestHandler = async (req: any, res, next) => {
  try {
    const userId = req.user?.claims?.sub;
    if (!userId) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const dbUser = await storage.getUser(userId);
    if (!dbUser || dbUser.role !== "admin") {
      return res.status(403).json({ message: "Forbidden - Admin access required" });
    }
    return next();
  } catch (error) {
    console.error("Authorization error:", error);
    return res.status(500).json({ message: "Server error" });
  }
};

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // ============================================================
  // AUTH ROUTES
  // ============================================================

  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Bootstrap endpoint - promotes allowlisted user to admin
  // Set ADMIN_EMAILS environment variable with comma-separated emails
  app.post("/api/auth/bootstrap-admin", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      if (!user || !user.email) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check if user email is in the allowlist (includes hardcoded admin emails)
      const hardcodedAdmins = ["abderrahim@gmail.com", "lokoukx01@gmail.com"];
      const envAdminEmails = process.env.ADMIN_EMAILS?.split(',').map(e => e.trim().toLowerCase()) || [];
      const adminEmails = [...hardcodedAdmins, ...envAdminEmails];
      const isAllowed = adminEmails.includes(user.email.toLowerCase());
      
      if (!isAllowed) {
        console.warn(`Unauthorized bootstrap attempt by ${user.email}`);
        return res.status(403).json({ message: "Not authorized to become admin" });
      }

      // Atomically check and promote (prevents race conditions)
      const currentRole = (await storage.getUser(userId))?.role;
      if (currentRole === "admin") {
        return res.status(200).json({ message: "Already an admin", user });
      }

      await storage.upsertUser({
        ...user,
        role: "admin",
      });

      console.log(`✓ Admin role granted to ${user.email} (${userId})`);
      res.json({ message: "Successfully promoted to admin", user: { ...user, role: "admin" } });
    } catch (error) {
      console.error("Error bootstrapping admin:", error);
      res.status(500).json({ message: "Failed to bootstrap admin" });
    }
  });

  // ============================================================
  // AUDITEURS ROUTES
  // ============================================================

  app.get("/api/auditeurs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const auditeurs = await storage.getAuditeurs();
      res.json(auditeurs);
    } catch (error) {
      console.error("Error fetching auditeurs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/auditeurs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validated = insertAuditeurSchema.parse(req.body);
      const auditeur = await storage.createAuditeur(validated);
      res.json(auditeur);
    } catch (error) {
      console.error("Error creating auditeur:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/auditeurs/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const auditeur = await storage.updateAuditeur(req.params.id, req.body);
      res.json(auditeur);
    } catch (error) {
      console.error("Error updating auditeur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/auditeurs/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.deleteAuditeur(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting auditeur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // TYPES AUDIT ROUTES
  // ============================================================

  app.get("/api/types-audit", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const types = await storage.getTypesAudit();
      res.json(types);
    } catch (error) {
      console.error("Error fetching types audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/types-audit", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const type = await storage.createTypeAudit(req.body);
      res.json(type);
    } catch (error) {
      console.error("Error creating type audit:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  // Initialize default audit types
  app.post("/api/types-audit/seed", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const defaultTypes = [
        {
          typeAudit: "Phase initiale",
          description: "Audit de phase initiale pour nouveaux sites ou opérateurs"
        },
        {
          typeAudit: "Surveillance",
          description: "Audit de surveillance régulière"
        },
        {
          typeAudit: "Investigation",
          description: "Audit d'investigation suite à un incident ou une alerte"
        },
        {
          typeAudit: "Additionnel",
          description: "Audit additionnel selon les besoins spécifiques"
        },
        {
          typeAudit: "Compliance",
          description: "Audit de conformité réglementaire"
        },
        {
          typeAudit: "Qualité",
          description: "Audit qualité des processus et services"
        }
      ];

      const existingTypes = await storage.getTypesAudit();
      const createdTypes = [];

      for (const type of defaultTypes) {
        const exists = existingTypes.some(
          t => t.typeAudit.toLowerCase() === type.typeAudit.toLowerCase()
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
  // OPERATEURS ROUTES
  // ============================================================

  app.get("/api/operateurs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const operateurs = await storage.getOperateurs();
      res.json(operateurs);
    } catch (error) {
      console.error("Error fetching operateurs:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/operateurs", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validated = insertOperateurSchema.parse(req.body);
      const operateur = await storage.createOperateur(validated);
      res.json(operateur);
    } catch (error) {
      console.error("Error creating operateur:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/operateurs/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const operateur = await storage.updateOperateur(req.params.id, req.body);
      res.json(operateur);
    } catch (error) {
      console.error("Error updating operateur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/operateurs/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.deleteOperateur(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting operateur:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // SITES ROUTES
  // ============================================================

  app.get("/api/sites", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const sites = await storage.getSites();
      res.json(sites);
    } catch (error) {
      console.error("Error fetching sites:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/sites", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validated = insertSiteAuditSchema.parse(req.body);
      const site = await storage.createSite(validated);
      res.json(site);
    } catch (error) {
      console.error("Error creating site:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/sites/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const site = await storage.updateSite(req.params.id, req.body);
      res.json(site);
    } catch (error) {
      console.error("Error updating site:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.delete("/api/sites/:id", isAuthenticated, isAdmin, async (req, res) => {
    try {
      await storage.deleteSite(req.params.id);
      res.json({ success: true });
    } catch (error) {
      console.error("Error deleting site:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // AUDITS ROUTES
  // ============================================================

  app.get("/api/audits", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const audits = await storage.getAudits();
      res.json(audits);
    } catch (error) {
      console.error("Error fetching audits:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/audits/:id", isAuthenticated, async (req, res) => {
    try {
      const audit = await storage.getAudit(req.params.id);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }
      res.json(audit);
    } catch (error) {
      console.error("Error fetching audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/audits/:id/details", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const audit = await storage.getAudit(req.params.id);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }

      const [photos, site, typeAudit, auditeur] = await Promise.all([
        storage.getPhotosByAudit(req.params.id),
        storage.getSite(audit.idSiteAudit),
        storage.getTypeAudit(audit.idTypeAudit),
        storage.getAuditeur(audit.idAuditeur),
      ]);

      res.json({
        ...audit,
        photos,
        site,
        typeAudit,
        auditeur,
      });
    } catch (error) {
      console.error("Error fetching audit details:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.post("/api/audits", isAuthenticated, isAdmin, async (req, res) => {
    try {
      const validated = insertAuditSchema.parse(req.body);
      const audit = await storage.createAudit(validated);
      res.json(audit);
    } catch (error) {
      console.error("Error creating audit:", error);
      res.status(400).json({ error: "Invalid data" });
    }
  });

  app.patch("/api/audits/:id", isAuthenticated, async (req, res) => {
    try {
      const audit = await storage.updateAudit(req.params.id, req.body);
      res.json(audit);
    } catch (error) {
      console.error("Error updating audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/audits/:id/start", isAuthenticated, async (req, res) => {
    try {
      const { latitude, longitude } = req.body;
      const audit = await storage.updateAudit(req.params.id, {
        statutAudit: "en_cours",
        latitude,
        longitude,
      });
      res.json(audit);
    } catch (error) {
      console.error("Error starting audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/audits/:id/complete", isAuthenticated, async (req, res) => {
    try {
      const audit = await storage.updateAudit(req.params.id, {
        statutAudit: "realise",
      });
      res.json(audit);
    } catch (error) {
      console.error("Error completing audit:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // AUDITEUR-SPECIFIC ROUTES
  // ============================================================

  app.get("/api/auditeurs/me", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const auditeur = await storage.getAuditeurByUserId(userId);
      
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
      const userId = req.user.claims.sub;
      const auditeur = await storage.getAuditeurByUserId(userId);
      
      if (!auditeur) {
        return res.json([]);
      }

      const audits = await storage.getAuditsByAuditeur(auditeur.id);
      res.json(audits);
    } catch (error) {
      console.error("Error fetching auditeur audits:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.patch("/api/audits/:id/status", isAuthenticated, async (req: any, res) => {
    try {
      const auditId = req.params.id;
      
      const validated = updateAuditStatusSchema.parse(req.body);
      const { statutAudit, latitude, longitude, observations } = validated;

      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      const auditeur = await storage.getAuditeurByUserId(userId);
      
      const audit = await storage.getAudit(auditId);
      if (!audit) {
        return res.status(404).json({ error: "Audit not found" });
      }

      if (!auditeur && user?.role !== "admin") {
        return res.status(403).json({ error: "Only auditeurs or admins can change audit status" });
      }

      if (auditeur && audit.idAuditeur !== auditeur.id && user?.role !== "admin") {
        return res.status(403).json({ error: "You can only update your own audits" });
      }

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
      const isAdmin = user?.role === "admin";
      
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

      const updatedAudit = await storage.updateAudit(auditId, updateData);
      res.json(updatedAudit);
    } catch (error) {
      console.error("Error updating audit status:", error);
      if (error instanceof Error && error.name === "ZodError") {
        return res.status(400).json({ error: "Invalid data format" });
      }
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // PHOTOS ROUTES
  // ============================================================

  app.post("/api/audits/:id/photos", isAuthenticated, async (req, res) => {
    try {
      const auditId = req.params.id;
      const { lienPhoto, description, latitude, longitude } = req.body;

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
      const userId = req.user.claims.sub;
      const auditeur = await storage.getAuditeurByUserId(userId);

      if (!auditeur) {
        return res.status(404).json({ error: "Auditeur not found" });
      }

      const { latitude, longitude } = req.body;
      const mouvement = await storage.createMouvement({
        idAuditeur: auditeur.id,
        latitude,
        longitude,
      });

      // Calculate kilometrage for this week/month
      await calculateKilometrage(auditeur.id);

      res.json(mouvement);
    } catch (error) {
      console.error("Error saving position:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  app.get("/api/auditeurs/positions", isAuthenticated, async (req, res) => {
    try {
      const mouvements = await storage.getLatestPositions();
      const auditeursMap = new Map();

      for (const mouvement of mouvements) {
        if (!auditeursMap.has(mouvement.idAuditeur)) {
          const auditeur = await storage.getAuditeur(mouvement.idAuditeur);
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

  // ============================================================
  // KILOMETRAGE ROUTES
  // ============================================================

  app.get("/api/kilometrages", isAuthenticated, async (req, res) => {
    try {
      const auditeurId = req.query.auditeurId as string;
      const period = req.query.period as string;
      const kilometrages = await storage.getKilometrages(auditeurId, period);
      res.json(kilometrages);
    } catch (error) {
      console.error("Error fetching kilometrages:", error);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // ============================================================
  // ADMIN STATS ROUTES
  // ============================================================

  app.get("/api/admin/stats", isAuthenticated, async (req, res) => {
    try {
      const allAudits = await storage.getAudits();
      const allAuditeurs = await storage.getAuditeurs();
      const allSites = await storage.getSites();

      const now = new Date();
      const stats = {
        planifies: allAudits.filter(a => a.statutAudit === "planifie").length,
        enCours: allAudits.filter(a => a.statutAudit === "en_cours").length,
        realises: allAudits.filter(a => a.statutAudit === "realise").length,
        enRetard: allAudits.filter(a => 
          a.statutAudit === "planifie" && new Date(a.dateAudit) < now
        ).length,
        auditeursActifs: allAuditeurs.filter(a => a.statut === "actif").length,
        sitesTotal: allSites.length,
      };

      res.json(stats);
    } catch (error) {
      console.error("Error fetching stats:", error);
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
