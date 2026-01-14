import {
  users,
  organisations,
  auditeurs,
  typesAudit,
  operateurs,
  sitesAudit,
  audits,
  auditsAuditeurs,
  photosAudit,
  mouvementsAuditeur,
  kilometrageAuditeur,
  reviews,
  type User,
  type UpsertUser,
  type InsertUser,
  type Organisation,
  type InsertOrganisation,
  type Auditeur,
  type InsertAuditeur,
  type TypeAudit,
  type InsertTypeAudit,
  type Operateur,
  type InsertOperateur,
  type SiteAudit,
  type InsertSiteAudit,
  type Audit,
  type InsertAudit,
  type CreateAuditWithAuditeurs,
  type InsertAuditAuditeur,
  type AuditAuditeur,
  type PhotoAudit,
  type InsertPhotoAudit,
  type MouvementAuditeur,
  type InsertMouvementAuditeur,
  type KilometrageAuditeur,
  type InsertKilometrageAuditeur,
  type Review,
  type InsertReview,
} from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, lte, desc, inArray, sql } from "drizzle-orm";
import { randomBytes } from "crypto";

export type AuditWithDetails = Audit & {
  nomSite?: string;
  nomTypeAudit?: string;
  operateur?: Operateur;
  auditeurs?: Auditeur[];
  rapportDeclare?: string;
};

export type ReviewWithDetails = Review & {
  audit?: Audit;
  auditeur?: Auditeur;
  reviewer?: Auditeur;
  operateur?: Operateur;
};

export interface IStorage {
  // Organisation operations
  getOrganisations(): Promise<Organisation[]>;
  getOrganisation(id: string): Promise<Organisation | undefined>;
  createOrganisation(organisation: InsertOrganisation): Promise<Organisation>;
  updateOrganisation(id: string, organisation: Partial<InsertOrganisation>): Promise<Organisation>;
  deleteOrganisation(id: string): Promise<void>;

