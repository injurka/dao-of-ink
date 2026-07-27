import { defineConfig, presetAttributify, presetIcons, presetWind4 } from 'unocss';
export default defineConfig({
    presets: [
        presetWind4(),
        presetAttributify(),
        presetIcons({
            scale: 1.2,
            warn: true,
        }),
    ],
    theme: {
        colors: {
            primary: '#1e1e1e',
            ink: '#0f0f0f',
        },
    },
});
