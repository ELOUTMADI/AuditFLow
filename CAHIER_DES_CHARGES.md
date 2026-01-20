# Cahier des Charges - Application de Gestion des Audits

## 1. Presentation Generale

### 1.1 Objectif
Application web multi-tenant de gestion complete du cycle de vie des audits terrain. Le systeme permet le suivi des auditeurs, la collecte de photos geolocalisees, et la gestion des workflows d'audit avec suivi des delais.

### 1.2 Utilisateurs Cibles
- **Administrateurs (Super Admin/Admin)** : Gestion du systeme depuis interfaces desktop
- **Auditeurs** : Execution des audits sur le terrain via interfaces mobiles
- **Reviewers** : Validation et commentaires sur les rapports d'audit

---

## 2. Architecture des Roles

### 2.1 Hierarchie des Roles (5 niveaux)

| Role | Niveau | Responsabilites |
|------|--------|-----------------|
| **Developpeur** | 1 | Creation des comptes super_admin via SQL, maintenance systeme |
| **Super Admin** | 2 | Gestion complete d'une organisation (auditeurs, operateurs, audits) |
| **Admin** | 3 | Gestion operationnelle (audits, sites, references) |
| **Auditeur** | 4 | Execution des audits terrain, soumission des rapports |
| **Reviewer** | 5 | Validation des rapports, ajout de commentaires |

### 2.2 Isolation Multi-Tenant
- Chaque utilisateur est isole dans son organisation
- Les donnees ne sont jamais partagees entre organisations
- Filtrage automatique par `idOrganisation` sur toutes les requetes

---

## 3. Fonctionnalites

### 3.1 Module Authentification
- Connexion par email/mot de passe
- Hashage bcrypt (12 rounds)
- Sessions stockees en base PostgreSQL (7 jours TTL)
- Gestion des roles et permissions

### 3.2 Module Gestion des Auditeurs
- Creation de comptes auditeur avec credentials
- Profil complet (nom, prenom, telephone, email, adresse)
- Statut actif/inactif
- Photo de profil optionnelle

### 3.3 Module Gestion des Operateurs
- Fiche operateur complete :
  - Code unique par organisation
  - Raison sociale, adresse, contact
  - Niveau de risque
  - Programme de certification
  - Activites (multi-selection)
  - Statut de certification
  - Gestion des paiements (total, paye, statut)

### 3.4 Module Gestion des Sites
- Sites rattaches aux operateurs
- Coordonnees GPS (latitude, longitude)
- Adresse et province

### 3.5 Module Gestion des Audits
- **Planification** :
  - Code auto-genere (AUD-0001, AUD-0002...)
  - Date d'inspection (mois/annee uniquement)
  - Affectation d'un ou plusieurs auditeurs
  - Affectation d'un reviewer
  - Type d'inspection (Phase initiale, Surveillance, Investigation, Additionnel)
  - Type de visite (A, NA)
  - Statut (new operator, variation, surveillance, investigation)

- **Execution** :
  - Date d'execution reelle
  - Observations (max 5000 caracteres)
  - Capture de photos geolocalisees
  - Selection du type d'observation (obligatoire)
  - Note d'observation (obligatoire si observation selectionnee)

- **Echantillonnage** :
  - Type (PPCA, Auditeur)
  - Nombre d'echantillons
  - Produit analyse
  - Laboratoire (AGQ Maroc, LC2A, CLIC LAB, combine)
  - Substance recherchee
  - Multiresidue (oui/non)

### 3.6 Module Suivi des Delais (Reviews)
- **Delai Auditeur** :
  - Calcul automatique selon type d'observation :
    - NC : 30 jours
    - Inobservation : 20 jours
    - Irregularite/Infraction : 4 jours
  - Tolerance de 15 jours apres fin du mois
  - Exception decembre : 31 decembre
  - Exception janvier : fin du mois uniquement

- **Delai Reviewer** :
  - Demarre quand le rapport est declare
  - Calcul selon type d'observation :
    - NC/Inobservation : 20 jours
    - Irregularite/Infraction : 3 jours
    - Autres : 30 jours

- **Statuts** :
  - en_cours / a_temps / hors_delai (auditeur)
  - en_attente / en_cours / a_temps / hors_delai (reviewer)

- **Pieces jointes** :
  - Rapport reviewer (PDF)
  - Decision finale (PDF)

