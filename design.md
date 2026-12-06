# EduPilot AI — Design System & UI Specification

This document describes the visual design language, light and dark mode color tokens, typography, spacing, layout architecture, and component patterns used in **EduPilot AI**.

---

## 1. Visual Direction

- **Tone:** Calm, professional, student-friendly SaaS workspace designed for long study sessions with low visual noise and strong readability.
- **Themes:** Full **Light** and **Dark** mode support via `:root[data-theme="dark"]` and `@media (prefers-color-scheme: dark)` fallback (`:root:not([data-theme="light"])`), switchable in the `Topbar` and persisted in `localStorage` (`edupilot-theme`).
- **Source Files:**
  - Tokens & base styles: `frontend/src/styles/index.css`
  - Theme bootstrap & fonts: `frontend/index.html`
  - UI primitives: `frontend/src/components/common/UI.tsx`, `Feedback.tsx`, `StatAndChart.tsx`, `Logo.tsx`, `Toast.tsx`
  - Layout shell: `frontend/src/components/layout/AppShell.tsx`, `Sidebar.tsx`, `Topbar.tsx`

---

## 2. Color System & Design Tokens

Defined inside `@theme` and overridden under `:root[data-theme="dark"]` in `frontend/src/styles/index.css`:

| Semantic Token | CSS Variable | Light Mode | Dark Mode | Usage |
|---|---|---|---|---|
| **Canvas Background** | `--color-bg` | `#E8EBF5` | `#0B0F1C` | Main page canvas |
| **Card Surface** | `--color-card` | `#FFFFFF` | `#151A2C` | Cards, Topbar, modals, dropdowns |
| **Soft Surface** | `--color-soft` | `#F3F4FA` | `#1C2238` | Greeting banner, inputs, list rows, citation chips |
| **Border** | `--color-border` | `#E1E5F0` | `#262D48` | 1px card/input borders, chart gridlines |
| **Primary Text** | `--color-text` | `#172033` | `#E8EBF7` | Headings, values, body copy |
| **Muted Text** | `--color-muted` | `#566079` | `#A0A9C4` | Descriptions, timestamps, axis ticks |
| **Primary Accent** | `--color-primary` | `#4F46C8` | `#8F88FF` | Solid primary buttons, focus rings, chart strokes/bars |
| **Primary Soft** | `--color-primary-soft` | `#E7E5FA` | `#2A2A5C` | Secondary buttons, stat icon boxes, selected quiz options |
| **On Primary** | `--color-on-primary` | `#FFFFFF` | `#0B0F1C` | Text/icons on `bg-primary` |
| **On Primary Soft** | `--color-on-primary-soft` | `#4F46C8` | `#E8EBF7` | High-contrast text on `bg-primary-soft` in both themes |
| **Progress Track** | `--color-track` | `#E3E6F2` | `#2A3150` | Progress bar tracks, progress rings, scrollbars |
| **Sidebar Background** | `--color-sidebar` | `#3A3D9C` | `#10142B` | Floating indigo navigation sidebar |
| **Sidebar Text** | `--color-sidebar-text` | `#E4E6FF` | `#B9BFE0` | Inactive sidebar links & metadata |
| **Sidebar Active Bg** | `--color-sidebar-active` | `#FFFFFF` | `#2A2A5C` | Active navigation pill background |
| **Sidebar Active Text** | `--color-sidebar-active-text` | `#3A3D9C` | `#FFFFFF` | Active navigation pill text & icon |
| **Success** | `--color-success` | `#15803D` | `#4ADE80` | Strong mastery (`85%+`), completed tasks, ready status |
| **Warning** | `--color-warning` | `#B45309` | `#FBBF24` | Guided practice (`40–69%`), missing config alerts |
| **Danger** | `--color-danger` | `#DC2626` | `#F87171` | Foundation topics (`<40%`), errors, delete actions |

---

## 3. Typography

- **Body Font (`--font-sans`):** `Inter` (`400`, `500`, `600`, `700`), base `14px`, line-height `1.55`.
- **Heading Font (`--font-display`):** `Plus Jakarta Sans` (`600`, `700`, `800`) on `h1`–`h4`.
- **Scale & Case:**
  - Page title: `24px` / `font-bold` (`700`)
  - Card title: `16px` / `font-bold` (`700`)
  - Stat value: `28px–32px` / `font-extrabold` (`800`)
  - Sentence case across labels (no all-caps micro-label tracking).

---

## 4. Shape, Spacing & Motion

- **Cards:** `rounded-[20px]`, `1px` `border-border`, `20px` default padding (`p-5`), `16px` (`gap-4`) grid spacing. Very light shadow (`0 1px 2px rgba(23,32,51,0.04)`) in light mode, `none` in dark mode.
- **Interactive Controls:** Buttons, inputs, and nav items use `rounded-xl` (`12px`) and minimum `40px` touch target height; status chips and filter pills use `rounded-full`.
- **No Decorative Gradients / Glows:** Primary buttons are solid `bg-primary` with `hover:brightness-110`.
- **Modal Backdrop:** `rgba(23, 32, 51, 0.45)` with `blur(4px)` (`.modal-backdrop`).
- **Motion & Focus:** Color/background transitions capped at `150–180ms`; `@media (prefers-reduced-motion: reduce)` supported; visible `2px` `var(--color-primary)` keyboard focus ring with `2px` offset (`:focus-visible`).

---

## 5. Layout & Page Patterns

- **Floating Sidebar (`Sidebar.tsx`):** `rounded-3xl` floating indigo container (`16px` offset from screen edges), `w-64` expanded / `w-[76px]` collapsed, `hover:bg-white/8`, solid `bg-sidebar-active` active item, and mobile slide-over drawer.
- **Topbar (`Topbar.tsx`):** `bg-card rounded-[20px] border border-border`, single page title, `bg-soft` search field, Sun/Moon theme toggle, Help modal, Notifications popover, and Profile dropdown.
- **Dashboard (`DashboardPage.tsx`):** 2-column desktop grid (`1fr` + `320px` right column above `1180px`, single column below). Main column includes a compact `bg-soft` greeting card with weakest-topic guidance, 4 primary-soft `StatCard`s, Topic Mastery bar chart + Document Progress rings row, Quiz Performance & Weekly Activity charts, and Topics to Review. Right column houses Today's Plan and Recent Activity.
- **AI Tutor (`AiTutorPage.tsx`):** Collapsible conversation list, centered `max-w-3xl` chat column, `bg-primary` user bubbles, `bg-card` AI messages, `bg-soft` rounded-full `"Source: Page X"` citation chips, and bottom `rounded-2xl` input bar.
- **Quizzes (`QuizzesPage.tsx`):** Focused single-question runner with top progress bar, `min-h-[56px]` tappable option cards (`bg-primary-soft` + `border-primary` when selected), and sticky bottom navigation bar.
- **Flashcards (`FlashcardsPage.tsx`):** Centered `rounded-3xl` flip card with subtle `X / Y` progress and `"Know it"` / `"Review again"` actions.
- **Learning Path & Study Planner:** Focus card with SVG mastery ring + CTA, table/checklist rows on `bg-soft`, and `text-success` check indicators for completed tasks.
- **Analytics (`AnalyticsPage.tsx`):** Unified `StatCard` row, thin status-colored topic progress bars, and Recharts Area/Bar charts reading CSS variables (`var(--color-primary)`, `var(--color-border)`, `var(--color-muted)`, `var(--color-card)`).
