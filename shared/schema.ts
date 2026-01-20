import { sql } from "drizzle-orm";
import { relations } from "drizzle-orm";
import {
  pgTable,
  varchar,
  text,
  timestamp,
  decimal,
  integer,
  index,
  jsonb,
  unique,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// ============================================================
// AUTH TABLES
// ============================================================

export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)]
);

export const organisations = pgTable("organisations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  nom: varchar("nom").notNull().unique(),
  description: text("description"),
  statut: varchar("statut", { enum: ["actif", "inactif", "suspendu"] })
    .notNull()
    .default("actif"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const organisationsRelations = relations(organisations, ({ many }) => ({
  users: many(users),
  auditeurs: many(auditeurs),
  operateurs: many(operateurs),
  sites: many(sitesAudit),
  audits: many(audits),
}));

export const insertOrganisationSchema = createInsertSchema(organisations).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertOrganisation = z.infer<typeof insertOrganisationSchema>;
export type Organisation = typeof organisations.$inferSelect;

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation").references(() => organisations.id, { onDelete: "cascade" }),
  email: varchar("email").unique().notNull(),
  passwordHash: varchar("password_hash"),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  role: varchar("role", { enum: ["super_admin", "admin", "auditeur", "reviewer"] })
    .notNull()
    .default("auditeur"),
  statut: varchar("statut", { enum: ["actif", "inactif", "invite"] })
    .notNull()
    .default("invite"),
  invitationToken: varchar("invitation_token").unique(),
  invitationExpires: timestamp("invitation_expires"),
  emailVerified: timestamp("email_verified"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const usersRelations = relations(users, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [users.idOrganisation],
    references: [organisations.id],
  }),
  auditeur: many(auditeurs),
}));

export type UpsertUser = typeof users.$inferInsert;
export type User = typeof users.$inferSelect;

export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  passwordHash: true,
  invitationToken: true,
  invitationExpires: true,
});
export type InsertUser = z.infer<typeof insertUserSchema>;

// ============================================================
// REFERENCE TABLES (Dynamically managed by admin)
// ============================================================

