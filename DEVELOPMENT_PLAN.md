# TYMR Development Plan

## Overview
A personal productivity desktop application built with Electron, React, and TypeScript. The application follows the PLAN → FOCUS → EXECUTE → REVIEW philosophy.

## Implementation Phases

### PHASE 1 — Foundation
- [x] Inspect project structure and existing code
- [ ] Set up Electron security (contextIsolation, nodeIntegration, sandbox)
- [ ] Create database with SQLite + Drizzle ORM
- [ ] Establish design system (Tailwind CSS, shadcn/ui, Lucide icons)
- [ ] Build main application shell with sidebar/navigation
- [ ] Set up TypeScript configuration and build pipeline
- [ ] Create project constitution and migration framework

### PHASE 2 — Task Management
- [ ] Lists: Inbox, Backlog, This Week, Today, Upcoming, Completed, Projects, Reports, Settings
- [ ] CRUD operations for tasks
- [ ] Projects management
- [ ] Tags system
- [ ] Subtasks support
- [ ] Drag and drop reordering
- [ ] Quick task creation (keyboard shortcut + inline field)
- [ ] Search and filter functionality
- [ ] Archive completed tasks

### PHASE 3 — Focus Engine
- [ ] Timer engine with timestamp-based calculation (NOT setInterval subtraction)
- [ ] Focus sessions with persistence
- [ ] Full Focus View window
- [ ] Floating always-on-top timer window
- [ ] Compact timer bar
- [ ] Session state persistence across restarts
- [ ] Actual time recording

### PHASE 4 — Planning System
- [ ] Today view with selected tasks
- [ ] This Week view with weekly planning
- [ ] Backlog view for unbound tasks
- [ ] Calendar/time-blocking view
- [ ] Priority sorting
- [ ] Overdue task indicators
- [ ] Daily progress tracking

### PHASE 5 — Pomodoro Timer
- [x] Configurable work/break durations (25/5/15 min defaults) - PomodoroTimer component implemented
- [x] Automatic break transitions - handled via IPC and session state
- [x] Long break after four work sessions - implemented with session count tracking
- [x] Start/pause/resume controls - implemented with togglePause function
- [x] Skip session functionality - implemented
- [ ] Sound notifications - pending
- [ ] Desktop notifications - pending
- [ ] Session history - pending (will use focus_sessions/pomodoro_sessions data)

### PHASE 6 — Productivity Reports
- [ ] Daily focus time statistics
- [ ] Weekly focus time statistics
- [ ] Completed tasks tracking
- [ ] Estimated vs actual duration comparisons
- [ ] Productivity by project
- [ ] Productivity by tag
- [ ] Focus session history
- [ ] Pomodoro statistics
- [ ] Daily completion rate
- [ ] Historical trends with charts

### PHASE 7 — Desktop Integration
- [ ] System tray with menu
- [ ] Global keyboard shortcuts
- [ ] Quick capture window
- [ ] Startup preferences
- [ ] Native notifications
- [ ] Window management (minimize-to-tray)

### PHASE 8 — Polish
- [ ] Animations (Framer Motion)
- [ ] Accessibility compliance
- [ ] Empty states
- [ ] Loading states
- [ ] Error states
- [ ] Light/dark theme support
- [ ] Performance optimization

### PHASE 9 — Release
- [ ] Windows packaging (Squirrel)
- [ ] macOS packaging
- [ ] Application icons
- [ ] Installer configuration
- [ ] Auto-update architecture
- [ ] Production build verification

## Core Principles
1. **Timer accuracy**: Store timestamps, calculate remaining time using actual system clock. Never subtract one second per setInterval iteration.
2. **Data persistence**: All data survives application restarts.
3. **Modular architecture**: Feature-based modules, not monolithic components.
4. **Electron security**: contextIsolation: true, nodeIntegration: false, sandbox: true where compatible.
5. **No mock data**: All UI reflects real database state.
6. **Performance**: Avoid unnecessary React re-renders, clean up event listeners.

## Test Strategy
- Task creation and editing
- Task completion and movement
- Timer calculations and persistence
- Pause/resume behavior
- Pomodoro transitions
- Database migrations
- IPC validation
- Application restart recovery

## Dependencies
- Electron 44.4.3
- Electron Forge with Vite plugin
- TypeScript
- React 19 + React DOM 19
- Tailwind CSS v4
- shadcn/ui components
- Lucide icons
- Zustand (state management)
- Drizzle ORM + SQLite
- Zod (validation)
- Framer Motion (animations)
- React Router (if needed)