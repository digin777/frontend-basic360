# Basic360 Frontend

A modern, secure Next.js 15 frontend for the Basic360 multi-tenant SaaS platform.

## Features

- 🔐 **Authentication** - JWT-based auth with login, signup, and session management
- 🏢 **Multi-Tenancy** - Complete tenant signup and management
- 👥 **User Management** - User listing, invitations, and role assignment
- 🛡️ **Role-Based Access Control** - ARN-based roles with permission management
- 🎨 **Modern UI** - Beautiful, accessible components with Tailwind CSS
- 📱 **Responsive** - Mobile-first design that works on all devices
- 🌙 **Dark Mode Ready** - Support for light and dark themes
- ⚡ **Performance** - Optimized with Next.js App Router and Server Components

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **Validation**: Zod
- **Icons**: Lucide React
- **State Management**: React Context

## Getting Started

### Prerequisites

- Node.js 20.9.0 or higher (use nvm: `nvm use`)
- npm or yarn
- Backend API running on `http://localhost:3000`

### Installation

1. Navigate to the frontend directory:
   ```bash
   cd frontend
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Copy the environment example file:
   ```bash
   cp env.example .env.local
   ```

4. Update `.env.local` with your configuration:
   ```env
   NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
   NEXT_PUBLIC_APP_URL=http://localhost:3001
   ```

5. Start the development server:
   ```bash
   npm run dev
   ```

6. Open [http://localhost:3001](http://localhost:3001) in your browser.

## Project Structure

```
frontend/
├── src/
│   ├── app/                    # Next.js App Router pages
│   │   ├── (auth)/            # Auth pages (login, signup)
│   │   ├── (dashboard)/       # Protected dashboard pages
│   │   ├── invite/            # Invitation acceptance
│   │   ├── layout.tsx         # Root layout
│   │   ├── page.tsx           # Landing page
│   │   └── globals.css        # Global styles
│   ├── components/
│   │   ├── ui/                # Reusable UI components
│   │   │   ├── Button.tsx
│   │   │   ├── Input.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Toast.tsx
│   │   │   ├── Loading.tsx
│   │   │   ├── Badge.tsx
│   │   │   └── Avatar.tsx
│   │   ├── layout/            # Layout components
│   │   │   ├── Navbar.tsx
│   │   │   └── Sidebar.tsx
│   │   └── auth/              # Auth-specific components
│   │       ├── LoginForm.tsx
│   │       └── TenantSignupForm.tsx
│   ├── context/
│   │   └── AuthContext.tsx    # Authentication context
│   ├── lib/
│   │   ├── api.ts             # API client
│   │   ├── auth.ts            # Auth utilities
│   │   ├── validation.ts      # Zod schemas
│   │   └── utils.ts           # Helper functions
│   ├── types/
│   │   └── index.ts           # TypeScript types
│   └── middleware.ts          # Next.js middleware
├── package.json
├── tsconfig.json
├── tailwind.config.ts
├── next.config.ts
└── .nvmrc                     # Node version
```

## Available Scripts

- `npm run dev` - Start development server on port 3001
- `npm run build` - Build for production
- `npm run start` - Start production server
- `npm run lint` - Run ESLint
- `npm run type-check` - Run TypeScript type checking

## Pages

| Route | Description |
|-------|-------------|
| `/` | Landing page |
| `/login` | User login |
| `/signup` | Organization signup |
| `/dashboard` | Main dashboard |
| `/profile` | User profile settings |
| `/users` | User management |
| `/roles` | Roles & permissions |
| `/settings` | Application settings |
| `/invite/[token]` | Accept invitation |

## Security Features

- **CSRF Protection** - Built into Next.js
- **XSS Prevention** - React's automatic escaping
- **Secure Headers** - Configured in middleware and next.config.ts
- **Input Validation** - Client-side Zod validation matching backend
- **Rate Limiting** - Handled by backend API
- **Token Storage** - localStorage with secure token management

## API Integration

The frontend connects to the backend API at `NEXT_PUBLIC_API_URL`. All API calls include:
- JWT Bearer token authentication
- Proper error handling
- Type-safe responses

## Customization

### Theming

Colors and design tokens are configured in `tailwind.config.ts`. The design system uses:
- **Primary**: Teal ocean palette
- **Accent**: Warm amber
- **Neutral**: Slate with blue undertones

### Adding New Pages

1. Create a new file in `src/app/(dashboard)/your-page/page.tsx`
2. The page will automatically be protected by the dashboard layout

### Adding New Components

1. Create component in `src/components/ui/`
2. Export from `src/components/ui/index.ts`
3. Use throughout the application

## License

MIT

