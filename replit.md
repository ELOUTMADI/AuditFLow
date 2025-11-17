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
  - POST `/api/auth/setup-first-admin` - Bootstrap first super_admin account
- `/api/auditeurs/*` - Auditor CRUD operations and real-time positioning
- `/api/operateurs/*` - Operator management
- `/api/sites/*` - Audit site management
- `/api/audits/*` - Audit lifecycle operations
- `/api/types-audit/*` - Audit type management
- `/api/photos/*` - Photo upload and management
- `/api/mouvements/*` - GPS movement tracking
- `/api/kilometrages/*` - Mileage calculation and reporting

**Business Logic:**
- Distance validation using Turf.js for geospatial calculations
- Photo geovalidation against site coordinates
- Automatic mileage calculation from movement history
- Real-time position tracking with 10-second refresh intervals

### Data Storage

**Database:**
- PostgreSQL (via Neon serverless)
- Drizzle ORM for type-safe database queries and migrations
- Database schema defined in `shared/schema.ts` for sharing between client and server

**Key Tables:**
- `users` - User authentication and role management
- `auditeurs` - Auditor profiles linked to users
- `operateurs` - Client operators
- `sites_audit` - Physical locations with GPS coordinates
- `audits` - Audit records with status tracking
- `types_audit` - Audit type definitions
- `photos_audit` - Geolocated photo records with validation status
- `mouvements_auditeur` - GPS tracking breadcrumbs
- `kilometrage_auditeur` - Daily mileage summaries
- `sessions` - Session management for authentication

### Authentication & Authorization

**Authentication System:**
- Email/password authentication with bcrypt hashing
- Session-based authentication using express-session
- PostgreSQL-backed session store using connect-pg-simple
- Secure cookie-based sessions with 7-day TTL
- Bootstrap endpoint for creating first super_admin account

**Authorization Model:**
- Role-based access control (RBAC) with three roles: `super_admin`, `admin`, and `auditeur`
- `super_admin`: Full access across all organizations
- `admin`: Organization-scoped administrative access
- `auditeur`: Field auditor with limited access to assigned audits
- Frontend routing uses `useAuth` hook with check: `isAdmin = user?.role === "admin" || user?.role === "super_admin"`
- Middleware guards (`isAuthenticated`, `isAdmin`) for route protection
- Multi-tenant isolation enforced via `idOrganisation` filtering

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