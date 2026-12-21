# TYMR Architecture Documentation

## Technology Stack

### Desktop Framework
- **Electron 44.4.3** - Main process for native OS integration
- **Electron Forge** - Build system, packaging, and plugin management
- **Vite** - Development build tool for both main and renderer processes
- **TypeScript** - Type-safe code throughout

### Frontend
- **React 19** - UI library with React DOM
- **React Router** - Client-side routing (if needed)
- **Tailwind CSS v4** - Utility-first styling
- **shadcn/ui** - Component library built on Radix UI
- **Lucide React** - Icon set
- **Zustand** - Client state management
- **React Query** - Server state management (where useful)
- **Framer Motion** - Subtle animations

### Database
- **SQLite** - Local relational database
- **Drizzle ORM** - Type-safe SQL query builder and ORM
- **Drizzle Kit** - Migration tooling

### Validation
- **Zod** - Schema validation for types and runtime

### State Management
- **Zustand** - Global state store for application state
- **React Query** - Async data fetching and caching (where server-state patterns apply)

### Desktop Integration
- **Electron IPC** - Secure inter-process communication
- **Native system notifications** - Native OS notifications
- **System tray** - Native macOS/Windows tray icon
- **Global keyboard shortcuts** - Register global hotkeys
- **Native application menus** - OS-native menu bars

## Architecture Pattern

### Process Model
```
┌─────────────────────────────────────────────────────────────────┐
│                    ELECTRON MAIN PROCESS                        │
│                                                                 │
│  • Database operations (SQLite via Drizzle)                     │
│  • IPC handler (secure, validated channels)                     │
│  • Timer engine (timestamp-based, not setInterval subtraction)  │
│  • Focus session management                                     │
│  • Pomodoro session management                                  │
│  • System tray management                                       │
│  • Global keyboard shortcuts                                    │
│  • Window management                                            │
│  • Native menus                                                 │
│  • Notifications                                                │
│  • Auto-save and backup                                         │
│                                                                 │
├─────────────────────────────────────────────────────────────────┤
│                    ELECTRON RENDERER PROCESS                      │
│                                                                 │
│  • React UI components                                          │
│  • IPC client (ipcRenderer with contextIsolation)               │
│  • Zustand store (selective subscriptions)                      │
│  • Tailwind CSS styling                                         │
│  • Lucide icons                                                 │
│  • Framer Motion animations                                     │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

### Security Model
- `contextIsolation: true` - Predefined variables only, no Node.js access
- `nodeIntegration: false` - No direct Node.js in renderer
- `sandbox: true` - Where compatible (may be relaxed for specific features)
- **Explicit preload API** - Only expose required APIs via preload script
- **Strict IPC channel validation** - Type-safe channel names and payloads
- **No direct ipcRenderer exposure** - Wrapped in typed functions

### Folder Structure
```
src/
├── main/
│   ├── index.ts           # Entry point
│   ├── windows/           # BrowserWindow configurations
│   ├── ipc/               # IPC channel handlers (validated)
│   ├── services/          # Business logic services
│   ├── database/          # Drizzle schema, migrations, operations
│   ├── tray/              # System tray implementation
│   ├── notifications/     # Native notification service
│   └── shortcuts/         # Global keyboard shortcut handler
│
├── preload/
│   └── index.ts           # Preload script with typed API exposure
│
├── renderer/
│   ├── app/               # Root component, layout
│   ├── components/        # Reusable UI components
│   │   ├── layout/        # Sidebar, header, etc.
│   │   ├── forms/         # Task creation, settings forms
│   │   ├── timers/        # Timer displays
│   │   └── common/        # Buttons, inputs, etc.
│   ├── features/
│   │   ├── dashboard/     # Task management dashboard
│   │   ├── focus/         # Focus mode implementation
│   │   ├── pomodoro/      # Pomodoro timer
│   │   ├── projects/      # Project management
│   │   ├── tags/          # Tag system
│   │   ├── reports/       # Productivity reports
│   │   └── quick-capture/ # Quick add window
│   ├── hooks/             # Custom React hooks
│   ├── stores/            # Zustand stores
│   ├── services/          # Renderer services (IPC clients)
│   ├── styles/            # Design tokens, themes
│   └── types/             # TypeScript type extensions
│
└── shared/
    ├── types/             # Types shared between main and renderer
    ├── schemas/           # Zod validation schemas
    └── constants/         # Application constants
