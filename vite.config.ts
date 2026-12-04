import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const repository = process.env.GITHUB_REPOSITORY?.split('/')[1];
  const isUserOrOrgSite = repository?.endsWith('.github.io') ?? false;

  // Set VITE_BASE_PATH=/ for a custom domain or user/org Pages site.
  // Project Pages automatically use /<repository-name>/ in GitHub Actions.
  const base = env.VITE_BASE_PATH
    ?? (process.env.GITHUB_ACTIONS === 'true' && repository && !isUserOrOrgSite
      ? `/${repository}/`
      : '/');

  return {
    base,
    plugins: [react()],
    build: {
      outDir: 'dist',
      sourcemap: false,
      emptyOutDir: true,
    },
  };
});