// Table: Programmes de Certification
export const programmesCertification = pgTable("programmes_certification", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  nom: varchar("nom").notNull(),
  description: text("description"),
  statut: varchar("statut", { enum: ["actif", "inactif"] })
    .notNull()
    .default("actif"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const programmesCertificationRelations = relations(programmesCertification, ({ one }) => ({
  organisation: one(organisations, {
    fields: [programmesCertification.idOrganisation],
    references: [organisations.id],
  }),
}));

export const insertProgrammeCertificationSchema = createInsertSchema(programmesCertification).omit({
  id: true,
  createdAt: true,
});
export type InsertProgrammeCertification = z.infer<typeof insertProgrammeCertificationSchema>;
export type ProgrammeCertification = typeof programmesCertification.$inferSelect;

// Table: Activités (Codes d'activité des opérateurs)
export const activites = pgTable("activites", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  code: varchar("code").notNull(),
  description: text("description"),
  statut: varchar("statut", { enum: ["actif", "inactif"] })
    .notNull()
    .default("actif"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const activitesRelations = relations(activites, ({ one }) => ({
  organisation: one(organisations, {
    fields: [activites.idOrganisation],
    references: [organisations.id],
  }),
}));

export const insertActiviteSchema = createInsertSchema(activites).omit({
  id: true,
  createdAt: true,
});
export type InsertActivite = z.infer<typeof insertActiviteSchema>;
export type Activite = typeof activites.$inferSelect;

// Table: Types de Non-Conformité
export const typesNonConformite = pgTable("types_non_conformite", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  nom: varchar("nom").notNull(),
  description: text("description"),
  statut: varchar("statut", { enum: ["actif", "inactif"] })
    .notNull()
    .default("actif"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const typesNonConformiteRelations = relations(typesNonConformite, ({ one }) => ({
  organisation: one(organisations, {
    fields: [typesNonConformite.idOrganisation],
    references: [organisations.id],
  }),
}));

export const insertTypeNonConformiteSchema = createInsertSchema(typesNonConformite).omit({
  id: true,
  createdAt: true,
});
export type InsertTypeNonConformite = z.infer<typeof insertTypeNonConformiteSchema>;
export type TypeNonConformite = typeof typesNonConformite.$inferSelect;

// Table: Laboratoires
export const laboratoires = pgTable("laboratoires", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  nom: varchar("nom").notNull(),
  adresse: text("adresse"),
  telephone: varchar("telephone"),
  email: varchar("email"),
  statut: varchar("statut", { enum: ["actif", "inactif"] })
    .notNull()
    .default("actif"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const laboratoiresRelations = relations(laboratoires, ({ one }) => ({
  organisation: one(organisations, {
    fields: [laboratoires.idOrganisation],
    references: [organisations.id],
  }),
}));

export const insertLaboratoireSchema = createInsertSchema(laboratoires).omit({
  id: true,
  createdAt: true,
});
export type InsertLaboratoire = z.infer<typeof insertLaboratoireSchema>;
export type Laboratoire = typeof laboratoires.$inferSelect;

// ============================================================
// AUDIT MANAGEMENT TABLES
// ============================================================

// Table: Auditeurs
export const auditeurs = pgTable("auditeurs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  userId: varchar("user_id").references(() => users.id, { onDelete: "set null" }),
  code: varchar("code").notNull(),
  nom: varchar("nom").notNull(),
  prenom: varchar("prenom").notNull(),
  adresse: text("adresse").notNull(),
  telephone: varchar("telephone").notNull(),
  courriel: varchar("courriel").notNull(),
  nomUtilisateur: varchar("nom_utilisateur").notNull(),
  imageUrl: varchar("image_url"),
  statut: varchar("statut", { enum: ["actif", "inactif"] })
    .notNull()
    .default("actif"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const auditeursRelations = relations(auditeurs, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [auditeurs.idOrganisation],
    references: [organisations.id],
  }),
  user: one(users, {
    fields: [auditeurs.userId],
    references: [users.id],
  }),
  auditAuditeurs: many(auditsAuditeurs),
  mouvements: many(mouvementsAuditeur),
  kilometrages: many(kilometrageAuditeur),
}));

export const insertAuditeurSchema = createInsertSchema(auditeurs).omit({
  id: true,
  createdAt: true,
}).extend({
  idOrganisation: z.string().optional(),
});
export type InsertAuditeur = z.infer<typeof insertAuditeurSchema>;
export type Auditeur = typeof auditeurs.$inferSelect;

export const createAuditeurWithAccountSchema = z.object({
  code: z.string().min(1, "Le code est requis"),
  nomComplet: z.string().min(1, "Le nom complet est requis"),
  adresse: z.string().min(1, "L'adresse est requise"),
  courriel: z.string().email("Email invalide"),
  telephone: z.string().min(1, "Le numéro de téléphone est requis"),
  nomUtilisateur: z.string().min(1, "Le nom d'utilisateur est requis"),
  password: z.string().min(6, "Le mot de passe doit contenir au moins 6 caractères"),
  statut: z.enum(["actif", "inactif"]).default("actif"),
  imageUrl: z.string().optional(),
  idOrganisation: z.string().optional(),
});
export type CreateAuditeurWithAccount = z.infer<typeof createAuditeurWithAccountSchema>;

// Table: TypesAudit
export const typesAudit = pgTable("types_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  typeAudit: varchar("type_audit").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const typesAuditRelations = relations(typesAudit, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [typesAudit.idOrganisation],
    references: [organisations.id],
  }),
  operateurs: many(operateurs),
  audits: many(audits),
}));

export const insertTypeAuditSchema = createInsertSchema(typesAudit).omit({
  id: true,
  createdAt: true,
}).extend({
  idOrganisation: z.string().optional(),
});
export type InsertTypeAudit = z.infer<typeof insertTypeAuditSchema>;
export type TypeAudit = typeof typesAudit.$inferSelect;

// Table: Opérateurs
export const operateurs = pgTable("operateurs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  riskLevel: varchar("risk_level").notNull(),
  code: varchar("code").notNull(),
  nomOperateur: varchar("nom_operateur").notNull(),
  governorate: varchar("governorate"),
  adresse: text("adresse").notNull(),
  city: varchar("city").notNull(),
  zipCode: varchar("zip_code"),
  courriel: varchar("courriel").notNull(),
  telephone: varchar("telephone").notNull(),
  fax: varchar("fax"),
  dateSignatureContrat: timestamp("date_signature_contrat"),
  idTypeAudit: varchar("id_type_audit").references(() => typesAudit.id),
  certificateProgramme: varchar("certificate_programme").notNull(),
  activites: text("activites").array().notNull().default([]),
  alreadyCertified: varchar("already_certified", { enum: ["yes", "no"] }).notNull(),
  deliberationRequested: varchar("deliberation_requested", { enum: ["yes", "no"] }),
  statutPaiement: varchar("statut_paiement", { enum: ["Payé", "Partiel", "En attente"] }).default("En attente"),
  montantTotal: decimal("montant_total", { precision: 10, scale: 2 }).default("0"),
  montantPaye: decimal("montant_paye", { precision: 10, scale: 2 }).default("0"),
  createdAt: timestamp("created_at").defaultNow(),
}, (table) => ({
  uniqueCodePerOrg: unique().on(table.code, table.idOrganisation),
}));

export const operateursRelations = relations(operateurs, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [operateurs.idOrganisation],
    references: [organisations.id],
  }),
  typeAudit: one(typesAudit, {
    fields: [operateurs.idTypeAudit],
    references: [typesAudit.id],
  }),
  sites: many(sitesAudit),
  audits: many(audits),
}));