```

### Data Flow
1. **User interaction** → React component → Zustand store → IPC → Main process
2. **Main process** → Database (Drizzle SQLite) → State update → IPC response → Renderer
3. **Timer events** → Main process timestamp calculations → IPC → Renderer display
4. **System tray clicks** → Main process → IPC → Appropriate action

### IPC Security
All IPC channels follow these rules:
- Channel names are typed constants (e.g., `task:create`, `focus:start`)
- Payloads are validated with Zod schemas on both send and receive
- Main process never sends raw `ipcRenderer` to renderer
- Renderer only calls whitelisted channels
- Error handling for unknown channels and invalid payloads

### Timer Engine Design (CRITICAL)
**DO NOT implement timers by subtracting one second every time setInterval executes.**

**Instead:**
1. Store timestamps in database:
   - `session.start_time` - when the session started
   - `session.paused_at` - accumulated pause time
   - `session.target_duration` - target duration in milliseconds
   - `session.elapsed_time` - accumulated elapsed time

2. Calculate remaining time on every render using actual system clock:
   ```
   elapsed = now - start_time - paused_duration
   remaining = target_duration - elapsed
   ```

3. Persist session state before window close:
   - Save start_time, paused duration, target duration, accumulated elapsed time

4. On session restart:
   - Load persisted state
   - Recalculate from timestamps
   - Handle system clock changes gracefully

5. For computer restarts / app restarts:
   - If session state was persisted, resume from saved timestamps
   - If no persisted state, offer to start fresh

### State Management (Zustand)
- Global store with selective subscriptions
- Persists critical state to localStorage/sessionStorage
- Timer state managed in main process, UI subscribes via IPC
- Task data managed in main process with Drizzle, UI reads via IPC

### IPC Channel Map (Examples)
```
task:create          - Create new task
task:update          - Update task
task:delete          - Delete task
task:toggle-complete - Mark task complete
focus:start          - Start focus session
focus:pause          - Pause focus session
focus:resume         - Resume focus session
focus:complete       - Complete focus session
focus:skip           - Skip current focus session
focus:get-state      - Get current focus state
pomodoro:start       - Start Pomodoro session
pomodoro:pause       - Pause Pomodoro session
pomodoro:skip        - Skip Pomodoro session
pomodoro:get-state   - Get current Pomodoro state
window:minimize      - Minimize main window
window:toggle-tray     - Toggle minimize-to-tray
tray:get-state       - Get tray state
settings:get         - Get application settings
settings:set         - Update application settings
```

### Design System

#### Color Tokens (Tailwind)
- **Background**: Light mode `#f8fafc`, Dark mode `#1e293b`
- **Card**: Light mode `#ffffff`, Dark mode `#334155`
- **Border**: Light mode `#e2e8f0`, Dark mode `#475569`
- **Accent**: Primary blue color (customizable)
- **Text Primary**: Light mode `#1e293b`, Dark mode `#f1f5f9`
- **Text Secondary**: Light mode `#64748b`, Dark mode `#94a3b8`

#### Typography
- Font family: System font stack (`-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif`)
- Base size: 14px
- Heading scale: Proper hierarchical heading sizes

#### Spacing
- Scale: 0, 4, 8, 12, 16, 24, 32, 40, 48, 64
- Consistent padding/margin throughout

#### Border Radius
- Default: 6px
- Cards: 8px-12px
- Buttons: 6px

#### Shadows
- Subtle: `0 1px 2px 0 rgba(0, 0, 0, 0.05)`
- Elevated: `0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)`

#### Transitions
- Duration: 150ms (fast), 300ms (standard), 500ms (slow)
- Easing: `cubic-bezier(0.4, 0, 0.2, 1)` (standard), `ease-in-out` (others)

### Database Schema (SQLite + Drizzle)

#### Core Tables
- **users** - Application user settings
- **projects** - Project organization
- **lists** - Task lists (Inbox, Backlog, Today, etc.)
- **tags** - Task tags
- **task_tags** - Many-to-many junction table
- **tasks** - Main task table
- **subtasks** - Subtasks associated with tasks
- **focus_sessions** - Focus session records
- **pomodoro_sessions** - Pomodoro session records
- **task_notes** - Task notes and activity history
- **reminders** - Task reminders

#### Key Relationships
- Projects → Lists (one-to-many)
- Lists → Tasks (one-to-many)
- Tasks → Subtasks (one-to-many)
- Tasks → TaskTags → Tags (many-to-many)
- Tasks → FocusSessions (one-to-many)
- Tasks → PomodoroSessions (one-to-many)
- Tasks → TaskNotes (one-to-many)

#### Indexes
- Tasks: `status`, `priority`, `due_date`, `project_id`, `list_id`
- Focus sessions: `start_time`, `task_id`
- Pomodoro sessions: `start_time`, `task_id`
- Task notes: `task_id`, `created_at`
- Task tags: `task_id`, `tag_id`

### Migration Strategy
- **Drizzle Kit** for migration generation
- Migrations stored in `drizzle/` directory
- `drizzle-king generate` to create migration files
- `drizzle-king push` to apply migrations
- Rollback support via `drizzle-king push --revert`

### Error Handling Strategy
1. **IPC errors** - Send structured error response, never crash renderer
2. **Database errors** - Wrap in custom errors, log with context, show user-friendly message
3. **Timer errors** - Graceful degradation, offer restart
4. **Window errors** - Clean up resources, prevent memory leaks
5. **Global errors** - Top-level try/catch in main process, show error dialog

### Testing Approach
- **Vitest** for unit tests
- **React Testing Library** for component tests
- **Electron test utilities** for main process tests
- **Integration tests** for critical user journeys
- **Timer accuracy tests** - Verify timestamp-based calculation
- **Persistence tests** - Verify data survives restarts

### Performance Considerations
- **Memoization** - Use React.memo for expensive components
- **Selective subscriptions** - Zustand subscribers only re-render on relevant state changes
- **Debounced searches** - Task search with debounce
- **Virtual lists** - For long task lists (if needed)
- **IPC batching** - Group related operations where possible
- **Lazy loading** - Feature modules load on demand

### Accessibility (a11y)
- Semantic HTML elements
- Keyboard navigation throughout
- Focus management for modals and dialogs
- Color contrast meeting WCAG AA
- Screen reader labels on interactive elements
- Skip links for keyboard users

### Internationalization
- Future-ready structure with extraction points
- Number formatting for different locales
- Date/time formatting per user preference
- RTL support planned but not initially implemented