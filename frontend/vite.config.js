import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import Components from 'unplugin-vue-components/vite';
import { VantResolver } from '@vant/auto-import-resolver';
import { fileURLToPath, URL } from 'node:url';
export default defineConfig({
    plugins: [
        vue(),
        Components({
            resolvers: [VantResolver({ importStyle: true })],
        }),
    ],
    resolve: {
        alias: {
            '@': fileURLToPath(new URL('./src', import.meta.url)),
        },
    },
    build: {
        rollupOptions: {
            output: {
                manualChunks: {
                    vue: ['vue', 'vue-router', 'pinia'],
                    vant: ['vant'],
                    charts: ['chart.js'],
                },
            },
        },
    },
    server: {
        port: 5173,
        proxy: {
            '/api': {
                target: 'http://localhost:3000',
                changeOrigin: true,
                configure: function (proxy) {
                    proxy.on('proxyRes', function (proxyRes, req) {
                        var _a, _b;
                        var url = (_a = req.url) !== null && _a !== void 0 ? _a : '';
                        var contentType = (_b = proxyRes.headers['content-type']) !== null && _b !== void 0 ? _b : '';
                        if (url.includes('/ai/chat') && contentType.includes('text/event-stream')) {
                            proxyRes.headers['cache-control'] = 'no-cache';
                            proxyRes.headers['x-accel-buffering'] = 'no';
                        }
                    });
                },
            },
        },
    },
});
