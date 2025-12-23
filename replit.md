# Audit Management Application

## Overview

This is a professional audit management web application designed for managing the complete lifecycle of field audits. The system features real-time GPS tracking of auditors, geolocated photo collection, and comprehensive audit workflow management. The application serves two distinct user types: administrators who manage the entire system from desktop interfaces, and auditors who execute audits using mobile devices in the field.

**Key Features:**
- Complete audit lifecycle management (planning, assignment, execution, validation)
- Real-time GPS tracking and movement history for field auditors
- Geolocated photo capture and validation
- Mileage tracking and reporting
- Multi-operator and multi-site support
- Role-based access control (Admin/Auditor)
- **Deadline tracking module (Reviews)** - Monitors report declaration timelines and review processes

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework & Build Tools:**
- React 18 with TypeScript for type safety
- Vite as the build tool and development server
- Wouter for client-side routing (lightweight alternative to React Router)

**UI Component System:**
- shadcn/ui component library (Radix UI primitives) with "new-york" style
- Tailwind CSS for styling with custom design tokens
- Inter font for primary typography, JetBrains Mono for monospace elements
- Responsive design with mobile-first approach for auditor interfaces

**Mobile-First Auditor UI:**
- Fixed bottom navigation bar (MobileNav) for mobile devices
- Responsive breakpoint at 768px (md:)
- Mobile: compact cards, smaller text, pb-20 for nav clearance
- Desktop: larger text, more spacing, pb-6 normal padding
- Touch-friendly tap targets (minimum 44px)
- Horizontal scrolling filter tabs
- Responsive stat cards with click interactions

**State Management:**
- TanStack Query (React Query) for server state management and caching
- React Hook Form with Zod validation for form handling
- Local React state for UI-specific interactions
- Zustand for GPS tracking state with localStorage persistence

**Design Philosophy:**
- Enterprise productivity focus inspired by Linear and Notion
- Dual-context design: powerful desktop admin tools, streamlined mobile auditor interface
- Data density without clutter
- Trust and professionalism for mission-critical business operations
- Mobile-first responsive design for field auditors

### Backend Architecture

**Server Framework:**
- Express.js running on Node.js
- TypeScript for type safety across the full stack
- RESTful API design pattern

**API Structure:**
- `/api/auth/*` - Authentication and user management endpoints
  - POST `/api/auth/login` - Email/password authentication
  - POST `/api/auth/logout` - Session destruction (clears server session)
  - GET `/api/auth/user` - Current user information
- `/api/organisations/*` - Organisation management (Super Admin only)
- `/api/auditeurs/*` - Auditor CRUD operations and real-time positioning
- `/api/operateurs/*` - Operator management
- `/api/sites/*` - Audit site management
- `/api/audits/*` - Audit lifecycle operations
- `/api/types-audit/*` - Audit type management
- `/api/photos/*` - Photo upload and management
- `/api/mouvements/*` - GPS movement tracking
- `/api/kilometrages/*` - Mileage calculation and reporting
- `/api/reviews/*` - Deadline tracking for report declarations and reviews
  - GET `/api/reviews` - List all reviews with audit/auditeur details (admin)
  - GET `/api/reviews/stats` - Dashboard statistics (admin)
  - PATCH `/api/reviews/:id/submit-review` - Submit reviewer comments (admin)
  - GET `/api/auditeurs/me/audits/:id/review` - Get review for specific audit (auditeur)
  - PATCH `/api/auditeurs/me/audits/:id/declare-report` - Declare report insertion (auditeur)

**Business Logic:**
- Distance validation using Turf.js for geospatial calculations
- Photo geovalidation against site coordinates
- Automatic mileage calculation from movement history
- Real-time position tracking with 10-second refresh intervals
- Auto-generated audit codes with zero-padded sequential numbering (AUD-0001, AUD-0002, etc.)
- Efficient single-query data retrieval with LEFT JOINs to avoid N+1 query patterns
- In-memory aggregation for many-to-many relationships (audits ↔ auditeurs)

### Data Storage

**Database:**
- PostgreSQL (via Neon serverless)
- Drizzle ORM for type-safe database queries and migrations
- Database schema defined in `shared/schema.ts` for sharing between client and server