export const insertOperateurSchema = createInsertSchema(operateurs)
  .omit({
    id: true,
    createdAt: true,
  })
  .extend({
    idOrganisation: z.string().optional(),
    riskLevel: z.string().min(1, "Risk Level is required"),
    code: z.string().min(1, "Code is required"),
    nomOperateur: z.string().min(1, "Name is required"),
    governorate: z.string().optional().nullable(),
    adresse: z.string().min(1, "Address is required"),
    city: z.string().min(1, "City is required"),
    zipCode: z.string().optional().nullable(),
    courriel: z.string().email("Invalid email").min(1, "Email is required"),
    telephone: z.string().min(1, "Phone number is required"),
    fax: z.string().optional().nullable(),
    dateSignatureContrat: z.coerce.date().optional().nullable(),
    idTypeAudit: z.string().optional().nullable(),
    certificateProgramme: z.string().min(1, "Certificate Programme is required"),
    activites: z.array(z.string()).min(1, "Au moins une activité est requise"),
    alreadyCertified: z.enum(["yes", "no"], { required_error: "Already certified operator is required" }),
    deliberationRequested: z.enum(["yes", "no"]).optional().nullable(),
    statutPaiement: z.enum(["Payé", "Partiel", "En attente"]).optional().nullable(),
    montantTotal: z.coerce.number().min(0, "Le montant total doit être positif").optional().nullable(),
    montantPaye: z.coerce.number().min(0, "Le montant payé doit être positif").optional().nullable(),
  });
export type InsertOperateur = z.infer<typeof insertOperateurSchema>;
export type Operateur = typeof operateurs.$inferSelect;

// Table: SitesAudit
export const sitesAudit = pgTable("sites_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  idOperateur: varchar("id_operateur")
    .notNull()
    .references(() => operateurs.id, { onDelete: "cascade" }),
  nomSite: varchar("nom_site").notNull(),
  adresse: text("adresse"),
  province: varchar("province"),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const sitesAuditRelations = relations(sitesAudit, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [sitesAudit.idOrganisation],
    references: [organisations.id],
  }),
  operateur: one(operateurs, {
    fields: [sitesAudit.idOperateur],
    references: [operateurs.id],
  }),
  audits: many(audits),
}));

export const insertSiteAuditSchema = createInsertSchema(sitesAudit)
  .omit({
    id: true,
    createdAt: true,
  })
  .extend({
    idOrganisation: z.string().optional(),
    latitude: z.coerce.string().optional().nullable(),
    longitude: z.coerce.string().optional().nullable(),
  });
