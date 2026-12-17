import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
export default defineConfig(function (_a) {
    var mode = _a.mode;
    var env = loadEnv(mode, process.cwd(), '');
    return {
        plugins: [react()],
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './src'),
            },
        },
        server: {
            port: 5174,
            proxy: {
                // /adminapi/v1/auth/login
                //   → rewrite strips /adminapi → /v1/auth/login
                //   → target http://localhost/opu/adminapi/
                //   → final  http://localhost/opu/adminapi/v1/auth/login  ✓
                '/adminapi': {
                    target: env.VITE_API_URL || 'http://localhost/opu/adminapi/',
                    rewrite: function (p) { return p.replace(/^\/adminapi/, ''); },
                    changeOrigin: true,
                },
                '/socket.io': {
                    target: env.VITE_SOCKET_URL || 'https://mwt-sockets.pie.host',
                    ws: true,
                    changeOrigin: true,
                },
                // Image previews (img_rsc lives under public_html, served by Apache)
                '/opu': {
                    target: env.VITE_IMG_URL || 'http://localhost',
                    changeOrigin: true,
                },
            },
        },
        build: {
            outDir: 'dist',
            sourcemap: false,
        },
    };
});