### 3.7 Module Photos
- Upload vers Object Storage (S3 compatible)
- Metadonnees GPS (latitude, longitude)
- Horodatage automatique
- Telechargement securise via URLs signees (1h TTL)

### 3.8 Module References (Donnees de base)
- Programmes de certification
- Types d'audit
- Types de non-conformite
- Activites
- Laboratoires

### 3.9 Interface Auditeur (Mobile-First)
- Dashboard avec statistiques :
  - Audits a venir
  - En attente de rapport
  - En retard
  - Termines
- Filtres par type et annee
- Cartes d'audit avec indicateurs visuels
- Sections repliables
- Navigation mobile fixe en bas

---

## 4. Schema de Base de Donnees

### 4.1 Diagramme Entite-Relation

```
┌─────────────────┐
│  organisations  │
├─────────────────┤
│ id (PK)         │
│ nom             │
│ description     │
│ statut          │
└────────┬────────┘
         │
         │ 1:N
         ▼
┌─────────────────┐      ┌─────────────────┐
│     users       │      │   auditeurs     │
├─────────────────┤      ├─────────────────┤
│ id (PK)         │◄────►│ id (PK)         │
│ idOrganisation  │      │ idOrganisation  │
│ email           │      │ userId (FK)     │
│ passwordHash    │      │ code            │
│ role            │      │ nom, prenom     │
│ statut          │      │ contact         │
└─────────────────┘      └────────┬────────┘
                                  │
                                  │ N:M
                                  ▼
┌─────────────────┐      ┌──────────────────┐      ┌─────────────────┐
│   operateurs    │      │ audits_auditeurs │      │     audits      │
├─────────────────┤      ├──────────────────┤      ├─────────────────┤
│ id (PK)         │      │ id (PK)          │      │ id (PK)         │
│ idOrganisation  │      │ idAudit (FK)     │◄────►│ idOrganisation  │
│ code            │      │ idAuditeur (FK)  │      │ code            │
│ nomOperateur    │      └──────────────────┘      │ idOperateur(FK) │
│ riskLevel       │                                │ idSiteAudit(FK) │
│ certificateProg │◄───────────────────────────────│ dateAudit       │
│ activites[]     │                                │ statutAudit     │
└────────┬────────┘                                │ dateExecution   │
         │                                         └────────┬────────┘
         │ 1:N                                              │
         ▼                                                  │ 1:N
┌─────────────────┐                                         ▼
│   sites_audit   │                                ┌─────────────────┐
├─────────────────┤                                │   photos_audit  │
│ id (PK)         │                                ├─────────────────┤
│ idOperateur(FK) │                                │ id (PK)         │
│ nomSite         │                                │ idAudit (FK)    │
│ latitude        │                                │ lienPhoto       │
│ longitude       │                                │ latitude        │
└─────────────────┘                                │ longitude       │
                                                   └─────────────────┘

┌─────────────────┐
│     reviews     │
├─────────────────┤
│ id (PK)         │
│ idOrganisation  │
│ idAudit (FK)    │────────► audits
│ idAuditeur (FK) │────────► auditeurs
│ reviewerUserId  │────────► users
│ typeObservation │
│ noteObservation │
│ delaiAuditeur   │
│ rapportDeclare  │
│ statuts...      │
└─────────────────┘
```

### 4.2 Tables Detaillees

#### 4.2.1 Table `organisations`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| nom | VARCHAR | Nom unique de l'organisation |
| description | TEXT | Description optionnelle |
| statut | ENUM | actif, inactif, suspendu |
| created_at | TIMESTAMP | Date de creation |

#### 4.2.2 Table `users`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_organisation | VARCHAR | FK vers organisations |
| email | VARCHAR | Email unique |
| password_hash | VARCHAR | Hash bcrypt |
| first_name | VARCHAR | Prenom |
| last_name | VARCHAR | Nom |
| role | ENUM | super_admin, admin, auditeur, reviewer |
| statut | ENUM | actif, inactif, invite |

#### 4.2.3 Table `auditeurs`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_organisation | VARCHAR | FK vers organisations |
| user_id | VARCHAR | FK vers users (nullable) |
| code | VARCHAR | Code unique auditeur |
| nom | VARCHAR | Nom de famille |
| prenom | VARCHAR | Prenom |
| adresse | TEXT | Adresse complete |
| telephone | VARCHAR | Numero de telephone |
| courriel | VARCHAR | Email |
| statut | ENUM | actif, inactif |