export type InsertSiteAudit = z.infer<typeof insertSiteAuditSchema>;
export type SiteAudit = typeof sitesAudit.$inferSelect;

// Table: Audits
export const audits = pgTable("audits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  code: varchar("code").notNull(),
  idOperateur: varchar("id_operateur")
    .notNull()
    .references(() => operateurs.id, { onDelete: "cascade" }),
  idSiteAudit: varchar("id_site_audit").references(() => sitesAudit.id, { onDelete: "cascade" }),
  idTypeAudit: varchar("id_type_audit").references(() => typesAudit.id),
  echantillonnage: text("echantillonnage"),
  nombreEchantillons: integer("nombre_echantillons"),
  produit: varchar("produit"),
  laboratoire: varchar("laboratoire", {
    enum: ["AGQ Maroc", "LC2A", "CLIC LAB", "AGQ Maroc - LC2A - CLIC LAB"],
  }),
  substanceRecherche: varchar("substance_recherche"),
  multiresidue: varchar("multiresidue", { enum: ["oui", "non"] }),
  dateEchantillonnage: timestamp("date_echantillonnage"),
  typeEchantillon: varchar("type_echantillon", { enum: ["ppca", "auditeur"] }),
  dateAudit: timestamp("date_audit").notNull(),
  typeInspection: varchar("type_inspection", {
    enum: ["Phase initiale", "Surveillance", "Investigation", "Additionnel"],
  }),
  typeVisite: varchar("type_visite", {
    enum: ["A", "NA"],
  }),
  statutAudit: varchar("statut_audit", {
    enum: ["new operator", "variation", "phase de surveillance", "investigation"],
  })
    .notNull()
    .default("new operator"),
  imageUrl: text("image_url"),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
  observations: text("observations"),
  sampling: text("sampling"),
  simple: text("simple"),
  numberOfSamples: text("number_of_samples"),
  product: text("product"),
  laboratory: text("laboratory_text"),
  dateExecution: timestamp("date_execution"),
  reviewerUserIds: text("reviewer_user_ids").array(),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const auditsRelations = relations(audits, ({ one, many }) => ({
  organisation: one(organisations, {
    fields: [audits.idOrganisation],
    references: [organisations.id],
  }),
  operateur: one(operateurs, {
    fields: [audits.idOperateur],
    references: [operateurs.id],
  }),
  siteAudit: one(sitesAudit, {
    fields: [audits.idSiteAudit],
    references: [sitesAudit.id],
  }),
  typeAudit: one(typesAudit, {
    fields: [audits.idTypeAudit],
    references: [typesAudit.id],
  }),
  photos: many(photosAudit),
  auditAuditeurs: many(auditsAuditeurs),
}));

// Junction Table: Audits-Auditeurs (Many-to-Many)
export const auditsAuditeurs = pgTable("audits_auditeurs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idAudit: varchar("id_audit")
    .notNull()
    .references(() => audits.id, { onDelete: "cascade" }),
  idAuditeur: varchar("id_auditeur")
    .notNull()
    .references(() => auditeurs.id, { onDelete: "cascade" }),
  createdAt: timestamp("created_at").defaultNow(),
});

export const auditsAuditeursRelations = relations(auditsAuditeurs, ({ one }) => ({
  audit: one(audits, {
    fields: [auditsAuditeurs.idAudit],
    references: [audits.id],
  }),
  auditeur: one(auditeurs, {
    fields: [auditsAuditeurs.idAuditeur],
    references: [auditeurs.id],
  }),
}));

