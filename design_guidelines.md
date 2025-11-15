# Design Guidelines - Audit Management Application

## Design Approach

**Selected Approach:** Design System - Enterprise Productivity Focus

**Rationale:** This is a data-heavy, utility-focused enterprise application requiring efficiency, clarity, and reliability. Drawing inspiration from Linear for clean data presentation and Notion for intuitive forms, with mobile-first considerations for field auditors.

**Core Principles:**
- Clarity over decoration - information must be instantly scannable
- Dual-context design - powerful desktop admin tools, streamlined mobile auditor interface
- Data density without clutter - maximize information display while maintaining breathing room
- Trust and professionalism - this is a mission-critical business tool

---

## Typography

**Font Families:**
- Primary: Inter (via Google Fonts CDN)
- Monospace: JetBrains Mono (for IDs, coordinates, timestamps)

**Hierarchy:**
- Page Titles: text-3xl font-semibold (Admin), text-2xl font-semibold (Mobile)
- Section Headers: text-xl font-semibold
- Card Titles: text-lg font-medium
- Body Text: text-base font-normal
- Labels: text-sm font-medium text-gray-600
- Captions/Metadata: text-xs text-gray-500

---

## Layout System

**Spacing Primitives:** Use Tailwind units: 2, 3, 4, 6, 8, 12, 16
- Component padding: p-4 to p-6
- Section spacing: gap-6 to gap-8
- Card margins: m-4
- Form field spacing: space-y-4

**Grid System:**
- Desktop Admin: Sidebar (w-64) + Main Content (flex-1)
- Dashboard Cards: grid-cols-1 md:grid-cols-2 lg:grid-cols-4
- Data Tables: Full-width with horizontal scroll on mobile
- Auditor Mobile: Single column stack with sticky header

---

## Component Library

### Navigation
**Admin Sidebar:**
- Fixed left sidebar (w-64, h-screen)
- Logo/branding at top (p-6)
- Navigation links with icons (Heroicons)
- Active state: subtle background highlight
- Bottom section for user profile/logout

**Auditor Mobile Header:**
- Sticky top bar with menu toggle
- Current user name and role
- GPS tracking status indicator (active/inactive)
- Notification badge

### Data Display

**Statistics Cards:**
- Rounded corners (rounded-lg)
- Light border (border border-gray-200)
- Padding p-6
- Icon + Large number + Label layout
- Subtle shadow on hover

**Data Tables:**
- Striped rows for readability
- Sortable column headers
- Row actions (view, edit) as icon buttons
- Status badges with appropriate colors
- Pagination at bottom
- Sticky header on scroll

**Audit Status Badges:**
- Pill-shaped (rounded-full px-3 py-1)
- Text size: text-xs font-medium
- Visual distinction by status without specific colors

**Interactive Map:**
- Full-width container with defined height (h-96 on desktop, h-64 on mobile)
- Auditor markers with user initials
- Click for details popup
- Legend in top-right corner

### Forms

**Standard Form Layout:**
- Labels above inputs (text-sm font-medium mb-2)
- Input fields: rounded-md border with focus ring
- Required field indicator
- Helper text below field (text-xs)
- Two-column on desktop, single on mobile

**Photo Upload Component:**
- Drag-and-drop zone with camera icon
- Thumbnail grid for uploaded photos (max 10)
- Each thumbnail: remove button, description field
- Progress indicator during upload
- JPEG format enforcement message

**GPS Tracking Toggle:**
- Large, prominent switch component
- Current status clearly labeled
- Last position timestamp below
- Visual feedback when active (pulsing indicator)

### Overlays

**Modal Dialogs:**
- Centered overlay with backdrop blur
- Max width: max-w-2xl for forms, max-w-4xl for details
- Header with title and close button
- Scrollable content area
- Footer with action buttons (right-aligned)

**Notifications/Alerts:**
- Toast notifications in top-right
- Auto-dismiss after 5 seconds
- Persistent alerts for critical items (missed audits)
- Icon + message + optional action button

---

## Page-Specific Layouts

### Admin Dashboard
- Top stats row: 4 cards (audits planifiés, en cours, réalisés, en retard)
- Main content: Two-column grid
  - Left: Recent activity list + upcoming audits calendar
  - Right: Live map showing active auditors
- Quick actions floating button (bottom-right)

### Audit Creation Form
- Step-by-step wizard or single comprehensive form
- Sections: Type d'audit, Opérateur/Site selection (searchable dropdowns), Auditeur assignment, Date picker, Instructions
- Site selection shows map preview with coordinates
- Summary review before creation

### Auditor Mobile Interface
- Monthly calendar view with audit dots
- List view toggle showing assigned audits
- Each audit card: Site name, date, status, distance to site
- Tap to open full audit details
- Bottom navigation: Agenda, Active Audit, Profile

### Audit Execution Screen (Mobile)
- Full-screen flow optimized for one-handed use
- GPS capture button (prominent, center-top)
- Photo upload section with camera access
- Observations text area
- Status update buttons (large, finger-friendly)
- Save and complete actions

### Kilometers Dashboard
- Filter controls: By auditor, date range, grouping (week/month/year)
- Summary cards showing total distance
- Line chart showing distance over time
- Detailed table with drill-down capability

---

## Icons

**Library:** Heroicons (via CDN)

**Key Icons:**
- Navigation: map, users, building, calendar, chart-bar
- Actions: plus, pencil, trash, check, x-mark
- Status: clock, arrow-path, check-circle
- Location: map-pin, globe
- Upload: camera, photo, cloud-arrow-up

---

## Responsive Breakpoints

- Mobile: < 768px (single column, bottom nav)
- Tablet: 768px - 1024px (maintain sidebar, adjust grid)
- Desktop: > 1024px (full layout with sidebar)

**Critical Mobile Optimizations:**
- Bottom navigation for auditors
- Collapsible sidebar for admin on tablet
- Touch-friendly tap targets (min 44px)
- Map interactions optimized for pinch-zoom
- Form inputs with appropriate mobile keyboards

---

## Animations

Use sparingly for functional feedback only:
- Page transitions: Simple fade (150ms)
- Modal entry: Scale + fade (200ms)
- GPS tracking pulse: Subtle opacity animation
- Data loading: Skeleton screens (no spinners)
- Success actions: Brief checkmark animation