#### 4.2.4 Table `operateurs`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_organisation | VARCHAR | FK vers organisations |
| code | VARCHAR | Code operateur unique/org |
| nom_operateur | VARCHAR | Raison sociale |
| risk_level | VARCHAR | Niveau de risque |
| adresse | TEXT | Adresse complete |
| city | VARCHAR | Ville |
| governorate | VARCHAR | Gouvernorat/Province |
| courriel | VARCHAR | Email contact |
| telephone | VARCHAR | Telephone |
| certificate_programme | VARCHAR | Programme certification |
| activites | TEXT[] | Liste des activites |
| already_certified | ENUM | yes, no |
| statut_paiement | ENUM | Paye, Partiel, En attente |
| montant_total | DECIMAL | Montant total du |
| montant_paye | DECIMAL | Montant deja paye |

#### 4.2.5 Table `sites_audit`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_organisation | VARCHAR | FK vers organisations |
| id_operateur | VARCHAR | FK vers operateurs |
| nom_site | VARCHAR | Nom du site |
| adresse | TEXT | Adresse |
| province | VARCHAR | Province/Region |
| latitude | DECIMAL(10,7) | Coordonnee GPS |
| longitude | DECIMAL(10,7) | Coordonnee GPS |

#### 4.2.6 Table `audits`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_organisation | VARCHAR | FK vers organisations |
| code | VARCHAR | Code auto-genere (AUD-####) |
| id_operateur | VARCHAR | FK vers operateurs |
| id_site_audit | VARCHAR | FK vers sites_audit |
| id_type_audit | VARCHAR | FK vers types_audit |
| date_audit | TIMESTAMP | Date prevue (mois/annee) |
| date_execution | TIMESTAMP | Date reelle d'execution |
| type_inspection | ENUM | Phase initiale, Surveillance... |
| type_visite | ENUM | A, NA |
| statut_audit | ENUM | new operator, variation... |
| observations | TEXT | Notes de l'auditeur |
| echantillonnage | TEXT | Type d'echantillonnage |
| nombre_echantillons | INTEGER | Nombre d'echantillons |
| produit | VARCHAR | Produit analyse |
| laboratoire | ENUM | Laboratoire selectionne |
| reviewer_user_ids | TEXT[] | IDs des reviewers |

#### 4.2.7 Table `audits_auditeurs` (Junction)
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_audit | VARCHAR | FK vers audits |
| id_auditeur | VARCHAR | FK vers auditeurs |

#### 4.2.8 Table `photos_audit`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_audit | VARCHAR | FK vers audits |
| lien_photo | TEXT | Chemin vers le fichier |
| description | TEXT | Description optionnelle |
| date_heure | TIMESTAMP | Date/heure de capture |
| latitude | DECIMAL(10,7) | Coordonnee GPS |
| longitude | DECIMAL(10,7) | Coordonnee GPS |

#### 4.2.9 Table `reviews`
| Colonne | Type | Description |
|---------|------|-------------|
| id | VARCHAR (UUID) | Cle primaire |
| id_organisation | VARCHAR | FK vers organisations |
| id_audit | VARCHAR | FK vers audits |
| id_auditeur | VARCHAR | FK vers auditeurs |
| reviewer_user_id | VARCHAR | FK vers users |
| date_fin_audit | TIMESTAMP | Date execution de l'audit |
| type_observation | ENUM | AucunNC, InobservationNCMineure, IrregulariteInfraction |
| note_observation | TEXT | Notes (max 5000 car.) |
| delai_auditeur_jours | INTEGER | Nombre de jours accorde |
| date_limite_declaration_rapport | TIMESTAMP | Deadline auditeur |
| rapport_declare | ENUM | oui, non |
| date_declaration_rapport | TIMESTAMP | Date de declaration |
| id_programme_certification | VARCHAR | FK vers programmes |
| statut_delai_auditeur | ENUM | en_cours, a_temps, hors_delai |
| delai_reviewer_jours | INTEGER | Nombre de jours reviewer |
| date_limite_review | TIMESTAMP | Deadline reviewer |
| commentaire_reviewer | TEXT | Commentaires du reviewer |
| rapport_reviewer_path | VARCHAR | Chemin PDF rapport |
| decision_finale_path | VARCHAR | Chemin PDF decision |
| statut_delai_reviewer | ENUM | en_attente, en_cours, a_temps, hors_delai |

#### 4.2.10 Tables de Reference
- **programmes_certification** : Programmes de certification
- **types_audit** : Types d'audit disponibles
- **types_non_conformite** : Categories de non-conformite
- **activites** : Codes d'activite des operateurs
- **laboratoires** : Laboratoires d'analyse

---

## 5. Regles Metier

### 5.1 Codes Auto-generes
- Format : `AUD-XXXX` (ex: AUD-0001)
- Incrementation sequentielle par organisation
- Zero-padding sur 4 chiffres

### 5.2 Calcul des Deadlines
```
Si mois = Decembre:
    deadline = 31 decembre
Sinon si mois = Janvier:
    deadline = fin janvier
Sinon:
    deadline = fin du mois + 15 jours
```

### 5.3 Statut d'Audit Termine
Un audit est considere "termine" uniquement si :
- `dateExecution` est renseignee
- ET `rapportDeclare` = "oui"

### 5.4 Obligation de Note d'Observation
Si `typeObservation` est selectionne, alors `noteObservation` devient obligatoire (max 5000 caracteres).

### 5.5 Programme de Certification Obligatoire
Le champ `idProgrammeCertification` est obligatoire pour tous les audits.

---

## 6. Technologies Utilisees

### 6.1 Frontend
- React 18 avec TypeScript
- Vite (build tool)
- Tailwind CSS + shadcn/ui
- TanStack Query (gestion d'etat serveur)
- Wouter (routing)

### 6.2 Backend
- Node.js avec Express
- TypeScript
- Drizzle ORM
- PostgreSQL (Neon)

### 6.3 Stockage
- Replit Object Storage (S3 compatible)
- URLs signees pour telechargement securise

### 6.4 Authentification
- Sessions PostgreSQL
- Bcrypt pour hashage
- Cookies securises

---

## 7. API Endpoints Principaux

### 7.1 Authentification
| Methode | Endpoint | Description |
|---------|----------|-------------|
| POST | /api/auth/login | Connexion |
| POST | /api/auth/logout | Deconnexion |
| GET | /api/auth/user | Utilisateur courant |

### 7.2 Gestion Admin
| Methode | Endpoint | Description |
|---------|----------|-------------|
| GET/POST | /api/auditeurs | Liste/Creation auditeurs |
| GET/POST | /api/operateurs | Liste/Creation operateurs |
| GET/POST | /api/sites | Liste/Creation sites |
| GET/POST | /api/audits | Liste/Creation audits |
| GET | /api/reviews | Liste des reviews |
| GET | /api/reviews/:id/details | Details complets review |

### 7.3 Interface Auditeur
| Methode | Endpoint | Description |
|---------|----------|-------------|
| GET | /api/auditeurs/me/audits | Mes audits |
| GET | /api/auditeurs/me/audits/:id | Detail d'un audit |
| PATCH | /api/auditeurs/me/audits/:id/execute | Executer un audit |
| PATCH | /api/auditeurs/me/audits/:id/declare-report | Declarer rapport |

### 7.4 Interface Reviewer
| Methode | Endpoint | Description |
|---------|----------|-------------|
| GET | /api/reviewers/me/reviews | Mes reviews |
| PATCH | /api/reviews/:id/submit-review | Soumettre review |

---

## 8. Securite

### 8.1 Authentification
- Mots de passe hashes (bcrypt 12 rounds)
- Sessions securisees (HTTPOnly cookies)
- TTL de 7 jours sur les sessions

### 8.2 Autorisation
- Middleware de verification des roles
- Isolation complete entre organisations
- Validation des permissions a chaque requete

### 8.3 Donnees
- Validation Zod sur toutes les entrees
- Requetes parametrees (pas d'injection SQL)
- URLs signees pour les fichiers (TTL 1h)

---

## 9. Responsive Design

### 9.1 Breakpoints
- Mobile : < 768px
- Desktop : >= 768px

### 9.2 Interface Auditeur
- Navigation mobile fixe en bas
- Cartes compactes sur mobile
- Touch targets minimum 44px
- Scroll horizontal pour filtres

---

*Document genere le 21 janvier 2026*
*Version 1.0*