  // User operations
  getUser(id: string): Promise<User | undefined>;
  getAllUsers(organisationId?: string): Promise<User[]>;
  getUsersByOrganisation(organisationId: string): Promise<User[]>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByInvitationToken(token: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createUserWithInvitation(user: InsertUser): Promise<{ user: User; invitationToken: string }>;
  activateUserAccount(token: string, passwordHash: string): Promise<User>;
  updateUserPassword(userId: string, passwordHash: string): Promise<User>;
  updateUserStatus(userId: string, statut: string): Promise<User>;
  updateUser(id: string, user: Partial<InsertUser>): Promise<User>;
  deleteUser(id: string): Promise<void>;

  // Auditeur operations
  getAuditeurs(organisationId?: string): Promise<Auditeur[]>;
  getAuditeur(id: string, organisationId?: string): Promise<Auditeur | undefined>;
  getAuditeurByUserId(userId: string): Promise<Auditeur | undefined>;
  getAuditeurByCode(code: string, organisationId: string): Promise<Auditeur | undefined>;
  createAuditeur(auditeur: InsertAuditeur): Promise<Auditeur>;
  updateAuditeur(id: string, auditeur: Partial<InsertAuditeur>, organisationId?: string): Promise<Auditeur>;
  deleteAuditeur(id: string, organisationId?: string): Promise<void>;

  // TypeAudit operations
  getTypesAudit(organisationId?: string): Promise<TypeAudit[]>;
  getTypeAudit(id: string, organisationId?: string): Promise<TypeAudit | undefined>;
  createTypeAudit(typeAudit: InsertTypeAudit): Promise<TypeAudit>;

  // Operateur operations
  getOperateurs(organisationId?: string): Promise<Operateur[]>;
  getOperateur(id: string, organisationId?: string): Promise<Operateur | undefined>;
  createOperateur(operateur: InsertOperateur): Promise<Operateur>;
  updateOperateur(id: string, operateur: Partial<InsertOperateur>, organisationId?: string): Promise<Operateur>;
  deleteOperateur(id: string, organisationId?: string): Promise<void>;

  // SiteAudit operations
  getSites(organisationId?: string): Promise<SiteAudit[]>;
  getSite(id: string, organisationId?: string): Promise<SiteAudit | undefined>;
  createSite(site: InsertSiteAudit): Promise<SiteAudit>;
  updateSite(id: string, site: Partial<InsertSiteAudit>, organisationId?: string): Promise<SiteAudit>;
  deleteSite(id: string, organisationId?: string): Promise<void>;

  // Audit operations
  getAudits(organisationId?: string): Promise<AuditWithDetails[]>;
  getAudit(id: string, organisationId?: string): Promise<Audit | undefined>;
  getAuditsByAuditeur(auditeurId: string, organisationId?: string): Promise<Audit[]>;
  getAuditsByReviewerUserId(reviewerUserId: string, organisationId: string): Promise<AuditWithDetails[]>;
  getAuditeursByAudit(auditId: string): Promise<Auditeur[]>;
  createAudit(audit: InsertAudit): Promise<Audit>;
  createAuditWithAuditeurs(audit: CreateAuditWithAuditeurs): Promise<Audit>;
  updateAudit(id: string, audit: Partial<InsertAudit>, organisationId?: string): Promise<Audit>;
  updateAuditWithAuditeurs(id: string, data: Partial<InsertAudit> & { idAuditeurs?: string[] }, idOrganisation?: string): Promise<Audit>;
  deleteAudit(id: string, organisationId?: string): Promise<void>;

  // PhotoAudit operations
  getPhotosByAudit(auditId: string, organisationId?: string): Promise<PhotoAudit[]>;
  createPhoto(photo: InsertPhotoAudit): Promise<PhotoAudit>;
  deletePhoto(id: string, organisationId?: string): Promise<void>;

  // MouvementAuditeur operations
  getMouvementsByAuditeur(auditeurId: string, startDate?: Date, endDate?: Date, organisationId?: string): Promise<MouvementAuditeur[]>;
  createMouvement(mouvement: InsertMouvementAuditeur): Promise<MouvementAuditeur>;
  getLatestPositions(organisationId?: string): Promise<MouvementAuditeur[]>;
  getLastPositionForAuditeur(auditeurId: string, organisationId?: string): Promise<MouvementAuditeur | null>;
  getLastPositionsForAllAuditeurs(organisationId?: string): Promise<Map<string, MouvementAuditeur>>;

  // KilometrageAuditeur operations
  getKilometrages(auditeurId?: string, period?: string, organisationId?: string): Promise<KilometrageAuditeur[]>;
  createOrUpdateKilometrage(kilometrage: InsertKilometrageAuditeur): Promise<KilometrageAuditeur>;

  // Review operations
  getReviews(organisationId: string): Promise<ReviewWithDetails[]>;
  getReview(id: string, organisationId: string): Promise<ReviewWithDetails | undefined>;
  getReviewByAudit(auditId: string, organisationId: string): Promise<Review | undefined>;
  getReviewsByAuditeur(auditeurId: string, organisationId: string): Promise<Review[]>;
  getReviewsByReviewerUserId(reviewerUserId: string, organisationId: string): Promise<ReviewWithDetails[]>;
  createReview(review: InsertReview): Promise<Review>;
  updateReview(id: string, review: Partial<InsertReview>, organisationId: string): Promise<Review>;
  deleteReview(id: string, organisationId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Organisation operations
  async getOrganisations(): Promise<Organisation[]> {
    return await db.select().from(organisations);
  }

  async getOrganisation(id: string): Promise<Organisation | undefined> {
    const [organisation] = await db.select().from(organisations).where(eq(organisations.id, id));
    return organisation;
  }

  async createOrganisation(organisationData: InsertOrganisation): Promise<Organisation> {
    const [organisation] = await db
      .insert(organisations)
      .values(organisationData)
      .returning();
    return organisation;
  }

  async updateOrganisation(id: string, organisationData: Partial<InsertOrganisation>): Promise<Organisation> {
    const [organisation] = await db
      .update(organisations)
      .set({ ...organisationData, updatedAt: new Date() })
      .where(eq(organisations.id, id))
      .returning();
    return organisation;
  }

  async deleteOrganisation(id: string): Promise<void> {
    await db.delete(organisations).where(eq(organisations.id, id));
  }

  // User operations
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getAllUsers(organisationId?: string): Promise<User[]> {
    if (organisationId) {
      return await db.select().from(users).where(eq(users.idOrganisation, organisationId));
    }
    return await db.select().from(users);
  }

  async getUsersByOrganisation(organisationId: string): Promise<User[]> {
    return await db.select().from(users).where(eq(users.idOrganisation, organisationId));
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    // Case-insensitive email comparison
    const [user] = await db.select().from(users).where(sql`LOWER(${users.email}) = LOWER(${email})`);
    return user;
  }

  async getUserByInvitationToken(token: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.invitationToken, token));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async createUserWithInvitation(userData: InsertUser): Promise<{ user: User; invitationToken: string }> {
    const invitationToken = randomBytes(32).toString("hex");
    const invitationExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const [user] = await db
      .insert(users)
      .values({
        ...userData,
        invitationToken,
        invitationExpires,
        statut: "invite",
      })
      .returning();

    return { user, invitationToken };
  }

  async activateUserAccount(token: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        passwordHash,
        statut: "actif",
        invitationToken: null,
        invitationExpires: null,
        emailVerified: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(users.invitationToken, token))
      .returning();

    if (!user) {
      throw new Error("Invalid or expired invitation token");
    }

    return user;
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ passwordHash, updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  }

