module.exports = {
  apps: [
    {
      name: "studio-ai-server",
      cwd: "./server",
      script: "./.venv/bin/uvicorn",
      args: "app.main:app --host 0.0.0.0 --port 8009 --workers 2 --env-file .env",
      interpreter: "none",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        PYTHONUNBUFFERED: "1",
      },
      out_file: "../logs/server-out.log",
      error_file: "../logs/server-error.log",
      merge_logs: true,
      time: true,
    },
    {
      name: "studio-ai-web",
      cwd: "./web",
      script: "node_modules/.bin/next",
      args: "start -p 3004 -H 0.0.0.0",
      autorestart: true,
      watch: false,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
        PORT: "3004",
      },
      out_file: "../logs/web-out.log",
      error_file: "../logs/web-error.log",
      merge_logs: true,
      time: true,
    },
  ],
};