export const insertAuditSchema = createInsertSchema(audits)
  .omit({
    id: true,
    createdAt: true,
    updatedAt: true,
  })
  .extend({
    idOrganisation: z.string().optional(),
    code: z.string().min(1, "Le code de l'audit est requis"),
    idOperateur: z.string().min(1, "L'opérateur est requis"),
    idSiteAudit: z.string().optional().nullable(),
    idTypeAudit: z.string().optional().nullable(),
    echantillonnage: z.string().optional().nullable(),
    nombreEchantillons: z.coerce.number().int().positive("Le nombre d'échantillons doit être positif").optional().nullable(),
    laboratoire: z.string().optional().nullable(),
    dateAudit: z.coerce.date(),
    typeInspection: z.enum(["Phase initiale", "Surveillance", "Investigation", "Additionnel"], { required_error: "Le type d'inspection est requis" }),
    typeVisite: z.enum(["A", "NA"], { required_error: "Le type de visite est requis" }),
    statutAudit: z.enum(["new operator", "variation", "phase de surveillance", "investigation"]).default("new operator"),
    imageUrl: z.union([z.string().url("URL invalide"), z.literal(""), z.null()]).optional(),
    latitude: z.coerce.string().optional().nullable(),
    longitude: z.coerce.string().optional().nullable(),
    observations: z.string().optional().nullable(),
    sampling: z.string().optional().nullable(),
  });
export type InsertAudit = z.infer<typeof insertAuditSchema>;
export type Audit = typeof audits.$inferSelect;

export const createAuditWithAuditeursSchema = insertAuditSchema.extend({
  idAuditeurs: z.array(z.string()).min(1, "Au moins un auditeur est requis"),
  reviewerUserIds: z.array(z.string()).length(1, "Un reviewer est requis"),
});
export type CreateAuditWithAuditeurs = z.infer<typeof createAuditWithAuditeursSchema>;

// Schema for updating audits - allows partial updates and nullable optional fields
export const updateAuditWithAuditeursSchema = insertAuditSchema.partial().extend({
  idAuditeurs: z.array(z.string()).optional(),
  reviewerUserIds: z.array(z.string()).length(1, "Un reviewer est requis"),
  // Override required fields to still be required for updates
  code: z.string().min(1),
  idOperateur: z.string(),
  dateAudit: z.coerce.date(),
  statutAudit: z.enum(["new operator", "variation", "phase de surveillance", "investigation"]),
  typeInspection: z.enum(["Phase initiale", "Surveillance", "Investigation", "Additionnel"]).optional(),
  typeVisite: z.enum(["A", "NA"]).optional(),
});
export type UpdateAuditWithAuditeurs = z.infer<typeof updateAuditWithAuditeursSchema>;

export const insertAuditAuditeurSchema = createInsertSchema(auditsAuditeurs).omit({
  id: true,
  createdAt: true,
});
export type InsertAuditAuditeur = z.infer<typeof insertAuditAuditeurSchema>;
export type AuditAuditeur = typeof auditsAuditeurs.$inferSelect;

export const updateAuditStatusSchema = z.object({
  statutAudit: z.enum(["new operator", "variation", "phase de surveillance", "investigation"]),
  latitude: z.coerce.number().refine((val) => Number.isFinite(val), {
    message: "Latitude must be a valid number"
  }).transform((val) => val.toString()).optional(),
  longitude: z.coerce.number().refine((val) => Number.isFinite(val), {
    message: "Longitude must be a valid number"
  }).transform((val) => val.toString()).optional(),
  observations: z.string().max(5000).optional(),
  dateExecution: z.coerce.date().optional(),
});
export type UpdateAuditStatus = z.infer<typeof updateAuditStatusSchema>;

// Table: PhotosAudit
export const photosAudit = pgTable("photos_audit", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idAudit: varchar("id_audit")
    .notNull()
    .references(() => audits.id, { onDelete: "cascade" }),
  lienPhoto: text("lien_photo").notNull(),
  description: text("description"),
  dateHeure: timestamp("date_heure").notNull().defaultNow(),
  latitude: decimal("latitude", { precision: 10, scale: 7 }),
  longitude: decimal("longitude", { precision: 10, scale: 7 }),
});

export const photosAuditRelations = relations(photosAudit, ({ one }) => ({
  audit: one(audits, {
    fields: [photosAudit.idAudit],
    references: [audits.id],
  }),
}));

export const insertPhotoAuditSchema = createInsertSchema(photosAudit).omit({
  id: true,
  dateHeure: true,
});
export type InsertPhotoAudit = z.infer<typeof insertPhotoAuditSchema>;
export type PhotoAudit = typeof photosAudit.$inferSelect;