  async updateUserStatus(userId: string, statut: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ statut: statut as "actif" | "inactif" | "invite", updatedAt: new Date() })
      .where(eq(users.id, userId))
      .returning();

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  }

  async updateUser(id: string, userData: Partial<InsertUser>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...userData, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();

    if (!user) {
      throw new Error("User not found");
    }

    return user;
  }

  async deleteUser(id: string): Promise<void> {
    await db.delete(users).where(eq(users.id, id));
  }

  // Auditeur operations
  async getAuditeurs(organisationId?: string): Promise<Auditeur[]> {
    if (organisationId) {
      return await db.select().from(auditeurs).where(eq(auditeurs.idOrganisation, organisationId));
    }
    return await db.select().from(auditeurs);
  }

  async getAuditeur(id: string, organisationId?: string): Promise<Auditeur | undefined> {
    if (organisationId) {
      const [auditeur] = await db
        .select()
        .from(auditeurs)
        .where(and(eq(auditeurs.id, id), eq(auditeurs.idOrganisation, organisationId)));
      return auditeur;
    }
    const [auditeur] = await db.select().from(auditeurs).where(eq(auditeurs.id, id));
    return auditeur;
  }

  async getAuditeurByUserId(userId: string): Promise<Auditeur | undefined> {
    const [auditeur] = await db.select().from(auditeurs).where(eq(auditeurs.userId, userId));
    return auditeur;
  }

  async getAuditeurByCode(code: string, organisationId: string): Promise<Auditeur | undefined> {
    // Case-insensitive code comparison
    const [auditeur] = await db
      .select()
      .from(auditeurs)
      .where(and(sql`LOWER(${auditeurs.code}) = LOWER(${code})`, eq(auditeurs.idOrganisation, organisationId)));
    return auditeur;
  }

  async createAuditeur(auditeurData: InsertAuditeur): Promise<Auditeur> {
    const [auditeur] = await db
      .insert(auditeurs)
      .values([auditeurData])
      .returning();
    return auditeur;
  }

  async updateAuditeur(id: string, auditeurData: Partial<InsertAuditeur>, organisationId?: string): Promise<Auditeur> {
    if (organisationId) {
      const [auditeur] = await db
        .update(auditeurs)
        .set(auditeurData)
        .where(and(eq(auditeurs.id, id), eq(auditeurs.idOrganisation, organisationId)))
        .returning();
      if (!auditeur) throw new Error("Auditeur not found or access denied");
      return auditeur;
    }
    const [auditeur] = await db
      .update(auditeurs)
      .set(auditeurData)
      .where(eq(auditeurs.id, id))
      .returning();
    return auditeur;
  }

  async deleteAuditeur(id: string, organisationId?: string): Promise<void> {
    // Utiliser une transaction pour garantir l'intégrité des données
    await db.transaction(async (tx) => {
      // Récupérer l'auditeur pour obtenir le userId
      const [auditeur] = organisationId 
        ? await tx.select().from(auditeurs).where(and(eq(auditeurs.id, id), eq(auditeurs.idOrganisation, organisationId)))
        : await tx.select().from(auditeurs).where(eq(auditeurs.id, id));

      // Si l'auditeur a un compte utilisateur associé, le désactiver
      if (auditeur?.userId) {
        await tx.update(users)
          .set({ 
            statut: "inactif",
            updatedAt: new Date()
          })
          .where(eq(users.id, auditeur.userId));
      }

      // Supprimer l'auditeur
      if (organisationId) {
        await tx.delete(auditeurs).where(and(eq(auditeurs.id, id), eq(auditeurs.idOrganisation, organisationId)));
      } else {
        await tx.delete(auditeurs).where(eq(auditeurs.id, id));
      }
    });
  }

  // TypeAudit operations
  async getTypesAudit(organisationId?: string): Promise<TypeAudit[]> {
    if (organisationId) {
      return await db.select().from(typesAudit).where(eq(typesAudit.idOrganisation, organisationId));
    }
    return await db.select().from(typesAudit);
  }

  async getTypeAudit(id: string, organisationId?: string): Promise<TypeAudit | undefined> {
    if (organisationId) {
      const [type] = await db
        .select()
        .from(typesAudit)
        .where(and(eq(typesAudit.id, id), eq(typesAudit.idOrganisation, organisationId)));
      return type;
    }
    const [type] = await db.select().from(typesAudit).where(eq(typesAudit.id, id));
    return type;
  }

  async createTypeAudit(typeAuditData: InsertTypeAudit): Promise<TypeAudit> {
    const [type] = await db
      .insert(typesAudit)
      .values([typeAuditData])
      .returning();
    return type;
  }

  // Operateur operations
  async getOperateurs(organisationId?: string): Promise<Operateur[]> {
    if (organisationId) {
      return await db.select().from(operateurs).where(eq(operateurs.idOrganisation, organisationId));
    }
    return await db.select().from(operateurs);
  }

  async getOperateur(id: string, organisationId?: string): Promise<Operateur | undefined> {
    if (organisationId) {
      const [operateur] = await db
        .select()
        .from(operateurs)
        .where(and(eq(operateurs.id, id), eq(operateurs.idOrganisation, organisationId)));
      return operateur;
    }
    const [operateur] = await db.select().from(operateurs).where(eq(operateurs.id, id));
    return operateur;
  }

  async checkOperateurCodeExists(code: string, organisationId: string, excludeId?: string): Promise<boolean> {
    const conditions = [
      sql`LOWER(${operateurs.code}) = LOWER(${code})`,
      eq(operateurs.idOrganisation, organisationId)
    ];
    if (excludeId) {
      conditions.push(sql`${operateurs.id} != ${excludeId}`);
    }
    const [existing] = await db
      .select({ id: operateurs.id })
      .from(operateurs)
      .where(and(...conditions));
    return !!existing;
  }

  async createOperateur(operateurData: InsertOperateur): Promise<Operateur> {
    // Check for case-insensitive code uniqueness
    if (operateurData.code && operateurData.idOrganisation) {
      const exists = await this.checkOperateurCodeExists(operateurData.code, operateurData.idOrganisation);
      if (exists) {
        throw new Error("Un opérateur avec ce code existe déjà");
      }
    }
    const [operateur] = await db
      .insert(operateurs)
      .values([operateurData])
      .returning();
    return operateur;
  }

  async updateOperateur(id: string, operateurData: Partial<InsertOperateur>, organisationId?: string): Promise<Operateur> {
    // Check for case-insensitive code uniqueness on update
    if (operateurData.code && organisationId) {
      const exists = await this.checkOperateurCodeExists(operateurData.code, organisationId, id);
      if (exists) {
        throw new Error("Un opérateur avec ce code existe déjà");
      }
    }
    if (organisationId) {
      const [operateur] = await db
        .update(operateurs)
        .set(operateurData)
        .where(and(eq(operateurs.id, id), eq(operateurs.idOrganisation, organisationId)))
        .returning();
      if (!operateur) throw new Error("Operateur not found or access denied");
      return operateur;
    }
    const [operateur] = await db
      .update(operateurs)
      .set(operateurData)
      .where(eq(operateurs.id, id))
      .returning();
    return operateur;
  }

  async deleteOperateur(id: string, organisationId?: string): Promise<void> {
    if (organisationId) {
      await db.delete(operateurs).where(and(eq(operateurs.id, id), eq(operateurs.idOrganisation, organisationId)));
    } else {
      await db.delete(operateurs).where(eq(operateurs.id, id));
    }
  }

  // SiteAudit operations
  async getSites(organisationId?: string): Promise<SiteAudit[]> {
    if (organisationId) {
      return await db.select().from(sitesAudit).where(eq(sitesAudit.idOrganisation, organisationId));
    }
    return await db.select().from(sitesAudit);
  }

  async getSite(id: string, organisationId?: string): Promise<SiteAudit | undefined> {
    if (organisationId) {
      const [site] = await db
        .select()
        .from(sitesAudit)
        .where(and(eq(sitesAudit.id, id), eq(sitesAudit.idOrganisation, organisationId)));
      return site;
    }
    const [site] = await db.select().from(sitesAudit).where(eq(sitesAudit.id, id));
    return site;
  }

  async createSite(siteData: InsertSiteAudit): Promise<SiteAudit> {
    const [site] = await db
      .insert(sitesAudit)
      .values([siteData])
      .returning();
    return site;
  }

  async updateSite(id: string, siteData: Partial<InsertSiteAudit>, organisationId?: string): Promise<SiteAudit> {
    if (organisationId) {
      const [site] = await db
        .update(sitesAudit)
        .set(siteData)
        .where(and(eq(sitesAudit.id, id), eq(sitesAudit.idOrganisation, organisationId)))
        .returning();
      if (!site) throw new Error("Site not found or access denied");
      return site;
    }
    const [site] = await db
      .update(sitesAudit)
      .set(siteData)
      .where(eq(sitesAudit.id, id))
      .returning();
    return site;
  }

  async deleteSite(id: string, organisationId?: string): Promise<void> {
    if (organisationId) {
      await db.delete(sitesAudit).where(and(eq(sitesAudit.id, id), eq(sitesAudit.idOrganisation, organisationId)));
    } else {
      await db.delete(sitesAudit).where(eq(sitesAudit.id, id));
    }
  }

  // Audit operations
  async getAudits(organisationId?: string): Promise<AuditWithDetails[]> {
    // Build base query with all joins including reviews for rapportDeclare
    const query = db
      .select({
        audit: audits,
        nomSite: sitesAudit.nomSite,
        nomTypeAudit: typesAudit.typeAudit,
        operateur: operateurs,
        auditeur: auditeurs,
        rapportDeclare: reviews.rapportDeclare,
      })
      .from(audits)
      .leftJoin(sitesAudit, eq(audits.idSiteAudit, sitesAudit.id))
      .leftJoin(typesAudit, eq(audits.idTypeAudit, typesAudit.id))
      .leftJoin(operateurs, eq(audits.idOperateur, operateurs.id))
      .leftJoin(auditsAuditeurs, eq(audits.id, auditsAuditeurs.idAudit))
      .leftJoin(auditeurs, eq(auditsAuditeurs.idAuditeur, auditeurs.id))
      .leftJoin(reviews, eq(audits.id, reviews.idAudit));

    const results = organisationId
      ? await query.where(eq(audits.idOrganisation, organisationId)).orderBy(desc(audits.dateAudit))
      : await query.orderBy(desc(audits.dateAudit));

    // Group results by audit ID and aggregate auditeurs
    const auditMap = new Map<string, AuditWithDetails>();
    
    for (const row of results) {
      if (!auditMap.has(row.audit.id)) {
        auditMap.set(row.audit.id, {
          ...row.audit,
          nomSite: row.nomSite ?? undefined,
          nomTypeAudit: row.nomTypeAudit ?? undefined,
          operateur: row.operateur ?? undefined,
          auditeurs: [],
          rapportDeclare: row.rapportDeclare ?? undefined,
        });
      }
      
      const audit = auditMap.get(row.audit.id)!;
      if (row.auditeur && !audit.auditeurs?.some(a => a.id === row.auditeur!.id)) {
        audit.auditeurs?.push(row.auditeur);
      }
    }

    return Array.from(auditMap.values());
  }

  async getAudit(id: string, organisationId?: string): Promise<Audit | undefined> {
    if (organisationId) {
      const [audit] = await db
        .select()
        .from(audits)
        .where(and(eq(audits.id, id), eq(audits.idOrganisation, organisationId)));
      return audit;
    }
    const [audit] = await db.select().from(audits).where(eq(audits.id, id));
    return audit;
  }

  async getAuditsByAuditeur(auditeurId: string, organisationId?: string): Promise<Audit[]> {
    const conditions = [eq(auditsAuditeurs.idAuditeur, auditeurId)];
    
    if (organisationId) {
      conditions.push(eq(audits.idOrganisation, organisationId));
    }

    const results = await db
      .select({ audit: audits })
      .from(audits)
      .leftJoin(auditsAuditeurs, eq(audits.id, auditsAuditeurs.idAudit))
      .where(and(...conditions));

    return results.map((r: any) => r.audit);
  }

  async getAuditsByReviewerUserId(reviewerUserId: string, organisationId: string): Promise<AuditWithDetails[]> {
    // Use raw SQL to filter audits where reviewerUserId is in the reviewerUserIds array
    const results = await db
      .select({
        audit: audits,
        nomSite: sitesAudit.nomSite,
        nomTypeAudit: typesAudit.typeAudit,
        operateur: operateurs,
      })
      .from(audits)
      .leftJoin(sitesAudit, eq(audits.idSiteAudit, sitesAudit.id))
      .leftJoin(typesAudit, eq(audits.idTypeAudit, typesAudit.id))
      .leftJoin(operateurs, eq(audits.idOperateur, operateurs.id))
      .where(eq(audits.idOrganisation, organisationId))
      .orderBy(desc(audits.createdAt));

    // Filter in JavaScript to find audits where reviewerUserId is in reviewerUserIds array
    const filteredResults = results.filter((r) => {
      const reviewerIds = r.audit.reviewerUserIds || [];
      return reviewerIds.includes(reviewerUserId);
    });

    return filteredResults.map((r) => ({
      ...r.audit,
      nomSite: r.nomSite || undefined,
      nomTypeAudit: r.nomTypeAudit || undefined,
      operateur: r.operateur || undefined,
    }));
  }

  async getAuditeursByAudit(auditId: string): Promise<Auditeur[]> {
    const results = await db
      .select({ auditeur: auditeurs })
      .from(auditeurs)
      .leftJoin(auditsAuditeurs, eq(auditeurs.id, auditsAuditeurs.idAuditeur))
      .where(eq(auditsAuditeurs.idAudit, auditId));

    return results.map((r: any) => r.auditeur);
  }

  async createAudit(auditData: InsertAudit): Promise<Audit> {
    const [audit] = await db
      .insert(audits)
      .values([auditData])
      .returning();
    return audit;
  }

  async createAuditWithAuditeurs(auditData: CreateAuditWithAuditeurs): Promise<Audit> {
    const { idAuditeurs, idOrganisation, ...auditFields } = auditData;
    
    if (!idOrganisation) {
      throw new Error("Organisation ID is required");
    }
    
    return await db.transaction(async (tx) => {
      // Validate that all selected auditors belong to the same organisation
      if (idAuditeurs && idAuditeurs.length > 0) {
        const selectedAuditeurs = await tx
          .select()
          .from(auditeurs)
          .where(eq(auditeurs.idOrganisation, idOrganisation));
        
        const validAuditeurIds = new Set(selectedAuditeurs.map(a => a.id));
        const invalidIds = idAuditeurs.filter(id => !validAuditeurIds.has(id));
        
        if (invalidIds.length > 0) {
          throw new Error("One or more selected auditors do not belong to your organisation");
        }
      }
      
      // Get operator code and use it as audit code
      const [operateur] = await tx
        .select()
        .from(operateurs)
        .where(eq(operateurs.id, auditFields.idOperateur));
      
      if (!operateur) {
        throw new Error("Opérateur introuvable");
      }
      
      // Use operator code as audit code
      const auditFieldsWithCode = {
        ...auditFields,
        code: operateur.code,
        idOrganisation,
      };
      
      const [audit] = await tx
        .insert(audits)
        .values([auditFieldsWithCode as InsertAudit])
        .returning();

      if (idAuditeurs && idAuditeurs.length > 0) {
        const auditAuditeurValues = idAuditeurs.map(idAuditeur => ({
          idAudit: audit.id,
          idAuditeur,
        }));
        
        await tx.insert(auditsAuditeurs).values(auditAuditeurValues);
      }

      return audit;
    });
  }

  async updateAudit(id: string, auditData: Partial<InsertAudit>, organisationId?: string): Promise<Audit> {
    if (organisationId) {
      const [audit] = await db
        .update(audits)
        .set({ ...auditData, updatedAt: new Date() })
        .where(and(eq(audits.id, id), eq(audits.idOrganisation, organisationId)))
        .returning();
      if (!audit) throw new Error("Audit not found or access denied");
      return audit;
    }
    const [audit] = await db
      .update(audits)
      .set({ ...auditData, updatedAt: new Date() })
      .where(eq(audits.id, id))
      .returning();
    return audit;
  }

  async updateAuditWithAuditeurs(
    id: string,
    data: Partial<InsertAudit> & { idAuditeurs?: string[] },
    idOrganisation?: string
  ): Promise<Audit> {
    return await db.transaction(async (tx) => {
      const { idAuditeurs, ...auditFields } = data;

      // First verify audit exists and belongs to organisation
      const whereCondition = idOrganisation
        ? and(eq(audits.id, id), eq(audits.idOrganisation, idOrganisation))
        : eq(audits.id, id);

      const [existingAudit] = await tx.select().from(audits).where(whereCondition);
      
      if (!existingAudit) {
        throw new Error("Audit not found or access denied");
      }

      // Convert dateAudit to Date object if it exists and is a string
      const preparedFields = { ...auditFields };
      if (preparedFields.dateAudit) {
        preparedFields.dateAudit = preparedFields.dateAudit instanceof Date 
          ? preparedFields.dateAudit 
          : new Date(preparedFields.dateAudit);
      }

      // Update the audit
      const [audit] = await tx
        .update(audits)
        .set({ ...preparedFields, updatedAt: new Date() })
        .where(whereCondition)
        .returning();

      // ONLY update auditeurs if explicitly provided in the request
      if (idAuditeurs !== undefined) {
        // Validate auditeurs belong to the organisation
        if (idOrganisation && idAuditeurs.length > 0) {
          const selectedAuditeurs = await tx
            .select({ id: auditeurs.id })
            .from(auditeurs)
            .where(and(
              inArray(auditeurs.id, idAuditeurs),
              eq(auditeurs.idOrganisation, idOrganisation)
            ));

          const validAuditeurIds = new Set(selectedAuditeurs.map(a => a.id));
          const invalidIds = idAuditeurs.filter(id => !validAuditeurIds.has(id));

          if (invalidIds.length > 0) {
            throw new Error("One or more selected auditors do not belong to your organisation");
          }
        }

        // Delete existing associations
        await tx.delete(auditsAuditeurs).where(eq(auditsAuditeurs.idAudit, id));

        // Create new associations
        if (idAuditeurs.length > 0) {
          const auditAuditeurValues = idAuditeurs.map(idAuditeur => ({
            idAudit: id,
            idAuditeur,
          }));

          await tx.insert(auditsAuditeurs).values(auditAuditeurValues);
        }
      }

      return audit;
    });
  }

  async deleteAudit(id: string, organisationId?: string): Promise<void> {
    if (organisationId) {
      await db.delete(audits).where(and(eq(audits.id, id), eq(audits.idOrganisation, organisationId)));
    } else {
      await db.delete(audits).where(eq(audits.id, id));
    }
  }

  // PhotoAudit operations
  async getPhotosByAudit(auditId: string, organisationId?: string): Promise<PhotoAudit[]> {
    if (organisationId) {
      const results = await db
        .select({ photo: photosAudit })
        .from(photosAudit)
        .leftJoin(audits, eq(photosAudit.idAudit, audits.id))
        .where(and(eq(photosAudit.idAudit, auditId), eq(audits.idOrganisation, organisationId)));
      return results.map(r => r.photo);
    }
    return await db.select().from(photosAudit).where(eq(photosAudit.idAudit, auditId));
  }

  async createPhoto(photoData: InsertPhotoAudit): Promise<PhotoAudit> {
    const [photo] = await db
      .insert(photosAudit)
      .values(photoData)
      .returning();
    return photo;
  }

  async deletePhoto(id: string, organisationId?: string): Promise<void> {
    if (organisationId) {
      const [photo] = await db.select().from(photosAudit).where(eq(photosAudit.id, id));
      if (!photo) return;
      
      const audit = await this.getAudit(photo.idAudit, organisationId);
      if (!audit) {
        throw new Error("Photo not found or access denied");
      }
    }
    await db.delete(photosAudit).where(eq(photosAudit.id, id));
  }

  // MouvementAuditeur operations
  async getMouvementsByAuditeur(
    auditeurId: string,
    startDate?: Date,
    endDate?: Date,
    organisationId?: string
  ): Promise<MouvementAuditeur[]> {
    const baseConditions = [eq(mouvementsAuditeur.idAuditeur, auditeurId)];
    
    if (startDate && endDate) {
      baseConditions.push(
        gte(mouvementsAuditeur.dateHeure, startDate),
        lte(mouvementsAuditeur.dateHeure, endDate)
      );
    }

    if (organisationId) {
      const results = await db
        .select({ mouvement: mouvementsAuditeur, auditeur: auditeurs })
        .from(mouvementsAuditeur)
        .innerJoin(auditeurs, eq(mouvementsAuditeur.idAuditeur, auditeurs.id))
        .where(and(...baseConditions, eq(auditeurs.idOrganisation, organisationId)))
        .orderBy(desc(mouvementsAuditeur.dateHeure));
      return results.filter(r => r.auditeur !== null).map(r => r.mouvement);
    }

    return await db
      .select()
      .from(mouvementsAuditeur)
      .where(and(...baseConditions))
      .orderBy(desc(mouvementsAuditeur.dateHeure));
  }

  async createMouvement(mouvementData: InsertMouvementAuditeur): Promise<MouvementAuditeur> {
    const [mouvement] = await db
      .insert(mouvementsAuditeur)
      .values(mouvementData)
      .returning();
    return mouvement;
  }

  async getLatestPositions(organisationId?: string): Promise<MouvementAuditeur[]> {
    const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
    
    if (organisationId) {
      const results = await db
        .select({ mouvement: mouvementsAuditeur, auditeur: auditeurs })
        .from(mouvementsAuditeur)
        .innerJoin(auditeurs, eq(mouvementsAuditeur.idAuditeur, auditeurs.id))
        .where(and(
          gte(mouvementsAuditeur.dateHeure, thirtyMinutesAgo),
          eq(auditeurs.idOrganisation, organisationId)
        ))
        .orderBy(desc(mouvementsAuditeur.dateHeure));
      return results.filter(r => r.auditeur !== null).map(r => r.mouvement);
    }

    return await db
      .select()
      .from(mouvementsAuditeur)
      .where(gte(mouvementsAuditeur.dateHeure, thirtyMinutesAgo))
      .orderBy(desc(mouvementsAuditeur.dateHeure));
  }

  async getLastPositionForAuditeur(auditeurId: string, organisationId?: string): Promise<MouvementAuditeur | null> {
    if (organisationId) {
      const results = await db
        .select({ mouvement: mouvementsAuditeur, auditeur: auditeurs })
        .from(mouvementsAuditeur)
        .innerJoin(auditeurs, eq(mouvementsAuditeur.idAuditeur, auditeurs.id))
        .where(and(
          eq(mouvementsAuditeur.idAuditeur, auditeurId),
          eq(auditeurs.idOrganisation, organisationId)
        ))
        .orderBy(desc(mouvementsAuditeur.dateHeure))
        .limit(1);
      return results.length > 0 ? results[0].mouvement : null;
    }

    const results = await db
      .select()
      .from(mouvementsAuditeur)
      .where(eq(mouvementsAuditeur.idAuditeur, auditeurId))
      .orderBy(desc(mouvementsAuditeur.dateHeure))
      .limit(1);
    return results.length > 0 ? results[0] : null;
  }

  async getLastPositionsForAllAuditeurs(organisationId?: string): Promise<Map<string, MouvementAuditeur>> {
    const positionsMap = new Map<string, MouvementAuditeur>();
    
    if (organisationId) {
      const allMouvements = await db
        .select({ mouvement: mouvementsAuditeur, auditeur: auditeurs })
        .from(mouvementsAuditeur)
        .innerJoin(auditeurs, eq(mouvementsAuditeur.idAuditeur, auditeurs.id))
        .where(eq(auditeurs.idOrganisation, organisationId))
        .orderBy(desc(mouvementsAuditeur.dateHeure));
      
      for (const result of allMouvements) {
        if (!positionsMap.has(result.mouvement.idAuditeur)) {
          positionsMap.set(result.mouvement.idAuditeur, result.mouvement);
        }
      }
    } else {
      const allMouvements = await db
        .select()
        .from(mouvementsAuditeur)
        .orderBy(desc(mouvementsAuditeur.dateHeure));
      
      for (const mouvement of allMouvements) {
        if (!positionsMap.has(mouvement.idAuditeur)) {
          positionsMap.set(mouvement.idAuditeur, mouvement);
        }
      }
    }
    
    return positionsMap;
  }

  // KilometrageAuditeur operations
  async getKilometrages(auditeurId?: string, period?: string, organisationId?: string): Promise<KilometrageAuditeur[]> {
    if (organisationId) {
      if (auditeurId && auditeurId !== "tous") {
        const results = await db
          .select({ kilometrage: kilometrageAuditeur, auditeur: auditeurs })
          .from(kilometrageAuditeur)
          .innerJoin(auditeurs, eq(kilometrageAuditeur.idAuditeur, auditeurs.id))
          .where(and(
            eq(kilometrageAuditeur.idAuditeur, auditeurId),
            eq(auditeurs.idOrganisation, organisationId)
          ))
          .orderBy(desc(kilometrageAuditeur.annee), desc(kilometrageAuditeur.mois));
        return results.filter(r => r.auditeur !== null).map(r => r.kilometrage);
      }

      const results = await db
        .select({ kilometrage: kilometrageAuditeur, auditeur: auditeurs })
        .from(kilometrageAuditeur)
        .innerJoin(auditeurs, eq(kilometrageAuditeur.idAuditeur, auditeurs.id))
        .where(eq(auditeurs.idOrganisation, organisationId))
        .orderBy(desc(kilometrageAuditeur.annee), desc(kilometrageAuditeur.mois));
      return results.filter(r => r.auditeur !== null).map(r => r.kilometrage);
    }

    if (auditeurId && auditeurId !== "tous") {
      return await db
        .select()
        .from(kilometrageAuditeur)
        .where(eq(kilometrageAuditeur.idAuditeur, auditeurId))
        .orderBy(desc(kilometrageAuditeur.annee), desc(kilometrageAuditeur.mois));
    }

    return await db
      .select()
      .from(kilometrageAuditeur)
      .orderBy(desc(kilometrageAuditeur.annee), desc(kilometrageAuditeur.mois));
  }

  async createOrUpdateKilometrage(kilometrageData: InsertKilometrageAuditeur): Promise<KilometrageAuditeur> {
    const [kilometrage] = await db
      .insert(kilometrageAuditeur)
      .values(kilometrageData)
      .returning();
    return kilometrage;
  }

  // Review operations
  async getReviews(organisationId: string): Promise<ReviewWithDetails[]> {
    const results = await db
      .select({
        review: reviews,
        audit: audits,
        auditeur: auditeurs,
        operateur: operateurs,
      })
      .from(reviews)
      .leftJoin(audits, eq(reviews.idAudit, audits.id))
      .leftJoin(auditeurs, eq(reviews.idAuditeur, auditeurs.id))
      .leftJoin(operateurs, eq(audits.idOperateur, operateurs.id))
      .where(eq(reviews.idOrganisation, organisationId))
      .orderBy(desc(reviews.createdAt));

    return results.map(r => ({
      ...r.review,
      audit: r.audit || undefined,
      auditeur: r.auditeur || undefined,
      operateur: r.operateur || undefined,
    }));
  }

  async getReview(id: string, organisationId: string): Promise<ReviewWithDetails | undefined> {
    const results = await db
      .select({
        review: reviews,
        audit: audits,
        auditeur: auditeurs,
        operateur: operateurs,
      })
      .from(reviews)
      .leftJoin(audits, eq(reviews.idAudit, audits.id))
      .leftJoin(auditeurs, eq(reviews.idAuditeur, auditeurs.id))
      .leftJoin(operateurs, eq(audits.idOperateur, operateurs.id))
      .where(and(eq(reviews.id, id), eq(reviews.idOrganisation, organisationId)));

    if (results.length === 0) return undefined;

    const r = results[0];
    
    let reviewer: Auditeur | undefined = undefined;
    if (r.review.idReviewer) {
      const reviewerResults = await db.select().from(auditeurs).where(eq(auditeurs.id, r.review.idReviewer));
      reviewer = reviewerResults[0] || undefined;
    }

    return {
      ...r.review,
      audit: r.audit || undefined,
      auditeur: r.auditeur || undefined,
      reviewer,
      operateur: r.operateur || undefined,
    };
  }

  async getReviewByAudit(auditId: string, organisationId: string): Promise<Review | undefined> {
    const results = await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.idAudit, auditId), eq(reviews.idOrganisation, organisationId)));
    return results[0];
  }

  async getReviewsByAuditeur(auditeurId: string, organisationId: string): Promise<Review[]> {
    return await db
      .select()
      .from(reviews)
      .where(and(eq(reviews.idAuditeur, auditeurId), eq(reviews.idOrganisation, organisationId)))
      .orderBy(desc(reviews.createdAt));
  }

  async getReviewsByReviewerUserId(reviewerUserId: string, organisationId: string): Promise<ReviewWithDetails[]> {
    const results = await db
      .select({
        review: reviews,
        audit: audits,
        auditeur: auditeurs,
        operateur: operateurs,
      })
      .from(reviews)
      .leftJoin(audits, eq(reviews.idAudit, audits.id))
      .leftJoin(auditeurs, eq(reviews.idAuditeur, auditeurs.id))
      .leftJoin(operateurs, eq(audits.idOperateur, operateurs.id))
      .where(and(eq(reviews.reviewerUserId, reviewerUserId), eq(reviews.idOrganisation, organisationId)))
      .orderBy(desc(reviews.createdAt));

    return results.map((r) => ({
      ...r.review,
      audit: r.audit || undefined,
      auditeur: r.auditeur || undefined,
      operateur: r.operateur || undefined,
    }));
  }

  async createReview(review: InsertReview): Promise<Review> {
    const [newReview] = await db.insert(reviews).values(review).returning();
    return newReview;
  }

  async updateReview(id: string, review: Partial<InsertReview>, organisationId: string): Promise<Review> {
    const [updatedReview] = await db
      .update(reviews)
      .set({ ...review, updatedAt: new Date() })
      .where(and(eq(reviews.id, id), eq(reviews.idOrganisation, organisationId)))
      .returning();
    return updatedReview;
  }

  async deleteReview(id: string, organisationId: string): Promise<void> {
    await db.delete(reviews).where(and(eq(reviews.id, id), eq(reviews.idOrganisation, organisationId)));
  }
}

export const storage = new DatabaseStorage();
