import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// 使用相对路径 base: './'，确保 Capacitor Android WebView 与静态托管均可正常加载资源
export default defineConfig({
  base: './',
  plugins: [react()],
});