// Table: MouvementsAuditeur (GPS Tracking)
export const mouvementsAuditeur = pgTable(
  "mouvements_auditeur",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    idAuditeur: varchar("id_auditeur")
      .notNull()
      .references(() => auditeurs.id, { onDelete: "cascade" }),
    latitude: decimal("latitude", { precision: 10, scale: 7 }).notNull(),
    longitude: decimal("longitude", { precision: 10, scale: 7 }).notNull(),
    dateHeure: timestamp("date_heure").notNull().defaultNow(),
  },
  (table) => [
    index("idx_mouvements_auditeur_date").on(table.idAuditeur, table.dateHeure),
  ]
);

export const mouvementsAuditeurRelations = relations(
  mouvementsAuditeur,
  ({ one }) => ({
    auditeur: one(auditeurs, {
      fields: [mouvementsAuditeur.idAuditeur],
      references: [auditeurs.id],
    }),
  })
);

export const insertMouvementAuditeurSchema = createInsertSchema(
  mouvementsAuditeur
).omit({
  id: true,
  dateHeure: true,
});
export type InsertMouvementAuditeur = z.infer<
  typeof insertMouvementAuditeurSchema
>;
export type MouvementAuditeur = typeof mouvementsAuditeur.$inferSelect;

// Table: KilometrageAuditeur (Distance Summary)
export const kilometrageAuditeur = pgTable(
  "kilometrage_auditeur",
  {
    id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
    idAuditeur: varchar("id_auditeur")
      .notNull()
      .references(() => auditeurs.id, { onDelete: "cascade" }),
    semaine: integer("semaine"),
    mois: integer("mois"),
    annee: integer("annee").notNull(),
    distanceTotale: decimal("distance_totale", {
      precision: 10,
      scale: 2,
    }).notNull(),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => [
    index("idx_kilometrage_periode").on(
      table.idAuditeur,
      table.annee,
      table.mois,
      table.semaine
    ),
  ]
);

export const kilometrageAuditeurRelations = relations(
  kilometrageAuditeur,
  ({ one }) => ({
    auditeur: one(auditeurs, {
      fields: [kilometrageAuditeur.idAuditeur],
      references: [auditeurs.id],
    }),
  })
);

export const insertKilometrageAuditeurSchema = createInsertSchema(
  kilometrageAuditeur
).omit({
  id: true,
  createdAt: true,
});
export type InsertKilometrageAuditeur = z.infer<
  typeof insertKilometrageAuditeurSchema
>;
export type KilometrageAuditeur = typeof kilometrageAuditeur.$inferSelect;

// ============================================================
// REVIEW TABLE (Audit Deadline Tracking)
// ============================================================

export const reviews = pgTable("reviews", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  idOrganisation: varchar("id_organisation")
    .notNull()
    .references(() => organisations.id, { onDelete: "cascade" }),
  idAudit: varchar("id_audit")
    .notNull()
    .references(() => audits.id, { onDelete: "cascade" }),
  idAuditeur: varchar("id_auditeur")
    .notNull()
    .references(() => auditeurs.id, { onDelete: "cascade" }),
  idReviewer: varchar("id_reviewer")
    .references(() => auditeurs.id, { onDelete: "set null" }),
  reviewerUserId: varchar("reviewer_user_id")
    .references(() => users.id, { onDelete: "set null" }),
  
  dateFinAudit: timestamp("date_fin_audit").notNull(),
  
  typeObservation: varchar("type_observation", {
    enum: ["AucunNC", "InobservationNCMineure", "IrregulariteInfraction"],
  }),
  noteObservation: text("note_observation"),
  
  delaiAuditeurJours: integer("delai_auditeur_jours").notNull().default(30),
  dateLimiteDeclarationRapport: timestamp("date_limite_declaration_rapport").notNull(),
  rapportDeclare: varchar("rapport_declare", { enum: ["oui", "non"] })
    .notNull()
    .default("non"),
  dateDeclarationRapport: timestamp("date_declaration_rapport"),
  idProgrammeCertification: varchar("id_programme_certification")
    .references(() => programmesCertification.id, { onDelete: "set null" }),
  statutDelaiAuditeur: varchar("statut_delai_auditeur", {
    enum: ["en_cours", "a_temps", "hors_delai"],
  })
    .notNull()
    .default("en_cours"),
  
  delaiReviewerJours: integer("delai_reviewer_jours"),
  dateDebutTimerReviewer: timestamp("date_debut_timer_reviewer"),
  dateLimiteReview: timestamp("date_limite_review"),
  dateRealisationReview: timestamp("date_realisation_review"),
  commentaireReviewer: text("commentaire_reviewer"),
  rapportReviewerPath: varchar("rapport_reviewer_path", { length: 500 }),
  rapportReviewerName: varchar("rapport_reviewer_name", { length: 255 }),
  decisionFinalePath: varchar("decision_finale_path", { length: 500 }),
  decisionFinaleName: varchar("decision_finale_name", { length: 255 }),
  reviewerName: varchar("reviewer_name", { length: 255 }),
  statutDelaiReviewer: varchar("statut_delai_reviewer", {
    enum: ["en_attente", "en_cours", "a_temps", "hors_delai"],
  })
    .notNull()
    .default("en_attente"),
  
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const reviewsRelations = relations(reviews, ({ one }) => ({
  organisation: one(organisations, {
    fields: [reviews.idOrganisation],
    references: [organisations.id],
  }),
  audit: one(audits, {
    fields: [reviews.idAudit],
    references: [audits.id],
  }),
  auditeur: one(auditeurs, {
    fields: [reviews.idAuditeur],
    references: [auditeurs.id],
  }),
  reviewer: one(auditeurs, {
    fields: [reviews.idReviewer],
    references: [auditeurs.id],
  }),
  programmeCertification: one(programmesCertification, {
    fields: [reviews.idProgrammeCertification],
    references: [programmesCertification.id],
  }),
}));

export const insertReviewSchema = createInsertSchema(reviews).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  idOrganisation: z.string().optional(),
  dateFinAudit: z.coerce.date(),
  typeObservation: z.enum(["AucunNC", "InobservationNCMineure", "IrregulariteInfraction"]).optional().nullable(),
  noteObservation: z.string().max(5000).optional().nullable(),
  delaiAuditeurJours: z.number().int().positive().default(30),
  dateLimiteDeclarationRapport: z.coerce.date(),
  rapportDeclare: z.enum(["oui", "non"]).default("non"),
  dateDeclarationRapport: z.coerce.date().optional().nullable(),
  statutDelaiAuditeur: z.enum(["en_cours", "a_temps", "hors_delai"]).default("en_cours"),
  delaiReviewerJours: z.number().int().positive().optional().nullable(),
  dateDebutTimerReviewer: z.coerce.date().optional().nullable(),
  dateLimiteReview: z.coerce.date().optional().nullable(),
  dateRealisationReview: z.coerce.date().optional().nullable(),
  commentaireReviewer: z.string().max(5000).optional().nullable(),
  reviewerUserId: z.string().optional().nullable(),
  reviewerName: z.string().max(255).optional().nullable(),
  statutDelaiReviewer: z.enum(["en_attente", "en_cours", "a_temps", "hors_delai"]).default("en_attente"),
});
export type InsertReview = z.infer<typeof insertReviewSchema>;
export type Review = typeof reviews.$inferSelect;

export const updateReviewAuditeurSchema = z.object({
  rapportDeclare: z.enum(["oui", "non"]),
  typeObservation: z.enum(["AucunNC", "InobservationNCMineure", "IrregulariteInfraction"]).optional().nullable(),
  noteObservation: z.string().max(5000).optional().nullable(),
});
export type UpdateReviewAuditeur = z.infer<typeof updateReviewAuditeurSchema>;

export const updateReviewReviewerSchema = z.object({
  commentaireReviewer: z.string().max(5000),
  dateRealisationReview: z.coerce.date().optional(),
  rapportReviewerPath: z.string().max(500).optional(),
  rapportReviewerName: z.string().max(255).optional(),
  decisionFinalePath: z.string().max(500).optional(),
  decisionFinaleName: z.string().max(255).optional(),
});
export type UpdateReviewReviewer = z.infer<typeof updateReviewReviewerSchema>;
