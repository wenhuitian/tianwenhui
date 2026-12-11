// PM2 process file. Start from the project root: pm2 start deploy/ecosystem.config.cjs
const root = `${__dirname}/..`

module.exports = {
  apps: [
    {
      name: 'personal-archive',
      cwd: root,
      script: '.next/standalone/server.js',
      // Fork mode runs Node directly, so the absolute --env-file path is resolved by this process.
      exec_mode: 'fork',
      // Node 22 loads the secrets file before the server starts. The same file is read by `next build`.
      node_args: `--env-file=${root}/.env.production.local`,
      env: {
        NODE_ENV: 'production',
        PORT: '3000',
        // Only Nginx on the same machine can reach the app.
        HOSTNAME: '127.0.0.1'
      },
      max_memory_restart: '600M',
      time: true
    }
  ]
}
