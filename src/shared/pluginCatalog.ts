import type { PluginCategory, PluginManifest } from './types';

export const PLUGIN_CATEGORIES: ('All' | PluginCategory)[] = [
  'All',
  'Databases',
  'Deployment',
  'Productivity',
  'Design',
  'DevOps',
  'Monitoring',
  'AI & Search',
  'Custom',
];

/**
 * Extensible universal plugin catalog.
 * Adding a new plugin requires only ONE manifest entry — no new UI code or modal needed.
 */
export const PLUGIN_CATALOG: PluginManifest[] = [
  {
    id: 'supabase',
    name: 'Supabase',
    category: 'Databases',
    description: 'Manage Postgres databases, schemas, SQL migrations, and Edge Functions via MCP.',
    portalUrl: 'https://supabase.com/dashboard/account/tokens',
    portalLabel: 'Open Access Tokens',
    fields: [
      {
        key: 'SUPABASE_ACCESS_TOKEN',
        label: 'Access Token',
        placeholder: 'sbp_...',
        secret: true,
        required: true,
      },
    ],
    mcp: {
      command: 'npx',
      args: ['-y', '@supabase/mcp-server-supabase@latest'],
    },
  },
  {
    id: 'postgres',
    name: 'PostgreSQL',
    category: 'Databases',
    description: 'Inspect schemas and run safe read queries against any Postgres database.',
    fields: [
      {
        key: 'POSTGRES_URL',
        label: 'Connection String',
        placeholder: 'postgresql://user:pass@localhost:5432/db',
        secret: true,
        required: true,
      },
    ],
    mcp: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-postgres'],
    },
  },
  {
    id: 'sqlite',
    name: 'SQLite',
    category: 'Databases',
    description: 'Query and inspect local SQLite database files without leaving Haptic.',
    fields: [
      {
        key: 'SQLITE_DB_PATH',
        label: 'Database File Path',
        placeholder: 'C:\\path\\to\\database.db',
        secret: false,
        required: true,
      },
    ],
  },
  {
    id: 'neon',
    name: 'Neon Postgres',
    category: 'Databases',
    description: 'Serverless Postgres branching, schema inspection, and SQL execution.',
    portalUrl: 'https://console.neon.tech/app/settings/api-keys',
    portalLabel: 'Open Neon API Keys',
    fields: [
      {
        key: 'NEON_API_KEY',
        label: 'API Key',
        placeholder: 'neon_api_...',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'vercel',
    name: 'Vercel',
    category: 'Deployment',
    description: 'Inspect deployments, build logs, projects, and environment variables.',
    portalUrl: 'https://vercel.com/account/tokens',
    portalLabel: 'Open Vercel Tokens',
    fields: [
      {
        key: 'VERCEL_TOKEN',
        label: 'API Token',
        placeholder: 'Paste Vercel token',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'cloudflare',
    name: 'Cloudflare',
    category: 'Deployment',
    description: 'Manage Workers, R2 buckets, KV namespaces, and DNS configurations.',
    portalUrl: 'https://dash.cloudflare.com/profile/api-tokens',
    portalLabel: 'Open Cloudflare Tokens',
    fields: [
      {
        key: 'CLOUDFLARE_API_TOKEN',
        label: 'API Token',
        placeholder: 'Paste Cloudflare token',
        secret: true,
        required: true,
      },
      {
        key: 'CLOUDFLARE_ACCOUNT_ID',
        label: 'Account ID',
        placeholder: 'Account ID',
        secret: false,
        required: false,
      },
    ],
  },
  {
    id: 'netlify',
    name: 'Netlify',
    category: 'Deployment',
    description: 'Deploy static sites and inspect serverless function logs.',
    portalUrl: 'https://app.netlify.com/user/applications#personal-access-tokens',
    portalLabel: 'Open Netlify Tokens',
    fields: [
      {
        key: 'NETLIFY_AUTH_TOKEN',
        label: 'Personal Access Token',
        placeholder: 'nfp_...',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'notion',
    name: 'Notion',
    category: 'Productivity',
    description: 'Search workspace pages, read specs, and update project documentation.',
    portalUrl: 'https://www.notion.so/profile/integrations',
    portalLabel: 'Open Notion Integrations',
    fields: [
      {
        key: 'OPENAPI_MCP_HEADERS',
        label: 'Internal Integration Secret',
        placeholder: 'ntn_... or secret_...',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'linear',
    name: 'Linear',
    category: 'Productivity',
    description: 'Read issues, create tickets, and track sprint status directly from Haptic.',
    portalUrl: 'https://linear.app/settings/api',
    portalLabel: 'Open Linear API Keys',
    fields: [
      {
        key: 'LINEAR_API_KEY',
        label: 'API Key',
        placeholder: 'lin_api_...',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'slack',
    name: 'Slack',
    category: 'Productivity',
    description: 'Send notifications and read channel updates through a workspace bot token.',
    portalUrl: 'https://api.slack.com/apps',
    portalLabel: 'Open Slack Apps',
    fields: [
      {
        key: 'SLACK_BOT_TOKEN',
        label: 'Bot User OAuth Token',
        placeholder: 'xoxb-...',
        secret: true,
        required: true,
      },
      {
        key: 'SLACK_TEAM_ID',
        label: 'Team ID',
        placeholder: 'T01234567',
        secret: false,
        required: false,
      },
    ],
    mcp: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-slack'],
    },
  },
  {
    id: 'figma',
    name: 'Figma',
    category: 'Design',
    description: 'Inspect design frames, components, and CSS tokens from Figma files.',
    portalUrl: 'https://www.figma.com/developers/api#access-tokens',
    portalLabel: 'Open Figma Tokens',
    fields: [
      {
        key: 'FIGMA_PERSONAL_ACCESS_TOKEN',
        label: 'Personal Access Token',
        placeholder: 'figd_...',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'docker',
    name: 'Docker',
    category: 'DevOps',
    description: 'Local container inspection, compose stacks, and build environment control.',
    fields: [
      {
        key: 'DOCKER_HOST',
        label: 'Docker Host (optional)',
        placeholder: 'npipe:////./pipe/docker_engine',
        secret: false,
        required: false,
      },
    ],
  },
  {
    id: 'sentry',
    name: 'Sentry',
    category: 'Monitoring',
    description: 'Fetch production error reports, stack traces, and issue metadata.',
    portalUrl: 'https://sentry.io/settings/auth-tokens/',
    portalLabel: 'Open Sentry Auth Tokens',
    fields: [
      {
        key: 'SENTRY_AUTH_TOKEN',
        label: 'Auth Token',
        placeholder: 'sntrys_...',
        secret: true,
        required: true,
      },
    ],
  },
  {
    id: 'brave-search',
    name: 'Brave Search',
    category: 'AI & Search',
    description: 'Live web search tool for agents to look up up-to-date documentation.',
    portalUrl: 'https://api-dashboard.search.brave.com/app/keys',
    portalLabel: 'Open Brave API Keys',
    fields: [
      {
        key: 'BRAVE_API_KEY',
        label: 'API Key',
        placeholder: 'BSA...',
        secret: true,
        required: true,
      },
    ],
    mcp: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-brave-search'],
    },
  },
  {
    id: 'context7',
    name: 'Context7 Docs',
    category: 'AI & Search',
    description: 'Fetch live, version-accurate library documentation via MCP (no key needed).',
    portalUrl: 'https://context7.com',
    portalLabel: 'Open Context7',
    fields: [],
    mcp: {
      command: 'npx',
      args: ['-y', '@upstash/context7-mcp@latest'],
    },
  },
  {
    id: 'filesystem-mcp',
    name: 'Filesystem MCP',
    category: 'DevOps',
    description: 'Standard MCP server exposing controlled file tools for external folders.',
    fields: [
      {
        key: 'ALLOWED_DIR',
        label: 'Allowed Folder Path',
        placeholder: 'C:\\path\\to\\folder',
        secret: false,
        required: true,
      },
    ],
    mcp: {
      command: 'npx',
      args: ['-y', '@modelcontextprotocol/server-filesystem'],
    },
  },
];
