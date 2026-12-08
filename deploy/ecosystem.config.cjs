// PM2 process file. Start from the project root: pm2 start deploy/ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: 'personal-archive',
      cwd: __dirname + '/..',
      script: '.next/standalone/server.js',
      // Node 22 loads the secrets file before the server starts. The same file is read by `next build`.
      node_args: '--env-file=.env.production.local',
      env: {
        NODE_ENV: 'production',
        PORT: '3000',
        // Only Nginx on the same machine can reach the app.
        HOSTNAME: '127.0.0.1'
      },
      instances: 1,
      max_memory_restart: '600M',
      time: true
    }
  ]
}
