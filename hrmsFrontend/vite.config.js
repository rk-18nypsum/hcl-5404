import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // API Gateway (:8080) routes both /v1/user/** and /api/payroll/**
      '/v1': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/api/payroll': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      // Direct microservice fallbacks (:8081 hrmsDatabase, :8082 hrmsPayroll)
      '/direct-emp': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/direct-emp/, ''),
      },
      '/direct-payroll': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/direct-payroll/, ''),
      },
    },
  },
  preview: {
    proxy: {
      '/v1': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/api/payroll': {
        target: 'http://localhost:8080',
        changeOrigin: true,
      },
      '/direct-emp': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/direct-emp/, ''),
      },
      '/direct-payroll': {
        target: 'http://localhost:8082',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/direct-payroll/, ''),
      },
    },
  },
})