**Key Tables:**
- `users` - User authentication and role management
- `auditeurs` - Auditor profiles linked to users
- `operateurs` - Client operators with risk levels and certificate programmes
- `sites_audit` - Physical locations with GPS coordinates
- `audits` - Audit records with auto-generated codes (AUD-####), status tracking, and inspection types
- `audits_auditeurs` - Many-to-many relationship linking audits to multiple auditeurs
- `types_audit` - Audit type definitions
- `photos_audit` - Geolocated photo records with validation status
- `mouvements_auditeur` - GPS tracking breadcrumbs
- `kilometrage_auditeur` - Daily mileage summaries
- `sessions` - Session management for authentication
- `reviews` - Deadline tracking for report declarations and reviewer responses

**Reviews Deadline Logic:**
- When audit is completed (dateExecution set), a review entry is automatically created
- Auditeur deadline varies based on observation type selected at audit completion:
  - NC (Non-conformité): 30 days
  - Inobservation: 20 days
  - Irrégularité/Infraction: 4 days
- Reviewer deadline (starts when report is declared):
  - NC/Inobservation: 20 days
  - Irrégularité/Infraction: 3 days
  - Other: 30 days
- Status tracking: en_cours → a_temps/hors_delai based on deadline compliance

### Authentication & Authorization

**Authentication System:**
- Email/password authentication with bcrypt hashing (12 rounds)
- Session-based authentication using express-session
- PostgreSQL-backed session store using connect-pg-simple
- Secure cookie-based sessions with 7-day TTL

**Authorization Model - Role Hierarchy:**

The system implements a strict three-tier role hierarchy with clear separation of responsibilities:

**1. Développeur (Developer)**
- **Access Level**: System-wide (all organizations)
- **Responsibilities**:
  - Create super_admin accounts for each enterprise via SQL script (`server/create-super-admin.sql`)
  - Manage system-level configurations
  - Intervene for troubleshooting and account resets
  - Full database access for maintenance
- **Security**: Super_admin creation is ONLY possible via direct SQL execution by developer
- **Restriction**: No public API endpoint for creating super_admin accounts

**2. Super Admin**
- **Access Level**: Single organization only (strictly isolated)
- **Responsibilities**:
  - Create and manage auditeur accounts within their organization
  - Manage operators, sites, and audit types for their organization
  - View organization-wide statistics and reports
  - Control access and permissions for auditeurs
- **Key Restrictions**:
  - Cannot access data from other organizations
  - Cannot create other super_admin or admin accounts
  - Can ONLY create accounts with role="auditeur"
  - All operations filtered by `idOrganisation`
- **Technical Implementation**:
  - Middleware: `isAuthenticated`, `isSuperAdmin`
  - Organisation management routes restricted to super_admin only
  - Multi-tenant isolation via `getOrganisationId()` always returns user's org

**3. Auditeur (Field Auditor)**
- **Access Level**: Limited to assigned audits only
- **Responsibilities**:
  - Execute assigned field audits
  - Capture geolocated photos
  - Submit audit reports
  - Track GPS movements during audits
- **Key Restrictions**:
  - Cannot create or manage other users
  - Limited to viewing/editing their own assigned audits
  - Mobile-first interface optimized for field work
- **Technical Implementation**:
  - Middleware: `isAuthenticated`
  - All queries filtered by `idAuditeur` or assigned audit access

**Multi-Tenant Isolation:**
- **Strict Enforcement**: All users (including super_admin) are isolated to their organization
- `getOrganisationId(user)` returns user's organization (no exceptions)
- `validateOrganisationInBody()` prevents cross-organization data access
- Database queries automatically filter by `idOrganisation`
- Super_admin cannot view or modify data from other organizations

**Middleware Guards:**
- `isAuthenticated`: Verifies active session and account status
- `isAdmin`: Allows both super_admin and admin roles (backward compatibility)
- `isSuperAdmin`: Restricts to super_admin role only (for organization management)

**Creating Auditeur Accounts:**
- Super_admin uses admin interface to create auditeur with email + password
- System automatically creates linked user account (role hardcoded to "auditeur")
- Password hashed with bcrypt (12 rounds) before storage
- Duplicate email validation prevents conflicts
- User account linked to auditeur profile via `userId` foreign key

**Security Principles:**
- No public endpoint for creating privileged accounts
- Password complexity requirements enforced
- Role escalation impossible (auditeur cannot become super_admin)
- Clear audit trail of all user actions
- Session-based authentication with secure cookies

**Logout Implementation:**
- Backend: POST `/api/auth/logout` destroys session via `session.destroy()`
- Frontend: Uses `queryClient.removeQueries()` then `queryClient.clear()` before redirect
- Both admin sidebar and auditeur profile use consistent logout flow with try-finally block
- Hard redirect to `/login` after cache cleanup to ensure clean state

### External Dependencies

**Third-Party Services:**
- **Replit Auth** - User authentication and identity management
- **Neon Database** - Serverless PostgreSQL hosting
- **Replit Object Storage** - File storage for geolocated photos (via S3-compatible API)
- **Leaflet/OpenStreetMap** - Interactive mapping and geolocation visualization
- **Google Fonts** - Inter and JetBrains Mono font delivery

**Key Libraries:**
- **@uppy/core + @uppy/aws-s3** - File upload handling with S3 presigned URLs
- **@turf/turf** - Geospatial calculations (distance validation, point-in-polygon)
- **date-fns** - Date formatting and manipulation with French locale
- **zod** - Runtime type validation and schema definition
- **drizzle-orm** - Type-safe database ORM

**Development Tools:**
- **tsx** - TypeScript execution for development server
- **esbuild** - Fast production bundling for server code
- **Replit Vite plugins** - Development tools (error overlay, cartographer, dev banner)

**Map Integration:**
- Leaflet 1.9.4 for interactive maps
- React-Leaflet for React integration
- Custom marker icons for auditor positions
- Real-time position updates with auto-refresh
- Bounds fitting for multi-auditor visualization